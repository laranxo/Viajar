// Sitios útiles desde los archivos por país y categoría que el workflow Sitios sube cada mes a Hugging Face
// (tools/sitios.mjs): el móvil baja solo los que pisa la ruta, así que no depende de los servidores públicos de Overpass
// ni les manda por dónde pasas. También se pueden guardar países enteros, para buscar en ellos sin cobertura.
// Los archivos llegan de fuera: se lee solo lo que la app entiende.
import * as store from './store.js';
import {net} from './net.js';
import {SITE_CATS, OPT_CATS, SITES_FORMAT, densify} from './sites.js';
import {isDay} from './util.js';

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
/**
 * Grupo de los límites y vados (tools/sitios.mjs), aparte en la lista (index.limites): las versiones que no lo conocen no lo
 * ven. No va con los países guardados enteros: para saber por qué vías pasa la ruta hace falta conexión.
 */
const LIMITS = 'limites';
/** Archivos de la lista publicada ({files: {grupo: [{f, b, cells}]}, limites: [{f, b, cells}]}) en una sola lista: [{path, group, c (país), bytes, cells}]. */
const filesOf = index => Object.entries({...index.files, [LIMITS]: index[LIMITS] || []}).filter(([g]) => /^[a-z]+$/.test(g)).flatMap(([group, fs]) => fs.filter(f => /^[A-Z]{2}(-\d+)?$/.test(f.f))
  .map(f => ({path: `${group}/${f.f}.json.gz`, group, c: ownerOf(f), bytes: +f.b || 0, cells: f.cells})));
/** Los que se guardan con un país entero. */
const wholeOf = index => filesOf(index).filter(f => f.group !== LIMITS);
/** Los de esos grupos que hacen falta para esos rectángulos. */
export const pickFiles = (files, boxes, groups) => files.filter(f => groups.includes(f.group) && boxes.some(b => touches(b, f.cells)));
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

const TYPES = ['node', 'way', 'relation']; // i18n: no
const isRaw = e => TYPES.includes(e?.type) && Number.isSafeInteger(e.id) && Number.isFinite(e.lat) && Number.isFinite(e.lon);
/** Etiquetas de OpenStreetMap que son texto, recortadas. */
const cleanTags = tags => Object.fromEntries(Object.entries(tags || {}).map(([k, v]) => [k, str(v, 300)]).filter(([, v]) => v));
/** Elementos de OpenStreetMap (gasolineras, talleres) como los da Overpass, sin los que no tienen id o posición. */
export const cleanRaw = items => (Array.isArray(items) ? items : []).filter(isRaw).map(e => ({type: e.type, id: e.id, lat: e.lat, lon: e.lon, tags: cleanTags(e.tags)}));

/**
 * Vías con límites y vados de un archivo (limitItem de tools/sitios.mjs) que pasan por los nodos route (Set), como los da
 * Overpass con «out geom», pero solo con la posición de las dos puntas (la de en medio, por la ruta: where en parseLimits).
 */
export function cleanLimits(items, route) {
  return (Array.isArray(items) ? items : []).flatMap(x => {
    if (!Number.isSafeInteger(x?.id) || !Number.isFinite(x.lat) || !Number.isFinite(x.lon)) return [];
    if (!x.n) return route.has(x.id) ? [{type: 'node', id: x.id, lat: x.lat, lon: x.lon, tags: cleanTags(x.t)}] : [];
    if (!Array.isArray(x.n) || !Array.isArray(x.e) || !x.e.every(Number.isFinite)) return [];
    let id = 0, last = false, on = false;
    const nodes = x.n.map(d => { id += d; const here = route.has(id); on ||= here && last; last = here; return id; });
    if (!on) return []; // hacen falta dos nodos seguidos: las que solo se cruzan no cuentan
    const end = nodes.length - 1, geometry = nodes.map((_, k) => k === 0 ? {lat: x.lat, lon: x.lon} : k === end ? {lat: x.e[0], lon: x.e[1]} : null);
    return [{type: 'way', id: x.id, tags: cleanTags(x.t), nodes, geometry}];
  });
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
/** Lista de archivos publicados. Lanza un error si no llega o es de otro formato. */
async function getIndex(key) {
  const index = await parseGz(await getBytes(SITES_INDEX, key));
  if (index.fmt !== SITES_FORMAT || !index.files?.base?.length || !isDay(index.date)) throw new Error('v' + index.fmt);
  return index;
}
/** La lista, de cache (Map) si ya se bajó. */
async function cachedIndex(key, cache) {
  if (!cache.has(SITES_INDEX)) cache.set(SITES_INDEX, await getIndex(key));
  return cache.get(SITES_INDEX);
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
/** ¿Falta guardar el país c, o hay publicada una copia más nueva (P, de publishedCountries) o de otro formato que la guardada? */
export const needsSave = (P, saved, c) => !!P?.sizes[c] && !(saved[c]?.date >= P.date && saved[c].fmt === SITES_FORMAT);
/** Lo publicado: {date, sizes: {país: bytes}} de los países enteros, o null sin conexión. */
export async function publishedCountries() {
  const index = await getIndex('sites').catch(() => null), sizes = {};
  for (const f of index ? wholeOf(index) : []) sizes[f.c] = (sizes[f.c] || 0) + f.bytes;
  return index && {date: index.date, sizes};
}
/**
 * Guarda enteros esos países, con todas las categorías, gasolineras y talleres. ask(bytes): si devuelve false, no baja nada.
 * onStep(i, n): por qué archivo va. Devuelve los países guardados, {stop: true} o lanza un error: el que falla se queda como estaba.
 */
export async function saveCountries(countries, {ask = () => true, onStep = () => {}} = {}) {
  // sin IndexedDB llenarían el localStorage y no se podría guardar el viaje
  if (!await store.native()) throw new Error('IndexedDB'); // i18n: no
  const index = await getIndex('sites'), all = wholeOf(index);
  const todo = countries.map(c => [c, all.filter(f => f.c === c)]).filter(([, fs]) => fs.length);
  const total = todo.reduce((n, [, fs]) => n + fs.length, 0), done = [];
  if (!ask(sumOf(todo.flatMap(([, fs]) => fs)))) return {stop: true};
  const cover = all.filter(f => f.group === 'base').map(({c, cells}) => ({c, cells}));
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
/**
 * ¿Bastan los países guardados (saved)? Tienen que estar los de need y los que cruzan las líneas de lines, aunque no haya
 * parada en ellos. En una casilla con varios países (una frontera) basta con uno: no se sabe en cuál de ellos está la línea.
 */
async function enough(saved, need, lines) {
  if (!need.length || !need.every(c => saved[c])) return false;
  const cover = await store.get(COVER).catch(() => null) || [], cells = new Map();
  for (const p of lines.flatMap(l => densify(l, 25))) cells.set(Math.floor(p.lat) + ',' + Math.floor(p.lon), [p.lat, p.lon, p.lat, p.lon]);
  return [...cells.values()].every(b => { const here = cover.filter(f => touches(b, f.cells)); return !here.length || here.some(f => saved[f.c]); });
}

/**
 * Lo que interesa (pickItems(items)) de los archivos que elige pick(lista de archivos): los publicados, sin volver a bajar los guardados
 * que sean de la misma fecha. Si no hay red, algo falla o ask dice que no, los guardados, si bastan (enough, con need y
 * lines). ask(bytes) y onStep(i, n), como en saveCountries. Devuelve {date (de los datos), items, saved: true si no son los
 * publicados ahora} o {stop: true}. Lanza un error si falta algún archivo: a medias no vale, porque faltaría un país.
 * cache (Map), para varias lecturas seguidas: lo bajado (comprimido) no se vuelve a bajar.
 */
async function readFiles(pick, pickItems, {key, need = [], lines = [], ask = () => true, onStep = () => {}, cache = new Map()}) {
  const saved = await readable(), have = Object.values(saved).flatMap(s => s.files.map(f => ({...f, date: s.date})));
  /** Bytes de un archivo publicado, de cache si ya se bajó. */
  const fetched = async path => { if (!cache.has(path)) cache.set(path, await getBytes(SITES_URL + path, key)); return cache.get(path); };
  /** Lee esos archivos de uno en uno: cada uno ocupa varios MB en memoria hasta quedarse con lo que interesa. */
  const read = async files => {
    const items = [];
    for (const [i, f] of files.entries()) {
      onStep(i + 1, files.length);
      const b = f.local && await store.get(fileKey(f.path)).catch(() => null);
      for (const x of pickItems(await getItems(b || await fetched(f.path), f.path, f.date))) items.push(x);
    }
    return items;
  };
  const published = async () => {
    const index = await cachedIndex(key, cache);
    const files = pick(filesOf(index)).map(f => ({...f, date: index.date, local: have.some(x => x.path === f.path && x.date === index.date)}));
    if (!ask(sumOf(files.filter(f => !f.local && !cache.has(f.path))))) return {stop: true};
    return {date: index.date, items: await read(files)};
  };
  const got = await published().catch(error => ({error}));
  if (got.items) return got;
  if (await enough(saved, need, lines)) {
    const files = pick(have).map(f => ({...f, local: true}));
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
  const r = await readFiles(all => pickFiles(all, boxes, siteGroups(cats)), items => cleanSites(items.filter(p => inBoxes(p, boxes))), {key: 'sites', ...opts});
  return r.items ? {...r, items: [...new Map(r.items.map(s => [s.id, s])).values()]} : r; // el mismo sitio puede estar en dos categorías
}
/** Gasolineras del rectángulo, como las da Overpass: {date, items}, {stop: true} o un error (readFiles). */
export const fuelFromFiles = (box, opts = {}) =>
  readFiles(all => pickFiles(all, [box], ['gasolineras']), items => cleanRaw(items.filter(p => inBoxes(p, [box]))), {key: 'fuel', ...opts});
/** Archivo de talleres y tiendas de cada tipo de vehículo (shopKind). */
const SHOP_FILES = {camion: 'motor', coche: 'motor', moto: 'moto', bici: 'bici', pie: 'pie'};
/** Talleres y tiendas de un país para un tipo de vehículo que cumplen keep(tags): {date, items}, {stop: true} o un error (readFiles). */
export const shopsFromFiles = (country, kind, keep, opts = {}) => readFiles(all => {
  const mine = all.filter(f => f.c === country);
  if (!mine.length) throw new Error(country); // no se publica: que se pregunte a Overpass
  return mine.filter(f => f.group === SHOP_FILES[kind]);
}, items => cleanRaw(items.filter(e => keep(e?.tags || {}))), {key: 'shops', need: [country], ...opts});
/**
 * Límites, vados y vías prohibidas de la ruta: route, los nodos de OpenStreetMap por los que pasa (Set), y boxes, los
 * rectángulos por los que buscar. {date, items (como los da Overpass)}, {stop: true} o un error (readFiles).
 */
export const limitsFromFiles = (boxes, route, opts = {}) => readFiles(all => {
  if (!all.some(f => f.group === LIMITS)) throw new Error(LIMITS); // no se publican: no es que no haya límites
  return pickFiles(all, boxes, [LIMITS]);
}, items => cleanLimits(items, route), {key: 'limits', ...opts});
/** ¿Están publicados los límites? Se mira antes de pedir por dónde va cada tramo; la lista queda en cache (Map). */
export const hasLimits = cache => cachedIndex('limits', cache).then(index => filesOf(index).some(f => f.group === LIMITS), () => false);
