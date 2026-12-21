// Viñetas al grabar (js/rbedit.js: recRows, rowMedia): el roadbook de lo grabado y la foto y voz de cada viñeta.
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {recRows, rowMedia, rbFrom, rbFile, readRbFile, RB_REC, MEDIA_KM} from '../js/rbedit.js';

const K = 1 / 85.39, at = km => ({lat: 40, lon: +(-4 + km * K).toFixed(5)});
const ly = pts => ({id: 'ly_r', name: 'Grabación', lines: [[[-4, 40], [-4 + 3 * K, 40]]], fine: true, pts});

test('sin viñetas marcadas (solo puntos), no hay roadbook: siguen siendo puntos', () => {
  const L = ly([{...at(1), name: '📍 10:00', icon: '📍', at: 1}]);
  assert.equal(recRows(L, prepare(L)), null);
  assert.equal(recRows(ly([]), prepare(ly([]))), null);
});

test('con alguna viñeta (giro o peligro): salida, cada punto marcado con su icono y peligro, y llegada', () => {
  const L = ly([{...at(2), name: '⬅ 10:05', icon: '⬅', danger: 2, at: 2, photo: 'pto_f', audio: 'pto_v'}, {...at(1), name: '💧 10:01', icon: '💧', at: 1},
    {lat: 40.5, lon: -4, name: 'lejos', icon: '⬅', at: 3}, {...at(1.5), name: 'importado', icon: '⬅'}]);
  const T = prepare(L), rows = recRows(L, T);
  assert.deepEqual(rows.map(r => [r.icon, r.name, r.danger]), [['🏁', 'Grabación', undefined], ['⬅', '', 2], ['💧', '💧 10:01', undefined], ['🏁', 'Grabación', undefined]],
    'el giro sin texto (lo dice el icono); lo demás con su nombre; lejos de la pista o sin hora (no marcado al grabar), fuera');
  const rb = rbFrom(L, T, rows);
  assert.deepEqual(rb.rows.map(r => [r.icon, r.danger]), [['🏁', 0], ['📍', 0], ['⬅', 2], ['🏁', 0]], 'en orden de km, con su peligro');
  assert.deepEqual([rb.rows[2].photo, rb.rows[2].audio], ['pto_f', 'pto_v'], 'con su foto y su voz aunque el punto quede unos metros fuera');
  assert.equal(rbFrom(L, T, [{km: 1, icon: '⬅', photo: 'dia_x', audio: '../x'}]).rows[0].photo, undefined, 'solo ids de puntos marcados');
  const back = readRbFile(rbFile({...L, rb}, 'App'), prepare).rb.rows.find(r => r.icon === '⬅');
  assert.equal(back.photo ?? back.audio, undefined, 'el archivo para otro móvil no lleva ids de fotos de este');
  assert.equal(recRows(ly([{lat: 40.5, lon: -4, icon: '⬅', at: 1}, {...at(1), icon: '📍', at: 2}]), T), null, 'la única viñeta, lejos: sin roadbook');
  assert.equal(recRows(ly([{...at(1), icon: '⚠️', name: 'x', at: 1}]), T)[1].icon, '⚠', 'el ⚠️ del punto es el ⚠ de la viñeta');
  assert.ok(RB_REC.every(i => typeof i === 'string' && i.length <= 2));
});

test('la foto y la voz de una viñeta: la suya o la del punto marcado más cercano (a menos de 50 m)', () => {
  const pts = [{...at(1), photo: 'pto_a', audio: 'pto_v'}, {...at(1.04), photo: 'pto_b'}, {...at(2)}];
  assert.equal(rowMedia({...at(1.03)}, pts, 'photo'), 'pto_b'); assert.equal(rowMedia({...at(1.01)}, pts, 'audio'), 'pto_v');
  assert.equal(rowMedia({...at(2)}, pts, 'photo'), null); assert.equal(rowMedia({...at(1), photo: 'mia'}, pts, 'photo'), 'mia');
  assert.equal(rowMedia({...at(1 + MEDIA_KM * 2)}, [pts[0]], 'photo'), null);
});

test('⬇ GPX con roadbook: sus viñetas y los puntos lejos de la pista (que nunca son viñetas)', async () => {
  await import('./helpers.mjs');
  const {rbGpx} = await import('../js/rbeditui.js');
  const L = ly([{...at(2), name: '⬅ 10:05', icon: '⬅', at: 2}, {lat: 40.5, lon: -4, name: 'Fuente lejos', at: 3}]);
  L.rb = rbFrom(L, prepare(L), recRows(L, prepare(L)));
  const g = rbGpx(L);
  assert.equal((g.match(/<wpt /g) || []).length, 4, 'salida, giro, llegada y la fuente'); assert.match(g, /Fuente lejos/);
});

test('lo grabado sale «comprobado por mí» el día de la grabación; el archivo para otra persona no lo lleva', () => {
  const day = new Date(2026, 11, 21, 10).getTime();
  const L = ly([{...at(2), name: '⬅', icon: '⬅', at: day + 60000}, {...at(1), name: '⚠', icon: '⚠', at: day}]);
  const T = prepare(L), rb = rbFrom(L, T, recRows(L, T));
  assert.ok(rb.rows.every(r => r.ok === '2026-12-21'), JSON.stringify(rb.rows.map(r => r.ok)));
  assert.ok(readRbFile(rbFile({...L, rb}, 'App'), prepare).rb.rows.every(r => r.ok === undefined));
});
