// Restricciones de la ruta para el vehículo (js/limits.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {limitsQuery, parseLimits, wayIssues, routeLimits, osmKg, LIMIT_KEYS, routeVias, ORS_VIAS, restrictive} from '../js/limits.js';

const XEITO = {type: 'camion', height: 3.5, width: 2.5, length: 7.5, mma: 10000, weight: 9000};
const COCHE = {type: 'coche', height: 1.5, width: 1.8, length: 4.5, mma: 1900};

test('consulta: los nodos de la ruta y las vías con restricción que pasan por ellos, con sus nodos y coordenadas', () => {
  const q = limitsQuery([11, 12, 13]);
  assert.match(q, /node\(id:11,12,13\)->\.r;way\(bn\.r\)\[~"\^\(maxheight\|/);
  assert.match(q, /4wd_only\|ford\|depth\)\$"~"\."\];out body geom;node\.r\[ford\];out body;$/);
  assert.ok(LIMIT_KEYS.includes('hgv') && LIMIT_KEYS.includes('maxweight'));
});

test('pesos de OpenStreetMap en kg', () => {
  assert.equal(osmKg('7.5'), 7500); assert.equal(osmKg('7,5 t'), 7500); assert.equal(osmKg('12000 kg'), 12000);
  assert.equal(osmKg('10 st'), 9072); assert.equal(osmKg('20000 lbs'), 9072); assert.equal(osmKg('none'), null); assert.equal(osmKg(''), null);
});

test('solo las vías por las que va la ruta (dos nodos seguidos), no las que la cruzan, en orden y con su posición', () => {
  const route = [1, 2, 3, 4, 5];
  const json = {elements: [
    {type: 'way', id: 100, nodes: [9, 4, 3], tags: {maxheight: '3.2', name: 'Puente', highway: 'primary'}, geometry: [{lat: 1, lon: 1}, {lat: 40.123456, lon: -3.5}, {lat: 3, lon: 3}]},
    {type: 'way', id: 200, nodes: [8, 2, 7], tags: {hgv: 'no'}, geometry: [{}, {}, {}]}, // cruza en el nodo 2: no cuenta
    {type: 'node', id: 3}]};
  const w = parseLimits(json, route);
  assert.equal(w.length, 1);
  assert.deepEqual(w[0], {id: 100, tags: {maxheight: '3.2', name: 'Puente'}, at: 0.5, lat: 3, lon: 3});
  assert.deepEqual(parseLimits({}, route), []);
});

test('qué no vale para cada vehículo: medidas, peso, camiones, motor y 4x4', () => {
  assert.deepEqual(wayIssues({maxheight: '3.2'}, XEITO), [{kind: 'height', limit: 3.2, mine: 3.5, lvl: 2}]);
  assert.deepEqual(wayIssues({maxheight: '3.2'}, COCHE), []);
  assert.deepEqual(wayIssues({maxheight: "11'6\""}, XEITO).map(x => [x.lvl, x.tight]), [[1, true]], '3,51 m de gálibo en pies: pasa, pero justo');
  assert.deepEqual(wayIssues({maxheight: '3.5'}, XEITO), [{kind: 'height', limit: 3.5, mine: 3.5, lvl: 1, tight: true}], 'igual que tu altura: justo (B-04)');
  assert.deepEqual(wayIssues({maxheight: '3.6'}, XEITO), [], 'con 10 cm de margen, nada');
  assert.equal(wayIssues({'maxheight:physical': '3.0', maxheight: 'default'}, XEITO)[0].limit, 3);
  assert.deepEqual(wayIssues({maxweight: '7.5'}, XEITO), [{kind: 'weight', limit: 7500, mine: 9000, lvl: 2}], 'por debajo del peso en marcha: no pasas');
  assert.deepEqual(wayIssues({maxweight: '9.5'}, XEITO), [{kind: 'weight', limit: 9500, mine: 10000, lvl: 1, load: true}], 'entre el peso en marcha y la MMA: depende de la carga (B-02)');
  assert.deepEqual(wayIssues({maxweight: '10'}, XEITO), [], 'tu MMA cabe');
  assert.deepEqual(wayIssues({maxweight: '9.5'}, {...XEITO, weight: null}), [{kind: 'weight', limit: 9500, mine: 10000, lvl: 2}], 'sin peso en marcha, la MMA');
  assert.deepEqual(wayIssues({maxweight: '12'}, {...XEITO, mma: 14000, weight: 11000}).map(x => x.mine), [14000], 'siempre la MMA que pone el usuario, no la del ejemplo');
  assert.deepEqual(wayIssues({maxwidth: '2.2', maxlength: '6'}, XEITO).map(x => x.kind), ['width', 'length']);
  assert.deepEqual(wayIssues({hgv: 'no'}, XEITO), [{kind: 'hgv', lvl: 2}]);
  assert.deepEqual(wayIssues({hgv: 'destination'}, XEITO), [{kind: 'hgv', lvl: 1}]);
  assert.deepEqual(wayIssues({hgv: 'no'}, COCHE), []);
  assert.deepEqual(wayIssues({motor_vehicle: 'forestry'}, COCHE), [{kind: 'motor', lvl: 2}]);
  assert.deepEqual(wayIssues({motor_vehicle: 'no'}, {type: 'bici'}), [], 'la bici no es de motor');
  assert.deepEqual(wayIssues({'4wd_only': 'yes'}, COCHE), [{kind: '4wd', lvl: 2}]);
  assert.deepEqual(wayIssues({'4wd_only': 'recommended'}, COCHE), [{kind: '4wd', lvl: 1}]);
  assert.deepEqual(wayIssues({'4wd_only': 'yes'}, XEITO), [], 'el camión es 4x4');
});

test('restricciones de la ruta: tramo, km desde su inicio y nombre', () => {
  const legs = [{l: {a: 'A', b: 'B'}, km: 200}, {l: {a: 'B', b: 'C'}, km: 100}];
  const saved = {'B>C': [{id: 5, tags: {maxheight: '3.0', ref: 'N-340'}, at: 0.25, lat: 1, lon: 2}, {id: 6, tags: {maxheight: '4'}, at: 0.5, lat: 1, lon: 2}]};
  assert.deepEqual(routeLimits(legs, saved, XEITO, l => `${l.a}>${l.b}`), [{i: 1, km: 25, lat: 1, lon: 2, id: 5, name: 'N-340', issues: [{kind: 'height', limit: 3, mine: 3.5, lvl: 2}]}]);
  assert.deepEqual(routeLimits(legs, saved, COCHE, l => `${l.a}>${l.b}`), []);
  assert.deepEqual(routeLimits(legs, undefined, XEITO, l => l.a), []);
});

test('convoy: el peso es el del vehículo más pesado, con su MMA si no puso el peso en marcha', async () => {
  const {envelope} = await import('../js/convoy.js');
  const E = envelope({type: 'furgoneta', mma: 3500, weight: 2800, height: 2.6}, [{type: 'camion', mma: 12000, weight: null, height: 3.5}]);
  assert.deepEqual(wayIssues({maxweight: '7.5'}, E).map(x => x.lvl), [2], 'el camión de 12 t no pasa');
});

test('más restricciones de OSM: peso para camiones, por eje, access y gálibo en pies (B-10)', () => {
  assert.deepEqual(wayIssues({'maxweight:hgv': '7.5'}, XEITO).map(x => [x.kind, x.lvl]), [['weight', 2]], 'el peso para camiones cuenta en un camión');
  assert.deepEqual(wayIssues({'maxweight:hgv': '7.5'}, COCHE), [], 'y no en un coche');
  assert.deepEqual(wayIssues({maxaxleload: '6'}, XEITO).map(x => [x.kind, x.lvl, x.limit]), [['axle', 1, 6000]], 'por eje: aviso para mirarlo');
  assert.deepEqual(wayIssues({access: 'private'}, XEITO).map(x => x.kind), ['motor']);
  // manda la etiqueta más concreta: motor_vehicle, luego vehicle, luego access; hgv=designated abre la vía a camiones
  assert.deepEqual(wayIssues({access: 'no', motor_vehicle: 'yes'}, COCHE), []);
  assert.deepEqual(wayIssues({access: 'no', hgv: 'designated'}, XEITO), []);
  assert.deepEqual(wayIssues({vehicle: 'no'}, COCHE).map(x => x.kind), ['motor']);
  // solo se guardan las vías con alguna restricción: «access=yes» o «destination» no cuentan
  const way = (id, tags) => ({type: 'way', id, nodes: [1, 2], tags, geometry: [{lat: 0, lon: 0}, {lat: 0, lon: 0}]});
  const got = parseLimits({elements: [way(1, {access: 'yes'}), way(2, {access: 'destination'}), way(3, {access: 'no'}), way(4, {maxheight: '3'})]}, [1, 2]);
  assert.deepEqual(got.map(w => w.id), [3, 4]);
  assert.ok(!restrictive({hgv: 'yes'}) && restrictive({hgv: 'no'}));
  assert.deepEqual(wayIssues({maxheight: '11 ft'}, XEITO).map(x => [x.kind, x.lvl]), [['height', 2]], '11 ft = 3,35 m');
  assert.ok(LIMIT_KEYS.includes('maxaxleload') && LIMIT_KEYS.includes('maxweight:hgv'));
});

test('con una ruta de ORS se comprueban sus vías: OSRM pasa por puntos de su trazado, en el sentido del tramo (B-10)', () => {
  const a = {lat: 40, lon: -3}, b = {lat: 41, lon: -2};
  const geom = Array.from({length: 150}, (_, i) => [+(-3 + i / 149).toFixed(4), +(40 + i / 149).toFixed(4)]);
  assert.deepEqual(routeVias({engine: 'OSRM coche', geom}, a, b), [[-3, 40], [-2, 41]], 'OSRM: solo los extremos');
  assert.deepEqual(routeVias(null, a, b), [[-3, 40], [-2, 41]], 'sin ruta guardada');
  const v = routeVias({engine: 'ORS camión', geom}, a, b);
  assert.equal(v.length, ORS_VIAS + 2);
  assert.deepEqual([v[0], v.at(-1)], [[-3, 40], [-2, 41]]);
  assert.ok(v.every((p, i) => !i || p[0] >= v[i - 1][0]), 'de a a b');
  // guardada en el otro sentido (de b a a): se recorre al revés
  const r = routeVias({engine: 'ORS camión', geom: [...geom].reverse()}, a, b);
  assert.ok(r.every((p, i) => !i || p[0] >= r[i - 1][0]));
  // trazado corto: todos sus puntos intermedios
  assert.equal(routeVias({engine: 'ORS turismo', geom: geom.slice(0, 5)}, a, b).length, 5);
});

test('vados: la profundidad del mapa contra tu altura de vadeo; sin una de las dos, «mira antes»', async () => {
  const {fordIssue, isFord, FORD_MARGIN} = await import('../js/limits.js');
  const V = {type: 'coche', ford: 0.6};
  assert.deepEqual(fordIssue(0.8, V), {kind: 'ford', limit: 0.8, mine: 0.6, lvl: 2}, 'más hondo: no pasas');
  assert.deepEqual(fordIssue(0.5, V), {kind: 'ford', limit: 0.5, mine: 0.6, lvl: 1, tight: true}, `por encima del ${FORD_MARGIN * 100} %: justo`);
  assert.equal(fordIssue(0.3, V), null, 'somero: nada');
  assert.deepEqual(fordIssue(null, V), {kind: 'ford', lvl: 1, mine: 0.6}, 'sin profundidad en el mapa');
  assert.deepEqual(fordIssue(0.3, {type: 'coche'}), {kind: 'ford', lvl: 1, limit: 0.3}, 'sin tu vadeo');
  assert.ok(isFord({ford: 'stepping_stones'}) && !isFord({ford: 'no'}) && !isFord({}));
  // en la ruta: la vía con ford y depth (también en pies) se guarda y avisa; ford=no no; depth sola tampoco
  assert.ok(LIMIT_KEYS.includes('ford') && LIMIT_KEYS.includes('depth'));
  assert.ok(restrictive({ford: 'yes'}) && !restrictive({ford: 'no'}) && !restrictive({depth: '2'}));
  assert.deepEqual(wayIssues({ford: 'yes', depth: "3'"}, V), [{kind: 'ford', limit: 0.91, mine: 0.6, lvl: 2}]);
  assert.deepEqual(wayIssues({ford: 'no', depth: '3'}, V), []);
});

test('vados en un nodo de la ruta (los más corrientes): se guardan con su sitio y enlazan al nodo', () => {
  const json = {elements: [{type: 'node', id: 12, lat: 40.123456, lon: -3.5, tags: {ford: 'yes', depth: '0.9', name: 'Río'}},
    {type: 'node', id: 13, lat: 40, lon: -3, tags: {ford: 'no'}}, {type: 'node', id: 99, lat: 40, lon: -3, tags: {ford: 'yes'}}]};
  assert.deepEqual(parseLimits(json, [11, 12, 13]), [{id: 12, node: true, tags: {ford: 'yes', depth: '0.9', name: 'Río'}, at: 0.5, lat: 40.12346, lon: -3.5}]);
  const L = routeLimits([{l: 'a', km: 10}], {a: parseLimits(json, [11, 12, 13])}, {type: 'coche', ford: 0.5}, l => l);
  assert.deepEqual(L, [{i: 0, km: 5, lat: 40.12346, lon: -3.5, id: 12, node: true, name: 'Río', issues: [{kind: 'ford', limit: 0.9, mine: 0.5, lvl: 2}]}]);
});
