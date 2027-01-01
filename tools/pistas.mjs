// Pistas de esquí y remontes de cada estación del mundo, en un archivo por estación, a partir de OpenSkiData
// (https://openskidata.org: OpenStreetMap ya repartido por estaciones, ODbL; deja bajarlo una vez al día). El móvil baja
// solo las estaciones que se piden (js/pistes.js). Lo corre el workflow «Pistas».
//   node tools/pistas.mjs crear ENTRADA SALIDA FECHA   → ENTRADA: carpeta con ski_areas, runs y lifts.geojson
//   node tools/pistas.mjs comprobar SALIDA             → falla si faltan estaciones conocidas o hay muy pocas
import {createReadStream, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {gunzipSync, gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {fold} from '../js/util.js';
import {PISTES_FORMAT, KINDS, LIFTS, cleanStation} from '../js/pistes.js';

/** Uso de una pista en OpenStreetMap (piste:type) → tipo de la app, del que manda al que menos si tiene varios. */
const USES = [['downhill', 'alpine'], ['snow_park', 'alpine'], ['nordic', 'nordic'], ['skitour', 'tour'], ['hike', 'tour']];
export const kindOf = uses => USES.find(([u]) => uses?.includes(u))?.[1];
/** Dificultad → color de la señal, que cambia según la zona (RunDifficultyConvention de OpenSkiData): g verde, b azul, r roja, k negra, o fuera de pista. */
const COLOR = {
  europe: {novice: 'g', easy: 'b', intermediate: 'r', advanced: 'k', expert: 'k', freeride: 'o', extreme: 'o'},
  japan: {novice: 'g', easy: 'g', intermediate: 'r', advanced: 'k', expert: 'k', freeride: 'o', extreme: 'o'},
  north_america: {novice: 'g', easy: 'g', intermediate: 'b', advanced: 'k', expert: 'k', freeride: 'o', extreme: 'o'}
};
export const colorOf = (convention, difficulty) => (COLOR[convention] || COLOR.europe)[difficulty] || '';
/** Ids de una estación que no cambian de un mes a otro (los de OpenSkiData son un resumen de su contenido): los de OpenStreetMap y, detrás, los de Skimap.org. */
export function stationIds(sources) {
  const of = type => (sources || []).filter(s => s.type === type).map(s => String(s.id)).sort();
  return [...of('openstreetmap').map(id => /^(node|way|relation)\/(\d+)$/.exec(id)).filter(Boolean).map(m => m[1][0] + m[2]),
    ...of('skimap.org').filter(id => /^\d+$/.test(id)).map(id => 's' + id)];
}
/** Kilómetros alrededor de una estación en que cuentan como suyas las rutas de fondo, travesía y raquetas sin estación. */
const NEAR_KM = 2;
/** Tolerancia al quitar puntos de una línea (metros): no se nota en el mapa y ocupa menos de la mitad. */
const TOL_M = 3;

/** Quita los puntos que se apartan menos de TOL_M de la línea (Douglas-Peucker). pts: [[lon, lat], …]. */
export function simplify(pts, tol = TOL_M) {
  if (pts.length < 3) return pts;
  const kx = 111320 * Math.cos(pts[0][1] * Math.PI / 180), ky = 110570, keep = new Set([0, pts.length - 1]), todo = [[0, pts.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = pts[a], dx = (pts[b][0] - ax) * kx, dy = (pts[b][1] - ay) * ky, d2 = dx * dx + dy * dy;
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const x = (pts[i][0] - ax) * kx, y = (pts[i][1] - ay) * ky, f = d2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / d2)) : 0;
      const d = Math.hypot(x - f * dx, y - f * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep.has(i));
}
/** Líneas de una geometría: de una zona pintada como polígono, su borde (closed). */
function linesOf(g) {
  if (g?.type === 'LineString') return [[g.coordinates, 0]];
  if (g?.type === 'MultiLineString') return g.coordinates.map(l => [l, 0]);
  if (g?.type === 'Polygon') return [[g.coordinates[0], 1]];
  return [];
}
/** Línea en enteros de 1e-5 grados: el primer punto y las diferencias, [lon, lat, dlon, dlat…]: comprime mucho mejor. */
export function packLine(pts) {
  let x = 0, y = 0;
  return simplify(pts).flatMap(([lon, lat]) => { const X = Math.round(lon * 1e5), Y = Math.round(lat * 1e5), d = [X - x, Y - y]; x = X; y = Y; return d; });
}

/** Objetos de un GeoJSON enorme, de uno en uno: OpenSkiData los escribe uno por línea. */
export async function *features(file) {
  let n = 0;
  for await (const line of createInterface({input: createReadStream(file), crlfDelay: Infinity})) {
    const s = line.replace(/,\s*$/, '');
    if (s.startsWith('{') && s.endsWith('}')) { n++; yield JSON.parse(s); }
  }
  if (!n) throw new Error(`${file}: sin objetos (¿ha cambiado el formato?)`);
}

/**
 * Estaciones [{id, name, also (otros nombres), c, items, box}] con sus pistas y remontes; areas, runs y lifts: objetos
 * GeoJSON, iterables. Las que comparten ficha en Skimap.org son una sola: OpenSkiData deja parte de Grandvalira en
 * «Canaro», una zona de debutantes de dentro. Manda el nombre de la que tiene más remontes.
 */
export async function build(areas, runs, lifts) {
  const by = new Map(), same = new Map(), all = [], loose = [];
  for await (const {properties: p} of areas) {
    const ids = stationIds(p.sources);
    if (!ids.length || (p.status && p.status !== 'operating')) continue;
    const maps = ids.filter(id => id[0] === 's'), part = {id: ids[0], name: p.name || '', lifts: 0, n: 0};
    let s = maps.map(m => same.get(m)).find(Boolean);
    if (!s) all.push(s = {parts: [], c: '', items: [], box: [180, 90, -180, -90]});
    s.parts.push(part); s.c ||= (p.places || []).map(x => x.iso3166_1Alpha2).find(Boolean) || '';
    maps.forEach(m => same.set(m, s)); by.set(p.id, {s, part});
  }
  const add = (s, items, grow) => { for (const it of items) { s.items.push(it.item); if (grow) for (const [x, y] of it.pts) s.box = [Math.min(s.box[0], x), Math.min(s.box[1], y), Math.max(s.box[2], x), Math.max(s.box[3], y)]; } };
  const place = (p, items) => {
    const mine = [...new Set((p.skiAreas || []).map(a => by.get(a.properties?.id)).filter(Boolean))];
    for (const {part} of mine) { part.n += items.length; if (p.liftType) part.lifts++; }
    const st = new Set(mine.map(x => x.s));
    st.forEach(s => add(s, items, true));
    return st.size;
  };
  const itemsOf = (g, head) => linesOf(g).filter(([l]) => l?.length > 1).map(([l, closed]) => ({pts: l, item: [...head, packLine(l), ...closed ? [1] : []]}));
  for await (const {properties: p, geometry} of runs) {
    const kind = kindOf(p.uses);
    if (!kind || (p.status && p.status !== 'operating')) continue;
    const items = itemsOf(geometry, [kind, p.name || p.ref || '', colorOf(p.difficultyConvention, p.difficulty)]);
    if (!place(p, items) && kind !== 'alpine') loose.push(...items);
  }
  for await (const {properties: p, geometry} of lifts) {
    if ((p.status && p.status !== 'operating') || !LIFTS.includes(p.liftType) || p.access === 'private') continue;
    place(p, itemsOf(geometry, ['lift', p.name || p.ref || '', p.liftType]));
  }
  // lo que nadie apunta a una estación (casi toda la travesía), a las que tiene al lado: por casillas, que son muchas
  const cells = new Map(), wide = new Map(), open = all.filter(s => s.items.length);
  for (const s of open) {
    const [w, b, e, n] = s.box, dy = NEAR_KM / 110.57, dx = NEAR_KM / (111.32 * Math.max(0.1, Math.cos(b * Math.PI / 180))), W = [w - dx, b - dy, e + dx, n + dy];
    wide.set(s, W);
    for (let x = Math.floor(W[0]); x <= Math.floor(W[2]); x++) for (let y = Math.floor(W[1]); y <= Math.floor(W[3]); y++) { const k = x + ',' + y; cells.set(k, [...cells.get(k) || [], s]); }
  }
  for (const it of loose) {
    const ends = [it.pts[0], it.pts.at(-1)], near = new Set(ends.flatMap(([x, y]) => (cells.get(Math.floor(x) + ',' + Math.floor(y)) || [])
      .filter(s => { const [w, b, e, n] = wide.get(s); return x >= w && x <= e && y >= b && y <= n; })));
    near.forEach(s => add(s, [it], false));
  }
  return open.map(({parts, ...s}) => {
    const named = parts.sort((a, b) => !!b.name - !!a.name || b.lifts - a.lifts || b.n - a.n), {id, name} = named[0];
    return {id, name, also: [...new Set(named.map(p => p.name))].filter(n => n && n !== name), ...s};
  });
}

/** Fila de la lista: [id, nombre, país, lat, lon del centro, bytes, tipos que tiene (una letra de KINDS cada uno), otros nombres]. */
const row = (s, bytes) => [s.id, s.name, s.c, +((s.box[1] + s.box[3]) / 2).toFixed(3), +((s.box[0] + s.box[2]) / 2).toFixed(3), bytes, [...KINDS].filter(k => s.items.some(i => i[0] === k)).map(k => k[0]).join(''), s.also.join(' · ')];

async function create(dir, out, date) {
  const f = n => features(`${dir}/${n}.geojson`), stations = await build(f('ski_areas'), f('runs'), f('lifts')), to = `${out}/v${PISTES_FORMAT}`;
  mkdirSync(to, {recursive: true});
  let total = 0;
  const list = stations.filter(s => s.name).sort((a, b) => a.id < b.id ? -1 : 1).map(s => {
    const b = gzipSync(JSON.stringify({fmt: PISTES_FORMAT, date, id: s.id, name: s.name, items: s.items}), {level: 9});
    writeFileSync(`${to}/${s.id}.json.gz`, b);
    total += b.length;
    return row(s, b.length);
  });
  const index = gzipSync(JSON.stringify({fmt: PISTES_FORMAT, date, list}), {level: 9});
  writeFileSync(`${to}/index.json.gz`, index);
  writeFileSync(`${out}/README.md`, `---
license: odbl
---
# Pistas de esquí y remontes por estación

Un archivo por estación para la app Xeito Overland. Datos de [OpenSkiData / OpenSkiMap.org](https://openskidata.org), © colaboradores de
OpenStreetMap (ODbL) y Skimap.org; país, de Who's On First. Datos del ${date}. Se generan con \`tools/pistas.mjs\` (repositorio laranxo/viajar).
`);
  const big = [...list].sort((a, b) => b[5] - a[5]).slice(0, 8).map(r => `${r[1]} ${Math.round(r[5] / 1000)} KB`);
  console.log(`${list.length} estaciones (${stations.length - list.length} sin nombre, fuera), ${(total / 1e6).toFixed(1)} MB; lista ${Math.round(index.length / 1000)} KB. Las mayores: ${big.join(', ')}`);
}

/** Estaciones que tienen que salir, con algo cerca de ese punto. */
const KNOWN = {Grandvalira: [42.56, 1.67], 'Sierra Nevada': [37.08, -3.38], Baqueira: [42.73, 0.97], Chamonix: [45.97, 6.88], Zermatt: [45.99, 7.72], Niseko: [42.85, 140.67], Vail: [39.61, -106.36]};
function check(out) {
  const dir = `${out}/v${PISTES_FORMAT}`, read = f => JSON.parse(gunzipSync(readFileSync(`${dir}/${f}.json.gz`))), {list} = read('index'), bad = [];
  if (list.length < 3000) bad.push(`solo ${list.length} estaciones`);
  for (const [name, [lat, lon]] of Object.entries(KNOWN)) {
    // por su nombre: dos estaciones juntas pueden repartirse mal las pistas sin que falte ninguna
    const near = list.filter(r => Math.abs(r[3] - lat) < 0.15 && Math.abs(r[4] - lon) < 0.2).map(r => { const {items} = cleanStation(read(r[0])); return {r, n: Object.fromEntries(KINDS.map(k => [k, items.filter(i => i.kind === k).length]))}; })
      .sort((x, y) => y.n.alpine - x.n.alpine);
    near.slice(0, 4).forEach(({r, n}) => console.log(`${name}: ${r[1]} (${r[0]}), ${KINDS.map(k => `${k} ${n[k]}`).join(', ')}, ${Math.round(r[5] / 1000)} KB`));
    const mine = near.find(x => fold(x.r[1]).includes(fold(name)));
    if (!(mine?.n.alpine >= 20 && mine.n.lift >= 5)) bad.push(name);
  }
  if (bad.length) { console.error('Falta: ' + bad.join(', ')); process.exitCode = 1; }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'crear') await create(...a);
  else if (cmd === 'comprobar') check(...a);
  else { console.error('Uso: node tools/pistas.mjs crear ENTRADA SALIDA FECHA | comprobar SALIDA'); process.exitCode = 1; }
}
