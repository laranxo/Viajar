// «¿Listo para desconectar?» (D-01): cada comprobación según lo guardado en el móvil.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, DB, scn} from '../js/model.js';
import {compute} from '../js/calc.js';
import {sitesKey, SITES_FORMAT} from '../js/sites.js';
import {siteCats} from '../js/sitesui.js';
import {readyItems, canGet, FX_DAYS} from '../js/ready.js';

const NOW = new Date('2026-12-18T12:00:00');
const st = (items, k) => items.find(x => x.k === k)?.st;

test('sin nada guardado: falta la copia, el tiempo y los sitios; el botón puede bajar lo que falta', () => {
  fresh();
  const R = compute(scn()), maps = [['maps', 'MA-N', {name: 'Marruecos (norte)', country: 'MA', bytes: 80e6}, false], ['relief', 'MA-N', {bytes: 9e6}, true]];
  const items = readyItems(R, {maps, zones: [{zone: 'MA', saved: false}]}, NOW);
  assert.equal(st(items, 'maps'), 'bad');
  assert.match(items.find(x => x.k === 'maps').text, /80/);
  assert.equal(st(items, 'relief'), 'ok');
  assert.equal(st(items, 'zones'), 'warn', 'con mapa detallado, el ligero no es imprescindible'); // i18n: no
  assert.equal(st(items, 'backup'), 'bad');
  assert.equal(st(items, 'meteo'), 'warn');
  assert.equal(st(items, 'ret'), 'info');
  assert.ok(canGet(items));
});

test('todo al día: casillas en verde y nada que descargar', () => {
  fresh();
  const sc = scn(), R = compute(sc);
  S.live.backup = {date: '2026-12-15'};
  S.live.meteo = {at: '2026-12-18T08:00:00', points: [{}]};
  S.live.osmSites = {key: sitesKey(sc.legs, S.live.osrm, siteCats()), fmt: SITES_FORMAT, date: '2026-12-10', items: [{}, {}]};
  for (const c of R.visited) { const cur = DB.countries[c]?.cur; if (cur) S.live.fx[cur] = {rate: 1, date: '2026-12-17'}; }
  S.ret = {due: '2026-12-19T20:00', sent: '2026-12-18T10:00:00'};
  const items = readyItems(R, {maps: [['maps', 'MA', {country: 'MA', bytes: 1}, true]], zones: [{zone: 'MA', saved: true}]}, NOW);
  for (const k of ['maps', 'zones', 'sites', 'meteo', 'backup', 'ret', ...items.some(x => x.k === 'fx') ? ['fx'] : []]) assert.equal(st(items, k), 'ok', k);
  assert.equal(st(items, 'limits'), 'warn', 'restricciones sin comprobar'); // i18n: no
});

test('copia, tiempo y cambio viejos salen en ámbar', () => {
  fresh();
  const R = compute(scn());
  S.live.backup = {date: '2026-11-01'};
  S.live.meteo = {at: '2026-12-16T08:00:00', points: [{}]};
  const items = readyItems(R, {}, NOW);
  assert.equal(st(items, 'backup'), 'warn');
  assert.equal(st(items, 'meteo'), 'warn');
  const fx = items.find(x => x.k === 'fx');
  if (fx) { assert.equal(fx.st, 'warn'); assert.match(fx.text, new RegExp(String(FX_DAYS))); }
  assert.ok(!items.some(x => x.k === 'maps'), 'sin índice de mapas no hay casilla de mapa detallado'); // i18n: no
});

test('plan de regreso sin enviar y restricciones a medias no salen en verde', () => {
  fresh();
  const sc = scn(), R = compute(sc);
  S.ret = {due: '2026-12-19T20:00', sent: null};
  S.live.limits = {...(S.live.limits || {}), legs: {}};
  const items = readyItems(R, {}, NOW);
  assert.equal(st(items, 'ret'), 'warn');
  S.ret.sent = '2026-12-18T10:00:00';
  assert.equal(st(readyItems(R, {}, NOW), 'ret'), 'ok');
  assert.notEqual(st(items, 'limits'), 'ok');
});

test('los países de paso sin días cuentan para mapas y cambio (B-15)', () => {
  fresh();
  const R = compute(scn());
  assert.ok(R.crossed.length >= R.visited.length);
  assert.ok(R.visited.every(c => R.crossed.includes(c)));
  const pasoUE = R.crossed.filter(c => !R.visited.includes(c));
  assert.ok(pasoUE.length > 0, 'la ruta de ejemplo pasa por España o Francia sin días'); // i18n: no
});
