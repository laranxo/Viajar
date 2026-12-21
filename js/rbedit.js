// Roadbook editable (fase 1 del editor de roadbooks, Manu 2026-12-21, idea de DMD2 y OpenRally): las viñetas de una
// pista se guardan en la propia capa (ly.rb), APARTE de sus líneas, que nunca se tocan. Cada viñeta va atada a la pista
// por sus km y por su posición (lat, lon): si la pista cambia (le das la vuelta, la recortas), las viñetas se recolocan
// por su posición y se avisa para revisarlas, sin cambiar nada sin que lo pidas. Sin DOM ni red.
import {uid} from './util.js';
import {snap} from './follow.js';
import {capAt} from './roadbook.js';
import {budget} from './gpx.js';

/** Iconos de una viñeta (la fase 5 añade el dibujo del cruce): recto, giros, rotonda, peligros, vado, puente, barrera… */
export const RB_ICONS = ['📍', '⬆', '⬅', '➡', '↖', '↗', '↙', '↘', '↩', '🔄', '⚠', '🌊', '🌉', '🚧', '🪨', '⛽', '⛺', '📷', '🏁'];
/** Peligro de una viñeta: 0 (ninguno) a 3, escrito como en los roadbooks de rally (! a !!!). */
export const DANGER_MAX = 3;
/** Topes al editar y al abrir un archivo: viñetas, letras del texto y de la nota. */
export const RB_MAX = {rows: 2000, text: 120, note: 500};
/** Formato del archivo de roadbook propio (JSON con la pista y sus viñetas). */
export const RB_FORMAT = 'xeito-roadbook'; // i18n: no (formato)

/** Firma de las líneas de una pista: cambia si se invierte, se recorta o se cambia (no con cada lectura). */
export const rbSig = lines => {
  const L = lines || [], n = L.reduce((s, l) => s + l.length, 0), a = L[0]?.[0], z = L.at(-1)?.at(-1);
  return `${L.length}:${n}:${a?.[0]},${a?.[1]}:${z?.[0]},${z?.[1]}`; // i18n: no (firma)
};
/** ¿Se hizo el roadbook con otra forma de la pista? (sus km pueden no valer: se recolocan por posición). */
export const rbStale = ly => !!ly?.rb && ly.rb.sig !== rbSig(ly.lines);

/** Punto de la pista preparada (follow.prepare) a km del principio: {lat, lon}, redondeado a 5 decimales. */
export function pointAt(T, km) {
  const c = T.cum, L = T.line;
  if (!L?.length) return null;
  let j = c.findIndex(x => x >= km);
  if (j < 0) j = L.length - 1;
  const a = L[Math.max(0, j - 1)], b = L[j], span = c[j] - (c[j - 1] ?? c[j]);
  const f = j && T.dir[j] != null && span > 0 ? Math.min(1, Math.max(0, (km - c[j - 1]) / span)) : 1;
  const r = v => +v.toFixed(5);
  return {lat: r(a.lat + (b.lat - a.lat) * f), lon: r(a.lon + (b.lon - a.lon) * f)};
}

/** Una viñeta nueva a km de la pista T (dentro de ella), con lo que se le pase (icono, texto…). */
export const newRow = (T, km, x = {}) => {
  const k = clampKm(T, km);
  return {id: 'rb_' + uid(), km: k, ...pointAt(T, k), icon: '📍', text: '', danger: 0, note: '', ...pick(x)};
};
const clampKm = (T, km) => +Math.min(T.total, Math.max(0, +km || 0)).toFixed(3);
/** Campos de una viñeta que se pueden poner, ya limpios. */
const pick = x => {
  const o = {};
  if (RB_ICONS.includes(x.icon)) o.icon = x.icon;
  if (x.text != null) o.text = String(x.text).slice(0, RB_MAX.text);
  if (x.note != null) o.note = String(x.note).slice(0, RB_MAX.note);
  if (x.danger != null) o.danger = Math.min(DANGER_MAX, Math.max(0, Math.round(+x.danger) || 0));
  return o;
};
/** En orden de km (los que caen en el mismo km, como estaban). */
const sorted = rows => rows.map((r, i) => [r, i]).sort((a, b) => a[0].km - b[0].km || a[1] - b[1]).map(([r]) => r);
/** Roadbook con estas viñetas, para la pista de ahora (lines: su firma). */
const withRows = (rb, rows, lines) => ({...rb, sig: lines ? rbSig(lines) : rb.sig, rows: sorted(rows).slice(0, RB_MAX.rows)});

/**
 * Roadbook editable desde las casillas que ya enseña la app (roadbook.trackRows: salida, puntos, gasolineras y
 * llegada), para la capa ly ya preparada en T. Las gasolineras quedan como viñetas normales, que se pueden borrar.
 */
export const rbFrom = (ly, T, rows) => withRows({v: 1}, rows.map(r => newRow(T, r.km, {icon: RB_ICONS.includes(r.icon) ? r.icon : '📍', text: r.name})), ly.lines);

/** Cambia campos de una viñeta (km, icono, texto, nota, peligro); si cambian los km, su posición va con ellos. */
export function setRow(rb, T, id, x) {
  return withRows(rb, rb.rows.map(r => {
    if (r.id !== id) return r;
    const k = x.km != null && Number.isFinite(+x.km) ? clampKm(T, x.km) : null;
    return {...r, ...pick(x), ...(k != null && k !== r.km ? {km: k, ...pointAt(T, k)} : {})};
  }));
}
/** Viñeta nueva después de la viñeta id: a medio camino de la siguiente (o 100 m más allá, si es la última). */
export function addAfter(rb, T, id) {
  const i = rb.rows.findIndex(r => r.id === id), a = rb.rows[i], b = rb.rows[i + 1];
  const km = !a ? 0 : b ? (a.km + b.km) / 2 : a.km + 0.1;
  return withRows(rb, [...rb.rows, newRow(T, km)]);
}
/** El roadbook sin la viñeta id. */
export const delRow = (rb, id) => withRows(rb, rb.rows.filter(r => r.id !== id));
/** Copia de la viñeta id justo detrás (mismos km). */
export function dupRow(rb, id) {
  const i = rb.rows.findIndex(r => r.id === id); if (i < 0) return rb;
  const rows = [...rb.rows]; rows.splice(i + 1, 0, {...rb.rows[i], id: 'rb_' + uid()});
  return withRows(rb, rows);
}

/** Recoloca cada viñeta en la pista de ahora por su posición (tras invertirla o cambiarla) y guarda su nueva firma. */
export const resnap = (rb, T, lines) => withRows(rb, rb.rows.map(r => {
  const s = snap(T, r); return s.off === Infinity ? r : {...r, km: clampKm(T, s.along)};
}), lines);

/**
 * Casillas para enseñar (como roadbook.trackRows): en orden, con los km desde la anterior (d), el CAP de la pista al
 * salir de cada una (en la llegada, null) y kind 'rb'. Con stale, los km salen de la posición (la pista cambió).
 */
export function rbRowsOf(rb, T, stale = false) {
  const rows = sorted(stale ? resnap(rb, T, null).rows : rb.rows);
  return rows.map((r, i) => ({...r, name: r.text, kind: 'rb', d: i ? r.km - rows[i - 1].km : 0,
    cap: r.km < T.total - 0.05 ? capAt(T, r.km) : null})); // al final de la pista, sin rumbo
}

/** Deshacer y rehacer: pila de roadbooks anteriores y siguientes (como mucho max). */
export const history = () => ({past: [], future: []});
/** Apunta el roadbook de antes de un cambio (borra lo que se podía rehacer). */
export const remember = (h, rb, max = 50) => { h.past.push(rb); if (h.past.length > max) h.past.shift(); h.future = []; };
/** Vuelve al roadbook anterior (o null si no hay); cur: el de ahora, que pasa a poder rehacerse. */
export const undo = (h, cur) => { if (!h.past.length) return null; h.future.push(cur); return h.past.pop(); };
/** Rehace lo deshecho (o null). */
export const redo = (h, cur) => { if (!h.future.length) return null; h.past.push(cur); return h.future.pop(); };

/** Marca de peligro como en un roadbook de rally: '', '!', '!!' o '!!!'. */
export const dangerMark = n => '!'.repeat(Math.min(DANGER_MAX, Math.max(0, n | 0)));
/** CAP en tres cifras con el signo de grado ('' si no hay). */
export const capText = c => c == null ? '' : `${String(c).padStart(3, '0')}°`; // i18n: no (rumbo)

/** Puntos GPX de las viñetas (wpt, tipo «roadbook»): número, icono y texto; en la descripción km, CAP, peligro y nota. */
export const rbWaypoints = (rows, unnamed = '') => rows.map((r, i) => ({lat: r.lat, lon: r.lon, type: 'roadbook', // i18n: no (tipo GPX)
  name: `${i + 1} ${r.icon} ${r.text || unnamed}`.trim(),
  desc: [`km ${r.km.toFixed(2)}`, r.cap != null ? `CAP ${capText(r.cap)}` : '', dangerMark(r.danger), r.note].filter(Boolean).join(' · ')})); // i18n: no (unidades)

/** Archivo de roadbook (JSON): la pista (líneas y puntos) y sus viñetas, para pasarlo a otro móvil o a otra persona. */
export const rbFile = (ly, app) => JSON.stringify({format: RB_FORMAT, v: 1, app, name: ly.name, lines: ly.lines, pts: ly.pts, rb: ly.rb});

const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const coord = p => Array.isArray(p) && num(p[0], -180, 180) && num(p[1], -90, 90);
/**
 * Lee un archivo de roadbook y lo deja limpio (solo lo que se conoce, con topes), o null si no lo es. Las viñetas
 * se recolocan en la pista (prep: follow.prepare) por su posición: el archivo puede traer km que no cuadran.
 */
export function readRbFile(text, prep) {
  let o; try { o = JSON.parse(text); } catch { return null; }
  if (o?.format !== RB_FORMAT || !Array.isArray(o.lines)) return null;
  const lines = budget(o.lines.filter(Array.isArray).map(l => l.filter(coord).map(p => [p[0], p[1]])).filter(l => l.length > 1));
  if (!lines.length) return null;
  const pts = (Array.isArray(o.pts) ? o.pts : []).filter(p => num(p?.lat, -90, 90) && num(p?.lon, -180, 180)).slice(0, 3000)
    .map(p => ({lat: p.lat, lon: p.lon, name: String(p.name ?? '').slice(0, RB_MAX.text)}));
  const ly = {name: String(o.name ?? '').slice(0, RB_MAX.text), lines, pts}, T = prep(ly);
  const rows = (Array.isArray(o.rb?.rows) ? o.rb.rows : []).filter(r => num(r?.lat, -90, 90) && num(r?.lon, -180, 180)).slice(0, RB_MAX.rows)
    .map(r => ({id: 'rb_' + uid(), km: 0, lat: r.lat, lon: r.lon, icon: '📍', text: '', danger: 0, note: '', ...pick(r)}));
  return {...ly, rb: resnap({v: 1, rows}, T, lines)};
}
