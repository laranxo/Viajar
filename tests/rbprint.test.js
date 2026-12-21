// Roadbook en papel (js/rbprint.js): A4, rollo de 148 mm y PDF con coordenadas y fotos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PRINTS, printDoc, pageCss, rowPhoto} from '../js/rbprint.js';
import {MEDIA_KM} from '../js/rbedit.js';

const rows = [
  {km: 0, d: 0, icon: '🏁', name: 'Salida', lat: 40, lon: -4},
  {km: 1.234, d: 1.234, icon: '⬅', name: '<b>Cruce</b>', note: 'Barro', danger: 2, cap: 7, lat: 40, lon: -3.9855, tulip: {t: -90, arms: [0], round: false}},
  {km: 3, d: 1.766, icon: '🏁', name: 'Fin', lat: 40, lon: -3.96, photo: 'pto_b'}
];
const doc = (k, x = {}) => String(printDoc(k, {title: 'Pista <1>', rows, date: '21/12/2026', app: 'Xeito Overland', ...x}));

test('A4: una casilla por viñeta con km, parcial, dibujo, peligro, nota y CAP; todo escapado', () => {
  const h = doc('a4');
  assert.equal((h.match(/class="rbp-box"/g) || []).length, 3);
  assert.match(h, /Pista &lt;1&gt;/); assert.match(h, /&lt;b&gt;Cruce&lt;\/b&gt;/); assert.doesNotMatch(h, /<b>Cruce/);
  assert.match(h, /<b>1[.,]23<\/b><small>\+1[.,]23<\/small>/); assert.match(h, /!!/); assert.match(h, /Barro/); assert.match(h, /CAP 007°/);
  assert.equal((h.match(/class="rb-tulip"/g) || []).length, 1, 'solo donde hay cruce');
  assert.match(h, /width="56"/); assert.doesNotMatch(h, /rbp-ll|<img/, 'sin coordenadas ni fotos en A4');
  assert.doesNotMatch(h, /OpenStreetMap/, 'sin cruces de OSM, sin su crédito');
});

test('PDF: coordenadas y la foto de cada casilla (la suya o la del punto marcado más cercano, a menos de 50 m)', () => {
  const pts = [{lat: 40, lon: -3.98555, photo: 'pto_a'}, {lat: 40.01, lon: -4, photo: 'pto_lejos'}];
  assert.equal(rowPhoto(rows[1], pts), 'pto_a'); assert.equal(rowPhoto(rows[0], pts), null, `a más de ${MEDIA_KM * 1000} m, no`);
  assert.equal(rowPhoto(rows[2], pts), 'pto_b', 'la suya primero'); assert.equal(rowPhoto({km: 1}, pts), null, 'sin posición');
  const h = doc('pdf', {pts, photos: new Map([['pto_a', 'blob:x/1'], ['pto_b', 'blob:x/2']]), osm: '20/12/2026'});
  assert.match(h, /40\.00000, -3\.98550/); assert.equal((h.match(/<img class="rbp-ph" src="blob:x\/\d"/g) || []).length, 2);
  assert.match(h, /alt="[^"]+2"/); assert.match(h, /width="110"/); assert.match(h, /OpenStreetMap \(20\/12\/2026\)/);
});

test('rollo: 148 mm de ancho; cada formato con su hoja y quién lo puede usar', () => {
  assert.equal(pageCss('roll'), '@page{size:148mm 210mm;margin:5mm}'); assert.equal(pageCss('a4'), '@page{size:A4;margin:10mm}');
  assert.match(doc('roll'), /class="rbp rbp-roll"/);
  assert.deepEqual(Object.fromEntries(Object.entries(PRINTS).map(([k, v]) => [k, v.feature])), {a4: null, roll: 'rollo', pdf: 'rbpdf'});
});

test('el texto de la tabla (subidas, bajadas, terreno) cuando lo hay', () => {
  const h = String(printDoc('a4', {title: 'R', rows: [{km: 0, d: 0, icon: '⬇', name: '', label: 'Bajada 8,0 km · 7,0 %'}], date: '', app: ''}));
  assert.match(h, /<b>Bajada 8,0 km · 7,0 %<\/b>/); assert.doesNotMatch(h, /<header/, 'sin <header>: al imprimir la app los esconde');
});
