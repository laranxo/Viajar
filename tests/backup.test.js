// Recordatorio de copia de seguridad (hallazgo A-06 de la auditoría): cuándo sale y que la copia lo deja al día.
import './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const {backupDue, backupJson, markBackup, items, BACKUP_DAYS, BACKUP_ITEMS, FIRST_ITEMS, SNOOZE_DAYS} = await import('../js/backup.js');
const M = await import('../js/model.js');
const st = (n, backup) => ({expenses: Array.from({length: n}, (_, i) => ({id: 'e' + i})), days: [], docs: null, live: {backup}});
const ago = d => new Date(Date.parse('2027-03-01') - d * 864e5).toISOString().slice(0, 10);
const due = (s) => backupDue(s, '2027-03-01');

test('sin ninguna copia: calla al principio y avisa en cuanto hay unos pocos apuntes', () => {
  assert.equal(due(st(FIRST_ITEMS - 1)), null, 'recién instalada, no molesta');
  assert.deepEqual(due(st(FIRST_ITEMS)), {days: Infinity, fresh: FIRST_ITEMS});
});

test('con copia: avisa a los 14 días si hay algo nuevo, o con 30 apuntes nuevos', () => {
  assert.equal(due(st(10, {date: ago(BACKUP_DAYS - 1), items: 9})), null, 'reciente');
  assert.equal(due(st(10, {date: ago(60), items: 10})), null, 'nada nuevo desde la copia: no hay nada que perder');
  assert.deepEqual(due(st(11, {date: ago(BACKUP_DAYS), items: 10})), {days: BACKUP_DAYS, fresh: 1});
  assert.deepEqual(due(st(40, {date: ago(1), items: 40 - BACKUP_ITEMS})), {days: 1, fresh: BACKUP_ITEMS});
});

test('«Más tarde» lo calla unos días', () => {
  assert.equal(due(st(50, {date: ago(60), items: 0, snooze: ago(SNOOZE_DAYS - 1)})), null);
  assert.ok(due(st(50, {date: ago(60), items: 0, snooze: ago(SNOOZE_DAYS)})));
});

test('solo cuenta lo que escribe el viajero: ni las plantillas de Papeles ni los días que crea un gasto', () => {
  const tpl = Array.from({length: 9}, () => ({id: 'd', name: 'Pasaporte', expires: '', number: '', notes: '', photo: false}));
  assert.equal(items({expenses: [], days: [], docs: tpl}), 0);
  assert.equal(items({expenses: [{id: 1}], days: [{date: '2027-01-01', odo: null, notes: '', place: {name: ''}, from: 'gasto'}], docs: [{...tpl[0], expires: '2030-01-01'}]}), 2);
  assert.equal(items({expenses: [], days: [{odo: 1200, notes: '', place: {name: ''}}, {odo: null, notes: 'Merzouga', place: {name: ''}}], docs: null}), 2);
});

test('hacer la copia apunta la fecha dentro del archivo y, cuando sale de verdad, quita el aviso; sin la clave ORS', async () => {
  M.setState({}); M.S.settings.orsKey = 'MI-CLAVE';
  for (let i = 0; i < 8; i++) M.S.expenses.push({id: 'b' + i, journal: M.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: 1, cur: 'EUR', eur: 1});
  assert.ok(backupDue(M.S));
  const file = JSON.parse(backupJson());
  assert.equal(file.settings.orsKey, '');
  assert.equal(M.S.settings.orsKey, 'MI-CLAVE', 'la de este móvil sigue');
  assert.equal(file.live.backup.items, items(M.S), 'restaurar ese archivo lo deja como recién copiado');
  assert.ok(backupDue(M.S), 'preparar el archivo no basta (p. ej. si se cierra la hoja de compartir sin mandarlo)');
  await markBackup();
  assert.deepEqual(M.S.live.backup, file.live.backup);
  assert.equal(backupDue(M.S), null);
});
