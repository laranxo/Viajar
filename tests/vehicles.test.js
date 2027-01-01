// Tipos de vehículo (js/vehicles.js) y su efecto en el cálculo. Ejecutar: npm test
import {formOpen} from '../js/formui.js';
import {open, save} from './ventana.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {defaultVehicle} from '../js/defaults.js';
import {compute, fuelEur, ferryPrice} from '../js/calc.js';
import {VTYPES, FUELS, typePreset, travelProfile, hasEngine, isFoot, routeProfile, fuelKey, isAwd, vehicleWarnings, nightMix, tollClass, ferryClass, FERRY_CLASSES, shopKind} from '../js/vehicles.js';
import {genericMaint} from '../js/maint.js';
import {t as tr} from '../js/i18n.js';
import {SITE_CATS} from '../js/sites.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

test('cada tipo tiene valores típicos coherentes', () => {
  const keys = Object.keys(defaultVehicle());
  for (const [k, t] of Object.entries(VTYPES)) {
    const p = typePreset(k);
    assert.equal(p.type, k);
    assert.ok(FUELS[p.fuel], `${k}: combustible conocido`);
    assert.deepEqual(Object.keys(p).filter(f => !keys.includes(f)), [], `${k}: solo campos del vehículo`);
    if (hasEngine(p)) assert.ok(p.tanks.length && p.tanks.every(x => x > 0) && p.reserve < p.tanks[0] && p.cons > 0, `${k}: reserva menor que el depósito`);
    else assert.ok(!p.tanks.length && !p.cons && !p.reserve, `${k}: sin motor, sin depósito ni consumo`);
    assert.equal(typeof t.awd, 'boolean');
    assert.ok(t.sites.length && t.sites.every(c => SITE_CATS[c]), `${k}: sitios conocidos`);
    assert.deepEqual(Object.keys(t.nights), ['camping', 'libre', 'hotel'], `${k}: reparto de noches típico`);
    assert.ok(!('nights' in p), `${k}: las noches no son del vehículo`);
    assert.deepEqual(Object.keys(t.v).filter(f => !['fuel', 'occupants', 'trailer'].includes(f)).sort(), Object.keys(VTYPES.camion.v).sort(), `${k}: los mismos campos que el resto`);
  }
});

test('perfil de ruta: camión por tipo, peso o altura; si no, turismo', () => {
  assert.equal(routeProfile({type: 'camion'}), 'hgv');
  assert.equal(routeProfile(typePreset('autocaravana')), 'car', '3,5 t y 3 m justos caben como turismo');
  assert.equal(routeProfile({...typePreset('autocaravana'), mma: 4250}), 'hgv');
  assert.equal(routeProfile({...typePreset('furgoneta'), height: 3.2}), 'hgv');
  assert.equal(routeProfile(typePreset('moto')), 'car');
});

test('combustible de texto libre → clave', () => {
  assert.deepEqual(['gasóleo', 'Diesel', '', undefined, 'gasolina 95', 'Petrol', 'gasoleo', 'gasolina'].map(fuelKey),
    ['gasoleo', 'gasoleo', 'gasoleo', 'gasoleo', 'gasolina', 'gasolina', 'gasoleo', 'gasolina']);
});

test('4x4: lo que diga el vehículo manda sobre su tipo', () => {
  assert.equal(isAwd({type: 'furgoneta', awd: null}), false);
  assert.equal(isAwd({type: 'furgoneta', awd: true}), true);
  assert.equal(isAwd({type: 'camion', awd: false}), false);
});

test('todos los países tienen precio de gasóleo y de gasolina, y el cálculo usa el del vehículo', () => {
  for (const c of Object.keys(DB.countries)) {
    const pl = {country: c};
    assert.notEqual(fuelEur(pl, 1, 'gasoleo').flag, 'supuesto', `${c}: gasóleo`);
    assert.notEqual(fuelEur(pl, 1, 'gasolina').flag, 'supuesto', `${c}: gasolina`);
  }
  const ma = {country: 'MA'};
  S.vehicle.fuel = 'gasolina';
  assert.equal(fuelEur(ma).eur, fuelEur(ma, 1, 'gasolina').eur);
  assert.notEqual(fuelEur(ma).eur, fuelEur(ma, 1, 'gasoleo').eur);
  S.vehicle.fuel = 'gasoleo';
});

test('sin 4x4, la ruta con pistas avisa en rojo; con gasolina por el Sáhara, aviso de dato dudoso', () => {
  const route = DB.routes.find(r => r.legs.some(l => l[2] === 'pista') && r.legs.some(l => /NKC|nuak/i.test(l[1])));
  assert.ok(route, 'hay una ruta base por Mauritania con pistas');
  const sc = newScenario(route);
  const has = (R, re) => R.warn.some(([, t]) => re.test(t));
  assert.ok(!has(compute(sc), /no es 4x4/), 'el Xeito es 4x4');
  Object.assign(S.vehicle, typePreset('coche'));
  const R = compute(sc);
  assert.ok(R.warn.some(([k, t]) => k === 'bad' && /no es 4x4/.test(t)));
  assert.ok(has(R, /gasolina puede faltar/));
  assert.deepEqual(vehicleWarnings({...S.vehicle, awd: true, fuel: 'gasoleo'}, R.legs, R.fuelGap), [], '4x4 de gasóleo: sin avisos');
  setState(null);
});

test('noches: el reparto se normaliza y sin reparto todo es camping', () => {
  assert.deepEqual(nightMix({camping: 30, libre: 30, hotel: 60}), {camping: 0.25, libre: 0.25, hotel: 0.5});
  assert.deepEqual(nightMix({camping: 0, libre: 0, hotel: 0}), {camping: 1, libre: 0, hotel: 0});
  assert.deepEqual(nightMix({}), {camping: 1, libre: 0, hotel: 0});
  assert.deepEqual(nightMix(), {camping: 1, libre: 0, hotel: 0});
  assert.deepEqual(nightMix(null), {camping: 1, libre: 0, hotel: 0});
});

test('perfil de viajero: el tipo propone sitios y noches en los ajustes (una copia), no en el vehículo', () => {
  const st = {};
  travelProfile(st, 'coche');
  assert.deepEqual(st.nights, {camping: 0, libre: 0, hotel: 100});
  assert.deepEqual(st.siteCats, VTYPES.coche.sites);
  st.nights.hotel = 5; st.siteCats.push('x');
  assert.equal(VTYPES.coche.nights.hotel, 100, 'cambiar tus noches no cambia el tipo');
  assert.ok(!VTYPES.coche.sites.includes('x'));
});

test('clase de peaje: por tipo, salvo que el vehículo diga otra', () => {
  assert.deepEqual(['moto', 'coche', 'todoterreno', 'furgoneta', 'autocaravana', 'caravana'].map(t => tollClass({type: t})), [1, 1, 1, 2, 2, 2]);
  assert.equal(tollClass({type: 'camion', axles: 2}), 2);
  assert.equal(tollClass({type: 'camion', axles: 3}), 3);
  assert.equal(tollClass({type: 'coche', tollClass: 2}), 2);
});

test('ferri: moto la mitad que un coche; el Xeito sigue con su tarifa de vehículo alto', () => {
  const f = DB.ferries.find(x => x.price_car_eur != null);
  assert.ok(f, 'hay ferris con precio de coche');
  const moto = ferryPrice(f, typePreset('moto')), coche = ferryPrice(f, typePreset('coche'));
  assert.equal(coche.how, 'clase');
  assert.equal(coche.eur, f.price_car_eur, 'coche de 4,5 m: el «desde» de coche tal cual');
  assert.equal(ferryPrice(f, {...typePreset('coche'), length: 4.8}).eur, f.price_car_eur * FERRY_CLASSES.cocheLargo.k);
  assert.ok(Math.abs(moto.eur / f.price_car_eur - 28 / 55) < 1e-9);
  assert.equal(ferryClass(typePreset('autocaravana')), 'alto');
  assert.equal(ferryClass(typePreset('furgoneta')), 'alto');
  assert.equal(ferryClass({...typePreset('furgoneta'), height: 2.4}), 'camper');
  const xeito = ferryPrice(f, defaultVehicle());
  assert.notEqual(xeito.how, 'clase');
});

test('hotel: las noches de hotel suben la partida de vida y, sin precio, avisan', () => {
  const sc = newScenario(DB.routes[0]);
  const vida = () => compute(sc).cost.vida;
  const camping = vida();
  S.settings.nights = {camping: 0, libre: 100, hotel: 0};
  const libre = vida();
  S.settings.nights = {camping: 0, libre: 0, hotel: 100};
  const R = compute(sc);
  assert.ok(libre < camping && camping < R.cost.vida);
  assert.ok(R.flags.has('hotel'), 'Marruecos no tiene precio de hotel: se usa el de Ajustes');
  const id = S.vehicleId;
  S.vehicles.push({...structuredClone(S.vehicle), id: 'otro', type: 'coche'}); S.vehicleId = 'otro'; // antes, un coche dormía en hotel
  assert.equal(compute(sc).cost.vida, R.cost.vida, 'cambiar de vehículo no cambia cómo duermes');
  S.vehicleId = id;
  setState(null);
});

test('plan orientativo por tipo (con su aviso de fuente) y talleres de OpenStreetMap según el vehículo', () => {
  for (const k of Object.keys(VTYPES)) {
    const m = genericMaint(k);
    assert.ok(m.tasks.length >= 5, k);
    assert.equal(m.plan, 'generico');
    assert.equal(new Set(m.tasks.map(t => t.id)).size, m.tasks.length, `${k}: sin ids repetidos`);
    assert.ok(m.tasks.every(t => t.src === tr('maint.genSrc') && (t.every || t.months)), `${k}: cada tarea con intervalo y fuente`);
  }
  assert.ok(genericMaint('moto').tasks.some(t => t.id === 'cadena'));
  assert.ok(['camion', 'camper'].every(k => ['secador', 'frenos', 'distribucion'].every(id => genericMaint(k).tasks.some(t => t.id === id))), 'los camiones, de cualquier marca, con lo propio de un camión');
  assert.deepEqual(['moto', 'coche', 'autocaravana', 'camion'].map(t => shopKind(typePreset(t))), ['moto', 'coche', 'coche', 'camion']);
  assert.equal(shopKind({...typePreset('autocaravana'), mma: 5000}), 'camion');
});

test('vehículo de ejemplo: avisa la primera vez y deja de avisar al añadir el tuyo o tocar sus datos', async () => {
  await import('./helpers.mjs'); // window, matchMedia… falsos
  const {handler, setRenderer} = await import('../js/events.js');
  const V = await import('../js/views/vehiculo.js'), P = await import('../js/views/panel.js');
  const M = await import('../js/model.js');
  setRenderer(() => {});
  const ev = (k, extra = {}) => ({dataset: {k, ...extra}, value: '', type: 'text', labels: []});
  setState(null); M.S.scenarios.push(newScenario()); M.S.active = M.S.scenarios[0].id;
  assert.equal(M.S.vehicle.example, true, 'primera vez: el Xeito es de ejemplo');
  assert.match(String(V.view()), /vehículo de ejemplo/);
  assert.match(String(P.view()), /vehículo de ejemplo/);
  open('vehAdd');
  const h = String(formOpen().body);
  for (const k of Object.keys(VTYPES)) assert.match(h, new RegExp(`<option value="${k}"`));
  assert.equal(M.S.vehicles.length, 1, 'hasta «Guardar» no se crea nada');
  await save({type: 'furgoneta', name: 'La Furgo'});
  assert.equal(M.S.vehicle.name, 'La Furgo');
  assert.equal(M.S.vehicles.length, 2);
  assert.equal(M.S.vehicle.type, 'furgoneta');
  assert.ok(!('example' in M.S.vehicle), 'el nuevo es del usuario');
  assert.doesNotMatch(String(V.view()), /vehículo de ejemplo/, 'sin aviso');
  open('vehDup'); await save();
  assert.deepEqual([M.S.vehicles.length, M.S.vehicle.name], [3, 'La Furgo (copia)']);
  assert.ok(!('example' in M.S.vehicle));
  M.S.vehicleId = M.S.vehicles[0].id; // volver al Xeito: cambiar su nombre lo hace propio
  await handler('change', 'vehicle')({...ev('name'), value: 'Mi bus'});
  assert.ok(!('example' in M.S.vehicle));
  setState(null); await handler('click', 'vehMine')();
  assert.doesNotMatch(String(V.view()), /vehículo de ejemplo/, '«Es el mío» quita el aviso');
  setState({vehicles: [{name: 'Iveco Xeito'}]});
  assert.ok(!M.S.vehicle.example, 'quien ya tenía vehículo no ve el aviso');
});

test('camión camper: se calcula como camión (ruta, peaje, talleres, ferri alto) con su plan orientativo', () => {
  const V = typePreset('camper');
  assert.equal(routeProfile(V), 'hgv');
  assert.equal(tollClass({...V, axles: 3}), 3);
  assert.equal(shopKind(V), 'camion');
  assert.equal(ferryClass(V), 'alto');
  assert.ok(!isAwd(V), 'no es 4x4 salvo que lo digas');
  assert.ok(isAwd({...V, awd: true}));
  assert.ok(genericMaint('camper').tasks.some(t => t.id === 'celula'));
});

test('bicicleta: sin combustible, peajes, viñetas ni permiso; ruta, talleres y ferri de bici', () => {
  const B = typePreset('bici');
  assert.ok(!hasEngine(B) && hasEngine(typePreset('moto')));
  assert.equal(routeProfile(B), 'bike');
  assert.equal(tollClass(B), 0);
  assert.equal(shopKind(B), 'bici');
  assert.equal(ferryClass(B), 'bici');
  const f = DB.ferries.find(x => x.price_car_eur != null);
  assert.ok(Math.abs(ferryPrice(f, B).eur / f.price_car_eur - 15 / 55) < 1e-9, 'bici: 15 € frente a 55 € del coche');
  // la misma ruta en coche paga combustible y peajes; en bici, nada de eso y sin NaN
  const route = DB.routes.find(r => { setState(null); Object.assign(S.vehicle, typePreset('coche')); return compute(newScenario(r)).cost.peajes > 0; });
  assert.ok(route, 'hay una ruta base con peajes');
  Object.assign(S.vehicle, typePreset('bici'));
  const R = compute(newScenario(route));
  assert.equal(R.litersTotal, 0);
  assert.equal(R.cost.combustible, 0);
  assert.equal(R.cost.peajes, 0);
  assert.ok(Number.isFinite(R.total) && R.total > 0);
  assert.ok(!R.warn.some(([, t]) => /4x4|permiso|gasolinera segura|ZBE|bajas emisiones/i.test(t)), 'sin avisos de motor');
  assert.ok(genericMaint('bici').tasks.some(t => t.id === 'engrase'));
  setState(null);
});

test('a pie: sin motor, ruta a pie, ferri de pasajero, tiendas de montaña, refugios y plan del equipo', () => {
  const P = typePreset('pie');
  assert.ok(!hasEngine(P) && isFoot(P) && !isFoot(typePreset('bici')));
  assert.equal(routeProfile(P), 'foot');
  assert.equal(tollClass(P), 0);
  assert.equal(shopKind(P), 'pie');
  assert.equal(ferryClass(P), 'pie');
  const f = DB.ferries.find(x => x.price_car_eur != null);
  assert.ok(Math.abs(ferryPrice(f, P).eur / f.price_car_eur - 32 / 55) < 1e-9, 'pasajero: 32 € frente a 55 € del coche');
  assert.ok(VTYPES.pie.sites.includes('refugio') && SITE_CATS.refugio.opt, 'los refugios se buscan de serie a pie');
  assert.equal(Math.round(P.speed * 5 / 10) * 10, 20, 'unos 20 km al día de serie');
  const route = DB.routes[0];
  setState(null);
  Object.assign(S.vehicle, P);
  const R = compute(newScenario(route));
  assert.equal(R.litersTotal, 0);
  assert.equal(R.cost.combustible + R.cost.peajes, 0);
  assert.ok(Number.isFinite(R.total) && R.total > 0);
  assert.ok(!R.warn.some(([, t]) => /4x4|permiso|gasolinera segura|ZBE|bajas emisiones/i.test(t)), 'sin avisos de motor');
  assert.ok(genericMaint('pie').tasks.some(t => t.id === 'botas'));
  setState(null);
});

test('valores típicos: copia propia, cambiar los depósitos de un vehículo no cambia su tipo', () => {
  const a = typePreset('furgoneta');
  a.tanks.push(99);
  assert.deepEqual(typePreset('furgoneta').tanks, VTYPES.furgoneta.v.tanks);
  assert.ok(!VTYPES.furgoneta.v.tanks.includes(99));
});

test('cambiar el tipo: la moto pasa a gasolina; el combustible elegido por ti se queda', async () => {
  const {setType, typePreset} = await import('../js/vehicles.js');
  assert.equal(setType({...typePreset('camion')}, 'moto').fuel, 'gasolina');
  assert.equal(setType({...typePreset('moto')}, 'furgoneta').fuel, 'gasoleo');
  const mine = {...typePreset('furgoneta'), fuel: 'gasolina', fuelMine: true};
  assert.equal(setType(setType(mine, 'moto'), 'furgoneta').fuel, 'gasolina', 'lo elegido por ti no se toca, ni de ida ni de vuelta');
  assert.equal(setType({...typePreset('moto')}, 'bici').fuel, 'gasolina', 'sin motor no cambia');
  assert.equal(setType({type: 'nave', fuel: 'gasoleo'}, 'moto').fuel, 'gasolina', 'tipo desconocido: no se rompe');
});
