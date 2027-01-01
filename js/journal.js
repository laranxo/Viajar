// Diario de viaje: varios viajes, registro diario (km y pernocta), gastos e ingresos, y análisis.
// Sin DOM: todo lo que hay aquí se prueba con node --test.
import {S, jName, ownName, scn, routeCountries, tripKey, routeOf} from './model.js';
import {cname, ccur, startCountry} from './countries.js';
import {t, labels} from './i18n.js';
import {sum, today, uid, fdate, fmt, mapLink, slug} from './util.js';
import {realConsumption, FUEL_CAT} from './consumo.js';
import {catName, ownUsed, addOwn} from './cats.js';
import {safeIds} from './valid.js';

export {FUEL_CAT};

export const PAY = labels('pay', ['efectivo', 'tarjeta', 'transferencia', 'otro']); // i18n: claves pay.*
export const SLEEP = labels('sleep', ['camping', 'libre', 'area', 'parking', 'alojamiento', 'ferri', 'otro']); // i18n: claves sleep.*

/** Apuntes y días de un diario. */
export const entriesOf = id => S.expenses.filter(e => e.journal === id);
/** Días registrados de un diario. */
export const daysOf = id => S.days.filter(d => d.journal === id);
/** Diario nuevo, sin días ni apuntes, opcionalmente unido a un escenario. */
export const newJournal = (name, scenario = null) => ({id: uid(), name, scenario, created: today()});

/** Días registrados de un diario, por fecha, con los km recorridos desde el día anterior con cuentakilómetros. */
export function daysWithKm(days) {
  const list = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let prev = null;
  return list.map(d => {
    const km = prev != null && +d.odo > prev ? +d.odo - prev : null;
    if (+d.odo > 0) prev = +d.odo;
    return {...d, km};
  });
}

/** Ruta en uso al apuntar (scenario): así se sabe si el último país es del viaje de ahora o de otro anterior (suggested). */
const routeMark = x => x.scenario ? {scenario: x.scenario} : {};

/**
 * Lo que un gasto aporta al diario: el cuentakilómetros y, si es la noche (camping, área…), dónde dormís.
 * Rellena el día de esa fecha (o lo crea) sin pisar lo que ya pusiste a mano. Devuelve el día tocado o null.
 * x: {journal, scenario, date, country, odo, sleep, place: nombre, lat, lon}
 */
export function dayFromExpense(days, x, newId = uid) {
  if (!(+x.odo > 0) && !x.sleep) return null;
  let d = days.find(d => d.journal === x.journal && d.date === x.date);
  if (!d) days.push(d = {id: newId(), journal: x.journal, date: x.date, odo: null, country: x.country, ...routeMark(x), place: {name: '', kind: ''}, notes: '', from: 'gasto'});
  if (+x.odo > (+d.odo || 0)) d.odo = +x.odo; // el mayor del día es el de la llegada
  if (x.sleep && !d.place?.kind) d.place = {...d.place, kind: x.sleep};
  if (x.sleep && !d.place?.name && x.place) d.place.name = x.place;
  if (x.sleep && d.place?.lat == null && x.lat != null) Object.assign(d.place, {lat: x.lat, lon: x.lon});
  d.country ||= x.country;
  return d;
}

/**
 * Guarda el día a mano (Hoy o Diario): si ya hay un día con esa fecha en el diario, lo corrige en vez de duplicarlo.
 * Lo que escribes manda; lo que dejas vacío conserva lo que hubiera. Devuelve el día.
 * x: {journal, scenario, date, odo, country, place: {name, kind, lat, lon}, notes}
 */
export function saveDay(days, x, newId = uid) {
  let d = days.find(d => d.journal === x.journal && d.date === x.date);
  if (!d) days.push(d = {id: newId(), journal: x.journal, date: x.date, odo: null, country: x.country, ...routeMark(x), place: {name: '', kind: ''}, notes: ''});
  if (+x.odo > 0) d.odo = +x.odo;
  // corregir la nota de un día viejo no lo pasa a la ruta de ahora: solo si le cambias el país
  if (x.country && x.country !== d.country) Object.assign(d, {country: x.country, ...routeMark(x)});
  const p = x.place || {};
  d.place = {...d.place, ...(p.kind ? {kind: p.kind} : {}), ...(p.name ? {name: p.name} : {}), ...(p.lat != null ? {lat: p.lat, lon: p.lon} : {})};
  if (x.notes) d.notes = x.notes;
  delete d.from;
  return d;
}

/** El cuentakilómetros apuntado (día o repostaje) pone al día Mantenimiento si es más reciente. */
export function bumpOdo(odo, date, maint = S.vehicle.maint) {
  if (+odo > 0 && maint && !(maint.odo >= +odo)) { maint.odo = +odo; maint.odoDate = date; }
}

/** Lo último que usaste (país, moneda, forma de pago) y con qué ruta; para proponerlo en un apunte, suggested(). */
export function lastUsed(entries, days) {
  const e = [...entries].sort((a, b) => (a.date || '').localeCompare(b.date || '')).at(-1);
  const d = [...days].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const from = d?.country && (!e || d.date >= e.date) ? d : e, country = from?.country || null;
  return {country, cur: e?.country === country ? e.cur : null, pay: e?.pay || null, scenario: from?.scenario || null};
}

/** Marca de la ruta en uso para un apunte o día de esa fecha; uno de antes de hoy no la lleva: puede ser del viaje anterior. */
export const tripMark = date => date >= today() ? tripKey() : null;

/**
 * País, moneda y forma de pago que se proponen para apuntar en esa fecha (sin contar lo apuntado para después).
 * - Hoy: lo último, si es de la ruta en uso (apuntado con ella, aunque te salgas de sus países, o en un país por el que
 *   pasa). Si no —acabas de cambiar de ruta—, lo último apuntado con ella o su país de salida, con su moneda. Manda la
 *   ruta en uso, no la unida al diario: es la que se ve elegida arriba.
 * - Un día pasado: lo último de entonces, sea de la ruta que sea.
 */
export function suggested(entries, days, sc = scn(), date = today()) {
  const till = l => l.filter(x => (x.date || '') <= date), E = till(entries), D = till(days), last = lastUsed(E, D);
  const route = routeCountries(sc).filter(Boolean), key = tripKey(sc), mine = x => x.scenario === key;
  const ok = last.country && (date < today() || mine(last) || !route.length || route.includes(last.country));
  const use = ok ? last : lastUsed(E.filter(mine), D.filter(mine)), country = use.country || startCountry(sc);
  return {country, cur: use.cur || ccur(country), pay: last.pay};
}

/** Clave de agrupación de un apunte. */
const week = date => { const d = new Date(date + 'T12:00:00'), y = new Date(d.getFullYear(), 0, 1); return t('j.week', {y: d.getFullYear(), n: String(Math.ceil(((d - y) / 864e5 + y.getDay() + 1) / 7)).padStart(2, '0')}); };
/** Formas de agrupar los apuntes en los gráficos. label: «Por partida»… (j.by.*); show: cómo se escribe cada grupo (una
 *  fecha, «13 dic» —con el año si hay varios, years— o «dic 2026»; se ordena por key, no por lo que se ve). */
const group = (id, key, time = false, show = k => k) => ({key, time, show, get label() { return t(`j.by.${id}`); }});
export const GROUPS = {
  cat: group('cat', (e, st) => catName(e, st)),
  country: group('country', e => cname(e.country)),
  day: group('day', e => e.date, true, (k, years) => fdate(k, years ? 'day' : 'dm')),
  week: group('week', e => week(e.date), true),
  month: group('month', e => e.date.slice(0, 7), true, k => fdate(k + '-01', 'month')),
  pay: group('pay', e => PAY[e.pay] || t('pay.none'))
};
export const METRICS = labels('metric', ['total', 'perDay', 'pct']); // i18n: claves metric.*
export const KINDS = labels('kind', ['gasto', 'ingreso', 'balance']); // i18n: claves kind.*

/**
 * Días de viaje: del primer al último día con algo apuntado (día del diario o apunte), ambos incluidos.
 * Cuentan también los días sin gasto (acampada libre, días parados): si no, la media diaria saldría inflada.
 * Es la única definición de «días» para las medias de Gastos, Hoy y Diario.
 */
export function tripDates(entries, days) {
  const all = [...days.map(d => d.date), ...entries.map(e => e.date)].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort();
  if (!all.length) return [];
  const out = [], end = all.at(-1);
  // tope de 10 años por si una fecha mal tecleada (1999 por 2026) dispara el bucle
  for (let d = new Date(all[0] + 'T12:00:00Z'); out.length < 3653; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    out.push(k);
    if (k >= end) break;
  }
  return out;
}

/**
 * Día a día del viaje: [{date, eur, liters, km, cats: {partida: €}, l100}] para cada fecha de tripDates.
 * eur y cats son gastos (sin ingresos); liters, lo repostado ese día; km, desde el cuentakilómetros del día anterior;
 * l100, el consumo real del tramo de lleno a lleno que se cierra ese día (si lo hay).
 */
export function daily(entries, days) {
  const km = Object.fromEntries(daysWithKm(days).map(d => [d.date, d.km]));
  const rows = tripDates(entries, days).map(date => ({date, eur: 0, liters: 0, km: km[date] ?? null, cats: {}, l100: null}));
  const at = new Map(rows.map(r => [r.date, r]));
  for (const e of entries) {
    const r = at.get(e.date);
    if (!r || e.kind === 'ingreso' || e.eur == null) continue;
    r.eur += +e.eur || 0;
    r.cats[e.cat] = (r.cats[e.cat] || 0) + (+e.eur || 0);
    if (e.cat === FUEL_CAT) r.liters += +e.liters || 0;
  }
  for (const s of realConsumption(entries, days).segments) { const r = at.get(s.to); if (r) r.l100 = s.l100; }
  return rows;
}

/**
 * Partidas que se pagan de golpe (un ferri, un visado, un seguro, una reparación): no se reparten por días
 * ni entran en la media del día a día; su previsión es lo previsto en el escenario o lo gastado si ya es más.
 */
export const ONE_OFF = ['ferris', 'visados', 'aduanas', 'seguros', 'peajes', 'mantenimiento'];
/** Partidas del día a día (vida, generales, imprevistos y las tuyas): las únicas que se prevén por días. */
export const isDaily = cat => cat !== FUEL_CAT && !ONE_OFF.includes(cat);
/** Suma por partida de unas filas de daily(). */
const catTotals = rows => {
  const out = {};
  rows.forEach(r => Object.entries(r.cats).forEach(([k, v]) => { out[k] = (out[k] || 0) + v; }));
  return out;
};
const sumCats = (cats, pick) => sum(Object.entries(cats).filter(([k]) => pick(k)).map(([, v]) => v));

/**
 * Totales y medias por día de unas filas de daily() (todo el viaje o las últimas 7): €, litros, km y € por partida,
 * el día de más gasto y la media del día a día (life: sin combustible ni pagos de golpe, ver isDaily).
 * Los l/100 km no salen de aquí: lo repostado un día no es lo consumido ese día (ver realConsumption).
 */
export function averages(rows) {
  const n = rows.length, per = v => n ? v / n : 0;
  const eur = sum(rows.map(r => r.eur)), liters = sum(rows.map(r => r.liters)), km = sum(rows.map(r => r.km || 0));
  const cats = catTotals(rows), life = sumCats(cats, isDaily);
  return {days: n, eur, perDay: per(eur), life, lifePerDay: per(life), liters, litersPerDay: per(liters), km, kmPerDay: per(km),
    cats: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, per(v)])), maxDay: rows.reduce((m, r) => r.eur > (m?.eur ?? 0) ? r : m, null)};
}

/** Lo previsto por día en el escenario para las partidas del día a día (para comparar con lifePerDay). */
export const planLifePerDay = R => sumCats(R.cost, isDaily) / R.totalDays;

/** Días con algún gasto a partir de los que se enseña la previsión final y la desviación. */
export const FORECAST_MIN_DAYS = 3;

/**
 * Previsión del gasto final, cada partida a su ritmo (decidido por Manu, 2026-12-13):
 * - día a día: lo gastado + su media por día × los días que faltan del escenario;
 * - combustible: por km, no por días = km del viaje (los previstos por carretera, o los hechos si ya son más)
 *   × consumo (el real de lleno a lleno o, si aún no hay, el del cálculo) × precio medio pagado por litro
 *   (o el del cálculo); nunca menos de lo ya pagado. Así un lleno de 400 € el día 2 no se multiplica por 30;
 * - pagos de golpe (ONE_OFF): lo previsto en el escenario o lo gastado si ya es más.
 * rows: daily(); R: compute(); entries: apuntes del diario; C: realConsumption().
 * ready: hay FORECAST_MIN_DAYS días con algún gasto (no cuentan los días solo con km o noche, ni los de solo ingresos); antes la previsión no dice nada (sin apuntes daba «desviación −1062 €»).
 */
export function forecast(rows, R, entries, C) {
  const a = averages(rows), cats = catTotals(rows), left = Math.max(0, R.totalDays - a.days);
  const life = {spent: a.life, forecast: a.life + a.lifePerDay * left};
  const oneOff = {spent: sumCats(cats, k => ONE_OFF.includes(k)), forecast: sum(ONE_OFF.map(k => Math.max(cats[k] || 0, R.cost[k] || 0)))};
  const paid = entries.filter(e => e.cat === FUEL_CAT && e.kind !== 'ingreso' && +e.liters > 0 && e.eur != null);
  const paidL = sum(paid.map(e => +e.liters)), roadKm = sum(R.legs.filter(r => r.l.terrain !== 'ferry').map(r => r.km));
  const price = paidL ? sum(paid.map(e => e.eur)) / paidL : R.litersTotal ? R.cost[FUEL_CAT] / R.litersTotal : null;
  const l100 = C.overall?.l100 ?? (roadKm ? R.litersTotal / roadKm * 100 : null), km = Math.max(a.km, roadKm);
  const est = price != null && l100 != null && km ? km * l100 / 100 * price : R.cost[FUEL_CAT] || 0;
  const fuel = {spent: cats[FUEL_CAT] || 0, forecast: Math.max(cats[FUEL_CAT] || 0, est), km, l100, price,
    realL100: !!C.overall, paidPrice: paidL > 0};
  return {spent: a.eur, days: a.days, cats: a.cats, lifePerDay: a.lifePerDay, life, fuel, oneOff, total: life.forecast + fuel.forecast + oneOff.forecast,
    ready: rows.filter(r => r.eur > 0).length >= FORECAST_MIN_DAYS};
}

/**
 * Datos de un gráfico configurable. cfg: {by, kind, metric, cat}. Devuelve [{label, v}] ordenado
 * (por tiempo si la agrupación es temporal; si no, de mayor a menor).
 */
export function chartData(entries, days, cfg, st) {
  const G = GROUPS[cfg.by] || GROUPS.cat;
  const sign = e => cfg.kind === 'balance' ? (e.kind === 'ingreso' ? 1 : -1) : 1;
  const list = entries.filter(e => e.eur != null && (cfg.kind === 'balance' || e.kind === cfg.kind) && (!cfg.cat || e.cat === cfg.cat));
  const acc = {}, daysBy = {};
  list.forEach(e => { const k = G.key(e, st); acc[k] = (acc[k] || 0) + sign(e) * e.eur; });
  if (cfg.metric === 'perDay') {
    // días por grupo: los del diario de ese país (si se agrupa por país) o los días con apuntes del grupo
    const all = [...days.map(d => ({date: d.date, country: d.country, kind: cfg.kind, cat: ''})), ...list];
    all.forEach(e => { const k = cfg.by === 'country' ? cname(e.country) : G.key(e, st); (daysBy[k] ??= new Set()).add(e.date); });
  }
  const total = sum(Object.values(acc));
  const rows = Object.entries(acc).map(([label, v]) => ({label,
    v: cfg.metric === 'pct' ? (total ? v / total * 100 : 0) : cfg.metric === 'perDay' ? v / Math.max(1, daysBy[label]?.size || 1) : v}));
  if (!G.time) return rows.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  rows.sort((a, b) => a.label.localeCompare(b.label));
  const years = rows[0]?.label.slice(0, 4) !== rows.at(-1)?.label.slice(0, 4);
  return rows.map(r => ({...r, label: G.show(r.label, years)}));
}

/** Solo gastos con importe (sin ingresos). */
export const expensesOnly = entries => entries.filter(e => e.kind !== 'ingreso' && e.eur != null);

/**
 * Dinero de un diario: gastado, ingresado, balance y, si hay presupuesto, lo que queda (presupuesto + ingresos − gastos).
 * Única definición para Panel, Gastos y Diario: los ingresos nunca cuentan como gasto.
 */
export function money(entries, budget = 0) {
  const spent = sum(expensesOnly(entries).map(e => e.eur)), earned = sum(entries.filter(e => e.kind === 'ingreso' && e.eur != null).map(e => e.eur));
  return {spent, earned, balance: earned - spent, left: +budget > 0 ? +budget + earned - spent : null};
}

/** Resumen del diario: totales, medias, km y combustible, y tabla por país. */
export function summary(entries, days) {
  const gastos = expensesOnly(entries), {spent, earned} = money(entries);
  const n = tripDates(entries, days).length;
  const dk = daysWithKm(days), km = sum(dk.map(d => d.km || 0));
  const fuel = gastos.filter(e => e.cat === FUEL_CAT), fuelEur = sum(fuel.map(e => e.eur));
  const countries = [...new Set([...days.map(d => d.country), ...entries.map(e => e.country)].filter(Boolean))];
  const byCountry = countries.map(c => {
    const g = gastos.filter(e => e.country === c), dd = dk.filter(d => d.country === c);
    const nd = new Set([...dd.map(d => d.date), ...entries.filter(e => e.country === c).map(e => e.date)]).size;
    const kmc = sum(dd.map(d => d.km || 0)), f = g.filter(e => e.cat === FUEL_CAT);
    return {c, days: nd, spent: sum(g.map(e => e.eur)), perDay: nd ? sum(g.map(e => e.eur)) / nd : null, km: kmc,
      perKm: kmc ? sum(g.map(e => e.eur)) / kmc : null, fuelPerKm: kmc ? sum(f.map(e => e.eur)) / kmc : null,
      l100: kmc && f.some(e => e.liters) ? sum(f.map(e => +e.liters || 0)) / kmc * 100 : null};
  });
  const nights = {};
  days.forEach(d => { if (d.place?.kind) nights[d.place.kind] = (nights[d.place.kind] || 0) + 1; });
  return {spent, earned, balance: earned - spent, days: n, perDay: n ? spent / n : 0, km, kmPerDay: n ? km / n : 0,
    perKm: km ? spent / km : null, fuelEur, fuelPerKm: km ? fuelEur / km : null, byCountry, nights,
    cash: sum(gastos.filter(e => e.pay === 'efectivo').map(e => e.eur))};
}

/** Nombre de un archivo exportado de un diario (Excel, GPX, envío, libro): Diario_<nombre>_<fecha>.<ext>. */
export const fileName = (J, ext) => `${t('j.file')}_${slug(jName(J))}_${today()}.${ext}`;
/** Dónde se durmió: tipo de noche y sitio («Camping · Atlas»). */
export const nightLabel = p => [SLEEP[p?.kind], p?.name].filter(Boolean).join(' · ');

/** Gráficos por defecto de un diario. */
export const defaultCharts = () => [
  {id: uid(), by: 'cat', kind: 'gasto', metric: 'pct', cat: ''},
  {id: uid(), by: 'day', kind: 'gasto', metric: 'total', cat: ''},
  {id: uid(), by: 'country', kind: 'gasto', metric: 'perDay', cat: ''}
];

/** Paquete de un diario para pasarlo a otro móvil (sin fotos: ni las de los tickets ni las de los días). */
export function packJournal(id) {
  const j = S.journals.find(x => x.id === id);
  const E = entriesOf(id), mine = ownUsed(S.settings, E);
  return {type: 'xeito-diario', v: 1,
    journal: {...j, name: ownName(jName(j))}, days: daysOf(id).map(({photos, ...d}) => d), entries: E.map(e => ({...e, photo: false})), cats: mine.gasto, inc: mine.ingreso};
}

/**
 * Junta un diario recibido con el de este móvil. Lo une por el id del diario (si no existe, lo crea)
 * y añade solo los días y apuntes que no tiene (cada uno lleva un id único): nunca duplica ni borra.
 */
export function mergeJournal(pkg) {
  if (pkg?.type !== 'xeito-diario' || !pkg.journal?.id) throw new Error(t('j.notJournal'));
  safeIds(pkg); // viene de otro móvil: ids sin caracteres de HTML
  // «Mi viaje» de otra versión, en tu idioma; aparte si su ruta no está en este móvil
  const here = {...pkg.journal, name: ownName(pkg.journal.name), ...!routeOf(pkg.journal) && {scenario: null, apart: true}};
  if (!S.journals.some(j => j.id === here.id)) S.journals.push(here);
  const haveE = new Set(S.expenses.map(e => e.id)), haveD = new Set(S.days.map(d => d.id));
  const E = (pkg.entries || []).filter(e => !haveE.has(e.id)), D = (pkg.days || []).filter(d => !haveD.has(d.id));
  S.expenses.push(...E.map(e => ({...e, journal: pkg.journal.id})));
  S.days.push(...D.map(d => ({...d, photos: [], journal: pkg.journal.id}))); // las fotos no viajan en el paquete
  addOwn(S.settings, 'gasto', pkg.cats);
  addOwn(S.settings, 'ingreso', pkg.inc);
  return {entries: E.length, days: D.length, journal: jName({name: ownName(pkg.journal.name)})};
}

/**
 * «Parte del día» para mandar a quien se quede en casa: fecha, dónde dormís (con enlace al mapa), km y nota.
 * `day` es el día guardado (con km, de daysWithKm) o el que se está apuntando; `spot`, la ubicación recién tomada.
 * Solo lleva lo que el viajero ha apuntado: sin ubicación, no hay enlace.
 */
export function dayReport(day, J, spot = null) {
  const p = {...day?.place, ...spot}, where = [[p.name, SLEEP[p.kind]].filter(Boolean).join(' · '), day?.country && cname(day.country)].filter(Boolean).join(', ');
  return [
    t('rep.head', {date: fdate(day?.date || today(), 'day'), trip: jName(J)}),
    where ? t('rep.sleep', {where}) : '',
    p.lat != null ? mapLink(p) : t('rep.noLoc'),
    day?.km != null ? t('rep.km', {n: fmt(day.km), odo: fmt(day.odo)}) : day?.odo ? t('rep.odo', {odo: fmt(day.odo)}) : '',
    day?.notes ? '📝 ' + day.notes : '',
    t('rep.foot', {app: t('app.name')})
  ].filter(Boolean).join('\n');
}
