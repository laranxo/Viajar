// Apuntar un gasto o ingreso en el diario activo, desde Gastos, Hoy (formulario rápido) o Mantenimiento: el cambio de
// moneda que le toca (el tuyo, el paralelo, el del día con conexión o el guardado), el día del diario que recibe sus km y
// su noche, el mantenimiento y la foto del ticket. Sin DOM: las pantallas leen el formulario y llaman a addExpense().
import {S, journal, val} from './model.js';
import {ccur, fxRate} from './countries.js';
import {PAY, FUEL_CAT, dayFromExpense, tripMark, bumpOdo} from './journal.js';
import {catsOf, kindOfCat} from './cats.js';
import {dayRates} from './online.js';
import {putPhoto} from './photos.js';
import {uid, today} from './util.js';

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

/** Pasa al diario lo que un apunte dice del día: cuentakilómetros, noche, sitio y país. */
const toDay = (e, newId) => dayFromExpense(S.days, {journal: e.journal, scenario: e.scenario, date: e.date, country: e.country, odo: e.odo, sleep: e.sleep,
  place: e.city, lat: e.lat, lon: e.lon}, newId);

/** Rehace el día de una fecha creado por gastos (no los guardados a mano) tras corregir la fecha o el país de e. */
function redoDay(e, date, journal) {
  const i = S.days.findIndex(d => d.journal === journal && d.date === date && d.from === 'gasto');
  if (i >= 0) {
    const [old] = S.days.splice(i, 1), from = S.expenses.filter(x => x.journal === journal && x.date === date);
    // mismo id (salidas unidas a él) y sus fotos; si ese día ya no tiene de dónde salir, pasa a la fecha nueva
    for (const x of from.some(x => x.odo || x.sleep) ? from : [e]) {
      const d = toDay(x, () => old.id);
      if (!d) continue;
      // en la otra ruta ya había un día de esa fecha: recibe las fotos y las salidas de este
      if (old.photos?.length) Object.assign(d, {photos: [...new Set([...d.photos || [], ...old.photos])]}, old.photoAt && {photoAt: {...old.photoAt, ...d.photoAt}});
      if (d.id !== old.id) for (const l of S.layers || []) if (l.day === old.id) l.day = d.id;
    }
  }
  if (e.date !== date || e.journal !== journal) toDay(e);
}

/**
 * Corrige un apunte ya guardado. x: {date, country, cat, amount, cur, notes, pay, journal (si pasa al de otra ruta)}. El cambio guardado se queda si no cambian la
 * moneda ni el día (o si lo pusiste tú); si no, se busca de nuevo. El día del Diario que salió de él se rehace.
 */
export async function editExpense(e, x) {
  const {date, journal} = e, moved = x.country !== e.country, mark = tripMark(x.date), rate = e.rate || (e.eur ? e.amount / e.eur : null); // sin cambio guardado: el que sale de sus euros
  const keep = x.cur === e.cur && (rate || x.amount === e.amount) && (e.rateKind === 'propio' || x.date === date && !(moved && e.rateKind === 'paralelo'));
  const r = keep ? {rate, rateKind: e.rateKind} : await rateFor(x);
  if (!keep || x.amount !== e.amount) Object.assign(e, r, {eur: r.rate ? x.amount / r.rate : null});
  Object.assign(e, {date: x.date, country: x.country, cat: x.cat, amount: x.amount, cur: x.cur, notes: x.notes, pay: PAY[x.pay] ? x.pay : null});
  if (x.journal) e.journal = x.journal;
  if (moved) e.scenario = mark;
  if ((moved || e.date !== date || e.journal !== journal) && (e.odo || e.sleep)) redoDay(e, date, journal);
  return e;
}

/** Con qué se apunta ahora: {J (diario), mark (date → ruta), maint}. Se toma antes de esperar a la red o al GPS, por si cambias de ruta. */
export function tripNow() { const now = tripMark(today()), {maint} = S.vehicle; return {J: journal(), mark: date => tripMark(date) && now, maint}; }

/** Apunte nuevo (gasto o ingreso, según la partida) en el diario en uso al apuntar (trip). Devuelve el apunte. */
export async function addExpense({trip = tripNow(), date, country, city, cat, amount, cur, rate, liters, odo, full, terrain, notes, pay, pos, kind, sleep, by, forWhom}, photo = null) {
  const r = await rateFor({date, country, cur, rate});
  // un diario vacío se va al cambiar de ruta: si era el de este apunte, vuelve
  let {J} = trip;
  if (!S.journals.includes(J)) { J = S.journals.find(j => j.id === J.id || J.scenario && j.scenario === J.scenario) || J; if (!S.journals.includes(J)) S.journals.push(J); }
  const income = kind === 'ingreso' || kindOfCat(S.settings, cat) === 'ingreso';
  const known = catsOf(S.settings, income ? 'ingreso' : 'gasto');
  const e = {id: uid(), journal: J.id, scenario: trip.mark(date), kind: income ? 'ingreso' : 'gasto', date, country, city,
    cat: known[cat] ? cat : income ? 'otros_ing' : 'imprevistos', amount, cur, rate: r.rate, rateKind: r.rateKind,
    eur: r.rate ? amount / r.rate : null, liters: liters || null, notes, photo: !!photo, pay: PAY[pay] ? pay : null, ...(pos || {})};
  if (odo) e.odo = odo;
  // «lleno» se guarda en todo repostaje, también sin km: el consumo usa entonces el km de esa noche (consumo.js)
  if (e.cat === FUEL_CAT) Object.assign(e, {full: full === true, terrain: terrain || null});
  if (sleep) e.sleep = sleep;
  if (by) e.by = by; // gastos repartidos (js/split.js): quién pagó y, si no es de todos, para quién
  if (forWhom) e.for = [forWhom];
  // el diario recibe el cuentakilómetros y la noche (camping, área…) sin apuntarlo dos veces
  toDay(e);
  // el cuentakilómetros del repostaje alimenta el mantenimiento si es más reciente
  bumpOdo(odo, date, trip.maint);
  if (photo) await putPhoto(e.id, photo);
  S.expenses.push(e);
  return e;
}
