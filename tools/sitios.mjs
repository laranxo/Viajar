// Archivos de sitios útiles por país y categoría a partir de OpenStreetMap (los pasos, en tools/sitios.sh). Usa las
// mismas categorías y la misma lectura que la app (js/sites.js): lo que baja el móvil es igual que lo que daría Overpass.
// Lee OPL, el formato de texto de osmium: un objeto por línea (https://osmcode.org/opl-file-format/).
//   node tools/sitios.mjs filtros            → filtros de «osmium tags-filter», uno por línea
//   node tools/sitios.mjs miembros < r.opl   → vías que forman las relaciones, para «osmium getid»
//   node tools/sitios.mjs nodos < wr.opl     → nodos de las vías y de las relaciones
//   node tools/sitios.mjs crear paises.geojson CARPETA FECHA < todo.opl
//   node tools/sitios.mjs comprobar CARPETA  → falla si falta alguna categoría o país
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {gunzipSync, gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {FILE_TAGS, LIMITS, groupsIn, inFiles, isFord, limitTags} from '../js/limits.js';
import {SITE_CATS, OPT_CATS, SITES_FORMAT, SITES_SOURCE, downloadCats, parseOsmSites} from '../js/sites.js';

/** Sitios por archivo como mucho: un país con más se parte en trozos de oeste a este (el móvil lo abre entero en memoria). */
export const MAX_ITEMS = 40000;
/** Grupo de las categorías que se descargan siempre, juntas en un archivo; cada opcional va en el suyo. */
const BASE = 'base', BASE_CATS = downloadCats();
/**
 * Grupos que no son sitios de la ruta (gasolineras; talleres, tiendas y concesionarios de cada tipo de vehículo): se guardan
 * como los da Overpass, con las etiquetas de KEEP, y la app los lee con las mismas funciones (js/osmnet.js).
 */
export const RAW = {
  gasolineras: {amenity: ['fuel']},
  motor: {shop: ['car_repair', 'car_parts', 'car', 'tyres', 'truck_repair', 'truck', 'caravan', 'trailer']},
  moto: {shop: ['motorcycle_repair', 'motorcycle']},
  bici: {shop: ['bicycle'], 'service:bicycle:repair': ['yes']},
  pie: {shop: ['outdoor', 'shoe_repair']}
};
const KEEP = ['amenity', 'shop', 'fuel:diesel', 'service:bicycle:repair', 'name', 'brand', 'operator', 'addr:city', 'addr:street', 'addr:housenumber',
  'phone', 'contact:phone', 'opening_hours'];
/** Países de Natural Earth sin código ISO propio que cuentan como otro. */
const ALIAS = {CYN: 'CY', CNM: 'CY', ESB: 'CY', WSB: 'CY', SOL: 'SO'};
/** Lo que no cae en ningún país (islotes, mar): se publica igual, porque la app busca por casillas y no por país. */
const NOWHERE = 'ZZ';

/** Filtros de «osmium tags-filter» con todas las etiquetas de los archivos. */
export function filters() {
  const by = new Map();
  const raw = Object.values(RAW).flatMap(o => Object.entries(o).flatMap(([k, vs]) => vs.map(v => [k, v])));
  for (const [k, v] of [...downloadCats(OPT_CATS).flatMap(c => SITE_CATS[c].tags), ...raw]) by.set(k, (by.get(k) || new Set()).add(v));
  return [...[...by].map(([k, vs]) => `nwr/${k}=${[...vs].join(',')}`),
    ...Object.entries(FILE_TAGS).map(([k, vs]) => `${k === 'ford' ? 'nw' : 'w'}/${k}${vs.length ? '=' + vs.join(',') : ''}`)];
}

const unesc = s => s.replace(/%([0-9a-f]+)%/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
const TYPES = {n: 'node', w: 'way', r: 'relation'};
/** Línea OPL → {type, id, tags, timestamp, lon, lat, nodes: [{id, lon, lat}], members: ['w1', 'n2']}. */
export function parseOpl(line) {
  const [head, ...fields] = line.split(' '), e = {type: TYPES[head[0]], id: +head.slice(1), tags: {}};
  for (const f of fields) {
    const v = f.slice(1);
    if (!v) continue;
    if (f[0] === 'T') e.tags = Object.fromEntries(v.split(',').map(kv => kv.split('=').map(unesc)));
    else if (f[0] === 't') e.timestamp = v;
    else if (f[0] === 'x') e.lon = +v;
    else if (f[0] === 'y') e.lat = +v;
    else if (f[0] === 'N') e.nodes = v.split(',').map(n => { const m = /^n(\d+)(?:x([-\d.]*)y([-\d.]*))?$/.exec(n); return {id: +m[1], ...(m[2] ? {lon: +m[2], lat: +m[3]} : {})}; });
    else if (f[0] === 'M') e.members = v.split(',').map(m => m.split('@')[0]);
  }
  return e;
}

/** Rectángulo [oeste, sur, este, norte] que cubre otros rectángulos, o null si no hay ninguno. */
const cover = bs => bs.length ? bs.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]) : null;
/** Convierte elementos de OPL (nodos, luego vías, luego relaciones) en los de Overpass con «out center»: {center} es el del rectángulo. */
export function centers() {
  const boxes = new Map();
  return e => {
    if (e.type === 'node') { boxes.set('n' + e.id, [e.lon, e.lat, e.lon, e.lat]); return e; }
    const b = cover(e.type === 'way' ? (e.nodes || []).filter(n => n.lon != null).map(n => [n.lon, n.lat, n.lon, n.lat])
      : (e.members || []).map(m => boxes.get(m)).filter(Boolean));
    if (b && e.type === 'way') boxes.set('w' + e.id, b);
    return b ? {...e, center: {lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2}} : e;
  };
}

/** Alto (grados) de las franjas en que se reparten los bordes de los países: cada punto solo mira los de la suya. */
const BAND = 0.25;
/** Buscador de país: (lon, lat) → código ISO de dos letras, según los límites de Natural Earth (GeoJSON). */
export function countryFinder(geo) {
  const list = geo.features.map(f => {
    const p = f.properties, code = /^[A-Z]{2}$/.test(p.ISO_A2_EH) ? p.ISO_A2_EH : ALIAS[p.ADM0_A3] || NOWHERE, bands = new Map();
    const rings = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat();
    let w = 180, e = -180;
    for (const r of rings) for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1], [bx, by] = r[i];
      w = Math.min(w, bx); e = Math.max(e, bx);
      for (let k = Math.floor(Math.min(ay, by) / BAND); k <= Math.floor(Math.max(ay, by) / BAND); k++) {
        if (!bands.has(k)) bands.set(k, []);
        bands.get(k).push([ax, ay, bx, by]);
      }
    }
    return {code, w, e, bands};
  });
  const inside = (c, x, y) => {
    if (x < c.w || x > c.e) return false;
    let odd = false;
    for (const [ax, ay, bx, by] of c.bands.get(Math.floor(y / BAND)) || []) if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd;
    return odd;
  };
  let last = list[0]; // los sitios vienen a rachas del mismo país
  const at = (x, y) => { if (!inside(last, x, y)) { const c = list.find(z => inside(z, x, y)); if (!c) return ''; last = c; } return last.code; };
  return (x, y) => {
    const c = at(x, y);
    if (c) return c;
    // puertos, playas y diques quedan fuera de una costa simplificada: el país más cercano, hasta medio grado
    for (const d of [0.02, 0.05, 0.1, 0.2, 0.5]) for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = at(x + i * d, y + j * d);
      if (n) return n;
    }
    return NOWHERE;
  };
}

/** Archivos en los que va un elemento con esas etiquetas: «base» y el de cada opcional que cumpla (una gasolinera con GLP y AdBlue, en los dos). */
export function groupsOf(tags) {
  const is = k => SITE_CATS[k].tags.some(([a, b]) => tags[a] === b);
  return [...(BASE_CATS.some(is) ? [BASE] : []), ...OPT_CATS.filter(is)];
}

/** Grupos de RAW en los que va un elemento con esas etiquetas. */
export const rawGroupsOf = tags => Object.keys(RAW).filter(g => Object.entries(RAW[g]).some(([k, vs]) => vs.includes(tags[k])));
/** Elemento como los de Overpass, con solo lo que lee la app, o null si no tiene posición. */
export function rawItem(e) {
  const {lat, lon} = e.center || e;
  return lat == null ? null : {type: e.type, id: e.id, lat: +lat.toFixed(5), lon: +lon.toFixed(5), tags: Object.fromEntries(KEEP.filter(k => e.tags[k]).map(k => [k, e.tags[k]]))};
}

/** ¿Es una vía con alguna restricción o un vado en un nodo? */
export const isLimit = e => e.type === 'node' ? isFord(e.tags) : e.type === 'way' && inFiles(e.tags);
/**
 * Límite de una vía o vado de un nodo, sin lo que sobra (son millones): {id, lat, lon, t (etiquetas)} y, en las vías, n (sus
 * nodos: el primero y, de los demás, la diferencia con el anterior) y e (la otra punta: [lat, lon]). La app sabe por n si
 * la ruta va por ella. null si no tiene posición.
 */
export function limitItem(e) {
  const t = limitTags(e.tags), r = x => +x.toFixed(5);
  if (e.type === 'node') return e.lat == null ? null : {id: e.id, lat: r(e.lat), lon: r(e.lon), t};
  const a = e.nodes?.[0], b = e.nodes?.at(-1);
  if (a?.lat == null || b.lat == null || e.nodes.length < 2) return null;
  return {id: e.id, lat: r(a.lat), lon: r(a.lon), t, n: e.nodes.map((x, i) => i ? x.id - e.nodes[i - 1].id : x.id), e: [r(b.lat), r(b.lon)]};
}
/** Nodos de los que hace falta la posición: de los sitios y de las vías que forman una relación (member), todos; de una vía que solo es un límite, las dos puntas. */
export function neededNodes(e, member = false) {
  if (e.type === 'way' && !member && !groupsOf(e.tags).length && !rawGroupsOf(e.tags).length) return isLimit(e) ? ['n' + e.nodes[0].id, 'n' + e.nodes.at(-1).id] : [];
  return [...(e.nodes || []).map(n => 'n' + n.id), ...(e.members || []).filter(m => m[0] === 'n')];
}

const cellOf = s => [Math.floor(s.lat), Math.floor(s.lon)];
/** Casillas de un sitio o, en una vía con límites, las del rectángulo de sus dos puntas. */
function cellsOf(s) {
  const [la, lo] = cellOf(s);
  if (!s.e) return [[la, lo]];
  const [lb, lp] = cellOf({lat: s.e[0], lon: s.e[1]}), [a, b] = [Math.min(la, lb), Math.max(la, lb)], [w, e] = [Math.min(lo, lp), Math.max(lo, lp)], out = [];
  if (e - w > 180) return [[la, lo], [lb, lp]]; // cruza el meridiano 180
  for (let y = a; y <= b; y++) for (let x = w; x <= e; x++) out.push([y, x]);
  return out;
}
/** Casillas de 1° con algún sitio: {latitud: [desde, hasta, desde, hasta…]} (longitudes seguidas, los dos extremos incluidos). */
export function packCells(items) {
  const rows = {};
  for (const [la, lo] of items.flatMap(cellsOf)) (rows[la] ||= new Set()).add(lo);
  return Object.fromEntries(Object.entries(rows).map(([la, set]) => [la, [...set].sort((a, b) => a - b).reduce((out, lo) => {
    if (out.at(-1) === lo - 1) out[out.length - 1] = lo; else out.push(lo, lo);
    return out;
  }, [])]));
}
/** Parte los sitios de un país en trozos de MAX_ITEMS como mucho, de oeste a este y sin partir una casilla. */
export function splitItems(items, max = MAX_ITEMS) {
  const cells = Map.groupBy(items, s => cellOf(s).join()), out = [[]];
  const order = [...cells.values()].sort((a, b) => { const [p, q] = [cellOf(a[0]), cellOf(b[0])]; return p[1] - q[1] || p[0] - q[0]; });
  for (const c of order) {
    if (out.at(-1).length && out.at(-1).length + c.length > max) out.push([]);
    out.at(-1).push(...c);
  }
  return out;
}

/** Descripción del repositorio de datos de Hugging Face (la «dataset card»), con la licencia y la fuente. */
const card = date => `---
license: odbl
pretty_name: Xeito Overland · sitios útiles
viewer: false
tags:
- openstreetmap
- poi
- offline
---

# Xeito Overland · sitios útiles

Campings, agua, vaciado, duchas, lavanderías, cajeros, puertos de montaña, hoteles, talleres, tiendas de comida y otros sitios
de OpenStreetMap, en un archivo por país y categoría, para la app [Xeito Overland](https://laranxo.github.io/Viajar/).
Copia de OpenStreetMap del ${date}. Se renueva cada mes.

- \`v${SITES_FORMAT}/index.json.gz\`: lista de archivos, con su país, número de sitios, bytes y casillas de 1° en las que hay alguno.
- \`v${SITES_FORMAT}/<categoría>/<país>.json.gz\`: los sitios. «base» son las categorías que la app descarga siempre;
  \`gasolineras\`, \`motor\`, \`moto\`, \`bici\` y \`pie\` llevan las etiquetas de OpenStreetMap tal cual.
- \`limites\`: vías con altura, ancho, largo o peso máximos, prohibidas o solo 4x4, y vados. \`t\` son sus etiquetas; \`n\`, sus
  nodos (el primero y las diferencias); \`lat\`, \`lon\` y \`e\`, las dos puntas.

Los hace y sube el workflow \`.github/workflows/sitios.yml\` de [laranxo/viajar](https://github.com/laranxo/viajar), con
\`tools/sitios.sh\`. No se editan a mano.

Datos © colaboradores de OpenStreetMap, licencia [ODbL](https://www.openstreetmap.org/copyright).
`;

/** Los sitios de un país, que se quitan de countries: con el mundo entero, así solo hay un país abierto en memoria. */
function take(countries, c) {
  const items = countries[c].map(x => JSON.parse(x));
  delete countries[c];
  return items;
}
/** Escribe en dir, de groups ({grupo: {país: [sitio en JSON]}}), un archivo por grupo y país (v<formato>/<grupo>/<país>.json.gz) y el índice con las casillas de cada uno (los límites, aparte: LIMITS). Vacía groups según escribe, para no llenar la memoria. */
export function writeFiles(groups, dir, date) {
  const root = `${dir}/v${SITES_FORMAT}`, index = {date, fmt: SITES_FORMAT, source: SITES_SOURCE.source_name, url: SITES_SOURCE.url, files: {}};
  for (const [g, countries] of Object.entries(groups)) {
    mkdirSync(`${root}/${g}`, {recursive: true});
    const list = g === LIMITS ? index[LIMITS] = [] : index.files[g] = [];
    for (const c of Object.keys(countries).sort()) for (const [i, items] of splitItems(take(countries, c)).entries()) {
      const f = i ? `${c}-${i + 1}` : c, body = gzipSync(JSON.stringify({date, items}), {level: 9});
      writeFileSync(`${root}/${g}/${f}.json.gz`, body);
      list.push({f, c, n: items.length, b: body.length, cells: packCells(items)});
    }
  }
  writeFileSync(`${root}/index.json.gz`, gzipSync(JSON.stringify(index), {level: 9}));
  writeFileSync(`${dir}/README.md`, card(date));
  return index;
}

/** Mínimo de sitios en el mundo por grupo (la mitad de lo que había el 2026-12-14, a ojo de una muestra). */
const MIN = {base: 400000, hotel: 350000, taller: 150000, soldador: 5000, glp: 14000, adblue: 2500, parque: 350000, refugio: 14000, comida: 650000,
  limites: 1500000, gasolineras: 250000, motor: 150000, moto: 15000, bici: 40000, pie: 8000};
/** Qué falta en un índice: grupos con muchos menos sitios de los esperados y países de la app sin archivo «base». */
export function missing(index, countries = Object.keys(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))).countries)) {
  const F = groupsIn(index), have = new Set((F[BASE] || []).map(f => f.c));
  return [...[BASE, ...OPT_CATS, ...Object.keys(RAW), LIMITS].filter(g => (F[g] || []).reduce((n, f) => n + f.n, 0) < (MIN[g] || 1)), ...countries.filter(c => !have.has(c))];
}

/** Parte de los sitios que puede quedarse sin posición sin que sea señal de una copia incompleta. */
const MAX_LOST = 0.005;

const lines = () => createInterface({input: process.stdin, crlfDelay: Infinity});
const say = s => process.stdout.write(s + '\n');

/** Vías y nodos que forman las relaciones (lo que escribe «miembros»). */
const membersOf = file => new Set(readFileSync(file, 'utf8').split('\n'));

async function main([cmd, ...args]) {
  if (cmd === 'filtros') return say(filters().join('\n'));
  if (cmd === 'miembros') { for await (const l of lines()) for (const m of parseOpl(l).members || []) if (m[0] !== 'r') say(m); return; }
  if (cmd === 'nodos') {
    const members = membersOf(args[0]);
    for await (const l of lines()) {
      const e = parseOpl(l), ids = neededNodes(e, members.has('w' + e.id));
      if (ids.length) say(ids.join('\n'));
    }
    return;
  }
  if (cmd === 'comprobar') {
    const bad = missing(JSON.parse(gunzipSync(readFileSync(`${args[0]}/v${SITES_FORMAT}/index.json.gz`))));
    if (bad.length) throw new Error('Faltan sitios: ' + bad.join(', '));
    return say('Completo');
  }
  if (cmd !== 'crear' || args.length !== 4) throw new Error('Uso: node tools/sitios.mjs filtros | miembros | nodos MIEMBROS | comprobar CARPETA | crear paises.geojson CARPETA FECHA MIEMBROS');
  const [geo, dir, date, parts] = args, members = membersOf(parts), find = countryFinder(JSON.parse(readFileSync(geo))), center = centers(), groups = {};
  /** Lo apunta en su grupo y país, como texto: ocupa menos que el objeto y no retiene en memoria la línea de la que salió. */
  const put = (k, c, x) => ((groups[k] ||= {})[c] ||= []).push(JSON.stringify(x));
  let lost = 0, all = 0;
  for await (const l of lines()) {
    let e = parseOpl(l);
    const g = groupsOf(e.tags), raw = rawGroupsOf(e.tags), limit = isLimit(e);
    if (limit) {
      const x = limitItem(e);
      all++;
      if (x) put(LIMITS, find(x.lon, x.lat), x); else lost++;
    }
    // son millones: solo se guarda el rectángulo de lo que forma una relación
    if (e.type !== 'relation' && !g.length && !raw.length && !members.has(e.type[0] + e.id)) continue;
    e = center(e);
    if (!g.length && !raw.length) continue;
    all++;
    const r = rawItem(e);
    if (!r) { lost++; continue; }
    const c = find(r.lon, r.lat);
    if (g.length) { const [s] = parseOsmSites({elements: [e]}); g.forEach(k => put(k, c, s)); }
    raw.forEach(k => put(k, c, r));
  }
  // sin posición solo quedan unas pocas relaciones raras: si son más, falta parte de los nodos
  say(`Sin posición: ${lost} de ${all}`);
  if (lost > all * MAX_LOST) throw new Error('Demasiados sitios sin posición');
  const index = writeFiles(groups, dir, date), files = Object.entries(groupsIn(index));
  for (const [g, fs] of files) say(`${g}: ${fs.length} archivos, ${fs.reduce((n, f) => n + f.n, 0)} sitios, ${(fs.reduce((n, f) => n + f.b, 0) / 1e6).toFixed(1)} MB`);
  // tabla para el registro del workflow: así se ve de un vistazo si a un país le faltan sitios
  const by = {};
  for (const [g, fs] of files) for (const f of fs) { const r = (by[f.c] ||= {}); r[g] = (r[g] || 0) + f.n; r.kB = (r.kB || 0) + f.b / 1e3; }
  for (const [c, r] of Object.entries(by).sort((a, b) => b[1].kB - a[1].kB)) say(`${c} ${Math.round(r.kB)} kB: ${files.map(([g]) => `${g} ${r[g] || 0}`).join(', ')}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
