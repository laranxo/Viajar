// Roadbook editable (fase 1 del editor de roadbooks, Manu 2026-12-21, idea de DMD2 y OpenRally): las viñetas de una
// pista se guardan en la propia capa (ly.rb), APARTE de sus líneas, que nunca se tocan. Cada viñeta va atada a la pista
// por sus km y por su posición (lat, lon): si la pista cambia (le das la vuelta, la recortas), las viñetas se recolocan
// por su posición y se avisa para revisarlas, sin cambiar nada sin que lo pidas. Sin DOM ni red.
import {uid, haversine, localDay, isDay} from './util.js';
import {snap, PT_KM} from './follow.js';
import {capAt} from './roadbook.js';
import {budget, flipLines} from './gpx.js';
import {hash} from './migrate.js';
import {TURN_NEAR} from './rbgen.js';

/** Iconos de una viñeta (la fase 5 añade el dibujo del cruce): recto, giros, rotonda, peligros, vado, puente, barrera… */
export const RB_ICONS = ['📍', '⬆', '⬅', '➡', '↖', '↗', '↙', '↘', '↩', '↪', '🛣', '🔄', '⚠', '🌊', '🌉', '🚧', '🪨', '⛽', '⛺', '📷', '🏁'];
/** Peligro de una viñeta: 0 (ninguno) a 3, escrito como en los roadbooks de rally (! a !!!). */
export const DANGER_MAX = 3;
/** El dibujo del cruce hecho a mano va de 15 en 15 grados. */
export const TUL_STEP = 15;
/** Grados a TUL_STEP, entre -165 y 180 (0 recto, + a la derecha, 180 por donde llegas). */
const snapDeg = v => { let d = Math.round(+v / TUL_STEP) * TUL_STEP % 360; if (d > 180) d -= 360; if (d <= -180) d += 360; return d; };
/**
 * Dibujo del cruce hecho por ti (Manu 2026-12-22), limpio: {t: por dónde sigues, arms: los otros caminos, round:
 * rotonda}, como tulip.tulipOf; o null si no vale. Por donde llegas (180°) no puede ser ni la salida ni otro camino.
 */
export function cleanTul(x) {
  if (!x || typeof x !== 'object' || !Number.isFinite(+x.t)) return null;
  const t = Math.max(-165, Math.min(165, snapDeg(x.t)));
  const arms = [...new Set((Array.isArray(x.arms) ? x.arms : []).filter(a => Number.isFinite(+a)).map(snapDeg))]
    .filter(a => a !== t && a !== 180).sort((a, b) => a - b).slice(0, 8);
  return {t, arms, round: !!x.round};
}
/**
 * Tu flecha vista desde el otro lado (la pista al revés): llegas por donde salías y sales por donde llegabas (el giro,
 * al lado contrario); los otros caminos, girados con ella.
 */
export const flipTul = d => cleanTul({t: -d.t, arms: d.arms.map(a => a - d.t - 180), round: d.round});
/** Topes al editar y al abrir un archivo: viñetas, letras del texto y de la nota. */
export const RB_MAX = {rows: 2000, text: 120, note: 500};
/** Formato del archivo de roadbook propio (JSON con la pista y sus viñetas). */
export const RB_FORMAT = 'xeito-roadbook'; // i18n: no (formato)

/**
 * Firma de las líneas de una pista: cambia si se invierte (también una circular, que empieza y acaba en el mismo
 * sitio: por eso suma los puntos en orden), se recorta o se cambia.
 */
export const rbSig = lines => {
  const L = lines || [];
  if (sigs.has(L)) return sigs.get(L); // cada cambio de la pista es un lines nuevo: la firma de uno vale siempre
  let n = 0, k = 0;
  for (const l of L) for (const p of l) { n++; k = (k + n * Math.round(p[0] * 1e5 + 3 * p[1] * 1e5)) % 2147483647; }
  const s = `${L.length}:${n}:${k}`; // i18n: no (firma)
  if (lines) sigs.set(lines, s);
  return s;
};
/** Firmas ya hechas por pista (se pide muchas veces en cada pintado). */
const sigs = new WeakMap();
/** ¿Se hizo el roadbook con otra forma de la pista? (sus km pueden no valer: se recolocan por posición). */
export const rbStale = ly => !!ly?.rb && ly.rb.sig !== rbSig(ly.lines);

/** Punto de la pista preparada (follow.prepare) a km del principio: {lat, lon}, redondeado a 5 decimales. */
export function pointAt(T, km) {
  const c = T.cum, L = T.line;
  if (!L?.length) return null;
  let lo = 0, hi = c.length - 1; // el primer punto con c >= km (búsqueda binaria: el generador lo llama mucho)
  if (!(c[hi] >= km)) lo = hi; else while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] >= km) hi = m; else lo = m + 1; }
  const j = lo;
  const a = L[Math.max(0, j - 1)], b = L[j], span = c[j] - (c[j - 1] ?? c[j]);
  const f = j && T.dir[j] != null && span > 0 ? Math.min(1, Math.max(0, (km - c[j - 1]) / span)) : 1;
  const r = v => +v.toFixed(5);
  return {lat: r(a.lat + (b.lat - a.lat) * f), lon: r(a.lon + (b.lon - a.lon) * f)};
}

/** Una viñeta nueva a km de la pista T (dentro de ella), con lo que se le pase (icono, texto…). */
export const newRow = (T, km, x = {}, id = 'rb_' + uid()) => {
  const k = clampKm(T, km);
  return {id, km: k, ...pointAt(T, k), icon: '📍', text: '', danger: 0, note: '', ...pick(x)};
};
const clampKm = (T, km) => +Math.min(T.total, Math.max(0, +km || 0)).toFixed(3);
/** Campos de una viñeta que se pueden poner, ya limpios. */
const pick = x => {
  const o = {};
  if (RB_ICONS.includes(x.icon)) o.icon = x.icon;
  if (x.text != null) o.text = String(x.text).slice(0, RB_MAX.text);
  if (x.note != null) o.note = String(x.note).slice(0, RB_MAX.note);
  if (x.danger != null) o.danger = Math.min(DANGER_MAX, Math.max(0, Math.round(+x.danger) || 0));
  // foto y nota de voz de lo marcado al grabar: solo ids de puntos marcados (rec.MARK_PREFIX), guardados en este móvil
  for (const k of ['photo', 'audio']) if (typeof x[k] === 'string' && /^pto_\w{1,40}$/.test(x[k])) o[k] = x[k];
  if (isDay(x.ok)) o.ok = x.ok; // «comprobada por mí»: el día en que la viste sobre el terreno
  const tul = cleanTul(x.tul); if (tul) o.tul = tul; // el dibujo del cruce, si lo hiciste tú (si no, sale de la pista)
  return o;
};
/**
 * Marca la viñeta id como comprobada por ti sobre el terreno el día day («AAAA-MM-DD»), o le quita la marca (day
 * vacío). Es tuya: no sale del móvil (rbShared la quita del archivo y al sincronizar; readRbFile, de lo recibido).
 */
export function rbCheck(rb, id, day) {
  return withRows(rb, rb.rows.map(r => {
    if (r.id !== id) return r;
    const {ok: _o, ...x} = reviewed(r);
    return isDay(day) ? {...x, ok: day} : x;
  }));
}
/** En orden de km (los que caen en el mismo km, como estaban). */
const sorted = rows => rows.map((r, i) => [r, i]).sort((a, b) => a[0].km - b[0].km || a[1] - b[1]).map(([r]) => r);
/** Roadbook con estas viñetas, para la pista de ahora (lines: su firma). */
const withRows = (rb, rows, lines) => ({...rb, sig: lines ? rbSig(lines) : rb.sig, rows: sorted(rows).slice(0, RB_MAX.rows)});

/**
 * Roadbook editable desde las casillas que ya enseña la app (roadbook.trackRows: salida, puntos, gasolineras y
 * llegada), para la capa ly ya preparada en T. Las gasolineras quedan como viñetas normales, que se pueden borrar.
 * Los ids salen de la pista y de cada casilla: si dos móviles lo hacen con la misma pista, al sincronizar no se repiten.
 */
export const rbFrom = (ly, T, rows) => withRows({v: 1}, rows.map((r, i) =>
  newRow(T, r.km, {icon: RB_ICONS.includes(r.icon) ? r.icon : '📍', text: r.name, danger: r.danger, photo: r.photo, audio: r.audio, ok: r.ok},
    'rb_' + hash(JSON.stringify([ly.id, rbSig(ly.lines), i, r.km, r.name])))), ly.lines);

/**
 * Cambia campos de una viñeta (km, icono, texto, nota, peligro, dibujo del cruce tul; tul: null lo quita); si cambian
 * los km, su posición va con ellos. Tocar
 * una viñeta propuesta por el generador la da por revisada.
 */
export function setRow(rb, T, id, x) {
  return withRows(rb, rb.rows.map(r => {
    if (r.id !== id) return r;
    const k = x.km != null && Number.isFinite(+x.km) ? clampKm(T, x.km) : null;
    const y = {...reviewed(r), ...pick(x), ...(k != null && k !== r.km ? {km: k, ...pointAt(T, k)} : {})};
    if (x.tul === null) delete y.tul; // tul: null vuelve al dibujo automático (el de la pista)
    return y;
  }));
}

/** La viñeta sin la marca de propuesta (auto: {k: qué detectó, c: confianza 0-1}). */
const reviewed = ({auto: _a, ...r}) => r;
/** Cuántas viñetas propuestas quedan por revisar. */
export const pending = rb => rb?.rows.filter(r => r.auto).length || 0;
/** Da por buena la viñeta propuesta id. */
export const accept = (rb, id) => withRows(rb, rb.rows.map(r => r.id === id ? reviewed(r) : r));
/** Da por buenas las propuestas con confianza de al menos min. */
export const acceptSure = (rb, min) => withRows(rb, rb.rows.map(r => r.auto && r.auto.c >= min ? reviewed(r) : r));
/** Propuestas descartadas que se recuerdan (para no volver a proponerlas al generar otra vez). */
const NO_MAX = 1000;
/** Clases de las propuestas de giro (rbgen.turnKind). */
const TURNS = new Set(['slight', 'turn', 'sharp']);
/** Descarta la propuesta id: se borra y se recuerda dónde estaba y qué era, para no volver a proponerla. */
export function discard(rb, id) {
  const r = rb.rows.find(x => x.id === id); if (!r) return rb;
  return {...delRow(rb, id), no: [...(rb.no || []), {km: r.km, k: r.auto?.k ?? ''}].slice(-NO_MAX)};
}
/**
 * Junta lo propuesto por el generador (rows: [{km, icon, text, auto: {k, c}}]) con el roadbook de la pista (rb, o
 * null): se quedan tus viñetas (las revisadas o hechas a mano) y lo propuesto antes se cambia por lo nuevo, salvo
 * donde ya hay una tuya a menos de near km o descartaste lo mismo. Si no caben todas (RB_MAX.rows), van antes la
 * salida, la llegada y las de más confianza. Ids sacados de la pista y del sitio (dos móviles no las repiten), sin repetir.
 */
export function rbMerge(rb, ly, T, rows, near) {
  const mine = rb ? rb.rows.filter(r => !r.auto) : [], no = rb?.no || [], sig = rbSig(ly.lines), used = new Set(mine.map(r => r.id));
  // un giro propuesto puede caer hasta TURN_NEAR de donde caía antes (rbgen lo lleva a su esquina): lo de entonces vale igual
  const tol = x => TURNS.has(x.auto?.k) ? Math.max(near, TURN_NEAR) : near;
  const close = (list, x, k) => list.some(r => Math.abs(r.km - x.km) < tol(x) && (k == null || r.k === k));
  let add = rows.filter(x => !close(mine, x) && !close(no, x, x.auto?.k ?? ''));
  const room = Math.max(0, RB_MAX.rows - mine.length), ends = x => x.auto?.k === 'start' || x.auto?.k === 'end';
  if (add.length > room) add = [...add].sort((a, b) => ends(b) - ends(a) || (b.auto?.c ?? 0) - (a.auto?.c ?? 0)).slice(0, room);
  add = add.map(x => {
    const base = 'rb_' + hash(JSON.stringify([ly.id, sig, +x.km.toFixed(3), x.auto?.k]));
    let id = base; for (let k = 1; used.has(id); k++) id = `${base}_${k}`;
    used.add(id);
    return {...newRow(T, x.km, x, id), ...(x.auto ? {auto: x.auto} : {})};
  });
  return withRows({...(rb || {v: 1}), no}, [...mine, ...add], ly.lines);
}

/** Viñeta nueva después de la viñeta id: a medio camino de la siguiente (o 100 m más allá, si es la última). */
export function addAfter(rb, T, id) {
  if (rbFull(rb)) return rb;
  const R = sorted(rb.rows), i = R.findIndex(r => r.id === id), a = R[i], b = R[i + 1];
  const km = !a ? 0 : b ? (a.km + b.km) / 2 : a.km + 0.1;
  return withRows(rb, [...rb.rows, newRow(T, km)]);
}
/** ¿Lleno? (RB_MAX.rows viñetas): añadir otra se niega, para no perder la última (la llegada) al recortar. */
export const rbFull = rb => rb.rows.length >= RB_MAX.rows;
/** Viñeta nueva en km con x (icono, texto…): la que propone el asistente de revisión. */
export const addAt = (rb, T, km, x) => rbFull(rb) ? rb : withRows(rb, [...rb.rows, newRow(T, km, x)]);
/** El roadbook sin la viñeta id. */
export const delRow = (rb, id) => withRows(rb, rb.rows.filter(r => r.id !== id));
/** Copia de la viñeta id justo detrás (mismos km). */
export function dupRow(rb, id) {
  const i = rb.rows.findIndex(r => r.id === id); if (i < 0 || rbFull(rb)) return rb;
  const rows = [...rb.rows]; rows.splice(i + 1, 0, {...rb.rows[i], id: 'rb_' + uid()});
  return withRows(rb, rows);
}

/**
 * Recoloca cada viñeta en la pista de ahora por su posición (tras invertirla o cambiarla) y, con lines, guarda su
 * nueva firma. Donde la pista pasa dos veces (circular, ida y vuelta) decide el sitio más cerca de sus km de antes:
 * si se le dio la vuelta (su firma es la de la pista al revés), contados desde el otro extremo.
 */
export function resnap(rb, T, lines) {
  const flipped = T.line.length > 0 && rb.sig === rbSig(flipLines(linesOf(T))), hint = r => flipped ? T.total - r.km : r.km;
  return withRows(rb, rb.rows.map(r => {
    const s = snap(T, r, hint(r)), x = flipped && r.tul ? {...r, tul: flipTul(r.tul)} : r;
    return s.off === Infinity ? x : {...x, km: clampKm(T, s.along)};
  }), lines);
}
/** Las líneas [[lon, lat], …] de una pista preparada (se parte donde no hay rumbo: el salto entre dos líneas). */
const linesOf = T => T.line.reduce((L, p, i) => { if (!i || T.dir[i] == null) L.push([]); L.at(-1).push([p.lon, p.lat]); return L; }, []);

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

/** Una foto o nota de voz de un punto marcado vale para la viñeta si está a menos de esto (km). */
export const MEDIA_KM = 0.05;
/**
 * Foto (k = 'photo') o nota de voz ('audio') de una viñeta: la suya, o la del punto marcado de la pista (pts) más
 * cercano a menos de MEDIA_KM (las viñetas hechas al grabar están donde marcaste). null si no hay.
 */
export function rowMedia(r, pts, k) {
  if (r[k]) return r[k];
  if (r.lat == null) return null;
  let best = null, d0 = MEDIA_KM;
  for (const p of pts || []) if (p?.[k] && p.lat != null) { const d = haversine(r, p); if (d <= d0) { d0 = d; best = p[k]; } }
  return best;
}

/** Iconos de viñeta que se marcan al grabar (Navegar › 📍 Marcar): giros, peligro, vado, barrera y piedras. */
export const RB_REC = ['⬆', '⬅', '➡', '↖', '↗', '↩', '↪', '⚠', '🌊', '🚧', '🪨'];
/**
 * Viñetas de una pista recién grabada (T: su pista preparada) si marcaste alguna al grabar (icono de RB_REC o
 * peligro): salida, cada punto marcado con su icono y peligro, y llegada, todas comprobadas por ti el día de la
 * grabación (ok); si no, null (son puntos sin más).
 */
export function recRows(ly, T) {
  // el ⚠️ de los puntos marcados es el ⚠ de las viñetas (sin el selector de emoji); los demás iconos de punto, 📍 con su nombre
  const icon = p => String(p.icon || '').replace(/\uFE0F/g, '');
  if (!T?.total) return null;
  // los marcados junto a la pista (como sus casillas de siempre), con su foto y su voz aunque estén unos metros fuera
  const at = (ly.pts || []).filter(p => p.at).map(p => ({p, ...snap(T, p)})).filter(x => x.off < PT_KM);
  if (!at.some(({p}) => RB_REC.includes(icon(p)) || p.danger)) return null;
  const ok = localDay(Math.min(...at.map(x => x.p.at))); // lo grabaste tú: comprobado ese día
  return [{km: 0, icon: '🏁', name: ly.name, ok}, ...at.map(({p, along}) => ({km: along, icon: icon(p), danger: p.danger,
    name: RB_REC.includes(icon(p)) ? '' : p.name, photo: p.photo, audio: p.audio, ok})), {km: T.total, icon: '🏁', name: ly.name, ok}];
}

/** Tope de «Mis símbolos» (biblioteca personal, Pro): viñetas tipo que repites (icono, texto, peligro y tu flecha). */
export const SYMS_MAX = 40;
const symKey = x => `${x.icon} ${(x.text || '').trim().toLowerCase()} ${x.danger || 0}${x.tul ? ` ${JSON.stringify(x.tul)}` : ''}`;
/**
 * Un símbolo con su id, sacado de lo que dice: el mismo símbolo en dos móviles es el mismo y sincronizar los junta.
 * Vale con texto o con una flecha tuya (un dibujo de cruce que repites, sin texto).
 */
const sym = x => {
  const o = pick(x);
  return o.icon && (o.text?.trim() || o.tul) ? {id: 'sy_' + hash(symKey(o)), text: '', ...o} : null; // i18n: no (prefijo de id)
};
/** Mis símbolos tal como están en Ajustes, limpios (vienen también de otro móvil al sincronizar): solo lo que vale. */
export const cleanSyms = list => (Array.isArray(list) ? list : []).map(x => x && typeof x === 'object' ? sym(x) : null).filter(Boolean).slice(0, SYMS_MAX);
/** Añade la viñeta r a mis símbolos (primero, sin repetir el mismo). null si no tiene texto ni flecha tuya. */
export function symAdd(list, r) {
  const x = sym({icon: r.icon, text: r.text, danger: r.danger || 0, tul: r.tul});
  return x && [x, ...cleanSyms(list).filter(y => y.id !== x.id)].slice(0, SYMS_MAX);
}
/**
 * Lo que pone un símbolo en una viñeta (para setRow): icono, peligro, su texto y su flecha (un símbolo sin texto, solo
 * flecha, deja el texto de la viñeta; uno sin flecha, su dibujo).
 */
export const symFields = x => ({icon: x.icon, danger: x.danger || 0, ...(x.text ? {text: x.text} : {}), ...(x.tul ? {tul: x.tul} : {})});

/** Marca de peligro como en un roadbook de rally: '', '!', '!!' o '!!!'. */
export const dangerMark = n => '!'.repeat(Math.min(DANGER_MAX, Math.max(0, n | 0)));
/** CAP en tres cifras con el signo de grado ('' si no hay). */
export const capText = c => c == null ? '' : `${String(c).padStart(3, '0')}°`; // i18n: no (rumbo)

/** Puntos GPX de las viñetas (wpt, tipo «roadbook»): número, icono y texto; en la descripción km, CAP, peligro y nota. */
export const rbWaypoints = (rows, unnamed = '') => rows.map((r, i) => ({lat: r.lat, lon: r.lon, type: 'roadbook', // i18n: no (tipo GPX)
  name: `${i + 1} ${r.icon} ${r.text || unnamed}`.trim(),
  desc: [`km ${r.km.toFixed(2)}`, r.cap != null ? `CAP ${capText(r.cap)}` : '', dangerMark(r.danger), r.note].filter(Boolean).join(' · ')})); // i18n: no (unidades)

/** El roadbook tal como sale a otro móvil o a otra persona: sin «comprobada por mí» (es de quien la comprobó). */
export const rbShared = rb => rb && Array.isArray(rb.rows) ? {...rb, rows: rb.rows.map(r => { if (!r || typeof r !== 'object') return r; const {ok: _o, ...x} = r; return x; })} : rb;
/** Archivo de roadbook (JSON): la pista (líneas y puntos) y sus viñetas, para pasarlo a otro móvil o a otra persona. */
export const rbFile = (ly, app) => JSON.stringify({format: RB_FORMAT, v: 1, app, name: ly.name, lines: ly.lines, pts: ly.pts, rb: rbShared(ly.rb)});

const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const coord = p => Array.isArray(p) && num(p[0], -180, 180) && num(p[1], -90, 90);
/**
 * Lee un archivo de roadbook y lo deja limpio (solo lo que se conoce, con topes), o null si no lo es. Las viñetas
 * se recolocan en la pista (prep: follow.prepare) por su posición: el archivo puede traer km que no cuadran.
 */
export function readRbFile(text, prep) {
  let o; try { o = JSON.parse(text); } catch { return null; }
  return o?.format === RB_FORMAT ? readRb(o, prep) : null;
}
/** Lo mismo que readRbFile con el objeto ya leído (sin mirar su formato): {name, lines, pts, rb} limpios, o null. */
export function readRb(o, prep) {
  if (!Array.isArray(o?.lines)) return null;
  const lines = budget(o.lines.filter(Array.isArray).map(l => l.filter(coord).map(p => [p[0], p[1]])).filter(l => l.length > 1));
  if (!lines.length) return null;
  const pts = (Array.isArray(o.pts) ? o.pts : []).filter(p => num(p?.lat, -90, 90) && num(p?.lon, -180, 180)).slice(0, 3000)
    .map(p => ({lat: p.lat, lon: p.lon, name: String(p.name ?? '').slice(0, RB_MAX.text)}));
  const ly = {name: String(o.name ?? '').slice(0, RB_MAX.text), lines, pts}, T = prep(ly);
  const rows = (Array.isArray(o.rb?.rows) ? o.rb.rows : []).filter(r => num(r?.lat, -90, 90) && num(r?.lon, -180, 180)).slice(0, RB_MAX.rows)
    // sin foto ni voz (son de otro móvil) ni «comprobada por mí» (la comprobó otro)
    .map(r => ({id: 'rb_' + uid(), km: num(r.km, 0, 1e5) ? r.km : 0, lat: r.lat, lon: r.lon, icon: '📍', text: '', danger: 0, note: '', ...pick({...r, photo: 0, audio: 0, ok: 0}),
      ...(num(r.auto?.c, 0, 1) ? {auto: {k: String(r.auto.k ?? '').slice(0, 12), c: r.auto.c, ...(r.auto.s === 'osm' ? {s: 'osm'} : {})}} : {})}));
  const no = (Array.isArray(o.rb?.no) ? o.rb.no : []).filter(x => num(x?.km, 0, 1e5)).slice(-NO_MAX).map(x => ({km: x.km, k: String(x.k ?? '').slice(0, 12)}));
  return {...ly, rb: {...resnap({v: 1, sig: rbSig(lines), rows}, T, lines), ...(no.length ? {no} : {})}};
}
