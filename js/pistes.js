// Pistas de esquí y remontes por estación: la lista de estaciones y un archivo de cada una, que el workflow Pistas sube a
// Hugging Face (tools/pistas.mjs, de OpenSkiData / OpenStreetMap). El móvil guarda solo las estaciones que se piden y las
// dibuja en la capa «Pistas de esquí» del Mapa. Los archivos llegan de fuera: se lee solo lo que la app entiende.
import * as store from './store.js';
import {getBytes, parseGz} from './sitefiles.js';
import {findWords, findScore} from './findlocal.js';
import {haversine, isDay} from './util.js';

/** Formato de los archivos: una carpeta por formato, para que una app sin actualizar siga con el suyo. */
export const PISTES_FORMAT = 1;
const URL_BASE = `https://huggingface.co/datasets/Laranxo/viajar-pistas/resolve/main/v${PISTES_FORMAT}/`;
/** Lista de estaciones publicadas. */
export const PISTES_INDEX = URL_BASE + 'index.json.gz';
/** Lo que se puede ver o no: esquí alpino, remontes, fondo y travesía (con raquetas). En los archivos, por su primera letra. */
export const KINDS = ['alpine', 'lift', 'nordic', 'tour'];
/** Los que se ven si no se ha elegido: la travesía llena el mapa y se enciende a mano. */
export const DEFAULT_KINDS = ['alpine', 'lift', 'nordic'];
/** Remontes que se entienden (los de OpenSkiData). */
export const LIFTS = ['cable_car', 'gondola', 'chair_lift', 'mixed_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet', 'funicular', 'railway'];
/** Color de la señal de la pista: g verde, b azul, r roja, k negra, o fuera de pista. Sin dato, gris. */
export const PISTE_COLORS = {g: '#2e9e3f', b: '#1e6fd9', r: '#d62828', k: '#1b1b1b', o: '#f08c00', '': '#6b6b6b'};

const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const isId = id => /^[snwr]\d{1,15}$/.test(id);
const inWorld = (lat, lon) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

/** Línea de un archivo ([lon, lat, dlon, dlat…] en 1e-5 grados) → [[lat, lon], …], o null si no vale. */
export function unpackLine(l) {
  if (!Array.isArray(l) || l.length < 4 || l.length % 2 || !l.every(Number.isSafeInteger)) return null;
  const out = []; let x = 0, y = 0;
  for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; if (!inWorld(y / 1e5, x / 1e5)) return null; out.push([y / 1e5, x / 1e5]); }
  return out;
}
/** Estación de un archivo: {id, name, date, items: [{kind, name, color | lift, line, area}]}. Lanza un error si no es una estación de este formato. */
export function cleanStation(o) {
  if (o?.fmt !== PISTES_FORMAT || !isId(o.id) || !isDay(o.date) || !Array.isArray(o.items)) throw new Error('v' + o?.fmt);
  return {id: o.id, name: str(o.name, 120), date: o.date, items: o.items.flatMap(x => {
    const [kind, name, how, packed, closed] = Array.isArray(x) ? x : [], line = KINDS.includes(kind) && unpackLine(packed);
    if (!line) return [];
    return [{kind, name: str(name, 120), line, ...closed ? {area: true} : {}, ...kind === 'lift' ? {lift: LIFTS.includes(how) ? how : ''} : {color: Object.hasOwn(PISTE_COLORS, how) ? how : ''}}];
  })};
}
/** Lista publicada → {date, list: [{id, name, c (país), lat, lon, bytes, kinds, also (otros nombres)}]}. Lanza un error si es de otro formato. */
export function cleanIndex(o) {
  if (o?.fmt !== PISTES_FORMAT || !isDay(o.date) || !Array.isArray(o.list)) throw new Error('v' + o?.fmt);
  return {date: o.date, list: o.list.flatMap(r => {
    const [id, name, c, lat, lon, bytes, kinds, also] = Array.isArray(r) ? r : [];
    if (!isId(id) || !str(name, 120) || !Number.isFinite(lat) || !Number.isFinite(lon) || !inWorld(lat, lon)) return [];
    return [{id, name: str(name, 120), c: /^[A-Z]{2}$/.test(c) ? c : '', lat, lon, bytes: +bytes || 0, kinds: KINDS.filter(k => str(kinds, 9).includes(k[0])), also: str(also, 300)}];
  })};
}
/** La lista publicada. Lanza un error sin conexión o si no llega. */
export const stationIndex = async () => cleanIndex(await parseGz(await getBytes(PISTES_INDEX, 'pistes')));

/** Distancia (km, en línea recta) a la que una estación cuenta como cerca de una parada, y cuántas salen como mucho. */
export const NEAR_KM = 30, NEAR_MAX = 8;
/** Estaciones de la lista cerca de esos puntos, de la más cercana a la más lejana. */
export const nearStations = (list, points) => list.map(s => ({s, km: Math.min(...points.map(p => haversine(p, s)))}))
  .filter(x => x.km <= NEAR_KM).sort((a, b) => a.km - b.km).slice(0, NEAR_MAX).map(x => x.s);
/** Estaciones por nombre, sin tildes ni mayúsculas, las que mejor encajan primero. */
export function findStations(list, q, max = 12) {
  const words = findWords(q);
  return list.map(s => ({s, n: findScore(words, s.name, s.also)})).filter(x => x.n).sort((a, b) => b.n - a.n || b.s.bytes - a.s.bytes).slice(0, max).map(x => x.s);
}

/* ---------- Estaciones guardadas en el móvil ---------- */
/** Clave en IndexedDB de la lista de guardadas: {id: {id, name, c, lat, lon, bytes, kinds, date}}; cada archivo, en «pistas:<id>». */
const SAVED = 'pistas:lista';
const fileKey = id => 'pistas:' + id;
const readSaved = async () => await store.get(SAVED) || {};
/** Estaciones guardadas ({} si no hay o no se puede leer: para guardar encima, readSaved). */
export const savedStations = () => readSaved().catch(() => ({}));
/** Baja y guarda una estación de la lista. Lanza un error si falla: lo que hubiera guardado se queda como estaba. */
export async function saveStation(s) {
  // sin IndexedDB llenarían el localStorage y no se podría guardar el viaje
  if (!await store.native()) throw new Error('IndexedDB'); // i18n: no
  const b = await getBytes(`${URL_BASE}${s.id}.json.gz`, 'pistes'), got = cleanStation(await parseGz(b));
  if (got.id !== s.id) throw new Error(s.id);
  await store.batch([[fileKey(s.id), b], [SAVED, {...await readSaved(), [s.id]: {...s, bytes: b.byteLength, date: got.date}}]]);
}
/** Borra del móvil una estación guardada. */
export async function dropStation(id) {
  const {[id]: gone, ...list} = await readSaved();
  if (gone) await store.batch([[fileKey(id), undefined], [SAVED, list]]);
}
/** Las estaciones guardadas, listas para dibujar. La que no se pueda leer no quita las demás. */
export async function loadStations() {
  const all = await Promise.all(Object.keys(await savedStations()).map(async id => {
    try { return cleanStation(await parseGz(await store.get(fileKey(id)))); } catch { return null; }
  }));
  return all.filter(Boolean);
}
