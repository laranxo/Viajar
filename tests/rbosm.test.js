// Cruces y obstáculos de OpenStreetMap para el roadbook (js/rbosm.js) y cómo los usa el generador (js/rbgen.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {osmChunks, osmQuery, parseOsm, osmFeatures, surfaceOf, OSM_R} from '../js/rbosm.js';
import {FIT_KEYS} from '../js/fit.js';
import {suggest, RB_PROFILES, OSM_CONF} from '../js/rbgen.js';

const KX = 1 / 85.39, KY = 1 / 111.03;
const ll = ([x, y]) => ({lat: +(40 + y * KY).toFixed(7), lon: +(-4 + x * KX).toFixed(7)});
const seg = (a, b, step = 0.01) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({length: n}, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
// la pista: 3 km al este y luego 1 km al norte
const XY = [...seg([0, 0], [3, 0]), ...seg([3, 0], [3, 1]), [3, 1]];
const T = () => prepare({name: 'P', lines: [XY.map(p => { const q = ll(p); return [q.lon, q.lat]; })], pts: []});

/** Respuesta de Overpass hecha a mano: nodos por coordenadas (km) y caminos por lista de nodos. */
function fake() {
  const nodes = {}, el = [];
  const N = (id, xy, tags) => { nodes[id] = xy; el.push({type: 'node', id, ...ll(xy), ...(tags ? {tags} : {})}); };
  // el camino de la pista: tierra hasta el km 1,6 y asfalto después; un puente entre el 2,2 y el 2,3
  [[1, [0, 0]], [2, [0.5, 0]], [3, [1, 0]], [4, [1.3, 0]], [5, [1.6, 0]], [6, [2.2, 0]], [7, [2.3, 0]], [8, [3, 0]], [9, [3, 1]]].forEach(([i, p]) => N(i, p));
  N(4, [1.3, 0], {barrier: 'gate'}); // cancela en el camino
  N(20, [1, 1]); N(21, [1, -1]); // cruce en el km 1: camino que cruza de norte a sur
  N(30, [2.6, 0.5]); // bifurcación en el km 1,6: otro camino sale hacia el noreste
  N(40, [4, 0]); // en la esquina del km 3 la pista gira al norte y otro camino sigue al este
  N(50, [0.5, 0.0001], {ford: 'yes', depth: '0.4'}); // vado suelto junto a la pista, con su profundidad
  el.push({type: 'way', id: 100, nodes: [1, 2, 3, 4, 5], tags: {highway: 'track', surface: 'gravel'}});
  el.push({type: 'way', id: 101, nodes: [5, 6], tags: {highway: 'unclassified'}});
  el.push({type: 'way', id: 102, nodes: [6, 7], tags: {highway: 'unclassified', bridge: 'yes'}});
  el.push({type: 'way', id: 103, nodes: [7, 8, 9], tags: {highway: 'unclassified'}});
  el.push({type: 'way', id: 200, nodes: [20, 3, 21], tags: {highway: 'track'}});
  el.push({type: 'way', id: 300, nodes: [5, 30], tags: {highway: 'track'}}); // sale unos 27° a la izquierda en el km 1,6
  el.push({type: 'way', id: 400, nodes: [8, 40], tags: {highway: 'track'}});
  return [{elements: el}];
}

test('trozos de la pista y la consulta: caminos a pocos metros con sus nodos, y barreras y vados', () => {
  const t = T(), C = osmChunks(t, 100);
  assert.ok(C.length > 1); assert.deepEqual(C[1][0], C[0].at(-1), 'cada trozo empieza donde acaba el anterior');
  assert.equal(C.reduce((s, c) => s + c.length - 1, 0), t.line.length - 1);
  const q = osmQuery([{lat: 40.123456, lon: -4.5}, {lat: 40.2, lon: -4.6}]);
  assert.match(q, /^\[out:json\]/); assert.match(q, new RegExp(`around:${OSM_R},40\\.12346,-4\\.5,40\\.2,-4\\.6`));
  assert.match(q, /\["highway"\]/); assert.match(q, /barrier\|ford/);
});

test('firme por etiquetas: surface manda; sin ella, por el tipo de camino', () => {
  assert.equal(surfaceOf({surface: 'asphalt', highway: 'track'}), 'paved');
  assert.equal(surfaceOf({surface: 'gravel', highway: 'primary'}), 'unpaved');
  assert.equal(surfaceOf({highway: 'track'}), 'unpaved'); assert.equal(surfaceOf({highway: 'residential'}), 'paved');
  assert.equal(surfaceOf({surface: 'raro'}), null); assert.equal(surfaceOf({highway: 'footway'}), null); assert.equal(surfaceOf(null), null);
});

test('lo que hay por la pista: cruce recto, bifurcación, giro en un cruce, cancela, vado, puente y cambio de firme', () => {
  const {items: F, cover} = osmFeatures(T(), parseOsm(fake()));
  assert.deepEqual(cover.length, 1); assert.ok(cover[0][0] === 0 && cover[0][1] > 3.9, JSON.stringify(cover));
  const at = (kind, km, tol = 0.03) => F.find(x => x.kind === kind && Math.abs(x.km - km) < tol);
  assert.ok(at('straight', 1), JSON.stringify(F));
  const fork = at('fork', 1.6); assert.ok(fork, 'bifurcación'); assert.equal(fork.side, 'R', 'la pista va por la derecha: el otro sale a la izquierda');
  const corner = at('xturn', 3); assert.ok(corner, 'giro en el cruce'); assert.equal(corner.side, 'L'); assert.equal(corner.icon, '⬅');
  // los otros caminos de cada cruce, para su dibujo: respecto a por dónde llegas (0 recto, + derecha)
  const near = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).every((x, i) => Math.abs(x - b[i]) <= 3);
  assert.ok(near(at('straight', 1).arms, [-90, 90]), JSON.stringify(at('straight', 1).arms));
  assert.ok(near(corner.arms, [0]), 'en la esquina, el otro camino sigue recto');
  assert.ok(at('gate', 1.3)); assert.equal(at('ford', 0.5)?.depth, 0.4, 'el vado lleva su profundidad'); assert.ok(at('bridge', 2.2, 0.04));
  assert.ok(at('paved', 1.6, 0.05), 'empieza el asfalto');
  assert.ok(!F.some(x => x.kind === 'unpaved'), 'al principio no se avisa: ya era tierra');
  assert.ok(F.every((x, i) => !i || x.km >= F[i - 1].km), 'en orden');
  assert.deepEqual(osmFeatures(T(), null), {items: [], cover: [], ways: []});
  // por qué caminos va: trozos seguidos con las etiquetas que cuentan para la aptitud (js/fit.js), sin huecos dentro
  const W = osmFeatures(T(), parseOsm(fake())).ways;
  assert.ok(W.length >= 2 && W.every(([a, b, g]) => b > a && g.highway), JSON.stringify(W.slice(0, 3)));
  assert.ok(W.every(([a], i) => !i || a >= W[i - 1][1] - 1e-9), 'en orden y sin solaparse');
  assert.ok(W.every(([, , g]) => Object.keys(g).every(k => FIT_KEYS.includes(k))), 'solo las etiquetas que cuentan');
});

test('lo que no es cruce: un camino que sigue, nodos lejos de la pista y una rotonda (una sola viñeta)', () => {
  const el = [{type: 'node', id: 1, ...ll([0, 0])}, {type: 'node', id: 2, ...ll([1, 0])}, {type: 'node', id: 3, ...ll([2, 0])}, {type: 'node', id: 9, ...ll([1, 0.5])},
    {type: 'node', id: 10, ...ll([1, 0.6])}, {type: 'node', id: 11, ...ll([1.1, 0.5])},
    {type: 'way', id: 1, nodes: [1, 2, 3], tags: {highway: 'track'}}, {type: 'way', id: 2, nodes: [9, 10], tags: {highway: 'track'}}, {type: 'way', id: 3, nodes: [9, 11], tags: {highway: 'track'}},
    {type: 'node', id: 60, ...ll([2.5, 0])}, {type: 'node', id: 61, ...ll([2.51, 0.005])}, {type: 'node', id: 62, ...ll([2.52, 0])}, {type: 'node', id: 63, ...ll([2.51, -0.3])},
    {type: 'way', id: 6, nodes: [3, 60], tags: {highway: 'primary'}}, {type: 'way', id: 7, nodes: [60, 61, 62, 60], tags: {highway: 'primary', junction: 'roundabout'}},
    {type: 'way', id: 8, nodes: [62, 8], tags: {highway: 'primary'}}, {type: 'way', id: 9, nodes: [61, 63], tags: {highway: 'primary'}}, {type: 'node', id: 8, ...ll([3, 0])}];
  const F = osmFeatures(T(), parseOsm([{elements: el}])).items;
  assert.equal(F.filter(x => x.kind === 'roundabout').length, 1, JSON.stringify(F));
  assert.ok(!F.some(x => ['straight', 'fork', 'xturn'].includes(x.kind) && x.km < 2.4), 'el cruce lejos de la pista no cuenta');
});

test('el generador con OpenStreetMap: cruces con su fuente, recto según el perfil, y las curvas sin cruce, dudosas', () => {
  const t = T(), F = osmFeatures(t, parseOsm(fake()));
  const S = suggest(t, RB_PROFILES.overland, F);
  const st = S.find(x => x.kind === 'straight'); assert.ok(st); assert.equal(st.conf, OSM_CONF); assert.equal(st.src, 'osm');
  assert.ok(S.some(x => x.kind === 'xturn') && !S.some(x => x.kind === 'turn' && Math.abs(x.km - 3) < 0.1), 'el giro de la esquina lo dice el mapa');
  assert.ok(!suggest(t, RB_PROFILES.touring, F).some(x => x.kind === 'straight'), 'en carretera, sin «sigue recto»');
  // un giro de la forma de la pista sin cruce en el mapa (aquí: sin datos de cruces) queda dudoso
  const curve = suggest(t, RB_PROFILES.overland, {items: [{km: 0.5, kind: 'ford', icon: '🌊'}], cover: [[0, 4]]}).find(x => x.kind === 'turn');
  assert.ok(curve && curve.conf <= 0.35, JSON.stringify(curve));
  // donde el mapa no tiene caminos (desierto, sin mapear), el giro vale como siempre
  const bare = suggest(t, RB_PROFILES.overland, {items: [], cover: []}).find(x => x.kind === 'turn');
  assert.ok(bare && bare.conf >= 0.8, JSON.stringify(bare));
});

test('aceras, pasos de peatones y entradas no hacen cruces; con senderos, el cruce solo vale a pie', () => {
  const el = [{type: 'node', id: 1, ...ll([0, 0])}, {type: 'node', id: 2, ...ll([1, 0])}, {type: 'node', id: 3, ...ll([2, 0])}, {type: 'node', id: 4, ...ll([3, 0])},
    {type: 'node', id: 10, ...ll([1, 0.2])}, {type: 'node', id: 11, ...ll([2, 0.2])}, {type: 'node', id: 12, ...ll([2, -0.2])},
    {type: 'way', id: 1, nodes: [1, 2, 3, 4], tags: {highway: 'residential'}},
    {type: 'way', id: 2, nodes: [2, 10], tags: {highway: 'service', service: 'driveway'}},
    {type: 'way', id: 3, nodes: [11, 3, 12], tags: {highway: 'path'}}];
  const F = osmFeatures(T(), parseOsm([{elements: el}])).items;
  assert.ok(!F.some(x => Math.abs(x.km - 1) < 0.05), 'la entrada a una casa no es un cruce');
  const p = F.find(x => Math.abs(x.km - 2) < 0.05); assert.ok(p && p.foot, JSON.stringify(F));
  assert.ok(!suggest(T(), RB_PROFILES.overland, {items: F, cover: [[0, 4]]}).some(x => x.src === 'osm' && Math.abs(x.km - 2) < 0.05), 'en 4x4, el sendero no cuenta');
  assert.ok(suggest(T(), RB_PROFILES.hiking, {items: F, cover: [[0, 4]]}).some(x => x.src === 'osm' && Math.abs(x.km - 2) < 0.05), 'a pie, sí');
});

test('una rotonda grande da una sola viñeta; un puente que cruza por encima no es un puente de la pista', () => {
  const el = [{type: 'node', id: 1, ...ll([0, 0])}, {type: 'node', id: 2, ...ll([1.97, 0])}, {type: 'node', id: 3, ...ll([2.03, 0])}, {type: 'node', id: 4, ...ll([3, 0])},
    {type: 'node', id: 5, ...ll([2, 0.03])}, {type: 'node', id: 6, ...ll([2, -0.03])}, {type: 'node', id: 7, ...ll([2, 0.5])}, {type: 'node', id: 8, ...ll([2, -0.5])},
    {type: 'way', id: 1, nodes: [1, 2], tags: {highway: 'secondary'}}, {type: 'way', id: 2, nodes: [3, 4], tags: {highway: 'secondary'}},
    {type: 'way', id: 3, nodes: [2, 5, 3, 6, 2], tags: {highway: 'secondary', junction: 'roundabout'}},
    {type: 'way', id: 4, nodes: [5, 7], tags: {highway: 'tertiary'}}, {type: 'way', id: 5, nodes: [6, 8], tags: {highway: 'tertiary'}},
    {type: 'node', id: 20, ...ll([0.5, 0.3])}, {type: 'node', id: 21, ...ll([0.5, -0.3])},
    {type: 'way', id: 6, nodes: [20, 21], tags: {highway: 'motorway', bridge: 'yes', layer: '1'}}];
  const F = osmFeatures(T(), parseOsm([{elements: el}])).items;
  assert.equal(F.filter(x => x.kind === 'roundabout').length, 1, JSON.stringify(F));
  assert.ok(!F.some(x => x.kind === 'bridge'), JSON.stringify(F));
});

test('las consultas no buscan en el salto entre dos líneas de la pista', () => {
  const t = prepare({name: 'D', lines: [seg([0, 0], [1, 0]).map(p => { const q = ll(p); return [q.lon, q.lat]; }), seg([60, 0], [61, 0]).map(p => { const q = ll(p); return [q.lon, q.lat]; })], pts: []});
  const C = osmChunks(t, 1000);
  assert.equal(C.length, 2); assert.ok(C.every(c => Math.abs(c.at(-1).lon - c[0].lon) < 0.02));
});

test('por qué camino va: la carretera y no la acera de al lado', () => {
  const N = (id, lon, lat = 40) => ({type: 'node', id, lat, lon});
  const els = [N(1, -4), N(2, -3.9), N(3, -4, 40.00007), N(4, -3.9, 40.00007),
    {type: 'way', id: 10, nodes: [1, 2], tags: {highway: 'tertiary'}}, {type: 'way', id: 11, nodes: [3, 4], tags: {highway: 'footway', footway: 'sidewalk'}}];
  const t = prepare({name: 'x', fine: true, lines: [[[-4, 40.00006], [-3.9, 40.00006]]], pts: []});
  const W = osmFeatures(t, parseOsm([{elements: els}])).ways;
  assert.ok(W.length && W.every(([, , g]) => g.highway === 'tertiary'), JSON.stringify(W));
});

test('un vado en un camino cuenta aunque la pista empiece en él, con su profundidad', () => {
  const N = (id, lon) => ({type: 'node', id, lat: 40, lon});
  const els = [N(1, -4), N(2, -3.99), N(3, -3.9), {type: 'way', id: 10, nodes: [1, 2], tags: {highway: 'track', ford: 'yes', depth: '1'}},
    {type: 'way', id: 11, nodes: [2, 3], tags: {highway: 'track'}}];
  const t = prepare({name: 'x', fine: true, lines: [[[-4, 40], [-3.9, 40]]], pts: []});
  const fords = osmFeatures(t, parseOsm([{elements: els}])).items.filter(x => x.kind === 'ford');
  assert.deepEqual(fords.map(x => [x.km, x.depth]), [[0, 1]]);
});
