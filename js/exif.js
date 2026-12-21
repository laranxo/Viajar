// Fotos del diario colocadas en el mapa y en su día (fase 7 de Navegar, Manu 2026-12-20, idea de Polarsteps).
// Lee de la foto (JPEG) la hora en que se hizo y, si la trae, su posición GPS. Muchos móviles quitan la posición al
// elegir la foto desde el navegador (iPhone y el selector de fotos de Android), así que, sin ella, se coloca por la
// hora en lo que grabaste con ⏺ Grabar o en tus puntos marcados. Sin DOM: se prueba con node --test.

/** Minutos de diferencia como mucho entre la hora de la foto y la del punto grabado más cercano. */
export const PHOTO_MATCH_MIN = 10;

/**
 * Hora (ms, hora del móvil) y posición de una foto JPEG: {time, lat, lon}, con null en lo que no traiga.
 * buf: ArrayBuffer con el archivo. Un archivo que no es JPEG o con la cabecera rota da todo null (no falla).
 */
export function readExif(buf) {
  const out = {time: null, lat: null, lon: null};
  try {
    const v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) return out;
    for (let o = 2; o + 4 <= v.byteLength;) {
      if (v.getUint8(o) !== 0xFF) return out;
      const mk = v.getUint8(o + 1), len = v.getUint16(o + 2);
      if (mk === 0xE1 && v.getUint32(o + 4) === 0x45786966) { tiff(v, o + 10, out); return out; } // «Exif»
      if (mk === 0xDA) return out; // empieza la imagen: ya no hay cabeceras
      o += 2 + len;
    }
  } catch { /* cabecera rota: lo que se haya leído */ }
  return out;
}

/** Lee la cabecera TIFF que empieza en t: la hora original (Exif) y el GPS. */
function tiff(v, t, out) {
  const le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
  /** Entradas de un directorio: {etiqueta: posición de su valor}. */
  const ifd = at => { const n = u16(at), e = {}; for (let i = 0; i < n; i++) { const p = at + 2 + i * 12; e[u16(p)] = p; } return e; };
  const ascii = (p, n) => { let s = ''; for (let i = 0; i < n; i++) { const c = v.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } return s; };
  const str = p => { const n = u32(p + 4); return ascii(n > 4 ? t + u32(p + 8) : p + 8, n); };
  const rats = (p, n) => { const at = t + u32(p + 8); return Array.from({length: n}, (_, i) => u32(at + i * 8) / (u32(at + i * 8 + 4) || 1)); };
  const top = ifd(t + u32(t + 4));
  if (top[0x8769]) { // datos Exif: la hora en que se hizo
    const ex = ifd(t + u32(top[0x8769] + 8)), p = ex[0x9003] || ex[0x9004] || top[0x0132];
    const m = p && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(str(p));
    if (m) out.time = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(); // la hora de la cámara, sin zona: la del móvil
  }
  if (top[0x8825]) { // GPS: grados, minutos y segundos, con N/S y E/O
    const g = ifd(t + u32(top[0x8825] + 8));
    if (g[2] && g[4]) {
      const deg = p => { const [d, mi, s] = rats(p, 3); return d + mi / 60 + s / 3600; };
      const lat = deg(g[2]) * (g[1] && ascii(g[1] + 8, 1) === 'S' ? -1 : 1), lon = deg(g[4]) * (g[3] && ascii(g[3] + 8, 1) === 'W' ? -1 : 1);
      if (isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) { out.lat = +lat.toFixed(5); out.lon = +lon.toFixed(5); }
    }
  }
}

/**
 * Posición por la hora: el punto con hora más cercano de lo grabado (líneas [lon, lat, s]) o de los puntos marcados
 * ({lat, lon, at} en ms), si está a menos de PHOTO_MATCH_MIN minutos. {lat, lon} o null.
 */
export function placeByTime(time, layers) {
  if (!Number.isFinite(time)) return null;
  let best = null, gap = PHOTO_MATCH_MIN * 6e4;
  const see = (lat, lon, ms) => { const d = Math.abs(ms - time); if (Number.isFinite(d) && d <= gap) { gap = d; best = {lat, lon}; } };
  for (const l of layers || []) {
    for (const line of l?.lines || []) for (const p of line) if (p.length > 2) see(p[1], p[0], p[2] * 1000);
    for (const p of l?.pts || []) if (p?.at) see(p.lat, p.lon, p.at);
  }
  return best;
}

/**
 * Cabecera Exif (segmento APP1 entero, con su FFE1) de un JPEG, para ponerla en la foto reducida y que conserve la
 * fecha, el GPS y la cámara. La orientación se deja en 1 (normal): la foto reducida ya está girada al dibujarla.
 * buf: ArrayBuffer con el principio del archivo. null si no es un JPEG, no trae Exif o la cabecera está cortada.
 */
export function exifSegment(buf) {
  try {
    const v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) return null;
    for (let o = 2; o + 4 <= v.byteLength;) {
      if (v.getUint8(o) !== 0xFF) return null;
      const mk = v.getUint8(o + 1), len = v.getUint16(o + 2);
      if (mk === 0xE1 && v.getUint32(o + 4) === 0x45786966) {
        if (o + 2 + len > v.byteLength) return null; // cortada: mejor sin cabecera que con una rota
        const seg = new Uint8Array(buf.slice(o, o + 2 + len));
        upright(new DataView(seg.buffer), 10);
        return seg;
      }
      if (mk === 0xDA) return null;
      o += 2 + len;
    }
  } catch { /* cabecera rota */ }
  return null;
}
/** Pone la orientación (etiqueta 0x0112 del primer directorio) a 1 en la cabecera TIFF que empieza en t. */
function upright(v, t) {
  const le = v.getUint16(t) === 0x4949, at = t + v.getUint32(t + 4, le), n = v.getUint16(at, le);
  for (let i = 0; i < n; i++) {
    const p = at + 2 + i * 12;
    if (v.getUint16(p, le) === 0x0112) { v.setUint16(p + 8, 1, le); return; }
  }
}
/**
 * JPEG (Uint8Array, el que hace el navegador al reducir) con la cabecera Exif seg justo detrás del inicio, como pide
 * Exif; la cabecera JFIF del navegador se quita (dice lo mismo). Sin seg, o si jpg no es un JPEG, lo devuelve igual.
 */
export function withExif(jpg, seg) {
  if (!seg || jpg[0] !== 0xFF || jpg[1] !== 0xD8) return jpg;
  const rest = jpg[2] === 0xFF && jpg[3] === 0xE0 ? 4 + (jpg[4] << 8 | jpg[5]) : 2; // salta el APP0 (JFIF)
  const out = new Uint8Array(2 + seg.length + jpg.length - rest);
  out.set(jpg.subarray(0, 2)); out.set(seg, 2); out.set(jpg.subarray(rest), 2 + seg.length);
  return out;
}
