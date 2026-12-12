// Pruebas de la ruta recorrida (sin DOM). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trackPoints, trackSegments, pendingSegments, trackSummary, odoKm, segKey, trackLines, pointText} from '../js/track.js';

const day = (date, lat, lon, extra = {}) => ({journal: 'j', date, odo: null, place: {kind: 'camping', name: 'C' + date, lat, lon}, notes: '', ...extra});
const exp = (id, date, lat, lon, extra = {}) => ({id, journal: 'j', date, cat: 'vida', amount: 10, cur: 'MAD', lat, lon, ...extra});

test('ordena por fecha, apuntes del día antes que la pernocta, y salta lo que no tiene ubicación', () => {
  const days = [day('2027-01-03', 31.6, -8.0), day('2027-01-01', 35.7, -5.8), {journal: 'j', date: '2027-01-02', place: {kind: 'libre', name: ''}}];
  const entries = [exp('a', '2027-01-03', 32.3, -9.2), exp('b', '2027-01-02', 34.0, -6.8), exp('c', '2027-01-02', 0, 0), exp('d', '2027-01-02', null, null)];
  const pts = trackPoints(entries, days);
  assert.deepEqual(pts.map(p => [p.date, p.kind]), [['2027-01-01', 'noche'], ['2027-01-02', 'apunte'], ['2027-01-03', 'apunte'], ['2027-01-03', 'noche']]);
});

test('junta puntos casi iguales y se queda con la pernocta', () => {
  const pts = trackPoints([exp('a', '2027-01-01', 34.0, -6.8)], [day('2027-01-01', 34.0005, -6.8005)]);
  assert.equal(pts.length, 1);
  assert.equal(pts[0].kind, 'noche');
});

test('km: carretera si está trazada, línea recta × 1,25 si no, y ferri en línea recta', () => {
  const pts = trackPoints([], [day('2027-01-01', 36.0, -5.6), day('2027-01-02', 35.0, -5.6), day('2027-01-03', 34.0, -5.6, {place: {kind: 'ferri', lat: 34.0, lon: -5.6}}), day('2027-01-04', 33.0, -5.6)]);
  const cache = {[segKey(pts[0], pts[1])]: {km: 140, geom: [[-5.6, 36], [-5.6, 35]], date: '2027-01-05'}};
  const s = trackSegments(pts, cache);
  assert.deepEqual(s.map(x => x.how), ['carretera', 'ferri', 'ferri']);
  assert.equal(s[0].km, 140);
  assert.ok(Math.abs(s[1].km - 111.2) < 1, 'ferri en línea recta, sin el factor de carretera');
  const t = trackSegments(pts.slice(0, 2), {});
  assert.equal(t[0].how, 'estimado');
  assert.ok(Math.abs(t[0].km - 111.2 * 1.25) < 1);
  assert.equal(trackLines(s)[0], cache[segKey(pts[0], pts[1])].geom);
});

test('un rodeo poco creíble de OSRM queda como dudoso y avisa', () => {
  const pts = trackPoints([], [day('2027-01-01', 36.0, -5.6), day('2027-01-02', 35.8, -5.6)]);
  const cache = {[segKey(pts[0], pts[1])]: {km: 900, geom: [[0, 0]], date: '2027-01-05'}};
  const T = trackSummary(pts, [], [], cache);
  assert.equal(T.segments[0].how, 'dudoso');
  assert.ok(T.km < 40);
  assert.match(T.warnings.join(' '), /mucho más largos/);
});

test('tramos pendientes: no repite los fallidos recientes salvo que se pida', () => {
  const pts = trackPoints([], [day('2027-01-01', 36.0, -5.6), day('2027-01-02', 35.0, -5.6), day('2027-01-03', 34.0, -5.6)]);
  const now = new Date('2027-01-10').getTime();
  const cache = {[segKey(pts[0], pts[1])]: {failed: '2027-01-09'}};
  assert.equal(pendingSegments(pts, cache, {now}).length, 1);
  assert.equal(pendingSegments(pts, cache, {now, retry: true}).length, 2);
  assert.equal(pendingSegments(pts, cache, {now: new Date('2027-03-01').getTime()}).length, 2, 'pasados 30 días se reintenta');
});

test('cuentakilómetros entre la primera y la última ubicación, y aviso si no cuadra', () => {
  const days = [day('2027-01-01', 36.0, -5.6, {odo: 1000}), day('2027-01-02', 35.0, -5.6), day('2027-01-03', 34.0, -5.6)];
  const entries = [exp('a', '2027-01-03', null, null, {odo: 1500})];
  const pts = trackPoints(entries, days);
  assert.equal(odoKm(pts, entries, days), 500);
  const T = trackSummary(pts, entries, days, {});
  assert.equal(T.odo, 500);
  assert.match(T.warnings.join(' '), /cuentakilómetros marca 500 km/);
  assert.equal(odoKm(pts, [], days), null, 'sin lectura al final no se compara');
});

test('texto de cada ubicación para el GPX y el mapa', () => {
  const [n, a] = [trackPoints([], [day('2027-01-01', 36, -5.6)])[0], trackPoints([exp('a', '2027-01-02', 35, -5.6, {city: 'Fez', notes: 'zoco'})], [])[0]];
  assert.equal(pointText(n, {}).name, '2027-01-01 · C2027-01-01');
  assert.equal(pointText(a, {}).name, '2027-01-02 · Gastos de vida · Fez');
  assert.equal(pointText(a, {}).desc, '10 MAD · zoco');
});
