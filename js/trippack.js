// «📦 Paquete del viaje» (fase 3 de las ideas de apps 4x4 y moto, Manu 2026-12-21): un archivo para repetir un viaje o
// pasárselo a otra persona. Lleva la ruta (paradas en orden con sus coordenadas, tipo de vía, noches, peajes y ferris
// que pusiste, días por país, motor y qué evitar) y las pistas que se ven en el mapa con sus puntos, su ruta (rte) y
// su roadbook. NO lleva nada personal: ni gastos, ni diario, ni vehículo, ni notas, ni horas de lo grabado, ni fotos
// o notas de voz, ni lo «comprobado por mí». Al abrirlo se crea un escenario nuevo; no toca los que hay.
// Sin DOM: se prueba con node --test.
import {TERRAINS} from './defaults.js';
import {AVOID} from './online.js';
import {stopsOf} from './route.js';
import {readRb, rbShared} from './rbedit.js';
import {cleanRte} from './gpx.js';
import {VISIT_MAX} from './stages.js';

export const PACK_TYPE = 'xeito-viaje'; // i18n: no (formato)
/** Topes de lo que se lee de un paquete (paradas, pistas y largo de los textos). */
export const PACK_MAX = {stops: 300, layers: 20, text: 120};

/**
 * Quita paradas (keep(parada, i) falso) y deja los tramos en su sitio: el tramo que llega a una parada que sigue viene
 * del de antes; si la de antes se quitó, queda solo su tipo de vía (sus km, peaje y ferri eran de otro tramo).
 */
export function keepStops(stops, legs, keep) {
  const S = [], L = [];
  let gap = false;
  stops.forEach((s, i) => {
    if (!keep(s, i)) { gap = S.length > 0; return; }
    if (S.length) { const l = legs[i - 1] || {terrain: 'convencional'}; L.push(gap ? {terrain: l.terrain} : l); }
    S.push(s); gap = false;
  });
  return {stops: S, legs: L};
}
/** Nombre sin horas ni fechas: la app llama a lo grabado «⏺ Recorrido 21 dic 2026 09:14» y a lo marcado «📍 09:32». */
export const untime = s => String(s || '').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, '').replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, '')
  .replace(/\b\d{1,2}\.? \p{L}{2,10}\.? \d{4}\b/gu, '').replace(/\s{2,}/g, ' ').trim();
const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const str = x => typeof x === 'string' ? x.slice(0, PACK_MAX.text) : '';
/** Una pista tal como va en el paquete: líneas sin horas, puntos con su nombre y nada más, su ruta y su roadbook sin lo tuyo. */
function packLayer(ly) {
  const rb = rbShared(ly.rb);
  // lo grabado (líneas con hora) y lo marcado al grabar (con at) llevan la hora en el nombre que les puso la app
  const rec = ly.lines.some(l => l.some(p => p.length > 2)), rte = cleanRte(ly.rte);
  return {name: rec ? untime(ly.name) : ly.name, color: ly.color, lines: ly.lines.map(l => l.map(([lon, lat]) => [lon, lat])),
    pts: (ly.pts || []).map(p => ({lat: p.lat, lon: p.lon, name: p.at ? untime(p.name) : p.name || ''})), ...rte.length ? {rte} : {},
    ...rb?.rows?.length ? {rb: {...rb, rows: rb.rows.map(({photo: _p, audio: _a, ...r}) => r)}} : {}};
}

/**
 * El paquete del escenario sc (objeto para guardar como JSON): place(id) da cada parada; layers, las pistas que van
 * (las que se ven: sin la que se está grabando ni las de solo puntos sueltos sin línea).
 */
export function packTrip(sc, place, layers, app) {
  const all = stopsOf(sc).map(id => { const p = place(id); return p && {name: p.name, country: p.country, lat: p.lat, lon: p.lon}; });
  // una parada que ya no está en la base (tras actualizar los datos) no va: si fuera, el paquete no se podría abrir
  const {stops, legs} = keepStops(all, (sc.legs || []).map(l => ({terrain: l.terrain, ...l.nights ? {nights: l.nights} : {},
    ...l.km != null ? {km: l.km} : {}, ...l.toll != null ? {toll: l.toll} : {}, ...l.ferryEur != null ? {ferryEur: l.ferryEur} : {},
    ...l.visit ? {visit: l.visit} : {}, ...l.avoid != null ? {avoid: l.avoid} : {}})), Boolean);
  return {type: PACK_TYPE, v: 1, app, name: sc.name, stops, legs, days: sc.days || {},
    ...sc.base ? {base: sc.base} : {}, ...sc.engine ? {engine: sc.engine} : {}, ...sc.avoid ? {avoid: sc.avoid} : {},
    layers: layers.filter(ly => !ly.recOn && ly.lines?.length).map(packLayer)};
}

/**
 * Lee un paquete (texto JSON) y lo deja limpio, o null si no es uno: {name, stops: [{name, country, lat, lon}],
 * legs: [{terrain, nights?, km?, toll?, ferryEur?, visit?, avoid?}] (uno menos que paradas), days, base? (id de su ruta base), engine?, avoid?, layers: [{name,
 * color?, lines, pts, rte?, rb?}]}. prep: follow.prepare (para colocar las viñetas en su pista). Todo lo raro se cae.
 */
export function readTrip(text, prep) {
  let o; try { o = JSON.parse(text); } catch { return null; }
  if (o?.type !== PACK_TYPE || !Array.isArray(o.stops)) return null;
  const stops = o.stops.slice(0, PACK_MAX.stops).filter(p => num(p?.lat, -90, 90) && num(p?.lon, -180, 180))
    .map(p => ({name: str(p.name), country: /^[A-Z]{2}$/.test(p.country) ? p.country : '', lat: p.lat, lon: p.lon}));
  if (stops.length !== Math.min(o.stops.length, PACK_MAX.stops) || !stops.length) return null; // una parada rota descolocaría los tramos
  const raw = Array.isArray(o.legs) ? o.legs : [];
  const legs = stops.slice(1).map((_, i) => { const l = raw[i] || {};
    return {terrain: Object.hasOwn(TERRAINS, l.terrain) ? l.terrain : 'convencional', ...num(l.nights, 1, 365) ? {nights: Math.round(l.nights)} : {},
      ...num(l.km, 0, 20000) ? {km: l.km} : {}, ...num(l.toll, 0, 10000) ? {toll: l.toll} : {}, ...num(l.ferryEur, 0, 10000) ? {ferryEur: l.ferryEur} : {},
      ...num(l.visit, 0.1, VISIT_MAX) && l.terrain !== 'ferry' ? {visit: l.visit} : {}, ...AVOID.includes(l.avoid) ? {avoid: l.avoid} : {}}; });
  const days = Object.fromEntries(Object.entries(o.days && typeof o.days === 'object' ? o.days : {})
    .filter(([c, n]) => /^[A-Z]{2}$/.test(c) && num(n, 0, 365)).slice(0, 100).map(([c, n]) => [c, Math.round(n)]));
  const layers = (Array.isArray(o.layers) ? o.layers : []).slice(0, PACK_MAX.layers).flatMap(x => {
    // las viñetas se colocan con la pista sola: sus puntos no hacen falta para eso (y con muchos, tarda)
    const ly = readRb({...x, rb: x?.rb || {rows: []}}, l => prep({...l, pts: []})); if (!ly) return [];
    const rte = cleanRte(x.rte), color = /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : null;
    const {rb, ...rest} = ly;
    return [{...rest, ...color ? {color} : {}, ...rte.length ? {rte} : {}, ...rb.rows.length ? {rb} : {}}];
  });
  return {name: str(o.name), stops, legs, days, ...typeof o.base === 'string' && /^R_\w{1,40}$/.test(o.base) ? {base: o.base} : {}, ...o.engine === 'ors' || o.engine === 'osrm' ? {engine: o.engine} : {},
    ...AVOID.includes(o.avoid) && o.avoid ? {avoid: o.avoid} : {}, layers};
}
