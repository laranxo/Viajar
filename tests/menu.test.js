// Menú a medida (js/menu.js): perfiles, casillas, secciones vacías y pantallas ocultas abiertas por enlace.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, setState} from '../js/model.js';
import {handler} from '../js/events.js';
import {SECTIONS, HEADER, renderNav} from '../js/nav.js';
import {FIXED, OPTIONAL, PROFILES, profileHidden, profileOf, hiddenTabs, menuWarnings, hiddenNote, menuCard, BLOCKS, hiddenBlocks, toggleBlock, blockToggle} from '../js/menu.js';
import {item} from '../js/helpitems.js';

const ALL = [...SECTIONS, HEADER].flatMap(s => s.tabs);
/** Pantallas a la vista con lo oculto ahora mismo, como las calcula main.js. */
const visible = () => Object.fromEntries(ALL.filter(x => !hiddenTabs().has(x)).map(x => [x, true]));
const click = (name, dataset) => handler('click', name)({dataset});

test('las fijas nunca se ocultan y cada pantalla es fija u opcional', () => {
  assert.deepEqual([...FIXED, ...OPTIONAL].sort(), [...ALL].sort());
  for (const id of Object.keys(PROFILES)) {
    assert.ok(PROFILES[id].every(x => OPTIONAL.includes(x)), `${id}: pantalla desconocida`);
    assert.ok(profileHidden(id).every(x => !FIXED.includes(x)), id);
  }
  assert.deepEqual(profileHidden('todo'), []);
});

test('elegir un perfil marca sus casillas; tocar una suelta pasa a «A medida»', async () => {
  fresh();
  assert.equal(profileOf(), 'todo');
  for (const id of Object.keys(PROFILES)) { await click('menuProfile', {p: id}); assert.equal(profileOf(), id); }
  await handler('change', 'menuTab')({checked: true, dataset: {tab: 'calendario'}}); // Solo gastos + Calendario
  assert.equal(profileOf(), 'medida');
  assert.ok(String(menuCard()).includes('aria-pressed="true" disabled'), '«A medida» marcado y sin acción');
  await handler('change', 'menuTab')({checked: false, dataset: {tab: 'calendario'}});
  assert.equal(profileOf(), 'gastos');
});

test('sección sin pantallas a la vista: desaparece de abajo, sin enlaces rotos', async () => {
  fresh();
  await click('menuProfile', {p: 'gastos'});
  const {secs, tabs} = renderNav('gastos', visible());
  assert.equal((secs.match(/<a /g) || []).length, 3, 'Ruta (solo el Panel), Viaje y Dinero');
  assert.ok(!/undefined/.test(secs + tabs));
  for (const id of Object.keys(PROFILES)) {
    await click('menuProfile', {p: id});
    assert.ok(!/undefined/.test(renderNav('panel', visible()).secs), id);
  }
});

test('una pantalla oculta se abre por enlace con la franja «Mostrarla», que la devuelve al menú', async () => {
  fresh();
  await click('menuProfile', {p: 'gastos'});
  assert.match(String(hiddenNote('vehiculo')), /data-act="menuShow" data-tab="vehiculo"/);
  assert.equal(String(hiddenNote('gastos')), '');
  await click('menuShow', {tab: 'vehiculo'});
  assert.ok(!hiddenTabs().has('vehiculo'));
  assert.equal(String(hiddenNote('vehiculo')), '');
});

test('avisa al ocultar pantallas donde se apuntan datos que usan otras', async () => {
  fresh();
  assert.deepEqual(menuWarnings(), []);
  await click('menuProfile', {p: 'gastos'});
  assert.equal(menuWarnings().length, 2, 'sin Mapa ni Ruta, y sin Vehículo');
  assert.equal(menuWarnings(new Set(['hoy', 'gastos'])).length, 2, 'sin cuentakilómetros ni repostajes con litros');
});

test('ocultar no toca los datos, y una copia antigua o rota lo deja todo a la vista', async () => {
  fresh();
  const before = JSON.stringify({...S, settings: null});
  await click('menuProfile', {p: 'casa'});
  assert.equal(JSON.stringify({...S, settings: null}), before);
  setState({scenarios: [], settings: {}}); assert.deepEqual(S.settings.hiddenTabs, []);
  setState({scenarios: [], settings: {hiddenTabs: 'hoy'}}); assert.deepEqual(S.settings.hiddenTabs, []);
  setState({scenarios: [], settings: {hiddenTabs: ['hoy', 7, 'ajustes', 'ya-no-existe']}});
  assert.deepEqual([...hiddenTabs()], ['hoy'], 'solo nombres de pantallas que se pueden ocultar');
});

test('bloques: solo de consulta, cada uno con su «?», nunca avisos ni donde se apuntan datos', () => {
  for (const id of BLOCKS) assert.ok(item(id), `${id}: no es un bloque con «?»`);
  const NEVER = /\.(avisos|cifras|tramos|dias|dia|gasto|apuntar|repostaje|datos|activo|tipo|factores|km|tareas|lista|fuentes|viento|donde|frontera|seguridad)$/;
  assert.deepEqual(BLOCKS.filter(id => NEVER.test(id) || id.startsWith('ajustes.')), []);
});

test('ocultar un bloque desde su «?» y volver a mostrarlo; copias rotas o con bloques que no existen', async () => {
  fresh();
  assert.match(String(blockToggle('calendario.clima')), /data-blk="calendario.clima"/);
  assert.equal(String(blockToggle('panel.avisos')), '', 'los avisos no se ocultan');
  await toggleBlock('calendario.clima'); assert.ok(hiddenBlocks().has('calendario.clima'));
  assert.match(String(menuCard()), /data-act="blockShow" data-id="calendario.clima"/);
  await toggleBlock('panel.avisos'); assert.ok(!hiddenBlocks().has('panel.avisos'));
  await handler('click', 'blockShow')({dataset: {id: 'calendario.clima'}}); assert.equal(hiddenBlocks().size, 0);
  await toggleBlock('diario.graficos'); await toggleBlock('hoy.calc');
  await handler('click', 'blocksShow')({dataset: {screen: 'hoy'}}); assert.deepEqual([...hiddenBlocks()], ['diario.graficos']);
  await handler('click', 'blocksShow')({dataset: {}}); assert.equal(hiddenBlocks().size, 0);
  setState({scenarios: [], settings: {hiddenBlocks: {a: 1}}}); assert.deepEqual(S.settings.hiddenBlocks, []);
  setState({scenarios: [], settings: {hiddenBlocks: ['hoy.calc', 'panel.avisos', 3]}}); assert.deepEqual([...hiddenBlocks()], ['hoy.calc']);
});
