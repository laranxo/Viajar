// Migraciones del estado guardado (js/migrate.js). Ejecutar: npm test
// Cada versión nueva del estado añade aquí una prueba con un estado guardado por la versión anterior.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STATE_VERSION, migrate, versionOf, migrationVersions} from '../js/migrate.js';
import {setState, S} from '../js/model.js';

/** Estado como lo guardaban las primeras versiones: un solo vehículo y apuntes sin diario ni tipo. */
const v1 = () => ({v: 1, vehicle: {name: 'Xeito', cons: 24}, scenarios: [], settings: {nationality: 'ES'},
  expenses: [{id: 'a', date: '2026-03-01', cat: 'vida', amount: 10, cur: 'EUR', eur: 10}, {id: 'b', date: '2026-03-02', cat: 'vida', amount: 5, cur: 'EUR', eur: 5, kind: 'ingreso', journal: 'j9'}]});

test('hay una migración por cada versión, sin huecos', () => {
  assert.deepEqual(migrationVersions(), Array.from({length: STATE_VERSION - 1}, (_, i) => i + 2));
});

test('1 → 2: el vehículo único pasa a la lista y cada apunte tiene diario y tipo', () => {
  const s = migrate(v1());
  assert.equal(s.v, STATE_VERSION);
  assert.ok(!('vehicle' in s));
  assert.deepEqual(s.vehicles.map(v => v.name), ['Xeito']);
  assert.equal(s.journals.length, 1);
  assert.deepEqual(s.expenses.map(e => [e.journal, e.kind]), [[s.journals[0].id, 'gasto'], ['j9', 'ingreso']], 'lo que ya tenía se respeta');
});

test('sin número de versión cuenta como 1; un estado de una versión más nueva no se toca', () => {
  assert.equal(versionOf({}), 1);
  assert.equal(versionOf({v: 'x'}), 1);
  const s = v1(); delete s.v;
  assert.equal(migrate(s).vehicles[0].name, 'Xeito');
  const future = {v: STATE_VERSION + 1, vehicle: {name: 'raro'}};
  assert.deepEqual(migrate(structuredClone(future)), future);
});

test('migrar dos veces no cambia nada', () => {
  const once = migrate(v1());
  assert.deepEqual(migrate(structuredClone(once)), once);
});

test('al cargar un estado antiguo queda migrado, completo y con la versión actual', () => {
  setState(v1());
  assert.equal(S.v, STATE_VERSION);
  assert.equal(S.vehicle.name, 'Xeito');
  assert.equal(S.vehicle.cons, 24);
  assert.ok(S.vehicle.factors.arena, 'con los valores por defecto que faltaban');
  assert.ok(S.expenses.every(e => e.journal && e.kind));
  assert.equal(JSON.parse(JSON.stringify(S)).v, STATE_VERSION, 'y se guarda con la versión');
  setState(null);
  assert.equal(S.v, STATE_VERSION, 'un estado nuevo nace en la versión actual');
});

test('2 → 3: el combustible de texto libre pasa a clave y los vehículos sin tipo quedan como camión', () => {
  const s = migrate({v: 2, vehicles: [{name: 'Xeito', fuel: 'gasóleo'}, {name: 'Moto', fuel: 'Gasolina 95'}, {name: 'Coche', fuel: '', type: 'coche'}]});
  assert.equal(s.v, 3);
  assert.deepEqual(s.vehicles.map(v => [v.fuel, v.type]), [['gasoleo', 'camion'], ['gasolina', 'camion'], ['gasoleo', 'coche']]);
});
