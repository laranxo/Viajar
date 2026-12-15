// Motor de cálculo: consumo, repostajes, presupuesto por categorías y países, calendario y avisos.
// No toca el DOM: se puede probar con node --test.
import {S, DB, CATS, RECURRENT, datum, val, place, startTrace, endTrace, cname, ccur, toEur, isEurope, usesEuro, doubt} from './model.js';
import {legKm, findFerry, findToll, borderStatus, fuelPoints, pointsAlongLeg, isScarceZone} from './geo.js';
import {fmt, sum} from './util.js';
import {eur} from './money.js';
import {climateForStays, climateWarnings} from './climate.js';
import {maintWarnings} from './maint.js';
import {docWarnings} from './docs.js';
import {safetyWarnings} from './safety.js';
import {supplyNeeds, supplyWarnings} from './supplies.js';
import {fuelKey, hasEngine, vehicleWarnings, tollClass, ferryClass, FERRY_CLASSES, nightMix} from './vehicles.js';
import {ruleWarnings, vignette} from './rules.js';
import {legRelief, reliefEffect, reliefWarnings, reliefTotals} from './relief.js';

/** No se proponen repostajes menores que esto si se llega con margen a la siguiente parada. */
export const MIN_REFUEL_L = 40;

/** Precio del combustible (el del vehículo activo si no se dice otro) en un lugar, en €/l, con el estado del dato. */
export function fuelEur(pl, mult = 1, fuel = S.vehicle.fuel) {
  const c = pl.country, d = datum(`${c}.combustible.${fuelKey(fuel)}`);
  let local = d && d.status !== 'pendiente' ? d.value : null, flag = d ? d.status : 'pendiente';
  if (local != null && pl.region === 'sahara') {
    const f = val('MA.combustible.factor_sahara');
    if (f) { local *= f; flag = 'estimado'; }
  }
  let e = local != null ? toEur(local, ccur(c), c) : null;
  if (e == null) { e = S.settings.defFuelEur; flag = 'supuesto'; local = null; }
  return {eur: e * mult, local, cur: ccur(c), flag};
}

/**
 * Simula los repostajes a lo largo de los tramos.
 * legs[i] = {liters, A}; stops[i] = precio en el inicio del tramo i, o null si allí no se puede repostar.
 * mode 'opt': si hay una parada más barata al alcance, compra lo justo para llegar; si no, llena sin pasar de lo que queda de viaje.
 * mode 'llenar': llena del todo cuando el siguiente tramo dejaría el depósito por debajo de la reserva.
 */
export function simulateFuel(legs, stops, cap, reserve, fuel, mode = 'opt') {
  const refuels = [], track = [];
  let cost = 0;
  const usable = cap - reserve;
  for (let i = 0; i < legs.length; i++) {
    const s = stops[i], need = legs[i].liters;
    if (s) {
      let buy;
      if (mode === 'opt') {
        const remain = sum(legs.slice(i).map(l => l.liters));
        let acc = 0, target = null;
        for (let j = i; j < legs.length; j++) {
          acc += legs[j].liters; if (acc > usable) break;
          if (stops[j + 1] && stops[j + 1].eur < s.eur) { target = acc; break; }
        }
        buy = target != null ? target + reserve - fuel : Math.min(cap, remain + reserve) - fuel;
        // evitar paradas inútiles: si se llega con margen a la próxima parada y no es más cara, o si sería un repostaje pequeño
        let k = i + 1; while (k < legs.length && !stops[k]) k++;
        const toNext = sum(legs.slice(i, k).map(l => l.liters));
        const margin = fuel - toNext >= reserve;
        if (target == null && margin && k < legs.length && stops[k].eur <= s.eur * 1.001) buy = 0;
        if (buy < MIN_REFUEL_L && margin) buy = 0;
      } else {
        buy = fuel - need < reserve ? cap - fuel : 0;
      }
      buy = Math.max(0, Math.min(buy, cap - fuel));
      if (buy > 0.5) {
        refuels.push({place: legs[i].A, country: legs[i].A.country, liters: buy, eurL: s.eur, local: s.local, cur: s.cur, flag: s.flag, eur: buy * s.eur});
        cost += buy * s.eur; fuel += buy;
      }
    }
    fuel = Math.max(0, fuel - need);
    track.push(fuel);
  }
  return {refuels, cost, fuelEnd: fuel, track};
}

/**
 * Dónde se puede repostar a lo largo de la ruta y el tramo más largo sin combustible seguro.
 * Cuentan como seguros el inicio de cada tramo con gasolinera (lugar sin «fuel: false» ni «escaso»)
 * y las gasolineras conocidas a menos de 15 km del trazado con gasóleo «sí». Las dudosas se listan pero no cuentan.
 */
export function fuelGaps(legs, stops) {
  const points = fuelPoints(), along = [];
  let km = 0, lit = 0, last = null, max = null;
  const mark = (p, sure, kind) => {
    // el mismo sitio visto desde dos tramos (p. ej. ciudad fuera de la carretera principal)
    if (along.slice(-3).some(x => x.name === p.name && km - x.km < 40)) return;
    const m = {name: p.name, km, liters: lit, sure, kind, scarce: isScarceZone(p), src: p.source_name ? p : null};
    along.push(m);
    if (!sure) return;
    if (last && (!max || lit - last.liters > max.liters)) max = {from: last.name, to: m.name, km: km - last.km, liters: lit - last.liters, scarce: last.scarce || m.scarce};
    last = m;
  };
  legs.forEach((r, i) => {
    if (r.l.terrain === 'ferry') { mark(r.A, true, 'puerto'); last = null; mark(r.B, true, 'puerto'); return; }
    if (i === 0 || stops[i]) mark(r.A, i === 0 || (!!stops[i] && r.A.fuel !== 'escaso'), r.A.fuel === 'escaso' ? 'escaso' : 'lugar');
    const rate = r.km ? r.liters / r.km : 0, km0 = km, l0 = lit;
    pointsAlongLeg(r.l, points).forEach(({p, along: a}) => {
      km = km0 + a; lit = l0 + a * rate;
      mark(p, p.diesel === 'sí', p.diesel === 'sí' ? 'gasolinera' : p.diesel === 'bidones' ? 'bidones' : 'sin confirmar');
    });
    km = km0 + r.km; lit = l0 + r.liters;
  });
  if (legs.length) mark(legs.at(-1).B, true, 'llegada');
  return {along, max};
}

/** Cálculo completo de un escenario con las hipótesis 'opt', 'pro' o 'des'. */
export function compute(sc, hk = 'pro') {
  startTrace();
  const H = S.settings.hyp[hk] || {fuel: 1, life: 1, km: 1, extra: 0};
  const V = S.vehicle, st = S.settings, occ = +V.occupants || 1, engine = hasEngine(V);
  const warn = [], flags = new Set();
  const cost = Object.fromEntries(Object.keys(CATS).map(k => [k, 0]));
  const byCountry = {}, kmC = {}, litC = {};
  const add = (c, cat, v) => { if (!v) return; byCountry[c] ??= {}; byCountry[c][cat] = (byCountry[c][cat] || 0) + v; cost[cat] += v; };

  /* Tramos */
  const legs = sc.legs.map((l, i) => {
    const A = place(l.a), B = place(l.b);
    if (!A || !B) { warn.push(['bad', `Tramo ${i + 1}: lugar desconocido.`]); return null; }
    const k = legKm(l), km = k.km * H.km;
    if (k.src === 'estimado') flags.add('km');
    const r = {i, l, A, B, km, kmSrc: k.src, liters: 0};
    if (l.terrain === 'ferry') return ferryLeg(r, add, warn, flags, hk);
    // con perfil, la subida se calcula aparte: el factor fijo «montaña» la suponía, así que se usa el de convencional
    const rel = legRelief(l), f = rel && l.terrain === 'montana' ? V.factors.convencional : V.factors[l.terrain];
    r.liters = engine ? km * V.cons / 100 * (f || 1) * (V.load || 1) : 0;
    if (rel) { r.relief = rel; r.climb = reliefEffect(rel, V); r.liters += r.climb.liters; }
    // un tramo que cruza frontera se reparte a medias entre los dos países
    const parts = A.country === B.country ? [[A.country, 1]] : [[A.country, .5], [B.country, .5]];
    parts.forEach(([c, p]) => { kmC[c] = (kmC[c] || 0) + km * p; litC[c] = (litC[c] || 0) + r.liters * p; });
    borderWarnings(A.country, B.country, warn);
    const t = l.toll != null && l.toll !== '' ? {cost: +l.toll, cur: 'EUR'} : findToll(l.a, l.b);
    if (t && engine) { r.toll = toEur(t.classes?.[tollClass(V) - 1] ?? t.cost, t.cur, A.country); add(A.country, 'peajes', r.toll); }
    return r;
  }).filter(Boolean);

  /* Combustible */
  const cap = engine ? sum(V.tanks) : 0, reserve = engine ? +V.reserve || 0 : 0, fuel0 = Math.min(+st.initialFuel || 0, cap);
  const stops = legs.map(r => !engine || r.l.terrain === 'ferry' || r.A.fuel === false ? null : fuelEur(r.A, H.fuel));
  const fuelGap = fuelGaps(legs, stops);
  warn.push(...vehicleWarnings(V, legs, fuelGap));
  const usable = cap - reserve;
  if (fuelGap.max) {
    const g = fuelGap.max, txt = `${g.from} → ${g.to}: ${fmt(g.km)} km sin gasolinera segura conocida (${fmt(g.liters)} l; capacidad útil ${fmt(usable)} l).`;
    if (g.liters > usable) warn.push(['bad', `${txt} No llegas: lleva bidones o busca dónde repostar en medio.`]);
    else if (g.liters > 0.8 * usable) warn.push(['warn', `${txt} Margen justo: sal con el depósito lleno.`]);
  }
  const sim = simulateFuel(legs, stops, cap, reserve, fuel0, 'opt');
  legs.forEach((r, i) => { r.fuelEnd = sim.track[i]; });
  sim.refuels.forEach(x => { add(x.country, 'combustible', x.eur); if (x.flag === 'supuesto') flags.add('fuel'); });
  const fuelCompare = compareFuel(sim, simulateFuel(legs, stops, cap, reserve, fuel0, 'llenar'), stops);

  /* Países, días y calendario */
  const seq = [];
  legs.forEach(r => [r.A.country, r.B.country].forEach(c => { if (seq.at(-1) !== c) seq.push(c); }));
  // países de la UE solo si les das días (p. ej. Italia o Grecia como destino, no como paso al puerto)
  const visited = [...new Set(seq)].filter(c => DB.countries[c] && (!isEurope(c) || +(sc.days[c] || 0) > 0));
  const days = Object.fromEntries(visited.map(c => [c, +(sc.days[c] || 0)]));
  const totalDays = sum(Object.values(days)) || 1;
  const cal = calendar(seq, days, st.start);

  /* Clima y temporadas según las fechas */
  const climate = climateForStays(cal, legs.filter(r => r.l.terrain !== 'ferry').flatMap(r => [r.A, r.B]));
  warn.push(...climateWarnings(climate, cname));
  warn.push(...maintWarnings(V.maint, legs, st.start, cal.at(-1)?.to));
  warn.push(...ageWarnings(visited, +V.year, cal));
  warn.push(...docWarnings(S.docs, cal.at(-1)?.to));
  warn.push(...safetyWarnings(DB.safety, visited, S.safetySeen, cname));
  warn.push(...ruleWarnings(V, seq, legs.some(r => r.l.terrain === 'ferry')));
  warn.push(...reliefWarnings(legs, V));
  // viñetas: también en los países de paso (al menos una semana)
  new Set(seq).forEach(c => { const v = vignette(c, sc.days[c], V); if (v?.eur) add(c, 'peajes', v.eur); });

  /* Administrativos, seguros y vida */
  visited.forEach(c => countryCosts(c, {days, cal, occ, H, st, add, warn, flags}));
  const kmTotal = sum(legs.map(r => r.km));
  cost.mantenimiento += kmTotal * (+st.maintKm || 0);
  // comisión de cambio: solo lo que se paga en otra moneda (en la zona euro no hay cambio)
  const foreign = sum(Object.keys(byCountry).filter(c => !usesEuro(c)).map(c => sum(Object.values(byCountry[c]))));
  cost.generales += foreign * (+st.bankPct || 0) / 100;
  cost.imprevistos += (+st.contingency || 0) + (+H.extra || 0);

  const supplies = supplyNeeds({fuelGap, kmTotal, totalDays}, V);
  warn.push(...supplyWarnings(supplies));
  const total = sum(Object.values(cost));
  const used = endTrace().map(datum).filter(Boolean);
  warn.push(...doubtWarnings(used));
  const recurrent = sum(RECURRENT.map(k => cost[k]));
  return {legs, refuels: sim.refuels, cost, byCountry, kmC, litC, kmTotal, litersTotal: sum(legs.map(r => r.liters)),
    total, recurrent, punctual: total - recurrent, days, totalDays, visited, seq, cal, warn, flags,
    fuel0, fuelEnd: sim.fuelEnd, cap, occ, fuelCompare, fuelGap, supplies, climate, used, relief: reliefTotals(legs)};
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
    return {eur: car != null ? car * k : camper * k / FERRY_CLASSES.camper.k, how: 'clase', cls, base: car != null ? 'coche' : 'autocaravana'};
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
  if (S.vehicle.type === 'caravana' && hk === 'pro') warn.push(['warn', `Ferri ${A.name}–${B.name}: con caravana o remolque muchas navieras cotizan aparte; pide precio para el conjunto de ${fmt(S.vehicle.length, 1)} m.`]);
  if (!f) warn.push(['bad', `No hay ferri registrado entre ${A.name} y ${B.name}. Introduce el precio a mano.`]);
  const size = `${fmt(S.vehicle.length, 1)} m × ${fmt(S.vehicle.height, 1)} m`;
  if (e == null) { warn.push(['warn', `Ferri ${A.name}–${B.name}: precio pendiente. Introdúcelo en la pestaña Ruta (cotización para ${size}).`]); e = 0; }
  else if (!userPrice && P.how === 'clase' && hk === 'pro') warn.push(['warn', `Ferri ${A.name}–${B.name}: ${eur(e)} estimado como ${FERRY_CLASSES[P.cls].label} (precio «desde» de ${P.base} por la relación entre clases de la tarifa oficial de La Méridionale). Pide cotización y apúntala en Ruta.`]);
  else if (!userPrice && P.big && hk === 'pro') warn.push(['warn', `Ferri ${A.name}–${B.name}: ${eur(e)} estimado para ${size}${P.how === 'escalado' ? ` (precio de autocaravana de ${P.ref} m${P.refAssumed ? ', longitud supuesta' : ''} escalado por longitud)` : ''}${P.how === 'alto' ? ` (tarifa de vehículo alto${doubt({reliability: f.high_reliability}) ? `; dato dudoso: ${doubt({reliability: f.high_reliability})}` : ''})` : P.high ? '; más de 2,9 m de alto puede pagar tarifa de vehículo alto' : ''}. Pide cotización y apúntala en Ruta.`]);
  r.ferryEur = e;
  r.ferryHow = userPrice ? 'usuario' : P.how;
  // el ferri cuenta para el país de fuera de la UE (el de destino si los dos lo son o ninguno)
  add(isEurope(B.country) && !isEurope(A.country) ? A.country : B.country, 'ferris', e);
  return r;
}

function borderWarnings(a, b, warn) {
  if (a === b) return;
  const bs = borderStatus(a, b);
  if (bs.status === 'cerrada') warn.push(['bad', `Frontera ${cname(a)}–${cname(b)} CERRADA: ${bs.list.map(x => x.notes).join(' ')}`]);
  if (bs.status === 'desconocida') warn.push(['warn', `Frontera ${cname(a)}–${cname(b)}: sin datos. Verificar antes de planificar.`]);
}

/** Ahorro de la estrategia optimizada; el combustible sobrante se valora al último precio para comparar en igualdad. */
function compareFuel(opt, base, stops) {
  const lastPrice = (stops.filter(Boolean).at(-1) || {eur: S.settings.defFuelEur}).eur;
  const net = s => s.cost - s.fuelEnd * lastPrice;
  return {opt: opt.cost, base: base.cost, endOpt: opt.fuelEnd, endBase: base.fuelEnd, lastPrice,
    saving: net(base) - net(opt), savingPct: net(base) ? (net(base) - net(opt)) / net(base) * 100 : 0,
    stopsOpt: opt.refuels.length, stopsBase: base.refuels.length};
}

/** Un aviso por cada dato usado en el cálculo que no es seguro (fuentes contradictorias o fiabilidad baja). */
function doubtWarnings(used) {
  return used.filter(d => doubt(d)).map(d =>
    ['warn', `Dato dudoso (${doubt(d)}): ${d.country ? cname(d.country) + ' · ' : ''}${d.label}. Compruébalo antes de fiarte; la fuente está en «¿De dónde sale cada dato?».`]);
}

/** Entradas y salidas por país; si un país aparece varias veces (ida y vuelta) sus días se reparten a partes iguales. */
function calendar(seq, days, start) {
  const times = {}; seq.forEach(c => { times[c] = (times[c] || 0) + 1; });
  let d = new Date(start + 'T12:00:00');
  return seq.filter(c => c in days).map(c => {
    const n = Math.round(days[c] / times[c]), from = new Date(d);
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
    return [['warn', `${cname(c)}: tu vehículo tendrá ${entry.getFullYear() - year} años y puede haber un límite de ${d.value} (${d.status}). ${d.notes}`]];
  });
}

/**
 * Límites de estancia de un país: días del visado (por cada estancia del calendario) y de importación temporal
 * del vehículo (días totales en el país). Única definición para los avisos del Panel y el rojo del Calendario.
 */
export function stayLimits(c, nat, days, cal) {
  const vmax = val(`${c}.visados.dias_max.${nat}`), imax = val(`${c}.aduanas.dias_max`);
  return {vmax, imax, visaOver: !!vmax && cal.some(x => x.c === c && x.n > vmax), vehOver: !!imax && days[c] > imax};
}

function countryCosts(c, {days, cal, occ, H, st, add, warn, flags}) {
  const nat = st.nationality, cur = ccur(c);
  const visa = datum(`${c}.visados.coste.${nat}`);
  if (!visa || visa.status === 'pendiente') { warn.push(['warn', `${cname(c)}: coste de visado para pasaporte ${nat} pendiente.`]); flags.add('visa'); }
  else add(c, 'visados', toEur(visa.value, visa.currency || 'EUR', c) * occ);
  const lim = stayLimits(c, nat, days, cal);
  if (lim.visaOver) warn.push(['bad', `${cname(c)}: estancia prevista supera los ${lim.vmax} días del visado.`]);
  const imp = datum(`${c}.aduanas.coste`);
  if (imp && imp.status !== 'pendiente' && imp.value) add(c, 'aduanas', toEur(imp.value, imp.currency || 'EUR', c));
  if (lim.vehOver) warn.push(['bad', `${cname(c)}: ${days[c]} días supera el máximo de importación temporal del vehículo (${lim.imax}).`]);
  if (c === 'DZ' && st.dzEscort) add(c, 'aduanas', (val('DZ.aduanas.escolta_dia') || 0) * days[c]);
  if (c === 'LY') warn.push(['bad', 'Libia: solo con agencia, invitación y escoltas obligatorias. Coste de agencia pendiente.']);
  if (c === 'EG') warn.push(['warn', 'Egipto: probablemente exige Carnet de Passage (garantía, no gasto) y no hay acceso por tierra para extranjeros.']);
  const ins = insuranceCost(c, days[c], st);
  if (ins.eur != null) add(c, 'seguros', ins.eur); else flags.add('seguro');
  if (ins.cv && ins.how !== 'carta verde') warn.push(['warn', `${cname(c)}: la Carta Verde puede valer allí. Si tu póliza cubre «${c}» sin tachar, márcalo en Presupuesto y se quita el seguro fronterizo (${ins.eur != null ? eur(ins.eur, 0, c) : 'precio pendiente'}).`]);
  const food = localEur(`${c}.vida.comida_pp_dia`, c), camp = localEur(`${c}.vida.camping_noche`, c), hotel = localEur(`${c}.vida.hotel_noche`, c);
  const N = nightMix(S.vehicle), rooms = Math.ceil(occ / 2);
  if (food == null || (N.camping && camp == null)) flags.add('vida');
  if (N.hotel && hotel == null) flags.add('hotel');
  const night = N.camping * (camp ?? st.defCamp) + N.hotel * (hotel ?? st.defHotel) * rooms;
  add(c, 'vida', ((food ?? st.defFood) * occ + night + st.defOther * occ) * days[c] * H.life);
  add(c, 'generales', (+st.healthDay || 0) * occ * days[c]);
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
  if (isEurope(c)) return {eur: 0, how: 'carta verde', cv: true}; // matrícula de la UE: la propia matrícula prueba el seguro
  const cv = val(`${c}.seguros.carta_verde`) === true, covered = cv && (st.greenCard || []).includes(c);
  if (covered) return {eur: 0, how: 'carta verde', cv};
  const d = datum(`${c}.seguros.coste`);
  if (!d || d.status === 'pendiente' || d.value == null) return {eur: null, how: 'pendiente', cv};
  const period = +(/(\d+)\s*días/.exec(d.unit || '')?.[1]) || 0;
  const n = period ? Math.max(1, Math.ceil((days || 1) / period)) : 1;
  return {eur: toEur(+d.value, d.currency || ccur(c), c) * n, how: n > 1 ? `${n} periodos de ${period} días` : 'seguro fronterizo', cv, periods: n};
}

/** Cuánto sube el total al subir un 10 % cada variable (escenario y vehículo actuales). */
export function sensitivity(sc) {
  const t0 = compute(sc).total, out = [];
  const V = S.vehicle, H = S.settings.hyp.pro;
  const probe = (lab, apply) => { const undo = apply(); out.push({lab, d: compute(sc).total - t0}); undo(); };
  const scale = (obj, k) => () => { const v = obj[k]; obj[k] = v * 1.1; return () => { obj[k] = v; }; };
  probe('Consumo', scale(V, 'cons'));
  probe('Precio combustible', scale(H, 'fuel'));
  probe('Kilómetros', scale(H, 'km'));
  probe('Gastos de vida', scale(H, 'life'));
  probe('Ocupantes', scale(V, 'occupants'));
  probe('Días de viaje', () => { const d = {...sc.days}; Object.keys(sc.days).forEach(c => { sc.days[c] *= 1.1; }); return () => { sc.days = d; }; });
  return out.sort((a, b) => b.d - a.d);
}
