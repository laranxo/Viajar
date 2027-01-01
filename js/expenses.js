// Apuntar un gasto o ingreso en el diario activo, desde Gastos, Hoy (formulario rápido) o Mantenimiento: el cambio de
// moneda que le toca (el tuyo, el paralelo, el del día con conexión o el guardado), el día del diario que recibe sus km y
// su noche, el mantenimiento y la foto del ticket. Sin DOM: las pantallas leen el formulario y llaman a addExpense().
import {S, journal, val} from './model.js';
import {ccur, fxRate} from './countries.js';
import {PAY, FUEL_CAT, dayFromExpense, tripMark, bumpOdo} from './journal.js';
import {catsOf, kindOfCat} from './cats.js';
import {fixOdo} from './tripnow.js';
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
    let kept = false;
    // mismo id (salidas unidas a él) y sus fotos; si ese día ya no tiene de dónde salir, pasa a la fecha nueva
    for (const x of from.some(x => x.odo || x.sleep) ? from : [e]) {
      const d = toDay(x, () => old.id);
      if (!d) continue;
      kept = true;
      // en la otra ruta ya había un día de esa fecha: recibe las fotos y las salidas de este
      if (old.photos?.length) Object.assign(d, {photos: [...new Set([...d.photos || [], ...old.photos])]}, old.photoAt && {photoAt: {...old.photoAt, ...d.photoAt}});
      if (d.id !== old.id) for (const l of S.layers || []) if (l.day === old.id) l.day = d.id;
    }
    // ya nada lo rellena (le has quitado el cuentakilómetros y la noche): con fotos o salidas, el día se queda
    if (!kept && (old.photos?.length || (S.layers || []).some(l => l.day === old.id))) S.days.push({...old, odo: null, place: {...old.place, kind: ''}});
  }
  if (e.date !== date || e.journal !== journal) toDay(e);
}

/** El cuentakilómetros y la noche de un apunte corregido pasan al día del Diario puesto a mano, si los tenía de este apunte. */
function fixDay(e, {odo, sleep}) {
  const d = S.days.find(x => x.journal === e.journal && x.date === e.date);
  if (!d) return;
  const from = S.expenses.filter(x => x.journal === e.journal && x.date === e.date);
  if (odo && +d.odo === +odo) d.odo = Math.max(0, ...from.map(x => +x.odo || 0)) || null;
  if (sleep && e.sleep !== sleep && d.place?.kind === sleep) d.place.kind = e.sleep || from.find(x => x.sleep)?.sleep || '';
}
/** ¿El día de esa fecha salió de un gasto (no lo has guardado a mano)? */
const madeDay = (journal, date) => S.days.some(d => d.journal === journal && d.date === date && d.from === 'gasto');

/** El cambio de un apunte al corregirlo: el que tenía, el tuyo (x.rate) o, si cambia la moneda o el día o quitas el tuyo, el que toque. */
async function newRate(e, x) {
  const rate = e.rate || (e.eur ? e.amount / e.eur : null); // sin cambio guardado: el que sale de sus euros
  const own = x.rate > 0 && x.rate !== e.rate ? x.rate : null; // el mismo de antes no cuenta: o no ha cambiado nada, o era de la otra moneda
  if (own && x.cur !== 'EUR') return {rate: own, rateKind: 'propio'};
  const cleared = x.rate === null && e.rateKind === 'propio' && e.cur !== 'EUR', moved = x.country !== e.country;
  const keep = !cleared && x.cur === e.cur && (rate || x.amount === e.amount) && (e.rateKind === 'propio' || x.date === e.date && !(moved && e.rateKind === 'paralelo'));
  return keep ? {rate, rateKind: e.rateKind, keep} : rateFor({date: x.date, country: x.country, cur: x.cur});
}

/**
 * Corrige un apunte ya guardado. x: {date, country, cat, amount, cur, notes, pay} y, si vienen, journal (pasa al de otra
 * ruta), rate (el tuyo; null si lo quitas), city, liters, full, terrain, odo, sleep, by y forWhom: lo que no viene se queda
 * como estaba. El día del Diario que salió de él se rehace, y el cuentakilómetros corregido llega a toda la app.
 */
export async function editExpense(e, x) {
  const r = await newRate(e, x), {date, journal, odo, sleep} = e, moved = x.country !== e.country, mark = tripMark(x.date);
  if (!r.keep || x.amount !== e.amount) Object.assign(e, {rate: r.rate, rateKind: r.rateKind, eur: r.rate ? x.amount / r.rate : null});
  Object.assign(e, {date: x.date, country: x.country, cat: x.cat, amount: x.amount, cur: x.cur, notes: x.notes, pay: PAY[x.pay] ? x.pay : null});
  if (x.journal) e.journal = x.journal;
  if (moved) e.scenario = mark;
  if (x.city !== undefined) e.city = x.city;
  for (const k of ['odo', 'sleep', 'by']) if (x[k] !== undefined) { if (x[k]) e[k] = x[k]; else delete e[k]; }
  if (x.forWhom !== undefined) { if (x.forWhom) e.for = [x.forWhom]; else delete e.for; }
  if (e.cat === FUEL_CAT) {
    if (x.liters !== undefined) e.liters = x.liters || null;
    if (x.full !== undefined) e.full = x.full === true;
    if (x.terrain !== undefined) e.terrain = x.terrain || null;
  }
  const day = e.odo !== odo || e.sleep !== sleep, away = e.date !== date || e.journal !== journal;
  if ((moved || away || day) && (e.odo || e.sleep || odo || sleep)) {
    if (away || madeDay(journal, date)) redoDay(e, date, journal);
    else if (day) { fixDay(e, {odo, sleep}); toDay(e); }
  }
  if (e.odo !== odo && (e.odo || odo) && e.journal === S.journalId) fixOdo(e.odo || null, e.date, odo || null);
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
