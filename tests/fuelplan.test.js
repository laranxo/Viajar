// Plan de repostajes (js/fuelplan.js): estrategias, opciones, lo que se ahorra al saltarse países y su pantalla.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import './fakeidb.mjs';
import {fresh} from './helpers.mjs';
import {S, DB, setState, newScenario, place} from '../js/model.js';
import {compute, skipKey, boughtInLeg, skipPlace, fuelEur, fuelOption} from '../js/calc.js';
import {pricesNotice} from '../js/views/combustible.js';
import {simulateFuel, planFuel, compareFuel, fuelSavings, skippedCountries, autoMin, FUEL_MODES, MIN_STOP_EUR} from '../js/fuelplan.js';
import * as store from '../js/store.js';
import {loadPrices, pricesOf, roadStops} from '../js/pumpprices.js';

const st = eur => eur == null ? null : {eur, local: eur, cur: 'EUR', flag: 'confirmado'};
/** Tramos [litros, país]; el lugar de salida de cada uno se llama P0, P1… */
const legsOf = l => l.map(([liters, country], i) => ({liters, km: liters * 5, A: {id: `P${i}`, name: `P${i}`, country}, B: {id: `P${i + 1}`, name: `P${i + 1}`, country: l[i + 1]?.[1] || country}}));
const ctx = (l, prices, o = {}) => { const stops = prices.map(st); return {legs: legsOf(l), stops, pick: stops, cap: 500, reserve: 50, fuel0: 50, margin: 0, min: 40, minStop: 10, skip: () => false, ...o}; };

/** Todas las formas de repostar en múltiplos de step litros: la referencia contra la que se mide el plan. */
function brute(L, P, cap, reserve, fuel, perStop, step = 50) {
  const go = (i, f) => {
    if (i === L.length) return 0;
    let best = Infinity;
    for (let b = 0; f + b <= cap; b += step) {
      if (b && P[i] == null) break;
      if (f + b - L[i] < reserve) continue;
      best = Math.min(best, (b ? b * P[i] + perStop : 0) + go(i + 1, f + b - L[i]));
    }
    return best;
  };
  return go(0, fuel);
}

test('el plan es el más barato de todos los posibles (contra una búsqueda exhaustiva)', () => {
  let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  let n = 0;
  for (let k = 0; k < 150; k++) {
    const L = Array.from({length: 5}, () => 50 * (1 + rnd(4))), P = L.map((_, i) => i && rnd(5) === 0 ? null : 1 + rnd(10) / 10), perStop = [0, 10, 40][k % 3];
    const want = brute(L, P, 400, 50, 50, perStop + 0.01);
    if (want === Infinity) continue;
    const r = simulateFuel(legsOf(L.map(l => [l, 'ES'])), P.map(st), 400, 50, 50, 'opt', {min: 1, perStop});
    assert.ok(Math.abs(r.cost + r.refuels.length * (perStop + 0.01) - want) < 1e-6, `${L} · ${P} · ${perStop}: ${r.cost} frente a ${want}`);
    assert.ok(r.track.every(f => f >= 50 - 1e-6) && !r.low.length);
    n++;
  }
  assert.ok(n > 100, `${n} rutas con solución`);
});

test('pocas paradas: no para por ahorrar menos de lo que diga el usuario', () => {
  // parar también en P1 ahorra 100 l × 0,05 = 5 €
  const c = ctx([[100, 'ES'], [100, 'ES'], [100, 'ES']], [1.5, 1.45, 1.5]);
  assert.equal(planFuel(c, 'barato').refuels.length, 2, 'ahorra más de 2 €: para');
  assert.equal(planFuel(c, 'pocas').refuels.length, 1, 'menos de 10 €: no para');
  assert.equal(planFuel({...c, minStop: 3}, 'pocas').refuels.length, 2);
  assert.ok(MIN_STOP_EUR < 5);
  const cents = ctx([[100, 'ES'], [100, 'ES']], [1.5, 1.49]);
  assert.equal(planFuel(cents, 'barato').refuels.length, 1, 'por 1 € no para ni lo más barato');
});

test('llenar siempre: llena si no llega a la siguiente parada, aunque el tramo que viene no tenga gasolinera', () => {
  const c = ctx([[100, 'ES'], [100, 'ES'], [100, 'ES'], [100, 'ES']], [1, null, 1, 1], {fuel0: 200});
  const r = planFuel(c, 'lleno');
  assert.deepEqual(r.refuels.map(x => [x.i, x.liters]), [[0, 300]], 'con 200 l no llega a P2 con la reserva');
  assert.ok(!r.low.length);
});

test('no repostar en un país: se salta, y solo se reposta allí si no hay otra forma de llegar', () => {
  const L = [[200, 'ES'], [200, 'FR'], [100, 'FR'], [100, 'DE']], P = [1.6, 1.2, 1.2, 1.6], skip = i => L[i][1] === 'FR';
  for (const m of FUEL_MODES) {
    const r = planFuel(ctx(L, P, {cap: 600, skip}), m);
    assert.ok(r.refuels.every(x => x.country !== 'FR' && !x.forced), `${m}: nada en Francia`);
    assert.ok(!r.low.length, m);
    const small = planFuel(ctx(L, P, {cap: 300, skip}), m);
    assert.ok(small.refuels.some(x => x.country === 'FR' && x.forced), `${m}: con 300 l no hay más remedio`);
    assert.ok(!small.low.length, `${m}: nunca seco por respetar la elección`);
  }
});

test('margen extra: se llega con él, y si no cabe manda la reserva', () => {
  const c = ctx([[200, 'ES'], [200, 'ES']], [1.5, 1.2], {margin: 60});
  for (const m of FUEL_MODES) planFuel(c, m).track.forEach(f => assert.ok(f >= 110 - 1e-6, `${m}: ${f}`));
  const tight = planFuel(ctx([[420, 'ES'], [100, 'ES']], [1.5, 1.2], {margin: 60}), 'barato');
  assert.deepEqual(tight.tight, [0], 'y se dice en qué tramo');
  assert.ok(!tight.low.length, 'sin sitio para el margen, la reserva sigue intacta');
});

test('repostaje mínimo de serie: 40 l, o un cuarto de lo útil en depósitos pequeños', () => {
  assert.deepEqual([450, 160, 50, 12, 0].map(autoMin), [40, 40, 13, 3, 1]);
  const r = planFuel(ctx([[10, 'ES'], [10, 'ES'], [10, 'ES']], [1.9, 1, 1.9], {cap: 20, reserve: 3, fuel0: 13, min: 4}), 'barato');
  assert.deepEqual(r.refuels.map(x => [x.i, x.liters]), [[1, 17], [2, 3]], 'una moto: llena en la barata y luego lo justo para acabar');
});

test('ahorro por países: lo que se gasta en cada uno, comprado dónde y a qué precio', () => {
  const L = [[100, 'ES'], [200, 'FR'], [100, 'DE']], c = ctx(L, [1.4, 1.8, 1.7], {fuel0: 100}), sim = planFuel(c, 'barato');
  assert.deepEqual(sim.refuels.map(x => x.country), ['ES']);
  const F = fuelSavings(c, sim, leg => [{c: leg.A.country, eur: c.stops[c.legs.indexOf(leg)].eur, part: 1}]);
  assert.deepEqual(skippedCountries(F.countries).map(x => x.c), ['FR', 'DE'], 'de más a menos ahorro');
  assert.ok(Math.abs(F.countries.FR.saving - 200 * 0.4) < 1e-6 && Math.abs(F.countries.DE.saving - 100 * 0.3) < 1e-6);
  assert.equal(Math.round(F.countries.FR.from.ES), 200);
  assert.equal(F.countries.ES.own, 100, 'primero se gasta lo que ya llevabas, sin ahorro que contar');
  assert.equal(F.countries.ES.saving, 0);
  const s = F.stops[0];
  assert.equal(Math.round(s.saving), 110, 'el ahorro de la parada es el de los países donde se gasta');
  assert.deepEqual([s.to.name, s.km, s.passed.map(p => p.name)], ['P3', 2000, ['P1', 'P2']]);
});

test('comparación: frente a llenar a precio medio; lo que sobra vale lo que costó y no es ganancia', () => {
  const c = ctx([[200, 'ES'], [200, 'ES'], [200, 'ES']], [1.8, 1.2, 1.6]), saving = (x, m) => compareFuel(x, planFuel(x, m)).saving;
  assert.ok(saving(c, 'barato') > 0 && saving(c, 'barato') >= saving(c, 'pocas') - 1e-9);
  assert.ok(Math.abs(saving(c, 'lleno')) < 1e-9);
  assert.ok(saving({...c, pick: c.stops.map(s => ({...s, eur: s.eur - 0.1}))}, 'lleno') > 0, 'elegir la gasolinera también ahorra');
  // con gasolinera barata al salir no se llena de más al final del viaje
  const end = ctx([[77, 'ES']], [1.7], {fuel0: 0}), r = planFuel({...end, pick: [st(1.5)]}, 'barato');
  assert.equal(Math.round(r.refuels[0].liters), 127);
});

test('quedarse seco no abarata: los litros que faltan cuentan en la comparación', () => {
  // con la media solo se reposta en la salida y no llega; parando en la carretera, sí
  const c = ctx([[30, 'ES'], [30, 'ES']], [1.5, null], {cap: 50, reserve: 7, fuel0: 50, min: 10}), pick = [st(1.5), st(1.4)];
  const plan = planFuel({...c, pick}, 'barato');
  assert.ok(plan.fuelEnd >= 7 - 1e-6 && compareFuel({...c, pick}, plan).saving > 0);
  assert.ok(planFuel(c, 'barato').short > 0);
});

test('lo que ya llevabas o te sobra al llegar no es ahorro ni pérdida, sea cual sea el precio usado', () => {
  const full = ctx([[66, 'ES']], [1.7], {fuel0: 500});
  assert.equal(compareFuel(full, planFuel({...full, pick: [st(1.2)]}, 'barato')).saving, 0, 'nadie reposta: cero');
  // la última gasolinera es la más cara: aun así, «lo más barato» compra solo lo que hace falta
  const up = ctx([[100, 'ES'], [100, 'FR']], [1.2, 2], {fuel0: 60}), r = planFuel(up, 'barato');
  assert.equal(Math.round(r.refuels[0].liters), 190); assert.ok(Math.abs(compareFuel(up, r).saving) < 1e-9);
});

test('antes de un país que se evita se puede comprar poco: no obliga a llenar en la cara', () => {
  const L = [[50, 'ES'], [100, 'ES'], [20, 'FR']];
  const r = planFuel(ctx(L, [1.4, 2.1, 1.9], {fuel0: 210, skip: i => L[i][1] === 'FR'}), 'barato');
  assert.ok(r.cost < 60, `${r.cost} €`);
});

test('comparar opciones: cambia un ajuste sin tocar los tuyos', () => {
  fresh();
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_NORTE'))), before = JSON.stringify(S.settings);
  const [a, b, c] = FUEL_MODES.map(fuelMode => fuelOption(R, {fuelMode}));
  assert.ok(Math.abs(a.saving - R.fuelCompare.saving) < 1e-9, 'el tuyo sale igual');
  assert.ok(a.saving >= b.saving && b.saving > c.saving && b.stopsOpt <= a.stopsOpt);
  // qué ruta gana paradas con «pocas» depende de los precios de cada revisión mensual: basta con que alguna lo haga
  assert.ok(DB.routes.some(route => {
    const r = compute(newScenario(route)), [x, y, z] = FUEL_MODES.map(fuelMode => fuelOption(r, {fuelMode}));
    return x.saving >= y.saving && y.saving > z.saving && y.stopsOpt < x.stopsOpt;
  }), 'alguna ruta base con menos paradas a cambio de algo de ahorro');
  assert.ok(fuelOption(R, {fuelSkip: ['DE']}).refuels.every(x => x.country !== 'DE' || x.forced));
  assert.equal(JSON.stringify(S.settings), before);
});

test('los precios que solo sirven para comparar no dan avisos de dato dudoso', () => {
  fresh();
  const sc = newScenario(null), W = () => compute(sc).used.map(d => d.id);
  sc.legs = [{a: DB.places.find(p => p.country === 'TR').id, b: DB.places.find(p => p.country === 'GE').id, terrain: 'convencional'}]; sc.days = {};
  assert.ok(!W().some(id => id.startsWith('GE.combustible')), 'en Georgia no se reposta');
});

test('en todas las rutas base: las opciones se respetan, nada sale NaN y el combustible cuadra', () => {
  fresh();
  for (const route of DB.routes) for (const [mode, margin] of [['barato', 0], ['pocas', 100], ['lleno', 50]]) {
    Object.assign(S.settings, {fuelMode: mode, fuelMargin: margin});
    const R = compute(newScenario(route)), C = Object.values(R.fuelSaved.countries), at = `${route.id} ${mode}`;
    const bought = R.refuels.reduce((a, x) => a + x.liters, 0);
    assert.ok(Math.abs(R.fuel0 + bought - R.litersTotal - R.fuelEnd) < 0.01, `${at}: inicial + comprado − gastado = final`);
    assert.ok(Math.abs(C.reduce((a, x) => a + x.liters, 0) - R.litersTotal) < 0.01, at);
    assert.ok(Math.abs(C.reduce((a, x) => a + x.saving, 0) - R.fuelSaved.stops.reduce((a, x) => a + x.saving, 0)) < 0.01, `${at}: por país y por parada, lo mismo`);
    assert.ok(Number.isFinite(R.fuelCompare.saving) && Number.isFinite(R.total), at);
  }
});

test('ajustes: valores de serie, basura fuera y parada o país evitados de verdad en el cálculo', () => {
  fresh();
  assert.deepEqual([S.settings.fuelMode, S.settings.fuelNear, S.settings.fuelSkip, S.settings.fuelMin], ['barato', 10, [], null]);
  setState({...JSON.parse(JSON.stringify(S)), settings: {...S.settings, fuelMode: 'gratis', fuelNear: 7, fuelSkip: ['FR', 3, null], fuelMinStop: -4, fuelMin: 'x', fuelMargin: NaN}});
  assert.deepEqual([S.settings.fuelMode, S.settings.fuelNear, S.settings.fuelSkip, S.settings.fuelMin, S.settings.fuelMargin], ['barato', 10, ['FR'], null, 0]);
  fresh();
  const sc = newScenario(DB.routes.find(r => r.id === 'R_BALC_TR')), first = compute(sc).refuels[0];
  S.settings.fuelSkip = [skipKey(first.place)];
  assert.ok(compute(sc).refuels.every(x => x.place.id !== first.place.id || x.forced));
  S.settings.fuelSkip = [first.country];
  assert.ok(compute(sc).refuels.every(x => x.country !== first.country || x.forced));
});

test('precio por gasolinera: con precios guardados se paga ese; sin ellos, la media del país', async () => {
  fresh();
  const sc = newScenario(null);
  sc.legs = [{a: 'ALM', b: 'BCN', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; sc.days = {ES: 3};
  S.settings.initialFuel = 0; S.settings.fuelNear = 5;
  const p = place('ALM'), avg = fuelEur(p).eur;
  assert.equal(compute(sc).refuels[0].eurL, avg, 'sin precios descargados');
  await store.set('prices:ES', {date: '2026-12-18', src: 'miteco_eess', s: [
    [p.lat + 0.08, p.lon, 1.001, 1.1, 'A 9 km', '2026-12-18'], [p.lat + 0.01, p.lon, 1.101, 1.2, 'A 1 km', '2026-12-18']]});
  await loadPrices(['ES']);
  const at5 = compute(sc);
  assert.deepEqual([at5.refuels[0].eurL, at5.refuels[0].station.name], [1.101, 'A 1 km']);
  assert.ok(at5.fuelCompare.saving > 0 && at5.fuelSaved.stops[0].saving > 0, 'elegirla ahorra frente a la media');
  S.settings.fuelNear = 10;
  assert.equal(compute(sc).refuels[0].station.name, 'A 9 km');
  assert.ok(compute(sc, 'des').refuels[0].eurL > 1.001, 'la hipótesis desfavorable también encarece la gasolinera');
  S.settings.fuelNear = 0;
  assert.equal(compute(sc).refuels[0].eurL, avg);
});

test('gasolineras de carretera: con el trazado real, el plan para en las baratas a menos de 10 km de la ruta', async () => {
  const A = place('ALM'), B = place('BCN'), sc = newScenario(null), at = f => [A.lat + (B.lat - A.lat) * f, A.lon + (B.lon - A.lon) * f];
  fresh();
  sc.legs = [{a: 'ALM', b: 'BCN', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; sc.days = {ES: 3};
  Object.assign(S.settings, {initialFuel: 300, fuelMin: 0});
  const [la, lo] = at(.5), es = pricesOf('ES');
  es.s.push([la + 0.03, lo, 0.9, 0.9, 'Barata de paso', '2026-12-18'], [la + 0.5, lo, 0.5, 0.5, 'Lejos de la ruta', '2026-12-18']);
  assert.ok(compute(sc).refuels.every(x => !x.place.road), 'sin trazado real no se sabe por dónde pasa la carretera');
  S.live.osrm['ALM>BCN'] = {km: 800, geom: [0, .25, .5, .75, 1].map(f => at(f).reverse())};
  Object.assign(S.vehicle, {tanks: [400], cons: 40, reserve: 50});
  const R = compute(sc), x = R.refuels.find(r => r.place.road);
  assert.equal(x.place.name, 'Barata de paso');
  assert.ok(x.station.km < 10 && x.country === 'ES' && x.eurL === 0.9);
  assert.ok(Math.abs(R.fuel0 + R.refuels.reduce((a, r) => a + r.liters, 0) - R.litersTotal - R.legs.at(-1).fuelEnd) < 0.01, 'el combustible cuadra al final del tramo');
  assert.ok(Math.abs(Object.values(R.fuelSaved.countries).reduce((a, c) => a + c.liters, 0) - R.litersTotal) < 0.01);
  assert.ok(Math.abs(R.fuelCompare.saving - fuelOption(R, {}).saving) < 1e-9);
  assert.ok(R.fuelCompare.saving > fuelOption(R, {fuelNear: 0}).saving, 'ahorra más que con la media');
  // el tramo largo ya no es «sin gasolinera segura» y nada dice que no llegas
  assert.equal(R.fuelGap.max.to === 'Barata de paso' || R.fuelGap.max.from === 'Barata de paso', true);
  assert.ok(R.fuelGap.max.km < 800);
  // un país que se evita no tapa a la gasolinera del otro en un tramo que cruza la frontera
  const cross = {A, B: {...B, country: 'FR'}, l: sc.legs[0], km: 800};
  pricesOf('ES').s.push([...at(.52), 0.8, 0.8, 'En el país evitado', '2026-12-18']);
  await store.set('prices:FR', {date: '2026-12-18', src: 'prix_carb', s: [[...at(.53), 1.6, 1.6, 'Francesa', '2026-12-18']]}); await loadPrices(['FR']);
  const names = skip => roadStops(cross, 'gasoleo', 10, new Set(skip), [true, true]).map(x => x.place.name);
  assert.ok(names([]).includes('En el país evitado') && names(['ES']).includes('Francesa') && !names(['ES']).includes('En el país evitado'));
  // cerca de una parada donde no se puede repostar, la gasolinera sí cuenta
  pricesOf('ES').s.push([A.lat, A.lon + 0.01, 0.7, 0.7, 'Junto a la salida', '2026-12-18']);
  const near = ok => roadStops({...cross, km: 799}, 'gasoleo', 10, new Set(), [ok, true]).some(x => x.place.name === 'Junto a la salida');
  assert.deepEqual([near(true), near(false)], [false, true]);
  pricesOf('ES').s.splice(-2); pricesOf('FR').s.length = 0;
  // el mismo tramo de vuelta: el trazado guardado vale en los dos sentidos
  const back = newScenario(null); back.legs = [{...sc.legs[0], a: 'BCN', b: 'ALM'}]; back.days = {ES: 3};
  assert.ok(compute(back).refuels.some(r => r.place.name === 'Barata de paso'));
  // «No parar aquí»: se busca otra, y se puede volver a poner con su nombre
  S.settings.fuelSkip = [skipKey(x.place)];
  assert.ok(compute(sc).refuels.every(r => r.place.name !== 'Barata de paso'));
  assert.equal(skipPlace(S.settings.fuelSkip[0]).name, 'Barata de paso');
  // lo que se evita se usa si no se llega sin ello, y se dice
  Object.assign(S.vehicle, {tanks: [250]}); Object.assign(S.settings, {initialFuel: 250});
  for (const skip of [[skipKey(x.place)], ['ES']]) {
    S.settings.fuelSkip = skip;
    const f = compute(sc).refuels.find(r => r.place.name === 'Barata de paso');
    assert.ok(f?.forced, 'repostaje a la fuerza evitando ' + skip);
  }
  // a mitad de tramo, los litros del plan cuentan lo repostado por el camino
  S.settings.fuelSkip = [];
  const P = compute(sc), mid = P.refuels.find(r => r.place.road), early = P.refuels.filter(r => !r.place.road).reduce((a, r) => a + r.liters, 0);
  assert.equal(boughtInLeg(P, 0, 0), 0);
  assert.ok(Math.abs(boughtInLeg(P, 0, 10) - early) < 0.01);
  assert.ok(Math.abs(boughtInLeg(P, 0, 700) - early - mid.liters) < 0.01);
});

test('aviso de los precios usados: países, día y dónde falta; nada si se elige la media', async () => {
  fresh();
  const sc = S.scenarios[0];
  sc.legs = [{a: 'ALM', b: 'BCN', terrain: 'convencional', km: null, toll: null, ferryEur: null}]; sc.days = {ES: 3};
  const note = () => String(pricesNotice(compute(sc)));
  assert.match(note(), /a menos de 10 km de tu ruta en España \(precios del 18 dic 2026\)/);
  assert.match(note(), /En 1 tramo sin km reales/);
  sc.legs[0].b = 'MRS'; DB.places.some(p => p.id === 'MRS') || (sc.legs[0].b = DB.places.find(p => p.country === 'FR').id);
  assert.match(note(), /en España y Francia \(precios del 18 dic 2026\)/);
  sc.legs[0] = {...sc.legs[0], a: DB.places.find(p => p.country === 'TR').id, b: DB.places.filter(p => p.country === 'TR')[1].id};
  assert.match(note(), /no para en ningún país con precio de cada gasolinera \(España, Francia, Italia, Eslovenia, Reino Unido e Islandia\)/);
  assert.match(note(), /<b>Turquía<\/b>: no está\. No nos consta/);
  const kinds = cs => String(pricesNotice({...compute(sc), crossed: cs}));
  assert.match(kinds(['ES', 'FR', 'GB', 'IS', 'DE', 'HR']),
    /España y Francia<\/b>: precio oficial\..*Reino Unido<\/b>: precio oficial, leído de una copia.*Islandia<\/b>: precio no oficial.*Alemania<\/b>: no está\. Publica.*Croacia<\/b>: no está\. Falta aclarar/s);
  S.settings.fuelNear = 0;
  assert.equal(note(), '');
});
