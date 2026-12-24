// Sitios útiles desde los archivos por país y categoría que el workflow Sitios sube cada mes a Hugging Face
// (tools/sitios.mjs): el móvil baja solo los que pisa la ruta, así que no depende de los servidores públicos de Overpass
// ni les manda por dónde pasas. Los archivos llegan de fuera: se lee solo lo que la app entiende.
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
/** Archivos que hacen falta para esos rectángulos: el de las categorías de siempre y el de cada opcional elegida. [{path, bytes}] */
export function pickFiles(index, boxes, cats = []) {
  return ['base', ...OPT_CATS.filter(k => cats.includes(k))].flatMap(g => (index.files[g] || [])
    .filter(f => /^[A-Z]{2}(-\d+)?$/.test(f.f) && boxes.some(b => touches(b, f.cells))).map(f => ({path: `${g}/${f.f}.json.gz`, bytes: +f.b || 0})));
}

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

/** Lee un JSON comprimido con gzip (o sin comprimir, si el servidor ya lo abrió). Lanza un error si no se puede. */
async function readGz(url) {
  // «no-cache»: si no ha cambiado, el navegador usa su copia; si ha cambiado, no mezcla un archivo viejo con la lista nueva
  const r = await net('sites', url, {cache: 'no-cache'}); // i18n: no
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = await r.arrayBuffer(), head = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(b));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); // i18n: no
}

/**
 * Sitios de los archivos que caen en los rectángulos de la ruta, con las categorías opcionales elegidas.
 * ask(bytes): si devuelve false, no baja nada; onStep(i, n): por qué archivo va. Devuelve {date (de los datos), items} o
 * {stop: true}. Lanza un error si falta el índice o algún archivo: a medias no vale, porque faltaría un país.
 */
export async function sitesFromFiles(boxes, cats, {ask = () => true, onStep = () => {}} = {}) {
  const index = await readGz(SITES_INDEX);
  if (index.fmt !== SITES_FORMAT || !index.files?.base?.length) throw new Error('v' + index.fmt);
  const files = pickFiles(index, boxes, cats), found = new Map();
  if (!ask(files.reduce((n, f) => n + f.bytes, 0))) return {stop: true};
  // de uno en uno: cada archivo ocupa varios MB en memoria hasta quedarse con lo de la ruta
  for (const [i, f] of files.entries()) {
    onStep(i + 1, files.length);
    const {date, items} = await readGz(SITES_URL + f.path);
    // si se publican otros a mitad, los trozos de un país pueden no ser los de la lista
    if (!Array.isArray(items) || date !== index.date) throw new Error(f.path);
    for (const s of cleanSites(items.filter(p => inBoxes(p, boxes)))) found.set(s.id, s);
  }
  return {date: /^\d{4}-\d\d-\d\d$/.test(index.date) ? index.date : '', items: [...found.values()]};
}
