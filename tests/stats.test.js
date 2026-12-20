// Contador de usuarios anónimo (js/stats.js): periodos, qué se envía, cuándo no se envía nada y Ajustes › Privacidad.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, input} from './helpers.mjs';
import {DB} from '../js/model.js';
import {handler} from '../js/events.js';
import {VERSION} from '../js/install.js';
import * as S from '../js/stats.js';
import * as ajustes from '../js/views/ajustes.js';
import {statsNote} from '../js/netui.js';

const nav = {onLine: true};
Object.defineProperty(globalThis, 'navigator', {value: nav, configurable: true});
globalThis.location = {hostname: 'laranxo.github.io', hash: ''};
const sent = [];
globalThis.fetch = async (url, opts) => { if (nav.fail) throw new TypeError('sin red'); sent.push({url, opts}); return {}; };
const events = () => sent.map(x => new URL(x.url).searchParams.get('p'));
const reset = (code = 'xeito-overland') => { fresh(); DB.stats = {goatcounter: code}; localStorage.removeItem('xo.stats'); sent.length = 0; delete nav.fail; delete nav.doNotTrack; delete nav.globalPrivacyControl; nav.onLine = true; };

test('día, semana ISO y mes, también en el cambio de año', () => {
  const p = (y, m, d) => S.periods(new Date(y, m - 1, d));
  assert.deepEqual(p(2026, 12, 17), {dia: '2026-12-17', semana: '2026-W51', mes: '2026-12'});
  assert.equal(p(2027, 1, 1).semana, '2026-W53'); // viernes: aún es la última semana de 2026
  assert.equal(p(2027, 1, 4).semana, '2027-W01');
  assert.equal(p(2025, 12, 29).semana, '2026-W01'); // lunes: ya es la primera de 2026
});

test('solo se avisa de los periodos que no se han avisado; con el día van modo, versión e idioma', () => {
  const now = {dia: '2026-12-17', semana: '2026-W51', mes: '2026-12'}, ctx = {installed: true, version: '9.9.9', lang: 'fr'};
  assert.deepEqual(S.due({}, now, ctx).map(x => x.period), ['dia', 'semana', 'mes']);
  assert.deepEqual(S.due({}, now, ctx)[0].events, ['usuario-dia', 'abierta-instalada', 'version-9.9.9', 'idioma-fr']);
  assert.deepEqual(S.due({dia: '2026-12-16', semana: '2026-W51', mes: '2026-12'}, now, ctx).map(x => x.period), ['dia']);
  assert.deepEqual(S.due(now, now, ctx), []);
});

test('la dirección es un evento de GoatCounter sin nada más que el nombre del evento', () => {
  const u = new URL(S.countUrl('xeito-overland', 'usuario-dia'));
  assert.equal(u.host, 'xeito-overland.goatcounter.com');
  assert.equal(u.pathname, '/count');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['e', 'p', 'rnd']);
});

test('envía una vez por periodo, sin cookies, y no repite el mismo día', async () => {
  reset();
  await S.sendStats();
  assert.deepEqual(events(), ['usuario-dia', 'abierta-navegador', `version-${VERSION}`, 'idioma-es', 'usuario-semana', 'usuario-mes']);
  assert.ok(sent.every(x => x.opts.credentials === 'omit' && x.opts.mode === 'no-cors'));
  assert.equal(S.lastSent(), S.periods().dia);
  sent.length = 0;
  await S.sendStats();
  assert.deepEqual(events(), []);
});

test('sin red no apunta nada: se reintenta la próxima vez', async () => {
  reset(); nav.fail = true;
  await S.sendStats();
  assert.equal(S.lastSent(), '');
  delete nav.fail;
  await S.sendStats();
  assert.equal(events()[0], 'usuario-dia');
});

test('no envía nada: interruptor apagado, DNT, GPC, sin conexión, sin código o en pruebas', async () => {
  const none = async () => { await S.sendStats(); assert.deepEqual(events(), []); };
  reset(); S.setStatsOn(false); await none();
  S.setStatsOn(true); nav.doNotTrack = '1'; await none();
  reset(); nav.globalPrivacyControl = true; await none();
  reset(); nav.onLine = false; await none();
  reset(''); await none();
  reset('Mal código!'); await none();
  reset(); globalThis.location.hostname = 'localhost'; await none();
  globalThis.location.hostname = 'laranxo.github.io';
});

test('Ajustes › Privacidad: casilla, aviso de DNT y de contador parado; el Panel avisa una vez', () => {
  reset('');
  assert.match(String(ajustes.view()), /id="privacidad"[\s\S]*data-ch="statsOn" checked[\s\S]*no está en marcha/);
  assert.equal(String(statsNote('panel')), '', 'sin contador no hay aviso');
  reset();
  assert.match(String(statsNote('panel')), /data-act="statsSeen"/);
  assert.equal(String(statsNote('ruta')), '');
  handler('click', 'statsSeen')(input(''));
  assert.equal(String(statsNote('panel')), '');
  handler('change', 'statsOn')({...input(''), checked: false});
  assert.equal(S.statsOn(), false);
  assert.match(String(ajustes.view()), /data-ch="statsOn"  >|data-ch="statsOn" (?!checked)/);
  nav.doNotTrack = '1';
  assert.match(String(ajustes.view()), /disabled[\s\S]*no rastrear/);
});
