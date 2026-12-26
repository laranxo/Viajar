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
  assert.equal(s.v, STATE_VERSION);
  assert.deepEqual(s.vehicles.map(v => [v.fuel, v.type]), [['gasoleo', 'camion'], ['gasolina', 'camion'], ['gasoleo', 'coche']]);
});

test('3 → 4: el fondo y las capas del mapa pasan de su nombre en español a un identificador', () => {
  const s = migrate({v: 3, settings: {mapBase: 'Mapa propio (OpenStreetMap, sin conexión)',
    mapLayers: ['Ruta del escenario', 'Viaje real (pernoctas del diario)', 'Ruta recorrida (ubicaciones guardadas)', 'Capa que ya no existe'],
    mapLayersAll: ['Ruta del escenario', 'Sitios útiles (OpenStreetMap)']}});
  assert.equal(s.v, STATE_VERSION);
  assert.equal(s.settings.mapBase, 'own');
  assert.deepEqual(s.settings.mapLayers, ['route', 'real'], 'la capa antigua del viaje real es la ruta recorrida; lo desconocido se quita');
  assert.deepEqual(s.settings.mapLayersAll, ['route', 'sites']);
  assert.equal(migrate({v: 3, settings: {mapBase: 'Otro'}}).settings.mapBase, null, 'un fondo desconocido vuelve al de por defecto');
  assert.deepEqual(migrate({v: 3}).v, STATE_VERSION, 'sin ajustes no falla');
});

test('4 → 5: la ruta planificada del Mapa pasa a un escenario y los tramos quedan seguidos', () => {
  const s = migrate({v: 4, settings: {mapLayers: ['route', 'plan', 'places']}, customPlaces: [{id: 'U_a', name: 'Casa', country: 'ES', lat: 40.5, lon: -4.07}],
    scenarios: [{id: 's1', name: 'Vieja', legs: [{a: 'ALG', b: 'TNM', terrain: 'ferry'}, {a: 'FEZ', b: 'RBA', terrain: 'autopista'}], days: {}}],
    plan: {engine: 'ors', avoid: 'tolls', stops: [{name: 'Casa', lat: 40.5, lon: -4.07, country: 'ES'}, {name: 'Tarifa', lat: 36.01, lon: -5.6, country: 'ES'}],
      legs: [{km: 600, hours: 6, geom: [[-4.07, 40.5], [-5.6, 36.01]], engine: 'ORS camión'}]}});
  assert.deepEqual(s.scenarios[0].legs.map(l => `${l.a}>${l.b}`), ['ALG>TNM', 'TNM>FEZ', 'FEZ>RBA'], 'hueco cerrado');
  const sc = s.scenarios[1];
  assert.equal(sc.name, 'Casa → Tarifa');
  assert.equal(sc.legs[0].a, 'U_a', 'reutiliza tu lugar');
  assert.deepEqual([sc.engine, sc.avoid], ['ors', 'tolls']);
  assert.equal(s.live.osrm[`U_a>${sc.legs[0].b}`].km, 600, 'conserva el trazado calculado');
  assert.ok(!('plan' in s));
  assert.deepEqual(s.settings.mapLayers, ['route', 'places']);
});

test('5 → 6: «Actualizar al abrir» y el recorrido real guardados encendidos de serie pasan a apagados; un apagado elegido se respeta', () => {
  const s = migrate({v: 5, settings: {autoUpdate: true, autoTrace: false, budget: 3}});
  assert.equal(s.v, STATE_VERSION);
  assert.equal(s.settings.autoUpdate, undefined);
  assert.equal(s.settings.autoTrace, false);
  assert.equal(s.settings.budget, 3);
});

test('7: cada pista con id que sale de su contenido (igual en dos móviles), sin repetir', () => {
  const ly = () => ({name: 'p', lines: [[[1, 2], [3, 4]]], pts: []});
  const a = migrate({v: 6, layers: [ly(), ly(), {name: 'q', lines: [], pts: [{lat: 1, lon: 2}]}, {id: 'ya', name: 'r'}]});
  const b = migrate({v: 6, layers: [ly()]});
  assert.equal(a.layers[0].id, b.layers[0].id, 'la misma pista, el mismo id');
  assert.equal(a.layers[1].id, a.layers[0].id + '_2');
  assert.notEqual(a.layers[2].id, a.layers[0].id);
  assert.equal(a.layers[3].id, 'ya');
});

test('7 → 8: el reparto de noches pasa del vehículo activo a los ajustes (Presupuesto) y sale de todos los vehículos', () => {
  const s = migrate({v: 7, vehicleId: 'b', settings: {budget: 3},
    vehicles: [{id: 'a', nights: {camping: 100, libre: 0, hotel: 0}}, {id: 'b', nights: {camping: 10, libre: 30, hotel: 60}}]});
  assert.equal(s.v, STATE_VERSION);
  assert.deepEqual(s.settings.nights, {camping: 10, libre: 30, hotel: 60}, 'el del vehículo activo');
  assert.equal(s.settings.budget, 3);
  assert.ok(s.vehicles.every(v => !('nights' in v)));
  assert.deepEqual(migrate({v: 7, vehicles: [{id: 'a', nights: {hotel: 100}}]}).settings.nights, {hotel: 100}, 'sin activo guardado: el primero; sin ajustes, los crea');
  assert.equal(migrate({v: 7, vehicles: [{id: 'a'}], settings: {}}).settings.nights, undefined, 'sin reparto: el de serie');
  assert.equal(migrate({v: 7, vehicles: [null, 'x']}).v, STATE_VERSION, 'vehículos raros no la rompen');
});

test('8 → 9: de serie, gasolineras a 10 km; el 0 y el 15 de la 2.357.0 se cambian y el 5 elegido se respeta', () => {
  const near = fuelNear => { setState({v: 8, settings: {fuelNear}}); return S.settings.fuelNear; };
  assert.deepEqual([0, 15, 5].map(near), [10, 10, 5]);
  setState({v: STATE_VERSION, settings: {fuelNear: 0}});
  assert.equal(S.settings.fuelNear, 0, 'elegir la media después sí se guarda');
});
