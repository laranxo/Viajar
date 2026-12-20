// Apuntar un gasto o ingreso en el diario activo, desde Gastos, Hoy (formulario rápido) o Mantenimiento: el cambio de
// moneda que le toca (el tuyo, el paralelo, el del día con conexión o el guardado), el día del diario que recibe sus km y
// su noche, el mantenimiento y la foto del ticket. Sin DOM: las pantallas leen el formulario y llaman a addExpense().
import {S, journal, val} from './model.js';
import {ccur, fxRate} from './countries.js';
import {PAY, FUEL_CAT, dayFromExpense, bumpOdo} from './journal.js';
import {catsOf, kindOfCat} from './cats.js';
import {dayRates} from './online.js';
import {putPhoto} from './photos.js';
import {uid} from './util.js';

const dayCache = {};
const cachedDayRates = date => (dayCache[date] ??= dayRates(date));
/**
 * Cambio para un gasto: el tuyo si lo pones; el paralelo si usas ese modo, el país lo tiene y la moneda es la suya;
 * si hay conexión, el del día de la fecha del gasto; si no, el guardado (y se corrige luego).
 */
export async function rateFor({date, country, cur, rate}, online = navigator.onLine, fetchDay = cachedDayRates) {
  if (cur === 'EUR') return {rate: 1, rateKind: 'propio'};
  if (rate) return {rate, rateKind: 'propio'};
  if (S.settings.fxMode === 'paralelo' && country && ccur(country) === cur && val(country + '.economia.fx_paralelo')) return {rate: fxRate(cur, country), rateKind: 'paralelo'};
  if (online) {
    const day = await Promise.race([fetchDay(date), new Promise(r => setTimeout(() => r(null), 6000))]);
    if (day?.[cur]) return {rate: day[cur], rateKind: 'del día'}; // i18n: no (identificador guardado)
  }
  return {rate: fxRate(cur, country), rateKind: 'pendiente'};
}

/** Apunte nuevo (gasto o ingreso, según la partida) en el diario activo. Devuelve el apunte. */
export async function addExpense({date, country, city, cat, amount, cur, rate, liters, odo, full, terrain, notes, pay, pos, kind, sleep, by, forWhom}, photo = null) {
  const r = await rateFor({date, country, cur, rate});
  const income = kind === 'ingreso' || kindOfCat(S.settings, cat) === 'ingreso';
  const known = catsOf(S.settings, income ? 'ingreso' : 'gasto');
  const e = {id: uid(), journal: journal().id, kind: income ? 'ingreso' : 'gasto', date, country, city,
    cat: known[cat] ? cat : income ? 'otros_ing' : 'imprevistos', amount, cur, rate: r.rate, rateKind: r.rateKind,
    eur: r.rate ? amount / r.rate : null, liters: liters || null, notes, photo: !!photo, pay: PAY[pay] ? pay : null, ...(pos || {})};
  if (odo) e.odo = odo;
  // «lleno» se guarda en todo repostaje, también sin km: el consumo usa entonces el km de esa noche (consumo.js)
  if (e.cat === FUEL_CAT) Object.assign(e, {full: full === true, terrain: terrain || null});
  if (sleep) e.sleep = sleep;
  if (by) e.by = by; // gastos repartidos (js/split.js): quién pagó y, si no es de todos, para quién
  if (forWhom) e.for = [forWhom];
  // el diario recibe el cuentakilómetros y la noche (camping, área…) sin apuntarlo dos veces
  dayFromExpense(S.days, {journal: e.journal, date, country, odo, sleep, place: city, lat: e.lat, lon: e.lon});
  // el cuentakilómetros del repostaje alimenta el mantenimiento si es más reciente
  bumpOdo(odo, date);
  if (photo) await putPhoto(e.id, photo);
  S.expenses.push(e);
  return e;
}
