// Historial del vehículo (D-05): orden y apunte de «Hecho hoy».
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {logRows, doneLog} from '../js/maint.js';

test('historial: del más reciente al más antiguo y, el mismo día, por km', () => {
  const m = {log: [{id: 'a', date: '2026-01-02', km: 100}, {id: 'b', date: '2026-03-01', km: 300}, {id: 'c', date: '2026-01-02', km: 200}]};
  assert.deepEqual(logRows(m).map(x => x.id), ['b', 'c', 'a']);
  assert.deepEqual(logRows({}), []);
  assert.equal(m.log[0].id, 'a', 'no cambia el orden guardado');
});

test('«Hecho hoy» deja una revisión con el nombre corto de la tarea, la fecha y los km', () => {
  assert.deepEqual(doneLog({id: 't1', name: 'Aceite motor: cambiar con filtro'}, 120000, '2026-12-18', 'x'),
    {id: 'x', kind: 'revision', date: '2026-12-18', km: 120000, title: 'Aceite motor', task: 't1'});
});
