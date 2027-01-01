// Motor de cálculo: consumo, repostajes, presupuesto por categorías y países, calendario y avisos.
// No toca el DOM: se puede probar con node --test.
import {S, startOf, DB, datum, val, place, startTrace, endTrace, doubt, nightsOf, withVehicle} from './model.js';
import {CATS, RECURRENT} from './defaults.js';
import {cname, ccur, toEur, isEurope, usesEuro, isEU, isSchengen} from './countries.js';
import {legKm, findFerry, findToll, borderStatus, fuelPoints, pointsAlongLeg, isScarceZone} from './geo.js';
import {fmt, fmtDec, sum} from './util.js';
import {t} from './i18n.js';
import {eur} from './money.js';
import {climateForStays, climateWarnings} from './climate.js';
import {maintWarnings} from './maint.js';
import {docWarnings} from './docs.js';
import {safetyWarnings} from './safety.js';
import {supplyNeeds, supplyWarnings, waterGaps} from './supplies.js';
import {convoyFuel, convoyWarnings} from './convoy.js';
import {fuelKey, hasEngine, vehicleWarnings, tollPrice, ferryClass, FERRY_CLASSES, nightMix} from './vehicles.js';
import {ruleWarnings, vignette, icelandKmFee} from './rules.js';
import {planFuel, compareFuel, fuelSavings, autoMin} from './fuelplan.js';
import {pricesOf, cheapestNear, roadStops, roadPlace, priceKind} from './pumpprices.js';
import {legRelief, reliefEffect, reliefWarnings, reliefTotals, withPasses} from './relief.js';

/** Precio del combustible (el del vehículo activo si no se dice otro) en un lugar, en €/l, con el estado del dato. */
export function fuelEur(pl, mult = 1, fuel = S.vehicle.fuel) {
  const c = pl.country, d = datum(`${c}.combustible.${fuelKey(fuel)}`);
  let local = d && d.status !== 'pendiente' ? d.value : null, flag = d ? d.status : 'pendiente';
  if (local != null && pl.region === 'sahara') {
    const f = val('MA.combustible.factor_sahara');
    if (f) { local *= f; flag = 'estimado'; }
  }
  // La moneda del dato manda: en la UE el Weekly Oil Bulletin da el precio en euros también donde no se paga en euros (SE, DK…)
  const cur = d?.currency || ccur(c);
  let e = local != null ? toEur(local, cur, c) : null;
  if (e == null) { e = S.settings.defFuelEur; flag = 'supuesto'; local = null; }
  return {eur: e * mult, local, cur, flag};
}

/** El precio avg de un lugar (de fuelEur) o, si hay precios oficiales guardados, el de la gasolinera más barata a menos de near km de distancia. */
function stationEur(avg, pl, mult, near) {
  const n = cheapestNear(pricesOf(pl.country), pl, S.vehicle.fuel, near);
  return n ? pumpEur(n, mult, pl.country) : avg;
}
/** El precio de una gasolinera del país c, con la forma de fuelEur. */
const pumpEur = (n, mult, c) => ({eur: n.eur * mult, local: n.local, cur: n.cur, flag: priceKind(c) === 'unofficial' ? 'estimado' : 'confirmado', station: n});

/**
 * Los tramos partidos en las gasolineras baratas de la carretera, para poder parar en ellas: {legs, stops, pick}. Cada
 * trozo lleva en leg el tramo del que sale y en at a cuántos km de su inicio empieza; cuts, por tramo, son esas gasolineras. En stops (precio medio) esas gasolineras no cuentan: son solo del plan.
 */
function roadLegs({legs, stops, mult}, near, skip) {
  const out = {legs: [], stops: [], pick: [], cuts: []};
  legs.forEach((r, i) => {
    const cuts = r.liters > 0 ? roadStops(r, S.vehicle.fuel, near, skip, [!!stops[i], i + 1 === legs.length || !!stops[i + 1]]) : [];
    out.cuts.push(cuts);
    [{at: 0, place: r.A}, ...cuts].forEach((c, k) => {
      const end = cuts[k], part = r.km ? ((end?.at ?? r.km) - c.at) / r.km : 1;
      out.legs.push({A: c.place, B: end?.place || r.B, km: r.km * part, liters: r.liters * part, parts: r.parts, leg: i, at: c.at});
      out.stops.push(k ? null : stops[i]);
      out.pick.push(k ? pumpEur(c.station, mult, c.place.country) : stops[i] && stationEur(stops[i], r.A, mult, near));
    });
  });
  return out;
}

/** La ruta y el depósito (base: legs, stops, cap, reserve, fuel0, mult) con lo que el usuario eligió en Combustible (st), para js/fuelplan.js. */
function fuelContext(base, st) {
  const near = +st.fuelNear || 0, skip = new Set(st.fuelSkip), V = S.vehicle;
  const road = near ? roadLegs(base, near, skip) : {pick: base.stops}, legs = road.legs || base.legs;
  return {...base, ...road, base,
    min: st.fuelMin ?? autoMin(base.cap - base.reserve), minStop: +st.fuelMinStop || 0, margin: (+st.fuelMargin || 0) * V.cons / 100 * (V.load || 1),
    skip: i => skip.has(legs[i].A.country) || skip.has(skipKey(legs[i].A))};
}
/** El plan de repostajes de un cálculo R si se cambiaran esos ajustes (set), con su ahorro: para comparar sin tocar nada. */
export function fuelOption(R, set) {
  const st = {...S.settings, ...set}, c = fuelContext(R.fuelCtx.base, st), sim = planFuel(c, st.fuelMode);
  return {...sim, ...compareFuel(c, sim)};
}
/** Litros que el plan de R ya ha repostado en el tramo i al llevar km recorridos en él (en su salida o por el camino). */
export const boughtInLeg = (R, i, km) => sum(R.refuels.map(x => {
  const {leg = x.i, at = 0} = R.fuelCtx.legs[x.i];
  return leg === i && at < km ? x.liters : 0;
}));
/** Cómo se guarda en S.settings.fuelSkip una parada donde no se quiere repostar (los países, con su código). */
export const skipKey = pl => pl.road ? pl.id : `p:${pl.id}`;
/** El lugar de una clave de skipKey (undefined si es un país o ya no existe). */
export const skipPlace = k => k.startsWith('p:') ? place(k.slice(2)) : roadPlace(k);

/**
 * Dónde se puede repostar a lo largo de la ruta y el tramo más largo sin combustible seguro.
 * Cuentan como seguros el inicio de cada tramo con gasolinera (lugar sin «fuel: false» ni «escaso»)
 * y las gasolineras conocidas a menos de 15 km del trazado con gasóleo «sí». Las dudosas se listan pero no cuentan.
 * cuts: por tramo, las de precio oficial donde puede parar el plan (roadLegs); también son seguras.
 */
export function fuelGaps(legs, stops, cuts = []) {
  const points = fuelPoints(), along = [];
  let km = 0, lit = 0, last = null, max = null;
  const mark = (p, sure, kind) => {
    // el mismo sitio visto desde dos tramos (p. ej. ciudad fuera de la carretera principal)
    if (along.slice(-3).some(x => x.name === p.name && km - x.km < 40)) return;
    const m = {name: p.name, km, liters: lit, sure, kind, scarce: isScarceZone(p), src: p.source_name ? p : null, road: !!p.road};
    along.push(m);
    if (!sure) return;
    if (last && (!max || lit - last.liters > max.liters)) max = {from: last.name, to: m.name, km: km - last.km, liters: lit - last.liters, scarce: last.scarce || m.scarce};
    last = m;
  };
  legs.forEach((r, i) => {
    if (r.l.terrain === 'ferry') { mark(r.A, true, 'puerto'); last = null; mark(r.B, true, 'puerto'); return; }
    if (i === 0 || stops[i]) mark(r.A, i === 0 || (!!stops[i] && r.A.fuel !== 'escaso'), r.A.fuel === 'escaso' ? 'escaso' : 'lugar');
    const rate = r.km ? r.liters / r.km : 0, km0 = km, l0 = lit;
    const road = (cuts[i] || []).map(c => ({p: {...c.place, diesel: 'sí'}, along: c.at})); // i18n: no (valor de la base)
    pointsAlongLeg(r.l, points).concat(road).sort((x, y) => x.along - y.along).forEach(({p, along: a}) => {
      km = km0 + a; lit = l0 + a * rate;
      mark(p, p.diesel === 'sí', p.diesel === 'sí' ? 'gasolinera' : p.diesel === 'bidones' ? 'bidones' : 'sin confirmar'); // i18n: no (valores de la base e identificadores)
    });
    km = km0 + r.km; lit = l0 + r.liters;
  });
  if (legs.length) mark(legs.at(-1).B, true, 'llegada');
  return {along, max};
}

/* Mientras se pinta una pantalla (view(), síncrono: nada cambia el estado) el mismo escenario e hipótesis se calcula
   una vez aunque lo pidan varios bloques (A-14). Fuera de ahí (acciones, after()) siempre se calcula de nuevo. */
let pass = null;
/** Empieza (true) o acaba (false) el pintado de una pantalla: dentro, compute() recuerda lo ya calculado. */
export const paintPass = on => { pass = on ? new WeakMap() : null; };

/** Cálculo completo de un escenario con las hipótesis 'opt', 'pro' o 'des'. */
export function compute(sc, hk = 'pro') {
  if (!pass) return calc(sc, hk);
  const m = pass.get(sc) || pass.set(sc, {}).get(sc);
  return m[hk] ??= calc(sc, hk);
}
const calc = (sc, hk) => withVehicle(sc, () => calcWith(sc, hk));
function calcWith(sc, hk) {
  startTrace();
  const H = S.settings.hyp[hk] || {fuel: 1, life: 1, km: 1, extra: 0};
  const V = S.vehicle, st = S.settings, occ = +V.occupants || 1, engine = hasEngine(V);
  const warn = [], flags = new Set();
  // tema de cada aviso (3.er elemento, WARN_TOPICS) para ordenarlos y agruparlos en Panel y Presupuesto: topic() se lo pone a
  // los que acaban de entrar sin tema; los que van mezclados en un mismo paso lo llevan ya puesto
  let tagged = 0;
  const topic = tp => { for (; tagged < warn.length; tagged++) warn[tagged][2] ??= tp; };
  const cost = Object.fromEntries(Object.keys(CATS).map(k => [k, 0]));
  const byCountry = {}, kmC = {}, litC = {};
  const add = (c, cat, v) => { if (!v) return; byCountry[c] ??= {}; byCountry[c][cat] = (byCountry[c][cat] || 0) + v; cost[cat] += v; };

  /* Tramos */
  // puertos de montaña de OpenStreetMap (con la descarga de sitios): ponen nombre a las subidas del relieve
  const passes = (S.live.osmSites?.items || []).filter(s => s.cat === 'paso');
  const legs = sc.legs.map((l, i) => {
    const A = place(l.a), B = place(l.b);
    if (!A || !B) { warn.push(['bad', t('w.legUnknown', {n: i + 1}), 'ruta']); return null; }
    const k = legKm(l), km = k.km * H.km;
    if (k.src === 'estimado') flags.add('km');
    const r = {i, l, A, B, km, kmSrc: k.src, liters: 0};
    if (l.terrain === 'ferry') { const f = ferryLeg(r, add, warn, flags, hk); topic('dinero'); return f; }
    // con perfil, la subida se calcula aparte: el factor fijo «montaña» la suponía, así que se usa el de convencional
    const rel = withPasses(legRelief(l), l, passes), f = rel && l.terrain === 'montana' ? V.factors.convencional : V.factors[l.terrain];
    r.liters = engine ? km * V.cons / 100 * (f || 1) * (V.load || 1) : 0;
    if (rel) { r.relief = rel; r.climb = reliefEffect(rel, V); r.liters += r.climb.liters; }
    // un tramo que cruza frontera se reparte a medias entre los dos países
    r.parts = A.country === B.country ? [[A, 1]] : [[A, .5], [B, .5]];
    r.parts.forEach(([{country: c}, p]) => { kmC[c] = (kmC[c] || 0) + km * p; litC[c] = (litC[c] || 0) + r.liters * p; });
    borderWarnings(A.country, B.country, warn); topic('seguridad');
    // «toll» y no «t»: con «const t» aquí, el t() de los avisos de arriba caía en la zona muerta (B-06)
    const toll = l.toll != null && l.toll !== '' ? {cost: +l.toll, cur: 'EUR'} : findToll(l.a, l.b);
    // el peaje va al país donde se cobra (country) si no es el de salida del tramo, como la A2 polaca en Berlín–Varsovia
    if (toll && engine) { const tc = toll.country || A.country; r.toll = toEur(tollPrice(toll, V), toll.cur, tc); add(tc, 'peajes', r.toll); }
    return r;
  }).filter(Boolean);

  /* Combustible */
  const cap = engine ? sum(V.tanks) : 0, reserve = engine ? +V.reserve || 0 : 0, fuel0 = Math.min(+st.initialFuel || 0, cap);
  const stops = legs.map(r => !engine || r.l.terrain === 'ferry' || r.A.fuel === false ? null : fuelEur(r.A, H.fuel));
  const fuelCtx = fuelContext({legs, stops, cap, reserve, fuel0, mult: H.fuel}, st);
  const fuelGap = fuelGaps(legs, stops, fuelCtx.cuts);
  warn.push(...vehicleWarnings(V, legs, fuelGap), ...convoyWarnings(V, legs, fuelGap)); topic('vehiculo');
  const usable = cap - reserve;
  if (fuelGap.max) {
    const g = fuelGap.max, v = {from: g.from, to: g.to, km: fmt(g.km), l: fmt(g.liters), cap: fmt(usable)};
    if (g.liters > usable) warn.push(['bad', t('w.gapShort', v)]);
    else if (g.liters > 0.8 * usable) warn.push(['warn', t('w.gapTight', v)]);
  }
  const sim = planFuel(fuelCtx, st.fuelMode);
  // el plan puede ir por trozos de tramo (roadLegs): de cada tramo, lo que queda al final
  sim.track.forEach((l, i) => { legs[fuelCtx.legs[i].leg ?? i].fuelEnd = l; });
  // salir con poco desde un lugar sin gasolinera: el primer tramo bajo la reserva sin haber repostado antes y sin
  // salir lleno (un tramo más largo que el depósito ya lo avisa w.gapShort, y ahí salir con más no sirve)
  const lo = engine && fuel0 < cap - 1 && sim.low.find(x => !x.bought);
  if (lo) {
    const r = fuelCtx.legs[lo.i], v = {from: r.A.name, to: r.B.name, l: fmt(Math.ceil(reserve - lo.left)), fuel: fmt(fuel0)};
    warn.push(lo.left < 0 ? ['bad', t('w.fuelDry', v)] : ['warn', t('w.fuelLow', v)]);
  }
  topic('combustible');
  sim.refuels.forEach(x => { add(x.country, 'combustible', x.eur); if (x.flag === 'supuesto') flags.add('fuel'); });

  /* Países, días y calendario */
  const seq = [];
  legs.forEach(r => [r.A.country, r.B.country].forEach(c => { if (seq.at(-1) !== c) seq.push(c); }));
  // países de la UE solo si les das días (p. ej. Italia o Grecia como destino, no como paso al puerto)
  const crossed = [...new Set(seq)].filter(c => DB.countries[c]); // todos los de la ruta, también los de paso (mapas sin conexión, B-15)
  const visited = crossed.filter(c => !isEurope(c) || +(sc.days[c] || 0) > 0);
  const days = Object.fromEntries(visited.map(c => [c, +(sc.days[c] || 0)]));
  const totalDays = sum(Object.values(days)) || 1;
  const cal = calendar(seq, days, startOf(sc));

  /* Clima y temporadas según las fechas */
  const climate = climateForStays(cal, legs.filter(r => r.l.terrain !== 'ferry').flatMap(r => [r.A, r.B]));
  warn.push(...climateWarnings(climate, cname)); topic('clima');
  warn.push(...maintWarnings(V.maint, legs, startOf(sc), cal.at(-1)?.to)); topic('vehiculo');
  warn.push(...ageWarnings(visited, +V.year, cal), ...docWarnings(S.docs, cal.at(-1)?.to)); topic('papeles');
  warn.push(...safetyWarnings(DB.safety, visited, S.safetySeen, cname, legs.flatMap(r => [r.A.id, r.B.id]))); topic('seguridad');
  warn.push(...ruleWarnings(V, seq, legs.some(r => r.l.terrain === 'ferry'))); topic('papeles');
  warn.push(...reliefWarnings(legs, V)); topic('ruta');
  // viñetas: también en los países de paso (al menos una semana)
  new Set(seq).forEach(c => { const v = vignette(c, sc.days[c], V); if (v?.eur) add(c, 'peajes', v.eur); });

  /* Administrativos, seguros y vida */
  visited.forEach(c => countryCosts(c, {days, cal, occ, H, st, nights: nightsOf(sc), add, warn, flags}));
  warn.push(...schengenWarnings(cal, st.nationality)); topic('papeles');
  const kmTotal = sum(legs.map(r => r.km));
  cost.mantenimiento += kmTotal * (+st.maintKm || 0);
  // comisión de cambio: solo lo que se paga en otra moneda (en la zona euro no hay cambio)
  const foreign = sum(Object.keys(byCountry).filter(c => !usesEuro(c)).map(c => sum(Object.values(byCountry[c]))));
  cost.generales += foreign * (+st.bankPct || 0) / 100;
  cost.imprevistos += (+st.contingency || 0) + (+H.extra || 0);

  // agua: también las fuentes y puntos de agua descargados de OpenStreetMap, importados de iOverlander o en ★ Mis sitios,
  // salvo los que marcaste cerrados
  const water = [S.live.osmSites?.items, S.ioSites?.items, Object.values(S.siteFavs || {}).map(x => x.s)].flatMap(x => x || []);
  const waterGap = waterGaps(legs, fuelGap.along, water.filter(s => !S.siteMarks?.[s.id]));
  const supplies = supplyNeeds({fuelGap, waterGap, kmTotal, totalDays}, V);
  warn.push(...supplyWarnings(supplies)); topic('combustible');
  const total = sum(Object.values(cost));
  const used = endTrace().map(datum).filter(Boolean);
  warn.push(...doubtWarnings(used)); topic('datos');
  // precio medio donde se gasta cada litro, fuera de la traza: es para comparar, no un dato del presupuesto del que avisar
  const fuelSaved = fuelSavings(fuelCtx, sim, r => r.parts.map(([p, part]) => ({c: p.country, eur: fuelEur(p, H.fuel).eur, part})));
  const recurrent = sum(RECURRENT.map(k => cost[k]));
  return {legs, refuels: sim.refuels, cost, byCountry, kmC, litC, kmTotal, litersTotal: sum(legs.map(r => r.liters)),
    total, recurrent, punctual: total - recurrent, days, totalDays, visited, crossed, seq, cal, warn, flags,
    fuel0, fuelEnd: sim.fuelEnd, cap, occ, fuelCompare: compareFuel(fuelCtx, sim), fuelCtx, fuelSaved, fuelTight: sim.tight, fuelGap, convoy: convoyFuel(V, fuelGap), supplies, climate, used, relief: reliefTotals(legs)};
}

/** Longitud (m) que se supone para un precio «desde» de autocaravana cuando la fuente no la da. */
export const FERRY_REF_LEN = 7;
/** Altura (m) a partir de la cual las navieras suelen cobrar como vehículo alto. */
export const FERRY_HIGH_M = 2.9;

/**
 * Precio de un ferri para un vehículo, en €, un sentido.
 * Motos y coches: precio «desde» de coche con conductor por la relación de su clase en la tarifa oficial de
 * La Méridionale (FERRY_CLASSES); sin precio de coche, el de autocaravana por la misma relación.
 * Furgonetas, autocaravanas, caravanas y camiones: si el vehículo pasa de FERRY_HIGH_M de alto y el ferri tiene tarifa
 * de vehículo alto (price_high_eur, válida hasta high_max_len m de largo), se usa esa. Si no, se parte del precio
 * «desde» de autocaravana y, si el vehículo es más largo que la referencia, se escala por longitud (estimación).
 * En hipótesis desfavorable, si existe tarifa de carga por metro lineal y el vehículo es grande, se usa esa tarifa
 * (caso de que lo clasifiquen como camión).
 */
export function ferryPrice(f, V, hk = 'pro') {
  if (!f) return {eur: null, how: 'pendiente'};
  const cls = ferryClass(V);
  if (cls !== 'camper' && cls !== 'alto') {
    const k = FERRY_CLASSES[cls].k, car = f.price_car_eur, camper = f.price_camper_from_eur;
    if (car == null && camper == null) return {eur: null, how: 'pendiente', cls};
    return {eur: car != null ? car * k : camper * k / FERRY_CLASSES.camper.k, how: 'clase', cls, base: car != null ? 'coche' : 'camper'};
  }
  const len = +V.length || 0, high = (+V.height || 0) > FERRY_HIGH_M, base = f.ref_len || FERRY_REF_LEN;
  const highFits = high && f.price_high_eur != null && len <= (+f.high_max_len || Infinity);
  if (f.price_camper_from_eur == null && !highFits) return {eur: null, how: 'pendiente', cls};
  const big = len > base || high;
  let eur, how, ref;
  if (highFits) { eur = +f.price_high_eur; how = 'alto'; ref = +f.high_max_len || len; }
  else {
    eur = f.price_camper_from_eur; how = 'desde'; ref = base;
    if (len > ref) { eur *= len / ref; how = 'escalado'; }
  }
  if (hk === 'des' && big && f.freight) { eur = len * f.freight.per_lm + f.freight.fixed; how = 'carga'; }
  return {eur, how, big, high, ref, cls, refAssumed: !highFits && !f.ref_len};
}

function ferryLeg(r, add, warn, flags, hk) {
  const {l, A, B} = r, f = findFerry(l.a, l.b), userPrice = l.ferryEur != null && l.ferryEur !== '';
  r.ferry = f;
  const P = ferryPrice(f, S.vehicle, hk);
  let e = userPrice ? +l.ferryEur : P.eur;
  if (!userPrice) flags.add('ferry');
  const fv = {a: A.name, b: B.name, len: fmt(S.vehicle.length, 1), size: t('w.size', {len: fmt(S.vehicle.length, 1), h: fmt(S.vehicle.height, 1)}), eur: eur(e)};
  if (S.vehicle.type === 'caravana' && hk === 'pro') warn.push(['warn', t('w.ferryTrailer', fv)]);
  if (!f) warn.push(['bad', t('w.ferryNone', fv)]);
  if (e == null) { warn.push(['warn', t('w.ferryPending', fv)]); e = 0; }
  else if (!userPrice && P.how === 'clase' && hk === 'pro') warn.push(['warn', t('w.ferryClass', {...fv, cls: FERRY_CLASSES[P.cls].label, base: t(`w.base.${P.base}`)})]);
  else if (!userPrice && P.big && hk === 'pro') {
    const why = doubt({reliability: f.high_reliability});
    const ref = fmtDec(P.ref);
    const note = P.how === 'escalado' ? (P.refAssumed ? t('w.ferryScaledAssumed', {ref}) : t('w.ferryScaled', {ref}))
      : P.how === 'alto' ? (why ? t('w.ferryHighDoubt', {why}) : t('w.ferryHigh')) : P.high ? t('w.ferryMaybeHigh') : '';
    warn.push(['warn', t('w.ferryBig', {...fv, note})]);
  }
  r.ferryEur = e;
  r.ferryHow = userPrice ? 'usuario' : P.how;
  // el ferri cuenta para el país de fuera de la UE (el de destino si los dos lo son o ninguno)
  add(isEurope(B.country) && !isEurope(A.country) ? A.country : B.country, 'ferris', e);
  return r;
}

function borderWarnings(a, b, warn) {
  if (a === b) return;
  const bs = borderStatus(a, b);
  if (bs.status === 'cerrada') warn.push(['bad', t('w.borderClosed', {a: cname(a), b: cname(b), notes: bs.list.map(x => x.notes).join(' ')})]);
  if (bs.status === 'desconocida') warn.push(['warn', t('w.borderUnknown', {a: cname(a), b: cname(b)})]);
}

/** Un aviso por cada dato usado en el cálculo que no es seguro (fuentes contradictorias o fiabilidad baja). */
function doubtWarnings(used) {
  return used.filter(d => doubt(d)).map(d =>
    ['warn', t('w.doubt', {why: doubt(d), what: d.country ? `${cname(d.country)} · ${d.label}` : d.label})]);
}

/** Entradas y salidas por país; si un país aparece varias veces (ida y vuelta) sus días se reparten a partes iguales. */
function calendar(seq, days, start) {
  const times = {}, seen = {}; seq.forEach(c => { times[c] = (times[c] || 0) + 1; });
  let d = new Date(start + 'T12:00:00');
  return seq.filter(c => c in days).map(c => {
    // reparto que suma justo los días del país: 5 días en 2 visitas son 3 + 2, no 3 + 3 (B-23)
    const k = seen[c] = (seen[c] || 0) + 1, part = j => Math.round(j * days[c] / times[c]);
    const n = part(k) - part(k - 1), from = new Date(d);
    d = new Date(d.getTime() + n * 864e5);
    return {c, n, from, to: new Date(d)};
  });
}

/** Países con antigüedad máxima del vehículo (dato aduanas.antiguedad_max, en años) que el vehículo supera a la entrada. */
function ageWarnings(visited, year, cal) {
  if (!year) return [];
  return visited.flatMap(c => {
    const d = datum(`${c}.aduanas.antiguedad_max`), entry = cal.find(x => x.c === c)?.from;
    if (!d || d.status === 'pendiente' || !entry || entry.getFullYear() - year <= d.value) return [];
    return [['warn', t('w.age', {c: cname(c), age: entry.getFullYear() - year, max: d.value, st: t(`st.${d.status}`), notes: d.notes})]];
  });
}

/**
 * Límites de estancia de un país: días del visado (por cada estancia del calendario) y de importación temporal
 * del vehículo (días totales en el país). Única definición para los avisos del Panel y el rojo del Calendario.
 */
export function stayLimits(c, nat, days, cal, all = cal) {
  const vmax = val(`${c}.visados.dias_max.${nat}`), imax = val(`${c}.aduanas.dias_max`), win = val(`${c}.visados.ventana.${nat}`);
  // con «ventana» (p. ej. Turquía, 90 en 180) las estancias se suman: dos visitas de 70 días en 4 meses pasan de 90 (B-07)
  const winDays = win && vmax ? windowDays(all, x => x === c, win) : 0;
  return {vmax, imax, win, winDays, visaOver: !!vmax && cal.some(x => x.c === c && x.n > vmax), winOver: !!vmax && winDays > vmax, vehOver: !!imax && days[c] > imax};
}

/**
 * Máximo de días de estancia dentro de cualquier periodo de win días seguidos, sumando las estancias del calendario
 * de los países que cumplen pick (un país, o todos los Schengen). Cada estancia cuenta sus n días desde su entrada.
 */
export function windowDays(cal, pick, win = 180) {
  const ds = cal.filter(x => pick(x.c)).flatMap(x => Array.from({length: x.n}, (_, i) => Math.round(x.from.getTime() / 864e5) + i)).sort((a, b) => a - b);
  let best = 0, j = 0;
  ds.forEach((d, i) => { while (d - ds[j] >= win) j++; best = Math.max(best, i - j + 1); });
  return best;
}

/** Días en el espacio Schengen para un pasaporte de fuera (90 en cualquier periodo de 180; db.json «schengen»). */
export const SCHENGEN_DAYS = 90, SCHENGEN_WINDOW = 180;
/** Aviso si con ese pasaporte se pasan los 90 días en 180 del espacio Schengen (UE y Schengen circulan libres). */
export function schengenWarnings(cal, nat) {
  if (!nat || isEU(nat) || isSchengen(nat)) return [];
  const n = windowDays(cal, isSchengen, SCHENGEN_WINDOW);
  return n > SCHENGEN_DAYS ? [['bad', t('w.schengen', {n, max: SCHENGEN_DAYS, win: SCHENGEN_WINDOW})]] : [];
}

/** Avisos fijos del plan por país: [nivel, texto, tema]. */
const sanctions = c => [['bad', t('w.eu833', {c: cname(c)}), 'aduanas']]; // sanciones de la UE: Reglamento 833/2014, anexo XXIII
const COUNTRY_WARN = {
  LY: () => [['bad', t('w.ly'), 'seguridad']],
  VN: () => [['bad', t('w.vn'), 'seguridad']], // el permiso internacional español no vale allí (MAEC)
  CN: () => [['warn', t('w.cn'), 'seguridad'], // solo con agencia y guía; el permiso temporal chino, para menos de 6 m
    ...+S.vehicle.length >= 6 ? [['warn', t('w.cnLong', {m: fmtDec(+S.vehicle.length)}), 'seguridad']] : []],
  RU: sanctions,
  BY: sanctions,
  EG: () => [['warn', t('w.eg'), 'seguridad']]
};

function countryCosts(c, {days, cal, occ, H, st, nights, add, warn, flags}) {
  const nat = st.nationality, cur = ccur(c);
  const visa = datum(`${c}.visados.coste.${nat}`);
  if (!visa || visa.status === 'pendiente') { warn.push(['warn', t('w.visaCost', {c: cname(c), nat})]); flags.add('visa'); }
  else add(c, 'visados', toEur(visa.value, visa.currency || 'EUR', c) * occ);
  const lim = stayLimits(c, nat, days, cal);
  if (lim.visaOver) warn.push(['bad', t('w.visaOver', {c: cname(c), n: lim.vmax})]);
  else if (lim.winOver) warn.push(['bad', t('w.visaWindow', {c: cname(c), n: lim.winDays, max: lim.vmax, win: lim.win})]);
  const imp = datum(`${c}.aduanas.coste`);
  if (c === 'IS') { // tasa por km: depende del vehículo y de los días
    const fee = icelandKmFee(S.vehicle, days[c]);
    if (fee) add(c, 'aduanas', toEur(fee.isk, 'ISK', c));
    if (fee?.doubt) warn.push(['warn', t('w.isKm', {isk: fmt(fee.isk)})]);
  } else if (imp && imp.status !== 'pendiente' && imp.value) add(c, 'aduanas', toEur(imp.value, imp.currency || 'EUR', c));
  if (lim.vehOver) warn.push(['bad', t('w.vehOver', {c: cname(c), n: fmt(days[c]), max: lim.imax})]);
  if (c === 'DZ' && st.dzEscort) add(c, 'aduanas', (val('DZ.aduanas.escolta_dia') || 0) * days[c]);
  if (COUNTRY_WARN[c]) warn.push(...COUNTRY_WARN[c](c));
  const ins = insuranceCost(c, days[c], st);
  if (ins.eur != null) add(c, 'seguros', ins.eur); else flags.add('seguro');
  if (ins.cv && ins.how !== 'carta verde') warn.push(['warn', t('w.greenCard', {c: cname(c), code: c, eur: ins.eur != null ? eur(ins.eur, 0, c) : t('w.pricePending')}), 'dinero']); // i18n: no (ins.how es un identificador)
  const food = localEur(`${c}.vida.comida_pp_dia`, c), camp = localEur(`${c}.vida.camping_noche`, c), hotel = localEur(`${c}.vida.hotel_noche`, c);
  const N = nightMix(nights), rooms = Math.ceil(occ / 2);
  if (food == null || (N.camping && camp == null)) flags.add('vida');
  if (N.hotel && hotel == null) flags.add('hotel');
  const night = N.camping * (camp ?? st.defCamp) + N.hotel * (hotel ?? st.defHotel) * rooms;
  add(c, 'vida', ((food ?? st.defFood) * occ + night + st.defOther * occ) * days[c] * H.life);
  add(c, 'generales', (+st.healthDay || 0) * occ * days[c]);
  const park = parkPass(c, days[c], st);
  if (park) add(c, 'generales', park);
}

/**
 * Pase de parques nacionales del país en € (por vehículo; si su unidad es «/año», uno por cada año de estancia), o 0
 * si el país no tiene el dato o lo quitas en Presupuesto (S.settings.parks === false). Hoy: EE. UU. (NPS) y Canadá (Parks Canada).
 */
export function parkPass(c, days, st = S.settings) {
  const d = st.parks === false ? null : datum(`${c}.vida.parques`);
  if (!d || d.status === 'pendiente' || !d.value) return 0;
  return toEur(+d.value, d.currency || ccur(c), c) * (/año/.test(d.unit || '') ? Math.max(1, Math.ceil((days || 1) / 365)) : 1); // unidad de la base, en español
}

/** Valor de un dato en €, usando la moneda del propio dato (o la del país si no la indica). */
function localEur(id, c) {
  const d = datum(id);
  if (!d || d.status === 'pendiente' || d.value == null) return null;
  return toEur(+d.value, d.currency || ccur(c), c);
}

/**
 * Seguro del vehículo en un país, en €.
 * Si la Carta Verde vale allí y el usuario indica que su póliza cubre el país, cuesta 0.
 * Si no, se paga el seguro fronterizo por periodos (unidad «/N días»).
 */
export function insuranceCost(c, days, st = S.settings) {
  if (isEurope(c)) return {eur: 0, how: 'carta verde', cv: true}; // i18n: no (identificador) · matrícula de la UE: la propia matrícula prueba el seguro
  const cv = val(`${c}.seguros.carta_verde`) === true, covered = cv && (st.greenCard || []).includes(c);
  if (covered) return {eur: 0, how: 'carta verde', cv}; // i18n: no
  const d = datum(`${c}.seguros.coste`);
  if (!d || d.status === 'pendiente' || d.value == null) return {eur: null, how: 'pendiente', cv};
  const period = +(/(\d+)\s*días/.exec(d.unit || '')?.[1]) || 0; // unidad de la base, siempre en español (se traduce solo al enseñarla)
  const n = period ? Math.max(1, Math.ceil((days || 1) / period)) : 1;
  return {eur: toEur(+d.value, d.currency || ccur(c), c) * n, how: 'fronterizo', cv, periods: n};
}

/** Cuánto sube el total al subir un 10 % cada variable (escenario y vehículo actuales). */
export function sensitivity(sc) {
  const t0 = calc(sc, 'pro').total, out = []; // sin la memoria del pintado: cada prueba cambia el vehículo o las hipótesis
  const V = S.vehicle, H = S.settings.hyp.pro;
  const probe = (lab, apply) => { const undo = apply(); out.push({lab, d: calc(sc, 'pro').total - t0}); undo(); };
  const scale = (obj, k) => () => { const v = obj[k]; obj[k] = v * 1.1; return () => { obj[k] = v; }; };
  probe(t('sens.cons'), scale(V, 'cons'));
  probe(t('sens.fuel'), scale(H, 'fuel'));
  probe(t('sens.km'), scale(H, 'km'));
  probe(t('sens.life'), scale(H, 'life'));
  probe(t('sens.occ'), scale(V, 'occupants'));
  probe(t('sens.days'), () => { const d = {...sc.days}; Object.keys(sc.days).forEach(c => { sc.days[c] *= 1.1; }); return () => { sc.days = d; }; });
  return out.sort((a, b) => b.d - a.d);
}
