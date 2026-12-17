// Herramientas del administrador (js/admin.js) y configuración publicada en data/pro.json (js/apoyo.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {configDraft, configText, configChanged, issueUrl, ISSUE_KINDS, periodStarts, counterUrl, parseCount, userCounts, statsPanelUrl, gifts, addGift, removeGift, editConfigUrl} from '../js/admin.js';
import {cleanConfig, setRemote, remote, notice, proOn, has, setProOn, PRO_ON, forget, leaveAdmin} from '../js/apoyo.js';

test('data/pro.json publicado tiene la forma que escribe el administrador', () => {
  const raw = readFileSync(new URL('../data/pro.json', import.meta.url), 'utf8'), j = JSON.parse(raw);
  assert.equal(raw, configText(configDraft({}, j)), 'mismo texto que genera la app: pegarlo no cambia nada más');
  assert.equal(j.pro, false, 'Pro sigue apagada para todos');
});

test('cleanConfig: solo lo que la app entiende, con su tipo', () => {
  assert.deepEqual(cleanConfig(null), {pro: false, anulados: [], aviso: null});
  assert.deepEqual(cleanConfig({pro: 'sí', anulados: ['a', 3], aviso: {texto: '  ', hasta: 'x'}}), {pro: false, anulados: ['a'], aviso: null});
  const c = cleanConfig({pro: true, aviso: {texto: 'x'.repeat(400), hasta: '2027-01-01', grave: 1}});
  assert.equal(c.pro, true);
  assert.equal(c.aviso.texto.length, 300);
  assert.deepEqual([c.aviso.hasta, c.aviso.grave], ['2027-01-01', false]);
});

test('Pro para todos desde data/pro.json, sin versión nueva', () => {
  forget(); leaveAdmin();
  assert.equal(PRO_ON, false);
  setRemote({pro: false});
  assert.equal(proOn(), false);
  assert.equal(has('excel'), true, 'apagada: todo abierto');
  setRemote({pro: true});
  assert.equal(proOn(), true);
  assert.equal(has('excel'), false, 'encendida por el administrador: Excel es de Pro');
  setRemote({});
  setProOn(false);
});

test('aviso para todos: sale hasta su fecha incluida y se quita al pasar', () => {
  setRemote({aviso: {texto: 'Frontera cerrada', hasta: '2027-01-10', grave: true}});
  assert.equal(notice('2027-01-10').texto, 'Frontera cerrada');
  assert.equal(notice('2027-01-11'), null);
  setRemote({aviso: {texto: 'Sin fecha'}});
  assert.equal(notice('2099-01-01').texto, 'Sin fecha');
  setRemote({});
  assert.equal(notice(), null);
});

test('borrador de data/pro.json: Pro, aviso, anular y quitar sobre lo publicado', () => {
  const base = {pro: false, anulados: ['A', 'B'], aviso: null};
  const d = configDraft({pro: true, aviso: {texto: 'Hola', hasta: ''}, anular: ['C', 'A'], quitar: ['B']}, base);
  assert.deepEqual([d.pro, d.anulados, d.aviso], [true, ['A', 'C'], {texto: 'Hola', hasta: '', grave: false}]);
  assert.ok(d.nota);
  assert.equal(configChanged(d, base), true);
  assert.equal(configChanged(configDraft({}, base), base), false);
  assert.equal(configDraft({aviso: null}, {...base, aviso: {texto: 'x'}}).aviso, null);
  assert.match(editConfigUrl(), /^https:\/\/github\.com\/laranxo\/viajar\/edit\/main\/data\/pro\.json$/);
  assert.equal(remote().pro, false);
});

test('incidencia de GitHub ya rellena, con su etiqueta', () => {
  const u = new URL(issueUrl({kind: 'pais', title: 'Mauritania', body: 'Fuente: …'}));
  assert.equal(u.pathname, '/laranxo/viajar/issues/new');
  assert.equal(u.searchParams.get('title'), '[país nuevo] Mauritania');
  assert.equal(u.searchParams.get('labels'), ISSUE_KINDS.pais);
  assert.equal(new URL(issueUrl({kind: 'raro', body: 'Primera línea\nresto'})).searchParams.get('title'), '[administrador] Primera línea');
});

test('usuarios: inicio de día, semana (lunes) y mes, contador y cifras', async () => {
  assert.deepEqual(periodStarts(new Date(2026, 11, 17, 12)), {dia: '2026-12-17', semana: '2026-12-14', mes: '2026-12-01'});
  assert.deepEqual(periodStarts(new Date(2026, 11, 14, 1)).semana, '2026-12-14', 'el lunes empieza su semana');
  assert.deepEqual(periodStarts(new Date(2027, 0, 3)).semana, '2026-12-28', 'domingo: semana del lunes anterior');
  assert.equal(counterUrl('xeito', 'usuario-dia', '2026-12-17', '2026-12-17'), 'https://xeito.goatcounter.com/counter/usuario-dia.json?start=2026-12-17&end=2026-12-17');
  assert.equal(statsPanelUrl('xeito'), 'https://xeito.goatcounter.com');
  assert.deepEqual(['1,234', '1.234', '7', '', null, 'n/a'].map(parseCount), [1234, 1234, 7, null, null, null]);
  const real = globalThis.fetch;
  globalThis.fetch = async u => u.includes('usuario-dia') ? {ok: true, json: async () => ({count: '12'})} : u.includes('semana') ? {ok: false, status: 404} : Promise.reject(new Error('sin red'));
  try { assert.deepEqual(await userCounts('xeito'), {dia: 12, semana: 0, mes: null}); } finally { globalThis.fetch = real; }
});

test('lista de códigos regalados: lo nuevo arriba, sin repetir, y se puede quitar', () => {
  for (const g of gifts()) removeGift(g.id);
  addGift({id: 'a', n: 'Ana', p: ['pro'], d: 'ABCD-2345', i: '2026-12-17', link: 'x'});
  addGift({id: 'b', n: 'Luis', p: ['apoyo'], i: '2026-12-17', link: 'y'});
  addGift({id: 'a', n: 'Ana', p: ['pro'], d: 'WXYZ-6789', i: '2026-12-18', link: 'z'});
  assert.deepEqual(gifts().map(g => [g.id, g.d || '']), [['a', 'WXYZ-6789'], ['b', '']]);
  removeGift('a');
  assert.deepEqual(gifts().map(g => g.id), ['b']);
  removeGift('b');
});

test('data/pro.json y los módulos del administrador se guardan para usar la app sin conexión', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['data/pro.json', 'js/admin.js', 'js/adminui.js']) assert.ok(sw.includes(`'${f}'`), f);
});
