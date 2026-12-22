// ¿Puede ir tu vehículo por esta pista? (js/fit.js): firme, tipo de pista, ancho, límites, sin dato, trozos y lo que viene.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wayFit, trackFit, groupFit, partLines, fitAhead, fitClass, fitTags, FIT_KEYS} from '../js/fit.js';
import {prepare} from '../js/follow.js';
import {typePreset} from '../js/vehicles.js';

const V = (type, extra = {}) => ({...typePreset(type), ...extra});
const truck4 = V('camion', {awd: true}), car = V('coche'), home = V('autocaravana'), moto = V('moto'), bike = V('bici'), foot = V('pie');
const lvl = (tags, v) => wayFit(tags, v).lvl;

test('clase del vehículo: a pie, bici, moto, 4x4 o de carretera', () => {
  assert.deepEqual([foot, bike, moto, truck4, car, home, V('todoterreno')].map(fitClass), ['foot', 'bike', 'moto', 'awd', 'road', 'road', 'awd']);
  assert.equal(fitClass(V('camion', {awd: false})), 'road', 'el camión sin 4x4 va como uno de carretera');
});

test('estado del firme (smoothness): lo que es apto para un coche no lo es igual para un 4x4, una moto o a pie', () => {
  const sm = v => ({highway: 'track', smoothness: v});
  assert.deepEqual(['intermediate', 'bad', 'very_bad'].map(v => lvl(sm(v), car)), [0, 1, 2]);
  assert.deepEqual(['very_bad', 'horrible', 'very_horrible', 'impassable'].map(v => lvl(sm(v), truck4)), [0, 0, 1, 2]);
  assert.deepEqual(['bad', 'very_bad', 'horrible', 'very_horrible'].map(v => lvl(sm(v), moto)), [0, 1, 1, 2]);
  assert.equal(lvl(sm('impassable'), foot), 0, 'a pie, el firme no cuenta');
  assert.deepEqual(wayFit(sm('very_bad'), car).why, [{kind: 'smooth', v: 'very_bad', lvl: 2}]);
});

test('tipo de pista (tracktype): blanda para un coche, dudosa en moto, apta en 4x4', () => {
  const tt = v => ({highway: 'track', tracktype: v});
  assert.deepEqual(['grade2', 'grade3', 'grade4'].map(v => lvl(tt(v), home)), [0, 1, 2]);
  assert.deepEqual(['grade3', 'grade4', 'grade5'].map(v => lvl(tt(v), moto)), [0, 1, 1]);
  assert.equal(lvl(tt('grade5'), truck4), 0);
  assert.equal(lvl({highway: 'track', tracktype: 'grade2', smoothness: 'very_bad'}, car), 2, 'cuenta lo peor de las dos');
});

test('ancho del camino contra el tuyo: estrecho (dudoso) o no cabes; sin medidas, nada', () => {
  assert.deepEqual(wayFit({highway: 'track', tracktype: 'grade1', width: '2'}, truck4).why, [{kind: 'width', limit: 2, mine: 2.5, lvl: 2}]);
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', est_width: '2.8'}, truck4), 1, '30 cm de margen: justo');
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', width: '2.8'}, car), 0);
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', width: '0.5'}, bike), 0, 'sin motor no se mide el ancho');
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', width: '2'}, V('camion', {awd: true, width: ''})), 0, 'sin tu ancho no se compara');
});

test('sendas, «solo 4x4» y límites de gálibo y peso (los de Restricciones)', () => {
  assert.equal(lvl({highway: 'path'}, moto), 2, 'una senda no es para motos');
  assert.equal(lvl({highway: 'path', motor_vehicle: 'yes'}, moto), 0);
  assert.equal(lvl({highway: 'path'}, bike), 0);
  assert.equal(lvl({highway: 'steps'}, bike), 2);
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', '4wd_only': 'yes'}, car), 2);
  assert.equal(lvl({highway: 'track', tracktype: 'grade1', '4wd_only': 'yes'}, truck4), 0);
  assert.ok(wayFit({highway: 'unclassified', maxweight: '7.5'}, truck4).why.some(x => x.kind === 'weight' && x.lvl === 2));
});

test('sin dato: una pista sin firme ni tipo no se da por apta; una carretera sí', () => {
  assert.deepEqual(wayFit({highway: 'track'}, truck4), {lvl: -1, why: [{kind: 'nodata', lvl: -1}]});
  assert.equal(lvl({highway: 'track', surface: 'asphalt'}, car), 0);
  assert.equal(lvl({highway: 'track'}, foot), 0);
  assert.equal(lvl({highway: 'unclassified'}, car), 0);
  assert.equal(lvl({highway: 'track', width: '1'}, truck4), 2, 'si algo ya dice que no, no es «sin dato»');
});

test('toda la pista: trozos seguidos iguales juntos, km de cada clase y km sin mapa', () => {
  const ways = [[0, 1, {highway: 'tertiary'}], [1, 2, {highway: 'unclassified'}], [2, 3, {highway: 'track', smoothness: 'very_bad'}],
    [3, 3.5, {highway: 'track'}], [4, 5, {highway: 'track', tracktype: 'grade3'}]];
  const F = trackFit(ways, car, 6);
  assert.deepEqual(F.parts.map(p => [p.from, p.to, p.lvl]), [[0, 2, 0], [2, 3, 2], [3, 3.5, -1], [4, 5, 1]]);
  assert.deepEqual(F.km, {ok: 2, doubt: 1, no: 1, nodata: 0.5, none: 1.5});
  assert.deepEqual(trackFit(null, car, 2).km, {ok: 0, doubt: 0, no: 0, nodata: 0, none: 2});
  // lo que viene: el siguiente dudoso o no apto, o en el que estás; no lo que ya pasaste ni lo muy lejano
  assert.equal(fitAhead(F.parts, 0.5).from, 2);
  assert.equal(fitAhead(F.parts, 2.5).from, 2, 'estás en él');
  assert.equal(fitAhead(F.parts, 3.2).from, 4);
  assert.equal(fitAhead(F.parts, 5.2), null);
  assert.equal(fitAhead(F.parts, 0, 1), null, 'a más de 1 km');
});

test('solo se guardan las etiquetas que cuentan, en texto corto', () => {
  const g = fitTags({highway: 'track', name: 'Camino', smoothness: 'bad', width: 3, note: 'x'.repeat(99)});
  assert.deepEqual(g, {highway: 'track', smoothness: 'bad', width: '3'});
  assert.ok(Object.keys(fitTags({maxheight: 'x'.repeat(99)})).every(k => FIT_KEYS.includes(k)));
  assert.equal(fitTags({maxheight: 'x'.repeat(99)}).maxheight.length, 40);
});

test('valores raros de firme o tipo no cuentan como dato; una senda abierta a motos vale en moto', () => {
  assert.equal(lvl({highway: 'track', smoothness: 'robust_wheels'}, car), -1);
  assert.equal(lvl({highway: 'track', tracktype: 'grade3;grade4'}, car), -1);
  assert.equal(lvl({highway: 'path', motorcycle: 'yes'}, moto), 0);
  assert.equal(lvl({highway: 'path', motorcycle: 'yes'}, car), 2, 'un coche no');
});

test('convoy: en cada trozo manda el peor de los vehículos', () => {
  const g = groupFit({highway: 'track', smoothness: 'very_bad'}, [truck4, car]);
  assert.equal(g.lvl, 2);
  assert.deepEqual(groupFit({highway: 'track', smoothness: 'very_bad'}, [truck4]), {lvl: 0, why: []});
  assert.equal(groupFit({highway: 'track'}, [foot, car]).lvl, -1, 'a uno le falta el dato');
  assert.deepEqual(trackFit([[0, 1, {highway: 'track', smoothness: 'very_bad'}]], [truck4, car], 1).km.no, 1);
  assert.deepEqual(trackFit([[0, 1, {highway: 'track', smoothness: 'very_bad'}]], truck4, 1).km.ok, 1, 'un vehículo solo, sin lista');
});

test('líneas de un trozo en el mapa: empiezan y acaban en sus km aunque no haya punto, y se parten en los huecos', () => {
  const T = prepare({name: 'x', fine: true, lines: [[[-4, 40], [-3.9, 40]], [[-3.5, 40], [-3.4, 40]]], pts: []});
  const one = partLines(T, 2, 5);
  assert.equal(one.length, 1);
  assert.equal(one[0].length, 2, 'sin puntos dentro: los dos extremos');
  assert.ok(Math.abs(one[0][0][0] - (-4 + 2 / 85.39)) < 5e-4 && Math.abs(one[0][1][0] - (-4 + 5 / 85.39)) < 5e-4);
  const two = partLines(T, 5, 12);
  assert.equal(two.length, 2, 'cruza el hueco: dos líneas, sin raya por el medio');
  assert.ok(two[0].at(-1)[0] <= -3.9 + 1e-9 && two[1][0][0] >= -3.5 - 1e-9);
});

test('vados de la pista: cada uno contra tu vadeo (con convoy, el peor); no tiñen el trozo del camino', async () => {
  const {fordsFit} = await import('../js/fit.js');
  const V = {type: 'todoterreno', awd: true, ford: 0.7}, moto = {type: 'moto', ford: 0.3};
  const items = [{km: 1, kind: 'ford', depth: 0.5}, {km: 2, kind: 'gate'}, {km: 3, kind: 'ford'}, {km: 4, kind: 'ford', depth: 0.2}];
  assert.deepEqual(fordsFit(items, [V]).map(f => [f.from, f.lvl, f.why[0]?.tight || false]), [[1, 0, false], [3, 1, false], [4, 0, false]]);
  assert.deepEqual(fordsFit(items, [V, moto]).map(f => f.lvl), [2, 1, 0], 'la moto manda: 0,5 m es más que sus 0,3 m');
  const F = trackFit([[0, 5, fitTags({highway: 'track', tracktype: 'grade2', ford: 'yes', depth: '2'})]], [V], 5, items);
  assert.deepEqual(F.parts.map(p => p.lvl), [0], 'el vado va por su punto, no por todo el camino');
  assert.equal(F.fords.length, 3);
  assert.deepEqual(trackFit([], [V], 1).fords, [], 'sin items, sin vados');
});

test('vados con convoy: las bicis y los de a pie no cuentan si hay alguno con motor; solos, «mira antes»', async () => {
  const {fordsFit} = await import('../js/fit.js');
  const items = [{km: 1, kind: 'ford', depth: 0.2}];
  assert.equal(fordsFit(items, [{type: 'todoterreno', ford: 0.7}, {type: 'bici'}])[0].lvl, 0);
  assert.equal(fordsFit(items, [{type: 'bici'}])[0].lvl, 1);
});
