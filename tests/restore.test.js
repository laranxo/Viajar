// Sustituir los datos con «Deshacer» (js/restore.js): restaurar una copia, deshacer y sincronizar.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry} from './helpers.mjs';
import * as M from '../js/model.js';
import * as store from '../js/store.js';
import {SENT, payload} from '../js/sync.js';
import {PREV} from '../js/profiles.js';
import {getPhoto} from '../js/photos.js';
import {backupProblem, restoreBackup, undoRestore, dropPrev, syncOut, syncIn, storageInfo, storageSpace} from '../js/restore.js';

test('restaurar una copia: guarda lo de antes, pone sus fotos y conserva lo del móvil; «Deshacer» vuelve', async () => {
  const S = fresh();
  S.expenses.push(entry({id: 'mio'}));
  S.settings.orsKey = 'clave-de-aqui';
  const copia = structuredClone(S);
  copia.expenses = [entry({id: 'de-la-copia', photo: true})];
  delete copia.settings.orsKey;
  await restoreBackup(copia, {'de-la-copia': 'data:image/jpeg;base64,AAAA'});
  assert.deepEqual(M.S.expenses.map(e => e.id), ['de-la-copia']);
  assert.equal(M.S.settings.orsKey, 'clave-de-aqui', 'la clave de este móvil se queda');
  assert.ok(M.S.live.restoredAt);
  assert.ok(await getPhoto('de-la-copia'), 'la foto de la copia queda guardada');
  assert.equal(await store.get(SENT), null, 'sin base de envíos anteriores');
  assert.deepEqual((await store.get(PREV)).state.expenses.map(e => e.id), ['mio']);
  assert.equal(await undoRestore(), true);
  assert.deepEqual(M.S.expenses.map(e => e.id), ['mio']);
  assert.equal(M.S.live.restoredAt, undefined);
  await dropPrev();
  assert.equal(await undoRestore(), false, 'nada más que deshacer');
});

test('sincronizar: syncOut apunta lo enviado y syncIn junta con «Deshacer»', async () => {
  const S = fresh();
  await store.del(SENT);
  S.expenses.push(entry({id: 'aqui'}));
  const pkg = await syncOut();
  assert.ok(pkg && await store.get(SENT), 'lo enviado es la base del siguiente intercambio');
  const otro = structuredClone(pkg);
  otro.device = 'otro-movil'; otro.name = 'Otro';
  otro.data = payload({...structuredClone(M.S), expenses: [...structuredClone(M.S.expenses), entry({id: 'de-alli'})]});
  const {n} = await syncIn(otro);
  assert.ok(n);
  assert.ok(M.S.expenses.some(e => e.id === 'de-alli'));
  assert.ok(M.S.live.restoredAt);
  assert.equal(await undoRestore(), true);
  assert.ok(!M.S.expenses.some(e => e.id === 'de-alli'));
});

test('almacenamiento: sin navegador no falla', async () => {
  const info = await storageInfo();
  assert.ok('kept' in info && 'space' in info);
  assert.equal(await storageSpace(), info.space);
});

test('backupProblem: dice por qué un archivo no es una copia de la app, o nada si lo es', () => {
  fresh();
  assert.equal(backupProblem(JSON.parse(JSON.stringify(M.S))), '');
  for (const bad of [null, [], 'x', {type: 'xeito-diario'}, {}, {scenarios: [], expenses: {}}, {scenarios: [], settings: []}, {scenarios: [], v: 999}])
    assert.notEqual(backupProblem(bad), '', JSON.stringify(bad));
});

// la última del archivo: stopSaving() deja de guardar hasta el final del proceso
test('«Deshacer» sin poder guardar: la copia anterior se queda para volver a intentarlo', async () => {
  fresh();
  await store.set(PREV, {state: JSON.parse(JSON.stringify(M.S))});
  M.S.live.restoredAt = '2026-12-20'; M.S.expenses.push(entry({id: 'restaurado'}));
  const {handler} = await import('../js/events.js');
  await import('../js/datosui.js');
  M.stopSaving();
  await handler('click', 'backupUndo')();
  assert.ok((await store.get(PREV))?.state, 'no se borra lo de antes si no se guardó lo deshecho');
  assert.equal(M.S.live.restoredAt, '2026-12-20', '«Deshacer» sigue a mano');
  assert.ok(M.S.expenses.some(e => e.id === 'restaurado'), 'en pantalla, lo mismo que está guardado');
});
