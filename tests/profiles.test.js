// Perfiles: empezar de cero sin perder lo anterior, cambiar, renombrar y borrar (con sus fotos).
// Sin navegador: store.js usa el localStorage falso de helpers.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, els, toasts, input} from './helpers.mjs';
import * as M from '../js/model.js';
import * as store from '../js/store.js';
import * as P from '../js/profiles.js';
import {handler, setRenderer} from '../js/events.js';
import {putPhoto, getPhoto} from '../js/photos.js';
import '../js/views/ajustes.js';

setRenderer(() => {});
globalThis.confirm = () => true;
const names = () => P.profiles().list.map(P.profName);
/** Estado de un viaje con un apunte con foto, clave ORS, mapas guardados y tipos de cambio. */
async function trip() {
  localStorage.clear?.();
  for (const k of ['state', 'state:antes', 'profiles']) await store.del(k);
  await P.loadProfiles();
  const S = fresh();
  S.vehicles[0].name = 'Xeito';
  S.expenses.push(entry({id: 'foto1', photo: true}), entry({id: 'e-sin'}));
  S.settings.orsKey = 'clave'; S.settings.offlineZones = ['MA']; S.settings.hiddenTabs = ['foro'];
  S.live.fx = {MAD: 10.8};
  await putPhoto('foto1', 'data:image/jpeg;base64,AAAA');
  await M.save();
  return S;
}
const submitName = async (mode, name) => {
  await handler('click', 'profForm')(input('', {v: mode}));
  els.set('#prof_name', {value: name});
  await handler('submit', 'profSave')();
};

test('sin perfiles guardados hay uno, «Mi perfil», con lo de siempre', async () => {
  await trip();
  assert.deepEqual(names(), ['Mi perfil']);
  assert.equal(P.activeProfile().id, 'p1');
});

test('«Empezar de cero» deja la app vacía, conserva lo del móvil y el perfil anterior se recupera entero', async () => {
  await trip();
  await submitName('new', 'Pruebas');
  assert.deepEqual(names(), ['Mi perfil', 'Pruebas']);
  assert.equal(P.profName(P.activeProfile()), 'Pruebas');
  assert.equal(M.S.expenses.length, 0, 'sin apuntes');
  assert.notEqual(M.S.vehicles[0].name, 'Xeito', 'vehículo de ejemplo');
  assert.ok(M.S.scenarios.length > 0, 'con los escenarios de ejemplo');
  assert.equal(M.S.settings.orsKey, 'clave', 'la clave ORS es del móvil');
  assert.deepEqual(M.S.settings.offlineZones, ['MA'], 'los mapas descargados siguen ahí');
  assert.deepEqual(M.S.settings.hiddenTabs, ['foro'], 'el menú a medida es del móvil');
  assert.equal(M.S.live.fx.MAD, 10.8, 'tipos de cambio para usar sin conexión');
  assert.match(toasts.at(-1), /Pruebas.*sigue guardado/);
  // lo guardado al abrir otra vez la app es el perfil nuevo
  M.S.expenses.push(entry({id: 'nuevo'})); await M.save();
  await M.loadState(); await P.loadProfiles();
  assert.deepEqual(M.S.expenses.map(e => e.id), ['nuevo']);
  // volver al primero: todo como estaba, y el nuevo queda guardado
  await handler('change', 'profSel')(input('p1', {type: 'select'}));
  assert.deepEqual(M.S.expenses.map(e => e.id), ['foto1', 'e-sin']);
  assert.equal(M.S.vehicles[0].name, 'Xeito');
  const other = P.profiles().list.find(p => p.id !== 'p1').id;
  await handler('change', 'profSel')(input(other, {type: 'select'}));
  assert.deepEqual(M.S.expenses.map(e => e.id), ['nuevo']);
});

test('«Deshacer la restauración» es de cada perfil', async () => {
  await trip();
  await store.set(P.PREV, {date: '2027-01-01', state: {scenarios: []}});
  const S = await P.create('Otro', M.S);
  assert.equal(await store.get(P.PREV), null, 'el perfil nuevo no hereda el «Deshacer» del otro');
  M.useState(S);
  await P.switchTo('p1', M.S);
  assert.equal((await store.get(P.PREV)).date, '2027-01-01');
});

test('renombrar cambia solo el nombre del perfil en uso', async () => {
  await trip();
  await submitName('rename', 'Marruecos 2027');
  assert.deepEqual(names(), ['Marruecos 2027']);
  assert.equal(M.S.expenses.length, 2);
  await P.loadProfiles();
  assert.deepEqual(names(), ['Marruecos 2027'], 'guardado');
});

test('borrar un perfil pasa a otro y borra sus fotos, salvo las que use otro perfil', async () => {
  await trip();
  const kept = structuredClone(M.S); // la misma copia en dos perfiles: comparten la foto
  M.useState(await P.create('Copia', M.S));
  M.useState({...kept, expenses: [...kept.expenses, entry({id: 'foto2', photo: true})]});
  await putPhoto('foto2', 'data:image/jpeg;base64,BBBB'); await M.save();
  await handler('click', 'profDel')();
  assert.deepEqual(names(), ['Mi perfil']);
  assert.deepEqual(M.S.expenses.map(e => e.id), ['foto1', 'e-sin']);
  assert.equal(await getPhoto('foto2'), null, 'su foto se borra');
  assert.ok(await getPhoto('foto1'), 'la que usa el otro perfil, no');
  assert.equal(await store.get('state@' + P.activeProfile().id), null, 'sin restos guardados aparte');
  assert.match(toasts.at(-1), /Copia.*borrado/);
});

test('borrar el único perfil deja la app como recién instalada (con lo del móvil)', async () => {
  await trip();
  let asked = '';
  globalThis.confirm = q => { asked = q; return true; };
  await handler('click', 'profDel')();
  assert.match(asked, /único perfil.*2 apuntes y días.*Empezar de cero/);
  assert.equal(M.S.expenses.length, 0);
  assert.ok(M.S.scenarios.length > 0);
  assert.equal(await getPhoto('foto1'), null);
  assert.equal(M.S.settings.orsKey, 'clave');
  assert.deepEqual(names(), ['Mi perfil']);
  assert.match(toasts.at(-1), /recién instalada/);
  // si dices que no, no se toca nada
  globalThis.confirm = () => false;
  M.S.expenses.push(entry()); await handler('click', 'profDel')();
  assert.equal(M.S.expenses.length, 1);
  globalThis.confirm = () => true;
});

test('restaurar una copia conserva los mapas y la clave de este móvil', () => {
  const phone = {settings: {orsKey: 'mía', offlineZones: ['MA', 'DZ'], mapsUrl: ''}, live: {fx: {MAD: 11}}};
  const copy = {settings: {orsKey: '', offlineZones: ['TN'], mapsUrl: 'https://otro/'}, live: {fx: {MAD: 9}, restoredAt: null}};
  const r = P.keepDevice(phone, copy);
  assert.equal(r.settings.orsKey, 'mía');
  assert.deepEqual(r.settings.offlineZones, ['MA', 'DZ']);
  assert.equal(r.settings.mapsUrl, 'https://otro/', 'sin dirección propia en el móvil vale la de la copia');
  assert.equal(r.live.fx.MAD, 11);
  // los interruptores de privacidad son de este móvil: apagados aquí, una copia o un perfil no los vuelven a encender (A-18)
  const off = P.keepDevice({settings: {autoUpdate: false, autoTrace: false}}, {settings: {autoUpdate: true}});
  assert.deepEqual([off.settings.autoUpdate, off.settings.autoTrace], [false, false]);
});
