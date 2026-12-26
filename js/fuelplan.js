// Plan de repostajes: dónde y cuánto repostar según lo que elija el usuario (lo más barato, pocas paradas o llenar
// siempre; países y paradas donde no repostar; margen y mínimo) y cuánto se ahorra al no repostar donde es más caro.
// Solo números: no conoce el estado ni la página. Lo usan calc.js (el plan del presupuesto) y la pantalla Combustible.
import {sum} from './util.js';

/** No se proponen repostajes menores que esto (l) si se llega con margen a la siguiente parada. */
export const MIN_REFUEL_L = 40;
/** Mínimo de serie según el depósito: el de arriba, o un cuarto de lo útil en depósitos pequeños (moto, coche). */
export const autoMin = usable => Math.min(MIN_REFUEL_L, Math.max(1, Math.round(usable / 4)));
/** Estrategias que se pueden elegir (S.settings.fuelMode). */
export const FUEL_MODES = ['barato', 'pocas', 'lleno'];
/** Con qué precio se calcula (S.settings.fuelNear): 0, el medio del país; si no, la gasolinera más barata a menos de esos km. */
export const FUEL_NEAR = [0, 5, 15];

/** «Lo más barato» tampoco para por menos de esto (€): nadie se desvía a repostar por céntimos. */
export const MIN_STOP_EUR = 2;

/* Lo que se evita antes que gastar más, por orden: bajar de la reserva, repostar donde el usuario no quiere y comerse
   el margen extra. Son costes ficticios (€) enormes: si no hay otra forma de llegar, el plan lo hace y se avisa. */
const PEN = {reserve: 1e9, skip: 1e7, margin: 1e5};
const EPS = 1e-6;
/** Coste ficticio de acabar un tramo con esos litros. */
const shortfall = (left, reserve, floor) => left < reserve - EPS ? PEN.reserve * (1 + reserve - left) : left < floor - EPS ? PEN.margin * (1 + (floor - left) / 1e3) : 0;

/**
 * Simula los repostajes a lo largo de los tramos.
 * legs[i] = {liters, A}; stops[i] = precio en el inicio del tramo i, o null si allí no se puede repostar.
 * mode 'opt': el plan que menos cuesta de todos los posibles; 'llenar': llena del todo cuando no se llegaría a la
 * siguiente parada con la reserva intacta, sin mirar precios.
 * o: margin (l de más sobre la reserva), min (repostaje mínimo, l), perStop (€ que tiene que ahorrar cada parada para
 * que compense) y skip(i) (true donde el usuario no quiere repostar: solo se hace si no hay otra forma de llegar).
 * Devuelve {refuels (con el tramo i donde se hace y forced si es donde no querías), cost, fuelEnd, track (litros al
 * final de cada tramo), penalty, low: [{i, left, bought}] tramos que acaban bajo la reserva (left < 0: te quedas
 * seco; bought: repostajes antes)}.
 */
export function simulateFuel(legs, stops, cap, reserve, fuel, mode = 'opt', {margin = 0, min = MIN_REFUEL_L, perStop = 0, skip = () => false} = {}) {
  const T = {legs, stops, cap, reserve, floor: Math.min(cap, reserve + margin), min, perStop, skip};
  // litros desde la salida hasta el principio de cada tramo (cum[n] = toda la ruta)
  T.cum = legs.reduce((c, l) => (c.push(c.at(-1) + l.liters), c), [0]);
  return replay(T, fuel, mode === 'opt' ? cheapest(T, fuel) : fillUps(T, fuel));
}

/** Litros hasta la siguiente parada que cumpla ok(j), o hasta el final. */
function toNext({legs, stops, cum}, i, ok = () => true) {
  let k = i + 1; while (k < legs.length && !(stops[k] && ok(k))) k++;
  return cum[k] - cum[i];
}

/** Compras (l en cada tramo) de llenar siempre: solo cuando no se llega a la siguiente parada donde se puede repostar. */
function fillUps(T, fuel) {
  return T.legs.map((l, i) => {
    let buy = 0;
    if (T.stops[i]) {
      const next = T.skip(i) ? toNext(T, i) : toNext(T, i, j => !T.skip(j));
      if (fuel - next < (T.skip(i) ? T.reserve : T.floor) - EPS) buy = T.cap - fuel;
    }
    fuel = Math.max(0, fuel + buy - l.liters);
    return buy;
  });
}

/**
 * Compras (l en cada tramo) del plan más barato. Programación dinámica: en cada parada se guarda, para cada cantidad
 * de combustible con la que se puede llegar, lo menos que cuesta. En un plan óptimo cada repostaje es de dos tipos:
 * lo justo para llegar a una parada posterior, o lleno (sin pasar de lo que queda de viaje); basta con probar esos.
 */
function cheapest(T, fuel) {
  const {legs, stops, cap, reserve, floor, min, perStop, skip, cum} = T, n = legs.length;
  let states = [{fuel, score: 0, buys: null}];
  for (let i = 0; i < n; i++) {
    const s = stops[i], next = [];
    if (s) {
      const top = Math.min(cap, cum[n] - cum[i] + floor), levels = [top];
      for (let j = i + 1; j < n && cum[j] - cum[i] + floor < top; j++) if (stops[j]) levels.push(cum[j] - cum[i] + floor);
      const need = toNext(T, i), fixed = perStop + (skip(i) ? PEN.skip : 0) + 0.01; // a igual coste, menos paradas
      for (const x of states) {
        const spare = x.fuel - need >= floor - EPS, seen = new Set();
        for (const l of levels) {
          // con margen para seguir no se para por poco: o se compra el mínimo o nada
          const buy = Math.min(top, spare ? Math.max(l, x.fuel + min) : l) - x.fuel, key = Math.round(buy * 10);
          if (buy < 0.5 || (spare && buy < min - EPS) || seen.has(key)) continue;
          seen.add(key);
          next.push({fuel: x.fuel + buy, score: x.score + buy * s.eur + fixed, buys: {i, l: buy, prev: x.buys}});
        }
      }
    }
    // tras el tramo; con más combustible y menos coste que otro, el otro sobra
    let best = Infinity;
    states = states.concat(next).map(x => {
      const left = x.fuel - legs[i].liters;
      return {fuel: Math.max(0, left), score: x.score + (legs[i].liters > 0 ? shortfall(left, reserve, floor) : 0), buys: x.buys};
    }).sort((a, b) => b.fuel - a.fuel || a.score - b.score).filter(x => x.score < best - 1e-9 && ((best = x.score), true));
  }
  const buys = legs.map(() => 0);
  // al ordenar por combustible y podar, el último es el más barato
  for (let b = states.at(-1).buys; b; b = b.prev) buys[b.i] = b.l;
  return buys;
}

/** Recorre la ruta con las compras decididas y apunta repostajes, litros por tramo y lo que se quedó corto. */
function replay({legs, stops, reserve, floor, skip}, fuel, buys) {
  const refuels = [], track = [], low = [];
  let cost = 0, penalty = 0;
  legs.forEach(({liters: need, A}, i) => {
    const s = stops[i], buy = buys[i];
    if (buy > 0.5) {
      refuels.push({i, place: A, country: A.country, liters: buy, eurL: s.eur, local: s.local, cur: s.cur, flag: s.flag, station: s.station, forced: skip(i), eur: buy * s.eur});
      cost += buy * s.eur; fuel += buy;
      if (skip(i)) penalty += PEN.skip;
    }
    const left = fuel - need;
    // por debajo de la reserva o sin combustible (no había dónde repostar): se guarda para avisar, no se esconde (B-09)
    if (need > 0 && left < reserve - EPS) low.push({i, left, bought: refuels.length});
    if (need > 0) penalty += shortfall(left, reserve, floor);
    fuel = Math.max(0, left);
    track.push(fuel);
  });
  return {refuels, cost, fuelEnd: fuel, track, low, penalty};
}

/**
 * El plan de una estrategia con las opciones del usuario. c: legs, stops (precio medio de cada sitio), pick (el precio
 * que se paga: el medio o el de la gasolinera elegida), cap, reserve, fuel0, margin, min, minStop (€) y skip(i).
 * Si llenar siempre sale mejor (lo que sobra al llegar también vale dinero), se propone llenar.
 */
export function planFuel(c, mode) {
  const o = {margin: c.margin, min: c.min, perStop: Math.max(MIN_STOP_EUR, mode === 'pocas' ? c.minStop : 0), skip: c.skip};
  const run = m => simulateFuel(c.legs, c.pick, c.cap, c.reserve, c.fuel0, m, o), fill = run('llenar');
  if (mode === 'lleno') return fill;
  const opt = run('opt'), last = lastPrice(c.stops), value = s => s.penalty + net(s, last) + s.refuels.length * o.perStop;
  return value(fill) < value(opt) - 1e-9 ? fill : opt;
}

/** Con qué se compara: llenar los depósitos al acercarse a la reserva, a precio medio y sin ninguna opción. */
export const baseFuel = c => simulateFuel(c.legs, c.stops, c.cap, c.reserve, c.fuel0, 'llenar');

/** Precio al que se valora el combustible que sobra al final: el de la última parada con gasolinera de la ruta. */
const lastPrice = stops => stops.filter(Boolean).at(-1)?.eur ?? 0;
const net = (s, last) => s.cost - s.fuelEnd * last;

/** Ahorro de un plan frente a base; lo que sobra al llegar se valora al último precio para comparar en igualdad. */
export function compareFuel(opt, base, stops) {
  const last = lastPrice(stops), b = net(base, last), saving = b - net(opt, last);
  return {opt: opt.cost, base: base.cost, endOpt: opt.fuelEnd, endBase: base.fuelEnd, lastPrice: last, saving,
    savingPct: b ? saving / b * 100 : 0, stopsOpt: opt.refuels.length, stopsBase: base.refuels.length};
}

/** Lo que ahorra y cuántas veces para cada estrategia con el resto de opciones igual: {barato: {saving, stops}, …}. */
export function fuelChoices(c) {
  const base = baseFuel(c);
  return Object.fromEntries(FUEL_MODES.map(m => { const f = compareFuel(planFuel(c, m), base, c.stops); return [m, {saving: f.saving, stops: f.stopsOpt}]; }));
}

/**
 * De dónde sale el combustible que se gasta en cada sitio y qué se ahorra frente a comprarlo allí mismo. Se gasta
 * primero lo que se cargó primero. at[i] = [{c, eur, part}]: país, precio medio allí y parte del tramo i.
 * Devuelve:
 * - stops: uno por repostaje, {saving, km, to (hasta dónde da), passed (paradas con gasolinera que te saltas)};
 * - countries: por país, {liters (gastados), bought (repostados allí), saving, own (l que ya llevabas al salir),
 *   from: {país: litros}, station (hay dónde repostar)}.
 */
export function fuelSavings({legs, stops, fuel0}, sim, at) {
  const lots = [{l: fuel0, r: null}], countries = {}, out = sim.refuels.map(() => ({saving: 0}));
  const C = c => countries[c] ??= {liters: 0, bought: 0, saving: 0, own: 0, from: {}, station: false};
  let k = 0;
  legs.forEach((leg, i) => {
    if (stops[i]) C(leg.A.country).station = true;
    if (sim.refuels[k]?.i === i) { C(leg.A.country).bought += sim.refuels[k].liters; lots.push({l: sim.refuels[k].liters, r: k++}); }
    if (!(leg.liters > 0)) return;
    for (const {c, eur, part} of at[i]) {
      const x = C(c);
      let need = leg.liters * part;
      x.liters += need;
      while (need > EPS && lots.length) {
        const lot = lots[0], l = Math.min(need, lot.l), r = sim.refuels[lot.r];
        if (r) {
          const v = l * (eur - r.eurL);
          x.saving += v; out[lot.r].saving += v; x.from[r.country] = (x.from[r.country] || 0) + l;
        } else x.own += l;
        lot.l -= l; need -= l;
        if (lot.l <= EPS) lots.shift();
      }
    }
  });
  sim.refuels.forEach((r, j) => {
    const end = sim.refuels[j + 1]?.i ?? legs.length, passed = new Map();
    for (let i = r.i + 1; i < end; i++) if (stops[i] && legs[i].A.name !== r.place.name) passed.set(legs[i].A.name, legs[i].A);
    Object.assign(out[j], {km: sum(legs.slice(r.i, end).map(l => l.km)), to: end < legs.length ? legs[end].A : legs.at(-1).B, passed: [...passed.values()]});
  });
  return {stops: out, countries};
}
/** Países de la ruta con gasolinera que se cruzan sin repostar, con lo que se ahorra (o se paga de más), de más a menos. */
export const skippedCountries = countries => Object.entries(countries).filter(([, x]) => x.station && !x.bought && x.liters >= 1)
  .map(([c, x]) => ({c, ...x})).sort((a, b) => b.saving - a.saving);
