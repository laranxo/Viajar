// Sitios útiles desde los archivos por país y categoría que el workflow Sitios sube cada mes a Hugging Face
// (tools/sitios.mjs): el móvil baja solo los que pisa la ruta, así que no depende de los servidores públicos de Overpass
// ni les manda por dónde pasas. También se pueden guardar países enteros, para buscar en ellos sin cobertura.
// Los archivos llegan de fuera: se lee solo lo que la app entiende.
import * as store from './store.js';
import {net} from './net.js';
import {SITE_CATS, OPT_CATS, SITES_FORMAT} from './sites.js';

/** Dónde están los archivos: una carpeta por formato, para que una app sin actualizar siga con el suyo. */
export const SITES_URL = `https://huggingface.co/datasets/Laranxo/viajar-sitios/resolve/main/v${SITES_FORMAT}/`;
/** Lista de archivos, con las casillas de 1° en las que cada uno tiene algún sitio. */
export const SITES_INDEX = SITES_URL + 'index.json.gz';

/** ¿Está el punto en alguno de los rectángulos [sur, oeste, norte, este]? */
export const inBoxes = (p, boxes) => boxes.some(([s, w, n, e]) => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e);
/** ¿Toca el rectángulo alguna casilla de cells ({latitud: [desde, hasta, desde, hasta…]})? */
const touches = ([s, w, n, e], cells) => {
  for (let la = Math.floor(s); la <= Math.floor(n); la++) {
    const row = cells[la] || [];
    for (let i = 0; i < row.length; i += 2) if (row[i] <= Math.floor(e) && row[i + 1] >= Math.floor(w)) return true;
  }
  return false;
};
/** Grupos de archivos de los sitios de la ruta: el de las categorías de siempre y el de cada opcional elegida. */
const siteGroups = cats => ['base', ...OPT_CATS.filter(k => cats.includes(k))];
/** Natural Earth separa el Sáhara Occidental (EH); en la app sus lugares son de Marruecos. */
const OWNER = {EH: 'MA'};
const ownerOf = f => OWNER[f.f.slice(0, 2)] || f.f.slice(0, 2);
/** Archivos de una lista ({files: {grupo: [{f, b, cells}]}}) de esos grupos que cumplen ok: [{path, group, c (país), bytes, cells}]. */
const filesOf = (index, groups, ok = () => true) => groups.flatMap(g => (index.files[g] || []).filter(f => /^[A-Z]{2}(-\d+)?$/.test(f.f))
  .map(f => ({path: `${g}/${f.f}.json.gz`, group: g, c: ownerOf(f), bytes: +f.b || 0, cells: f.cells}))).filter(ok);
/** Archivos que hacen falta para esos rectángulos. [{path, group, c, bytes, cells}] */
export const pickFiles = (index, boxes, groups) => filesOf(index, groups, f => boxes.some(b => touches(b, f.cells)));
/** Archivos de un país: de esos grupos o, sin ellos, de todos. */
const countryFiles = (index, c, groups = Object.keys(index.files).filter(g => /^[a-z]+$/.test(g))) => filesOf(index, groups, f => f.c === c);
const sumOf = files => files.reduce((n, f) => n + f.bytes, 0);

const str = (v, n) => typeof v === 'string' && v ? v.slice(0, n) : undefined;
const num = v => Number.isFinite(v) ? v : undefined;
/** Sitios de un archivo con solo los campos que usa la app y de su tipo; sin los que no tienen id, categoría o posición. */
export function cleanSites(items) {
  return (Array.isArray(items) ? items : []).flatMap(s => {
    if (!/^OSM_(node|way|relation)_\d+$/.test(s?.id) || !Object.hasOwn(SITE_CATS, s.cat) || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) return [];
    const o = {id: s.id, cat: s.cat, svc: (Array.isArray(s.svc) ? s.svc : []).filter(k => Object.hasOwn(SITE_CATS, k)), name: str(s.name, 200), lat: s.lat, lon: s.lon,
      kind: str(s.kind, 40), fee: str(s.fee, 3), charge: str(s.charge, 200), open: str(s.open, 300), phone: str(s.phone, 100),
      maxh: num(s.maxh), maxl: num(s.maxl), ele: num(s.ele), motorhome: str(s.motorhome, 40), hgv: str(s.hgv, 40), potable: str(s.potable, 3),
      chk: str(s.chk, 7), ed: str(s.ed, 7), pub: s.pub ? 1 : undefined, op: str(s.op, 200), res: str(s.res, 20), web: str(s.web, 500)};
    return [Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))];
  });
}

/** Elementos de OpenStreetMap (gasolineras, talleres) como los da Overpass, sin los que no tienen id o posición. */
export function cleanRaw(items) {
  return (Array.isArray(items) ? items : []).flatMap(e => ['node', 'way', 'relation'].includes(e?.type) && Number.isSafeInteger(e.id) && Number.isFinite(e.lat) && Number.isFinite(e.lon)
    ? [{type: e.type, id: e.id, lat: e.lat, lon: e.lon, tags: Object.fromEntries(Object.entries(e.tags || {}).flatMap(([k, v]) => str(v, 300) ? [[k, str(v, 300)]] : []))}] : []);
}

/** JSON de unos bytes comprimidos con gzip (o sin comprimir, si el servidor ya los abrió). */
async function parseGz(b) {
  const head = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(b));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); // i18n: no
}
/** Bytes de una dirección. Lanza un error si no se puede. */
async function getBytes(url, key) {
  // «no-cache»: si no ha cambiado, el navegador usa su copia; si ha cambiado, no mezcla un archivo viejo con la lista nueva
  const r = await net(key, url, {cache: 'no-cache'}); // i18n: no
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.arrayBuffer();
}
const dateOk = d => /^\d{4}-\d\d-\d\d$/.test(d);
/** Lista de archivos publicados. Lanza un error si no llega o es de otro formato. */
async function getIndex(key) {
  const index = await parseGz(await getBytes(SITES_INDEX, key));
  if (index.fmt !== SITES_FORMAT || !index.files?.base?.length || !dateOk(index.date)) throw new Error('v' + index.fmt);
  return index;
}
/** Contenido de un archivo publicado con la fecha date. Lanza un error si es de otra: los trozos de un país pueden no ser los de la lista. */
async function getItems(bytes, path, date) {
  const o = await parseGz(bytes);
  if (!Array.isArray(o.items) || o.date !== date) throw new Error(path);
  return o.items;
}

/* ---------- Países enteros guardados en el móvil ---------- */
/** Clave en IndexedDB de la lista de países guardados: {país: {date, fmt, bytes, files: [{path, group, c, bytes, cells}]}}. */
const SAVED = 'pois:lista';
/** Casillas de cada país ([{c, cells}], de la lista publicada): sin conexión dicen por qué países pasa la ruta. */
const COVER = 'pois:casillas';
const fileKey = path => 'pois:' + path;
const readSaved = async () => await store.get(SAVED) || {};
/** Países guardados enteros: {país: {date, fmt, bytes, files}} ({} si no hay o no se puede leer: para guardar encima, readSaved). */
export const savedCountries = () => readSaved().catch(() => ({}));
/** Lo publicado: {date, sizes: {país: bytes}} de los países enteros, o null sin conexión. */
export async function publishedCountries() {
  const index = await getIndex('sites').catch(() => null), sizes = {};
  for (const f of index ? filesOf(index, Object.keys(index.files)) : []) sizes[f.c] = (sizes[f.c] || 0) + f.bytes;
  return index && {date: index.date, sizes};
}
/**
 * Guarda enteros esos países, con todas las categorías, gasolineras y talleres. ask(bytes): si devuelve false, no baja nada.
 * onStep(i, n): por qué archivo va. Devuelve los países guardados, {stop: true} o lanza un error: el que falla se queda como estaba.
 */
export async function saveCountries(countries, {ask = () => true, onStep = () => {}} = {}) {
  // sin IndexedDB llenarían el localStorage y no se podría guardar el viaje
  if (!await store.native()) throw new Error('IndexedDB'); // i18n: no
  const index = await getIndex('sites');
  const todo = countries.map(c => [c, countryFiles(index, c)]).filter(([, fs]) => fs.length);
  const total = todo.reduce((n, [, fs]) => n + fs.length, 0), done = [];
  if (!ask(sumOf(todo.flatMap(([, fs]) => fs)))) return {stop: true};
  const cover = filesOf(index, ['base']).map(({c, cells}) => ({c, cells}));
  let i = 0;
  for (const [c, files] of todo) {
    const ops = [];
    for (const f of files) {
      onStep(++i, total);
      const b = await getBytes(SITES_URL + f.path, 'sites');
      await getItems(b, f.path, index.date);
      ops.push([fileKey(f.path), b]);
    }
    // archivos y lista en una sola transacción: un país está entero o no está
    const list = await readSaved(), old = (list[c]?.files || []).map(f => f.path).filter(p => !files.some(f => f.path === p));
    list[c] = {date: index.date, fmt: SITES_FORMAT, bytes: sumOf(files), files};
    await store.batch([...ops, ...old.map(p => [fileKey(p), undefined]), [SAVED, list], [COVER, cover]]);
    done.push(c);
  }
  return done;
}
/** Borra del móvil un país guardado. */
export async function dropCountry(c) {
  const {[c]: gone, ...list} = await readSaved();
  if (gone) await store.batch([...gone.files.map(f => [fileKey(f.path), undefined]), [SAVED, list]]);
}

/** Países guardados que esta versión sabe leer. */
const readable = async () => Object.fromEntries(Object.entries(await savedCountries()).filter(([, s]) => s.fmt === SITES_FORMAT));
/** Puntos de una línea ([{lat, lon}]), con otros intermedios para que ningún salto pase de un cuarto de grado. */
const dense = line => line.flatMap((p, i) => {
  const q = line[i + 1], n = q ? Math.ceil(Math.max(Math.abs(q.lat - p.lat), Math.abs(q.lon - p.lon)) * 4) || 1 : 1;
  return Array.from({length: n}, (_, k) => k ? {lat: p.lat + (q.lat - p.lat) * k / n, lon: p.lon + (q.lon - p.lon) * k / n} : p);
});
/**
 * ¿Bastan los países guardados (saved)? Tienen que estar los de need y los que cruzan las líneas de lines, aunque no haya
 * parada en ellos. En una casilla con varios países (una frontera) basta con uno: no se sabe en cuál de ellos está la línea.
 */
async function enough(saved, need, lines) {
  if (!need.length || !need.every(c => saved[c])) return false;
  const cover = await store.get(COVER).catch(() => null) || [], cells = new Map();
  for (const p of lines.flatMap(dense)) cells.set(Math.floor(p.lat) + ',' + Math.floor(p.lon), [p.lat, p.lon, p.lat, p.lon]);
  return [...cells.values()].every(b => { const here = cover.filter(f => touches(b, f.cells)); return !here.length || here.some(f => saved[f.c]); });
}

/**
 * Lo que interesa (pickItems(items)) de los archivos que elige pick(index): los publicados, sin volver a bajar los guardados
 * que sean de la misma fecha. Si no hay red, algo falla o ask dice que no, los guardados, si bastan (enough, con need y
 * lines). ask(bytes) y onStep(i, n), como en saveCountries. Devuelve {date (de los datos), items, saved: true si no son los
 * publicados ahora} o {stop: true}; lanza un error si falta algún archivo: a medias no vale, porque faltaría un país.
 */
async function readFiles(pick, pickItems, {key, need = [], lines = [], ask = () => true, onStep = () => {}}) {
  const saved = await readable(), have = Object.values(saved).flatMap(s => s.files.map(f => ({...f, date: s.date})));
  /** Lee esos archivos de uno en uno: cada uno ocupa varios MB en memoria hasta quedarse con lo que interesa. */
  const read = async files => {
    const items = [];
    for (const [i, f] of files.entries()) {
      onStep(i + 1, files.length);
      const b = f.local && await store.get(fileKey(f.path)).catch(() => null);
      for (const x of pickItems(await getItems(b || await getBytes(SITES_URL + f.path, key), f.path, f.date))) items.push(x);
    }
    return items;
  };
  const published = async () => {
    const index = await getIndex(key);
    const files = pick(index).map(f => ({...f, date: index.date, local: have.some(x => x.path === f.path && x.date === index.date)}));
    if (!ask(sumOf(files.filter(f => !f.local)))) return {stop: true};
    return {date: index.date, items: await read(files)};
  };
  const got = await published().catch(error => ({error}));
  if (got.items) return got;
  if (await enough(saved, need, lines)) {
    const groups = {};
    for (const f of have) (groups[f.group] ||= []).push({f: f.path.split('/')[1].replace('.json.gz', ''), b: f.bytes, cells: f.cells});
    const files = pick({files: groups}).map(f => ({...f, local: true, date: have.find(x => x.path === f.path).date}));
    // la fecha más antigua: la que hay que decir si los países se guardaron en meses distintos
    return {date: files.map(f => f.date).sort()[0] || need.map(c => saved[c].date).sort()[0], items: await read(files), saved: true};
  }
  if (got.error) throw got.error;
  return got;
}

/**
 * Sitios de los archivos que caen en los rectángulos de la ruta, con las categorías opcionales elegidas. opts: need (los
 * países de la ruta), lines (sus líneas), ask y onStep. Devuelve {date, items}, {stop: true} o un error (readFiles).
 */
export async function sitesFromFiles(boxes, cats, opts = {}) {
  const r = await readFiles(I => pickFiles(I, boxes, siteGroups(cats)), items => cleanSites(items.filter(p => inBoxes(p, boxes))), {key: 'sites', ...opts});
  return r.items ? {...r, items: [...new Map(r.items.map(s => [s.id, s])).values()]} : r; // el mismo sitio puede estar en dos categorías
}
/** Gasolineras del rectángulo, como las da Overpass: {date, items}, {stop: true} o un error (readFiles). */
export const fuelFromFiles = (box, opts = {}) =>
  readFiles(I => pickFiles(I, [box], ['gasolineras']), items => cleanRaw(items.filter(p => inBoxes(p, [box]))), {key: 'fuel', ...opts});
/** Archivo de talleres y tiendas de cada tipo de vehículo (shopKind). */
export const SHOP_FILES = {camion: 'motor', coche: 'motor', moto: 'moto', bici: 'bici', pie: 'pie'};
/** Talleres y tiendas de un país para un tipo de vehículo que cumplen keep(tags): {date, items}, {stop: true} o un error (readFiles). */
export const shopsFromFiles = (country, kind, keep, opts = {}) => readFiles(I => {
  if (!countryFiles(I, country).length) throw new Error(country); // no se publica: que se pregunte a Overpass
  return countryFiles(I, country, [SHOP_FILES[kind]]);
}, items => cleanRaw(items).filter(e => keep(e.tags)), {key: 'shops', need: [country], ...opts});
