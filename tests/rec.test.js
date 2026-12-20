// Grabar el recorrido y puntos marcados en Navegar (js/rec.js), y su GPX con la hora.
import test from 'node:test';
import assert from 'node:assert/strict';
import {recStep, recGap, recording, linesKm, markMedia, MARK_PREFIX, REC_MIN_M} from '../js/rec.js';
import {toGpx} from '../js/gpx.js';
import {fresh} from './helpers.mjs';
import {photoItems} from '../js/photos.js';

/** Lectura a d km al norte, en el segundo s. */
const at = (d, s, acc = 5) => ({lat: 42 + d / 111.195, lon: -8, acc, at: s * 1000});
const run = (ly, fs, max) => fs.reduce((l, f) => { const r = recStep(l, f, max); return r ? {...l, ...r} : l; }, ly);

test('grabar: un punto cada pocos metros en marcha, nada parado y la hora de cada punto', () => {
  let ly = run({lines: []}, [at(0, 0)]);
  assert.equal(ly.lines.length, 1); assert.equal(ly.lines[0].length, 1);
  assert.equal(ly.lines[0][0][2], 0, 'segundos');
  ly = run(ly, Array.from({length: 20}, (_, s) => at(0.002 * (s % 2), s + 1))); // ruido de 2 m parado
  assert.equal(ly.lines[0].length, 1);
  ly = run(ly, Array.from({length: 10}, (_, s) => at(0.05 * (s + 1), 30 + s * 3))); // 50 m cada 3 s
  assert.equal(ly.lines[0].length, 11);
  assert.ok(Math.abs(linesKm(ly.lines) - 0.5) < 0.005, linesKm(ly.lines));
  assert.ok(REC_MIN_M >= 10);
});

test('grabar: sin lecturas malas; tras un salto o un hueco, línea nueva', () => {
  let ly = run({lines: []}, [at(0, 0), at(0.1, 10)]);
  assert.equal(recStep(ly, at(0.2, 20, 80)), null, 'con 80 m de error no se apunta');
  ly = run(ly, [at(5, 21)]); // 5 km en 11 s: salto
  assert.equal(ly.lines.length, 2);
  ly = run(ly, [at(5.1, 30), at(6, 2000)]); // hueco de media hora
  assert.equal(ly.lines.length, 3);
  assert.ok(Math.abs(linesKm(ly.lines) - 0.2) < 0.01, 'los saltos entre líneas no cuentan');
});

test('grabar: con más puntos que el tope se aclara sin perder principio ni final', () => {
  const fs = Array.from({length: 300}, (_, s) => at(0.03 * s, s * 2));
  const ly = run({lines: []}, fs, 100);
  const n = ly.lines.reduce((a, l) => a + l.length, 0);
  assert.ok(n <= 100, n);
  assert.deepEqual(ly.lines.at(-1).at(-1).slice(0, 2), [-8, +(42 + 0.03 * 299 / 111.195).toFixed(5)]);
});

test('la grabación en marcha es la capa con recOn', () => {
  assert.equal(recording([{name: 'a'}, {name: 'b', recOn: true}]).name, 'b');
  assert.equal(recording([{name: 'a'}]), null);
});

test('fotos y voz de los puntos: van en la copia y solo cuentan las suyas (pto_)', () => {
  const layers = [{pts: [{photo: MARK_PREFIX + 'a', audio: MARK_PREFIX + 'b'}, {photo: 'dia_x'}, {}]}, {lines: []}, null];
  assert.deepEqual(markMedia(layers), [MARK_PREFIX + 'a', MARK_PREFIX + 'b']);
  const st = {...structuredClone(fresh()), layers};
  const ids = photoItems(st).map(x => x.id);
  assert.ok(ids.includes(MARK_PREFIX + 'a') && ids.includes(MARK_PREFIX + 'b'));
  assert.ok(!ids.includes('dia_x'));
});

test('GPX de lo grabado: cada punto con su hora', () => {
  const g = toGpx('R', [[[-8, 42, 1766000000], [-8, 42.001]]], []);
  assert.match(g, /<trkpt lat="42" lon="-8"><time>2025-12-17T\d\d:\d\d:\d\dZ<\/time><\/trkpt>/);
  assert.match(g, /<trkpt lat="42.001" lon="-8"\/>/);
});

test('grabar: con el tope lleno, tras un hueco la línea nueva no se une a la anterior', () => {
  const fs = Array.from({length: 150}, (_, s) => at(0.03 * s, s * 2));
  let ly = run({lines: []}, fs, 100);
  ly = run(ly, [at(40, 4000)], 100); // media hora después, 40 km más allá
  assert.equal(ly.lines.length, 2);
  assert.equal(ly.lines[1].length, 1);
  ly = run(ly, [at(40.05, 4003)], 100);
  assert.equal(ly.lines.length, 2);
  assert.equal(ly.lines[1].length, 2, 'sigue en la línea nueva');
  assert.ok(ly.lines.reduce((a, l) => a + l.length, 0) <= 100);
  assert.ok(linesKm(ly.lines) < 10, 'el hueco no cuenta');
});

test('grabación parada: minutos sin grabar, solo si pasan del hueco', () => {
  const ly = {last: {lat: 40, lon: -3, at: 0}};
  assert.equal(recGap(ly, {at: 4 * 6e4}), 0, 'un rato corto no cuenta');
  assert.equal(recGap(ly, {at: 12.4 * 6e4}), 12);
  assert.equal(recGap({}, {at: 9e9}), 0, 'sin lectura anterior');
  assert.equal(recGap(null, {at: 9e9}), 0);
});
