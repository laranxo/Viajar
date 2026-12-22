// Modo conducción: datos elegibles, llegar con luz y límites de velocidad (js/drive.js, js/driveplan.js, js/speedlimits.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {compute} from '../js/calc.js';
import {tripNow} from '../js/trip.js';
import {DRIVE_IDS, DRIVE_PRESETS, OFFROAD, offroadOrder, driveGroup, driveItems, saveItems, resetItems, moveItem} from '../js/drive.js';
import {VTYPES} from '../js/vehicles.js';
import {lightPlan, placeNow, backBy} from '../js/driveplan.js';
import {SPEED, speedClass, speedLimits} from '../js/speedlimits.js';
import {sunAt} from '../js/stages.js';
import {has} from '../js/i18n.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

test('datos del modo conducción: de serie según el vehículo; lo guardado se limpia y los nuevos se añaden al final', () => {
  const on = L => L.filter(x => x.on).map(x => x.id);
  for (const id of DRIVE_IDS) assert.ok(has(`drv.item.${id}`), `nombre de ${id}`);
  for (const [g, ids] of Object.entries(DRIVE_PRESETS)) {
    assert.deepEqual(on(driveItems(null, g)), ids, `de serie de ${g}`);
    assert.ok(ids.every(id => DRIVE_IDS.includes(id)), `${g}: solo datos que existen`);
    assert.deepEqual(['next', 'mark', 'track', 'alerts', 'sos'].filter(id => !ids.includes(id)), [], `${g}: siempre parada, marcar, pista, avisos y SOS`);
  }
  assert.deepEqual(on(driveItems(null)), DRIVE_PRESETS.truck, 'sin grupo, el camión');
  assert.equal(driveItems(null, 'truck').length, DRIVE_IDS.length - 2, 'se ofrecen todos menos curvas (moto) y volver con luz');
  const has2 = (g, id) => driveItems(null, g).some(x => x.id === id);
  assert.ok(has2('moto', 'curves') && !has2('car', 'curves'), 'curvas solo en moto');
  assert.ok(has2('foot', 'back') && has2('bike', 'back') && has2('awd', 'back') && !has2('car', 'back'), 'volver con luz sin motor y en 4x4');
  assert.equal(driveGroup('pie'), 'foot');
  const foot = driveItems(null, 'foot').map(x => x.id);
  assert.ok(!['fuel', 'limits', 'gauge', 'speed', 'curves'].some(id => foot.includes(id)), 'a pie: sin combustible, límites, gálibos ni velocidad');
  // a pie iba con la bici: sin lista propia, se usa la de la bici (lo que no aplica se quita)
  const fromBike = driveItems({bike: [{id: 'water', on: true}, {id: 'next', on: false}]}, 'foot');
  assert.deepEqual(fromBike.slice(0, 2), [{id: 'water', on: true}, {id: 'next', on: false}]);
  // grupo de cada tipo de vehículo: ninguno sin grupo propio
  for (const type of Object.keys(VTYPES)) assert.ok(DRIVE_PRESETS[driveGroup(type)], type);
  assert.equal(driveGroup('camper'), 'home');
  assert.equal(driveGroup('raro'), 'truck');
  // la bici: ni combustible ni límites, tampoco si estaban guardados
  const bike = driveItems([{id: 'fuel', on: true}, {id: 'limits', on: true}], 'bike').map(x => x.id);
  assert.ok(!bike.includes('fuel') && !bike.includes('limits'));
  assert.ok(!bike.includes('gauge'), 'ni gálibos');
  assert.equal(bike.length, DRIVE_IDS.length - 4, 'ni curvas');
  // lo guardado: orden guardado, sin repetidos ni desconocidos; los de serie que falten, encendidos detrás
  const saved = [{id: 'sos', on: true}, {id: 'nada', on: true}, {id: 'next', on: false}, {id: 'sos', on: false}, null, 'x'];
  const L = driveItems({car: saved}, 'car');
  assert.deepEqual(L.slice(0, 2), [{id: 'sos', on: true}, {id: 'next', on: false}]);
  assert.equal(L.length, DRIVE_IDS.length - 2); // el coche: sin curvas ni volver con luz
  assert.deepEqual(on(L), ['sos', ...DRIVE_PRESETS.car.filter(id => !['sos', 'next'].includes(id))], 'nuevos de serie, encendidos');
  assert.deepEqual(driveItems({car: saved}, 'moto'), driveItems(null, 'moto'), 'lo de un grupo no cambia otro');
  assert.deepEqual(driveItems(saved, 'moto').slice(0, 2), L.slice(0, 2), 'la lista de antes vale para el vehículo de ahora');
  assert.deepEqual(driveItems({no: 'lista'}, 'car'), driveItems(null, 'car'));
  assert.deepEqual(driveItems('x', 'car'), driveItems(null, 'car'));
});

test('guardar y volver a los de serie: solo el grupo del vehículo de ahora', () => {
  const a = [{id: 'sos', on: true}], b = [{id: 'next', on: true}];
  assert.deepEqual(saveItems(null, 'car', a), {car: a});
  assert.deepEqual(saveItems({moto: b}, 'car', a), {moto: b, car: a});
  assert.deepEqual(saveItems(b, 'car', a), {car: a}, 'la lista de antes pasa a ser la del grupo');
  assert.deepEqual(resetItems({moto: b, car: a}, 'car'), {moto: b});
  assert.equal(resetItems({car: a}, 'car'), null);
  assert.equal(resetItems(b, 'car'), null);
  assert.equal(resetItems(null, 'car'), null);
});

test('subir y bajar un dato: no se sale de la lista ni cambia la de entrada', () => {
  const L = driveItems(null), up = moveItem(L, 'mark', -1);
  assert.deepEqual(up.slice(0, 2).map(x => x.id), ['mark', 'next']);
  assert.equal(L[0].id, 'next', 'la de entrada no cambia');
  assert.deepEqual(moveItem(L, 'next', -1).map(x => x.id), L.map(x => x.id), 'el primero no sube');
  assert.deepEqual(moveItem(L, L.at(-1).id, 1).map(x => x.id), L.map(x => x.id), 'el último no baja');
  assert.deepEqual(moveItem(L, 'nada', 1).map(x => x.id), L.map(x => x.id));
});

test('llegar con luz: hora de llegada con tu media, luz que queda, aviso de noche y última parada con luz', () => {
  const leg = (km, name, terrain = 'asfalto') => ({km, liters: km / 4, l: {terrain}, A: {name: 'x'}, B: {name}});
  const legs = [leg(100, 'B'), leg(100, 'C'), leg(200, 'D'), leg(0, 'E', 'ferry'), leg(50, 'F')];
  const at = {lat: 40.4, lon: -3.7}, day = new Date('2026-12-18T12:00:00Z');
  const sun = sunAt(day, at.lat, at.lon);
  assert.ok(sun.set > day.getTime() && sun.rise < day.getTime(), 'en Madrid a mediodía hay sol');
  // 3 h antes de la puesta, a 50 km/h: llega a B (50 km) con luz y con luz llega hasta C (150 km), no a D (350 km)
  const now = sun.set - 3 * 36e5, P = lightPlan(legs, 0, 50, 50, 50, at, now);
  assert.equal(P.eta, now + 36e5);
  assert.equal(P.dark, false);
  assert.deepEqual(P.reach, {name: 'C', km: 150});
  // 30 min antes de la puesta: llega de noche y no llega con luz a ninguna parada
  const late = lightPlan(legs, 0, 50, 50, 50, at, sun.set - 18e5);
  assert.equal(late.dark, true);
  assert.equal(late.reach, null);
  // el ferri corta la cuenta: desde D no se pasa a F aunque haya luz de sobra
  assert.deepEqual(lightPlan(legs, 2, 0, 200, 100, at, sun.rise + 60e3).reach, {name: 'D', km: 200});
  // de noche: sin hora de llegada «con luz» y con la hora a la que amanece (la de mañana si ya se puso)
  const night = lightPlan(legs, 0, 0, 100, 50, at, sun.set + 36e5);
  assert.equal(night.night, true);
  assert.ok(night.rise > sun.set && night.rise - sun.rise > 23 * 36e5, 'amanece mañana');
  const dawn = lightPlan(legs, 0, 0, 100, 50, at, sun.rise - 36e5);
  assert.equal(dawn.rise, sun.rise, 'antes del alba, el de hoy');
  // sin velocidad media no hay hora de llegada; en un ferri tampoco
  assert.equal(lightPlan(legs, 0, 0, 100, 0, at, now).eta, null);
  assert.equal(lightPlan(legs, 3, 0, 0, 50, at, now).eta, null);
  assert.deepEqual(lightPlan(legs, 0, 0, 100, 50, {lat: 89, lon: 0}, now), {polar: true});
  // California a las 17:30 de julio (00:30 UTC del día siguiente): aún es de día, con el sol del día solar de allí
  const ca = {lat: 34, lon: -118}, eve = Date.parse('2026-07-02T00:30:00Z'), C = lightPlan(legs, 0, 0, 50, 50, ca, eve);
  assert.equal(C.night, false, 'no es de noche en California a media tarde');
  assert.ok(C.set > eve && C.set - eve < 4 * 36e5, 'se pone en menos de 4 h');
  // Japón a las 8 de la mañana (23:00 UTC del día anterior): de día
  assert.equal(lightPlan(legs, 0, 0, 50, 50, {lat: 35.7, lon: 139.7}, Date.parse('2026-12-17T23:00:00Z')).night, false);
});

test('dónde estás: el GPS si es reciente; si no, el punto del tramo; el país, el de la mitad en la que vas', () => {
  const L = {km: 100, l: {terrain: 'ferry'}, A: {lat: 1, lon: 2, country: 'ES'}, B: {lat: 3, lon: 4, country: 'FR'}};
  assert.deepEqual(placeNow(L, 10, null, 1000), {lat: 1, lon: 2, country: 'ES', gps: false});
  assert.equal(placeNow(L, 60, null, 1000).country, 'FR');
  const F = {lat: 5, lon: 6, at: 1000};
  assert.deepEqual(placeNow(L, 10, F, 1000 + 60e3), {lat: 5, lon: 6, country: 'ES', gps: true});
  assert.equal(placeNow(L, 10, F, 1000 + 3 * 60e3).gps, false, 'una lectura de hace 3 min ya no vale');
});

test('límites de velocidad: clase según tu vehículo, con fuente oficial; sin fuente no se inventan', () => {
  assert.equal(speedClass({type: 'bici'}), null);
  assert.equal(speedClass({type: 'moto', mma: 450}), 'moto');
  assert.equal(speedClass({type: 'coche', mma: 1900}), 'car');
  assert.equal(speedClass({type: 'caravana', mma: 3500, trailer: 1300}), 'trailer');
  assert.equal(speedClass({type: 'camion', mma: 10000}), 'heavy');
  assert.equal(speedClass({type: 'autocaravana', mma: 4200}), 'heavy', 'la MMA del vehículo del usuario, no la del tipo');
  const car = speedLimits('ES', {type: 'coche', mma: 1900});
  assert.deepEqual(car.vals, ['30/50', 90, 120]);
  assert.equal(car.unit, 'km/h');
  assert.match(car.src.url, /^https:\/\/europa\.eu\/youreurope\/.*spain/);
  assert.deepEqual(car.doubt, [], 'España: 30/50 según los carriles, lo dice la fuente');
  assert.deepEqual(speedLimits('FR', {type: 'coche'}).doubt, ['pair'], 'Francia: 130/110 sin decir cuál es cuál');
  const truck = speedLimits('HR', {type: 'camion', mma: 10000});
  assert.deepEqual([truck.vals, truck.doubt], [[50, 80, 90], []]);
  assert.deepEqual(speedLimits('IT', {type: 'camion', mma: 18000}).vals, [50, 70, 80], 'Italia: más de 12 t');
  assert.deepEqual(speedLimits('IT', {type: 'camion', mma: 10000}).vals, [50, 80, 100]);
  assert.deepEqual(speedLimits('HR', {type: 'camper', mma: 7490}).doubt, ['motorhome'], 'camper pesado: es el de camiones, dudoso');
  const gb = speedLimits('GB', {type: 'autocaravana', mma: 4200});
  assert.deepEqual([gb.unit, gb.row, gb.vals, gb.doubt], ['mph', 'motorhome', [30, '50/60', 70], []]);
  const gbT = speedLimits('GB', {type: 'camion', mma: 12000});
  assert.deepEqual([gbT.row, gbT.doubt], ['heavy7', ['gb']], 'Reino Unido, más de 7,5 t: dudoso por Escocia');
  assert.deepEqual(speedLimits('GB', {type: 'camper', mma: 8000}).doubt, ['gb'], 'autocaravana de más de 7,5 t: sin fila en GOV.UK');
  assert.deepEqual(speedLimits('FR', {type: 'caravana', mma: 3500, trailer: 1300}), {none: 'class'}, 'Francia: la fuente no da remolque');
  assert.deepEqual(speedLimits('US', {type: 'coche'}), {none: 'state'});
  assert.deepEqual(speedLimits('MA', {type: 'coche'}), {none: 'country'});
  assert.deepEqual(speedLimits('ES', {type: 'bici'}), {none: 'bike'});
  for (const [cc, C] of Object.entries(SPEED)) {
    assert.ok(DB.countries[cc], `${cc} es un país de la base`);
    assert.match(C.src.url, /^https:\/\//); assert.match(C.src.date, /^\d{4}-\d\d-\d\d$/);
    for (const k of ['car', 'moto', 'heavy']) assert.equal(C[k]?.length, 3, `${cc} ${k}`);
  }
  for (const k of ['bike', 'state', 'class', 'country', 'why.pair', 'why.motorhome', 'why.gb']) assert.ok(has(`drv.lim.${k}`));
});

test('la última gasolinera con margen: la más lejana a la que llegas sin tocar la reserva', () => {
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_TRANS'))), usable = R.cap - S.vehicle.reserve;
  const full = tripNow(R, 0, R.cap, usable), low = tripNow(R, 0, S.vehicle.reserve + 1, usable);
  assert.ok(full.fuelLast && full.toLast >= full.toFuel, 'con el depósito lleno, igual o más lejos que la siguiente');
  assert.ok(full.fuelLast.liters <= R.cap - S.vehicle.reserve + 1e-6);
  assert.ok(!low.fuelLast || low.toLast < full.toLast, 'con poco, más cerca o ninguna');
  assert.equal(tripNow(R, 0, null, usable).fuelLast, null);
  assert.ok(['gasolinera', 'lugar'].includes(full.fuelLast.kind), 'ni un puerto ni la llegada: no se sabe si venden combustible');
  // con combustible de sobra para toda la ruta, la última gasolinera de verdad, no la llegada
  const all = tripNow(R, 0, 1e6, usable);
  assert.ok(all.fuelLast.kind !== 'llegada' && all.fuelLast.kind !== 'puerto');
});

test('4x4 en pista: lo del roadbook sube detrás de la siguiente parada, sin repetir ni perder nada', () => {
  const car = DRIVE_PRESETS.car;
  const R = offroadOrder(car);
  assert.deepEqual(R.slice(0, 1 + OFFROAD.length), ['next', ...OFFROAD]);
  assert.equal(new Set(R).size, R.length, 'sin repetidos');
  assert.ok(car.every(id => R.includes(id)), 'no se pierde nada');
  assert.deepEqual(offroadOrder(['sos', 'trip']).slice(0, OFFROAD.length), OFFROAD, 'sin siguiente parada al principio, va primero');
  assert.equal(offroadOrder([]).length, OFFROAD.length);
});

test('hora para volver con luz: a pie, Naismith ida y vuelta; tarde si ya no da', () => {
  const now = Date.UTC(2026, 5, 1, 12), set = now + 6 * 36e5, pie = {type: 'pie', speed: 4};
  // 10 km hechos: 2 h de vuelta (5 km/h); lo que sigas andando también hay que deshacerlo: (6 − 2) / 2 = 2 h más
  assert.equal(backBy(set, 10, pie, now), now + 2 * 36e5);
  assert.ok(backBy(set, 40, pie, now) < now, 'a 40 km (8 h de vuelta) ya es tarde');
  assert.equal(backBy(set, 30, {type: 'bici', speed: 15}, now), now + 2 * 36e5, 'en bici, a tu velocidad');
});
