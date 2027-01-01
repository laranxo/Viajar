// Partidas de gasto e ingreso: crear, renombrar, ocultar, fusionar y quitar (js/cats.js), y su lista en Ajustes.
import {formOpen} from '../js/formui.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, input, toasts} from './helpers.mjs';
import {S} from '../js/model.js';
import {handler} from '../js/events.js';
import {catsOf, expenseCats, incomeCats, catName, kindOfCat, catRows, addCat, renameCat, setHidden, mergeCat, removeCat, canMerge} from '../js/cats.js';
import {packJournal, mergeJournal, chartData} from '../js/journal.js';
import {view as ajustes} from '../js/views/ajustes.js';
import {view as gastos} from '../js/views/gastos.js';
import {view as hoy} from '../js/views/hoy.js';

test('de serie traducidas, las tuyas detrás y cada apunte con su nombre', () => {
  const st = fresh().settings;
  assert.equal(expenseCats(st).vida, 'Gastos de vida');
  assert.equal(incomeCats(st).trabajo, 'Trabajo');
  const k = addCat(st, 'gasto', 'Excursiones'), ki = addCat(st, 'ingreso', 'Alquiler del piso');
  assert.deepEqual(Object.keys(expenseCats(st)).slice(-1), [k]);
  assert.equal(kindOfCat(st, ki), 'ingreso');
  assert.equal(kindOfCat(st, k), 'gasto');
  assert.equal(catName({cat: k}, st), 'Excursiones');
  assert.equal(catName({cat: ki, kind: 'ingreso'}, st), 'Alquiler del piso');
  assert.equal(addCat(st, 'gasto', '  excursiones '), k, 'mismo nombre (sin mirar mayúsculas): la que ya hay');
  assert.equal(addCat(st, 'gasto', '  '), null);
});

test('renombrar: las de serie guardan tu nombre y ↺ vuelve al de serie; nombres repetidos no', () => {
  const st = fresh().settings;
  S.expenses.push(entry({cat: 'combustible'}));
  assert.ok(renameCat(st, 'gasto', 'combustible', 'Gasoil'));
  assert.equal(catName(S.expenses[0], st), 'Gasoil', 'el apunte cambia de nombre solo');
  assert.equal(S.expenses[0].cat, 'combustible', 'y conserva su clave');
  assert.ok(!renameCat(st, 'gasto', 'peajes', 'gasoil'), 'otra partida ya se llama así');
  assert.ok(renameCat(st, 'gasto', 'combustible', ''));
  assert.equal(expenseCats(st).combustible, 'Combustible');
  assert.deepEqual(st.catNames, {});
  const k = addCat(st, 'gasto', 'Excursiones');
  assert.ok(renameCat(st, 'gasto', k, 'Visitas'));
  assert.equal(expenseCats(st)[k], 'Visitas');
  assert.ok(!renameCat(st, 'gasto', k, ''), 'una tuya no se queda sin nombre');
});

test('ocultar: no sale al apuntar, pero lo apuntado se sigue viendo', () => {
  const st = fresh().settings;
  setHidden(st, 'visados', true);
  assert.ok(!('visados' in expenseCats(st, {pick: true})));
  assert.ok('visados' in expenseCats(st, {pick: true, keep: 'visados'}), 'el apunte que ya la tiene la conserva al corregirlo');
  assert.ok('visados' in expenseCats(st));
  assert.ok(catRows(st, 'gasto', []).find(r => r.k === 'visados').hidden);
  setHidden(st, 'visados', false);
  assert.deepEqual(st.hiddenCats, []);
});

test('fusionar: mueve apuntes de todos los diarios y gráficos; la tuya desaparece y la de serie se oculta', () => {
  const st = fresh().settings, k = addCat(st, 'gasto', 'Excursiones');
  S.expenses.push(entry({cat: k}), entry({cat: k, journal: 'otro'}), entry({cat: 'vida'}), entry({cat: 'generales'}));
  st.charts = [{id: 'c', by: 'day', kind: 'gasto', metric: 'total', cat: k}];
  assert.equal(mergeCat(S, 'gasto', k, 'vida'), 2);
  assert.deepEqual(S.expenses.map(e => e.cat), ['vida', 'vida', 'vida', 'generales']);
  assert.equal(st.charts[0].cat, 'vida');
  assert.ok(!(k in expenseCats(st)));
  assert.equal(mergeCat(S, 'gasto', 'generales', 'vida'), 1);
  assert.ok('generales' in expenseCats(st), 'la de serie sigue (el presupuesto la usa)');
  assert.ok(st.hiddenCats.includes('generales'));
  assert.ok(!canMerge(st, 'gasto', 'combustible', 'vida'), 'combustible no se fusiona');
  assert.ok(!canMerge(st, 'gasto', 'vida', 'vida'));
  assert.ok(!canMerge(st, 'gasto', 'vida', 'trabajo'), 'gastos e ingresos no se mezclan');
  assert.equal(mergeCat(S, 'gasto', 'combustible', 'vida'), -1);
});

test('quitar una tuya: sus apuntes van a Imprevistos u Otros ingresos; las de serie no se quitan', () => {
  const st = fresh().settings, k = addCat(st, 'gasto', 'Regalos'), ki = addCat(st, 'ingreso', 'Alquiler');
  S.expenses.push(entry({cat: k}), entry({cat: ki, kind: 'ingreso'}));
  removeCat(S, 'gasto', k); removeCat(S, 'ingreso', ki);
  assert.deepEqual(S.expenses.map(e => e.cat), ['imprevistos', 'otros_ing']);
  assert.deepEqual(st.customCats, {}); assert.deepEqual(st.customInc, {});
  assert.equal(removeCat(S, 'gasto', 'vida'), -1);
});

test('un diario compartido lleva sus partidas propias, de gasto y de ingreso', () => {
  const st = fresh().settings, k = addCat(st, 'gasto', 'Excursiones'), ki = addCat(st, 'ingreso', 'Alquiler');
  addCat(st, 'gasto', 'Sin usar');
  S.expenses.push(entry({cat: k}), entry({cat: ki, kind: 'ingreso'}));
  const pkg = JSON.parse(JSON.stringify(packJournal(S.journalId)));
  assert.deepEqual(pkg.cats, {[k]: 'Excursiones'});
  assert.deepEqual(pkg.inc, {[ki]: 'Alquiler'});
  const st2 = fresh().settings;
  mergeJournal(pkg);
  assert.equal(expenseCats(st2)[k], 'Excursiones');
  assert.equal(incomeCats(st2)[ki], 'Alquiler');
});

test('gráficos por partida con nombres renombrados', () => {
  const st = fresh().settings;
  S.expenses.push(entry({cat: 'vida', eur: 30}));
  renameCat(st, 'gasto', 'vida', 'Comida');
  const d = chartData(S.expenses, [], {by: 'cat', kind: 'gasto', metric: 'total', cat: ''}, st);
  assert.ok(JSON.stringify(d).includes('Comida'), JSON.stringify(d));
});

test('Ajustes › Partidas: lista y botones; Hoy y Gastos sin las ocultas y con el enlace', async () => {
  const st = fresh().settings;
  S.expenses.push(entry({id: 'x1', cat: 'vida'}));
  setHidden(st, 'visados', true);
  renameCat(st, 'gasto', 'peajes', 'Autopistas');
  const a = String(ajustes());
  assert.match(a, /id="partidas"/);
  assert.match(a, /value="Autopistas"[^>]*placeholder="Peajes"/);
  assert.match(a, /data-act="catReset"[^>]*data-k="peajes"/);
  assert.match(a, /data-act="catHide"[^>]*data-k="visados" data-h="">👁 Mostrar al apuntar/, 'la oculta ofrece volver a mostrarla');
  assert.match(a, /data-act="catHide"[^>]*data-k="vida" data-h="1">🙈 Ocultar al apuntar/);
  assert.ok(!/data-ch="catMerge"[^>]*data-k="combustible"/.test(a), 'combustible sin «Fusionar en…»');
  assert.match(a, /<div class="menu">(?:(?!<\/div>)[^])*data-ch="catMerge"[^>]*data-k="vida"/, '«Fusionar en…», dentro del «⋯»');
  assert.match(a, /1 apunte</);
  for (const h of [String(hoy()), String(gastos())]) {
    assert.match(h, /data-act="goCats"/);
    assert.ok(!/<(button|option)[^>]*value="visados"/.test(h), 'la oculta no sale para apuntar');
  }
  // ✎ en un apunte: formulario con las partidas de su tipo (las ocultas no) y lo que tiene guardado
  handler('click', 'expEdit')({dataset: {id: 'x1'}});
  assert.match(String(formOpen().body), /data-k="cat"[^]*?value="peajes"/);
  assert.doesNotMatch(String(formOpen().body).match(/data-k="cat"[^]*?<\/select>/)[0], /value="visados"/);
  handler('click', 'winCancel')();
  assert.equal(formOpen(), null);
  S.expenses[0].cat = 'peajes';
  // renombrar a un nombre repetido: avisa y no cambia
  await handler('change', 'catName')(input('Autopistas', {type: 'text', kind: 'gasto', k: 'vida'}));
  assert.equal(expenseCats(st).vida, 'Gastos de vida');
  assert.match(toasts.at(-1), /Autopistas/);
  assert.equal(catsOf(st, 'gasto').peajes, 'Autopistas');
});

test('CSV de gastos: comillas para «;», comillas y saltos de línea, y sin fórmulas de Excel (A-21)', async () => {
  const {csvCell} = await import('../js/importer.js');
  const {parseCsv} = await import('../js/importer.js');
  assert.equal(csvCell('pan; fruta'), '"pan; fruta"');
  assert.equal(csvCell('dijo "hola"\nadiós'), '"dijo ""hola""\nadiós"');
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('-5 de propina'), "'-5 de propina");
  assert.equal(csvCell(-12.5), '-12.5'); assert.equal(csvCell(null), '');
  const row = ['2027-01-01', 'pan; fruta', 'dijo "hola"\nadiós'].map(csvCell).join(';');
  assert.deepEqual(parseCsv('a;b;c\n' + row + '\n')[1], ['2027-01-01', 'pan; fruta', 'dijo "hola"\nadiós']);
});
