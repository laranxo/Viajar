// Viaje de ejemplo (pedido por Manu el 2026-12-21): un perfil aparte con un viaje a Marruecos EN MARCHA (empezó hace
// 8 días, las fechas salen de hoy) que llena cada función para verla y aprender a usarla sin tocar tus datos: ruta con
// noches, diario con gastos en euros y dírhams, repostajes y km, presupuesto, papeles que caducan, fronteras marcadas,
// mantenimiento con historial, convoy con un segundo vehículo, gastos repartidos y avisos del grupo.
// Todo es inventado (lo dice la banda del perfil de ejemplo y cada nota): no son datos con fuente. Los textos se
// escriben en el idioma de ese momento y luego son datos del perfil, como las plantillas de Papeles.
// Sin DOM: rellena el estado en uso (S), recién creado con un escenario por ruta base (ensureScenario).
import {S, place, scn, useRoute} from './model.js';
import {t} from './i18n.js';
import {localDay} from './util.js';
import {typedVehicle} from './defaults.js';
import {dayFromExpense, saveDay, newJournal, FUEL_CAT} from './journal.js';
import {docTemplates} from './docs.js';
import {newAlert} from './groupalerts.js';
import {compute} from './calc.js';
import {checklist} from './formalities.js';
import {unfit} from './fitdays.js';
import {fillLayers} from './ejemplopista.js';

/** Ruta base del ejemplo y tramo en el que va «hoy» (Merzouga → Uarzazat). */
export const EXAMPLE_ROUTE = 'R_MA';
export const EXAMPLE_LEG = 4;
/** Versión del contenido: súbela al cambiar lo que trae el ejemplo, y los ejemplos ya abiertos se rehacen solos. */
export const EXAMPLE_V = 4;
/** Días que lleva de viaje. */
export const EXAMPLE_DAYS = 8;
/** Cambio inventado del dírham (MAD por euro): el del propio usuario («tu cambio»), sin conexión. */
const MAD_RATE = 10.8;
const ODO = 153195; // cuentakilómetros de hoy: último repostaje, mantenimiento y viaje
/** Id del diario del ejemplo: si falta, el perfil de ejemplo está sin rellenar. */
export const EXAMPLE_JOURNAL = 'ej_j1'; // i18n: no (id)
/** Viajeros del Xeito y del Land Cruiser del convoy (nombres inventados, iguales en todos los idiomas). */
export const PEOPLE = ['Marta', 'Pablo', 'Ana', 'Luis']; // i18n: no (nombres)

const DAY = 864e5;
/** Día a n días de hoy, contando días del calendario (no bloques de 24 h: con el cambio de hora saldría otro día). */
const shift = (now, n) => { const d = new Date(now); d.setDate(d.getDate() + n); return localDay(d); };
/** Fecha del día k del viaje (0 = salida). */
const at = (now, k) => shift(now, k - EXAMPLE_DAYS);
const id = (p, n) => `ej_${p}${n}`; // i18n: no (ids)

/**
 * Apuntes del ejemplo: [día del viaje (0 = salida), partida, importe, moneda, lugar (id de la base), clave de la nota,
 * extra]. extra: litros, km del cuentakilómetros, lleno, terreno, noche, forma de pago y quién pagó (índice en PEOPLE).
 */
const ENTRIES = [
  [0, FUEL_CAT, 406, 'EUR', 'ALG', 'fuelES', {liters: 280, odo: 152300, full: true, terrain: 'autopista', pay: 'tarjeta', by: 0}],
  [0, 'ferris', 320, 'EUR', 'ALG', 'ferry', {pay: 'tarjeta', by: 0, sleep: 'ferri'}],
  [1, 'seguros', 95, 'EUR', 'TNM', 'insurance', {pay: 'efectivo', by: 1}],
  [1, 'peajes', 120, 'MAD', 'TNM', 'toll', {pay: 'efectivo', by: 1}],
  [1, 'generales', 200, 'MAD', 'TNM', 'sim', {pay: 'efectivo', by: 2}],
  [1, 'vida', 180, 'MAD', 'FEZ', 'camping', {odo: 152610, sleep: 'camping', pay: 'efectivo', by: 0}],
  [2, 'vida', 350, 'MAD', 'FEZ', 'medina', {pay: 'efectivo', by: 3}],
  [2, 'generales', 300, 'MAD', 'FEZ', 'guide', {pay: 'efectivo', by: 2}],
  [2, 'vida', 180, 'MAD', 'FEZ', 'camping', {sleep: 'camping', pay: 'efectivo', by: 1}],
  [3, FUEL_CAT, 2000, 'MAD', 'FEZ', 'fuelMA', {liters: 160, odo: 152940, full: true, terrain: 'montana', pay: 'efectivo', by: 0}],
  [3, 'vida', 90, 'MAD', 'ERR', 'market', {pay: 'efectivo', by: 3}],
  [4, 'vida', 150, 'MAD', 'MRZ', 'camping', {odo: 153100, sleep: 'camping', pay: 'efectivo', by: 2}],
  [4, 'vida', 220, 'MAD', 'MRZ', 'dinner', {pay: 'efectivo', by: 1}],
  [5, 'mantenimiento', 150, 'MAD', 'MRZ', 'puncture', {pay: 'efectivo', by: 0}],
  [5, 'vida', 150, 'MAD', 'MRZ', 'camping', {odo: 153180, sleep: 'camping', pay: 'efectivo', by: 3}],
  [6, 'generales', 400, 'MAD', 'MRZ', 'camel', {pay: 'efectivo', by: 2}],
  [6, 'vida', 200, 'MAD', 'MRZ', 'market', {pay: 'efectivo', by: 0}],
  [6, 'vida', 150, 'MAD', 'MRZ', 'camping', {sleep: 'camping', pay: 'efectivo', by: 1}],
  [7, FUEL_CAT, 875, 'MAD', 'MRZ', 'fuelMA', {liters: 70, odo: ODO, full: true, terrain: 'pista', pay: 'efectivo', by: 0}],
  [7, 'vida', 150, 'MAD', 'MRZ', 'camping', {sleep: 'camping', pay: 'efectivo', by: 3}],
  [7, 'reembolso', 25, 'EUR', 'MRZ', 'refund', {pay: 'efectivo'}]
];
/** Notas del diario por día (sin noche apuntada con un gasto, la noche va aquí): [día, clave, noche, lugar]. */
const DAYS = [
  [0, 'd0', 'ferri', 'ALG'], [1, 'd1'], [2, 'd2'], [3, 'd3', 'libre', 'ERR', 152960], [4, 'd4'], [5, 'd5'], [6, 'd6'], [7, 'd7']
];

/** Rellena el estado en uso con el viaje de ejemplo. now: momento de «hoy» (para las pruebas). */
export function fillExample(now = Date.now()) {
  const sc = S.scenarios.find(x => x.base === EXAMPLE_ROUTE) || scn();
  useRoute(sc.id);
  S.settings.start = at(now, 0);
  sc.budget = 4000;
  S.settings.nationality = 'ES';
  S.settings.homeCur = 'EUR';
  // otro escenario para comparar: el mismo viaje sin prisa
  const slow = {...structuredClone(sc), id: id('scn', 2), name: t('ej.scn.slow'), days: {MA: 40}};
  unfit(slow); // días puestos a mano: que no se recuadren con los de la ruta base al guardar
  S.scenarios.splice(S.scenarios.indexOf(sc) + 1, 0, slow);
  sc.notes = t('ej.scn.notes');

  vehicles(now);
  const J = journal(sc);
  ENTRIES.forEach((x, i) => addEntry(J, x, i, now));
  for (const [k, key, kind, where, odo] of DAYS) {
    const p = where ? place(where) : null;
    saveDay(S.days, {journal: J.id, date: at(now, k), country: p?.country, odo, notes: t(`ej.day.${key}`),
      place: kind ? {kind, name: p?.name || '', lat: p?.lat, lon: p?.lon} : {}}, () => id('day', k));
  }
  S.trip = {[sc.id]: {i: EXAMPLE_LEG, odo: ODO}};
  S.ret = {due: `${at(now, EXAMPLE_DAYS + 1)}T20:00`, plate: '1234 XEI', via: t('ej.ret.via')}; // i18n: no (matrícula inventada)
  fillLayers(id('day', 6), k => at(now, k)); // la pista de las dunas, puntos marcados y el paseo del día 6
  papers(now);
  alerts(now);
  borders();
}

/** El Xeito (ya no «de ejemplo»: en este perfil es el tuyo) con su mantenimiento, y el Land Cruiser del convoy. */
function vehicles(now) {
  const V = S.vehicle;
  delete V.example;
  const m = V.maint;
  Object.assign(m, {odo: ODO, odoDate: at(now, 7)});
  // revisión hecha antes de salir y un par de tareas que tocan pronto
  for (const x of m.tasks) Object.assign(x, x.id === 'refrigerante' ? {lastKm: 95000} : {lastKm: 150000, lastDate: at(now, -10)});
  m.log = [
    {id: id('log', 1), kind: 'revision', date: at(now, -10), km: 150000, title: t('ej.log.service'), place: t('ej.log.home'), cost: 480, cur: 'EUR'},
    {id: id('log', 2), kind: 'averia', date: at(now, 5), km: 153150, title: t('ej.log.puncture'), place: 'Rissani'}, // i18n: no (lugar)
    {id: id('log', 3), kind: 'arreglo', date: at(now, 5), km: 153160, title: t('ej.log.fix'), place: 'Rissani', // i18n: no (lugar)
      fix: t('ej.log.fixHow'), shop: t('ej.log.shop'), expense: id('e', ENTRIES.findIndex(e => e[5] === 'puncture'))} // el gasto del pinchazo
  ];
  const friend = {...typedVehicle('todoterreno', t('ej.veh.friend')), id: id('veh', 2), make: 'Toyota Land Cruiser HZJ78', year: 2004, // i18n: no (modelo)
    tanks: [90, 90], cons: 13, occupants: 2, awd: true};
  S.vehicles.push(friend);
  S.settings.convoy = [friend.id];
}

/** Diario del viaje, unido al escenario, con los cuatro viajeros para repartir gastos. */
function journal(sc) {
  const J = {...newJournal(t('ej.journal'), sc.id), id: EXAMPLE_JOURNAL, people: [...PEOPLE], weights: {}};
  S.journals = [J];
  S.journalId = J.id;
  return J;
}

/** Un apunte (gasto o ingreso) con su día del diario (km y noche), como los de Gastos y Hoy pero sin red. */
function addEntry(J, [k, cat, amount, cur, where, note, x], i, now) {
  const p = place(where), date = at(now, k), rate = cur === 'EUR' ? 1 : MAD_RATE, income = cat === 'reembolso';
  const e = {id: id('e', i), journal: J.id, kind: income ? 'ingreso' : 'gasto', date, country: p.country, city: p.name, cat,
    amount, cur, rate, rateKind: 'propio', eur: +(amount / rate).toFixed(2), liters: x.liters || null,
    notes: t(`ej.e.${note}`), photo: false, pay: x.pay, lat: p.lat, lon: p.lon};
  if (x.odo) e.odo = x.odo;
  if (cat === FUEL_CAT) Object.assign(e, {full: !!x.full, terrain: x.terrain || null});
  if (x.sleep) e.sleep = x.sleep;
  if (x.by != null) e.by = PEOPLE[x.by];
  S.expenses.push(e);
  dayFromExpense(S.days, {journal: J.id, date, country: p.country, odo: x.odo, sleep: x.sleep, place: p.name, lat: p.lat, lon: p.lon}, () => id('day', k));
}

/** Papeles con fechas: el pasaporte de Pablo caduca antes de lo que pide un país (aviso), la ITV pronto. */
function papers(now) {
  const in_ = d => shift(now, d);
  const exp = [in_(5 * 365), in_(8 * 365), in_(300), '', '', in_(200), in_(25), in_(45), ''];
  S.docs = docTemplates().map(([name, who], i) => ({id: id('doc', i), name, who, expires: exp[i] || '', margin: i === 0 ? 6 : 0, number: '', notes: '', photo: false}));
  S.docs.push({id: id('doc', 9), name: t('ej.doc.passport2'), who: t('doc.who.person'), expires: in_(120), margin: 6, number: '', notes: t('ej.doc.passport2.note'), photo: false});
}

/** Avisos del grupo cerca de Merzouga: sin gasóleo, pista cortada y un buen sitio para dormir. */
function alerts(now) {
  const A = [['nofuel', 31.22, -4.27, 2, 1], ['road', 31.03, -4.06, 3, 1], ['sleep', 31.1, -4.01, 2, 3]]; // i18n: no (tipos)
  S.groupAlerts = A.map(([kind, lat, lon, by, ago]) => newAlert({kind, lat, lon, note: t(`ej.ga.${kind}`), by: PEOPLE[by]}, now - ago * DAY))
    .filter(Boolean);
}

/** Fronteras: la de España a Marruecos, ya pasada, con todo marcado. */
function borders() {
  const sc = scn(), first = checklist(compute(sc).legs)[0];
  if (!first) return;
  S.checks = {[sc.id]: Object.fromEntries(first.steps.map(s => [s.key, true]))};
}

/** Lugares del ejemplo que ya no están en la base (para las pruebas: tiene que salir vacío). */
export const missingPlaces = () => [...new Set([...ENTRIES.map(x => x[4]), ...DAYS.map(x => x[3]).filter(Boolean)])].filter(p => !place(p));
