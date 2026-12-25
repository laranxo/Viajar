// Mantenimiento por kilómetros: plan del fabricante, estado de cada tarea y qué toca durante el viaje.
// Plan por defecto: Iveco Eurocargo 4x4, «Programa de mantenimiento» (manual Mantenimiento.pdf, págs. 3-6).
// Recambios: Repuestos_overland_Xeito.xlsx (referencias del anexo de despieces del Xeito).
import {fmt, fdate} from './util.js';
import {t, has, esText} from './i18n.js';

/** Intervalos de cada servicio en km (manual, pág. 3). «R» carretera, «H» uso gravoso (todo terreno). */
/** name y note, en locales/ (maint.plan.<id>, maint.plan.<id>.note). */
const P = (id, v) => ({...v, get name() { return t(`maint.plan.${id}`); }, get note() { return has(`maint.plan.${id}.note`) ? t(`maint.plan.${id}.note`) : ''; }}); // i18n: claves maint.plan.*
export const PLANS = {
  H: P('H', {MI: 10000, M2: 20000, M3: 60000, first: 10000}),
  R5: P('R5', {MI: 40000, M2: 80000, M3: 120000, first: 30000}),
  R4: P('R4', {MI: 30000, M2: 60000, M3: 120000, first: 30000})
};

/** Tareas del plan. svc = servicio del manual que fija el intervalo; oil = se acorta a la mitad con gasóleo de más de 0,5 % de azufre.
 *  Nombre y recambios en locales/ (maint.task.<id>, maint.parts.<id>): se copian a la tarea al crearla y desde ahí son tuyos. */
const TASKS = [
  {id: 'aceite', svc: 'MI', oil: true, page: 5},
  {id: 'gasoil', svc: 'MI', page: 5},
  {id: 'engrase', svc: 'MI', months: 12, page: 5},
  {id: 'controlesMI', svc: 'MI', page: 5},
  {id: 'prefiltro', svc: 'M2', page: 5},
  {id: 'controlesM2', svc: 'M2', page: 5},
  {id: 'refrigerante', svc: 'M3', page: 6},
  {id: 'valvulas', svc: 'M3', page: 6},
  {id: 'aire', svc: 'M3', page: 6},
  {id: 'embrague', svc: 'M3', page: 6},
  {id: 'cambio', svc: 'M3', page: 6},
  {id: 'puentes', svc: 'M3', page: 6},
  {id: 'transfer', svc: 'M3', page: 6},
  {id: 'direccion', svc: 'M3', page: 6},
  {id: 'secador', svc: 'M3', page: 6},
  {id: 'frenos', svc: 'M3', page: 6},
  {id: 'controlesM3', svc: 'M3', page: 6}
];

const DAY = 864e5;

/** Plan de mantenimiento por defecto (Eurocargo 4x4, uso gravoso), con los textos en el idioma de ese momento. */
export function defaultMaint(plan = 'H') {
  return {odo: null, odoDate: '', plan, sulphur: false, tasks: TASKS.map(x => ({
    ...x, name: t(`maint.task.${x.id}`), parts: has(`maint.parts.${x.id}`) ? t(`maint.parts.${x.id}`) : '', // i18n: claves maint.task.* maint.parts.*
    every: PLANS[plan][x.svc], lastKm: null, lastDate: '', src: t('maint.src', {page: x.page})
  }))};
}
/** Mantenimiento vacío para un vehículo que no es un Eurocargo. */
const emptyMaint = () => ({odo: null, odoDate: '', plan: '', sulphur: false, tasks: []});

/**
 * Planes orientativos por tipo para quien no tiene el manual a mano. Son intervalos habituales supuestos, no del
 * fabricante (lo dice cada tarea): hay que cambiarlos por los del manual. [id, km, meses, clave del nombre si no es el id]
 * (maint.gen.<clave>).
 */
const CAR = [['aceite', 15000, 12], ['aire', 30000, 24], ['combustible', 30000, 24],
  ['frenosRev', 20000, 12], ['frenos', null, 24], ['refrigerante', 60000, 48],
  ['distribucion', 120000, 60], ['neumaticos', 5000, null]];
const HOME = [['celula', null, 12], ['gas', null, 24]]; // lo de la vivienda, en cualquier vehículo que la lleve
// camión de cualquier marca: a medio camino entre el uso gravoso y el de carretera del manual Iveco (PLANS), tirando a corto
const TRUCK = [['aceite', 20000, 12], ['engraseChasis', 10000, 6], ['combustible', 20000, 12], ['aire', 40000, 24],
  ['frenosRev', 20000, 12], ['frenos', null, 24, 'frenos2'], ['distribucion', 120000, 60],
  ['secador', 100000, 24], ['refrigerante', 120000, 36], ['valvulas', 60000, null],
  ['diferenciales', 60000, 36], ['baterias', null, 12], ['neumaticos', 5000, null]];
export const GENERIC = {
  camion: [...TRUCK, ...HOME],
  camper: [...TRUCK, ...HOME],
  coche: CAR,
  furgoneta: [...CAR, ...HOME],
  caravana: [...CAR, ['remolque', 10000, 12], ['neumCaravana', null, 72],
    ['celula', null, 12, 'celula2'], ['gas', null, 24]],
  moto: [['aceite', 6000, 12], ['cadena', 600, null], ['transmision', 25000, null],
    ['aire', 12000, 24, 'aire2'], ['bujias', 12000, null], ['frenos', null, 24],
    ['pastillas', 6000, null], ['neumaticos', 1000, null, 'neumaticos2'], ['valvulas', 24000, null]]
};
GENERIC.autocaravana = GENERIC.furgoneta;
GENERIC.todoterreno = [...CAR, ['diferenciales', 60000, null]];
GENERIC.bici = [['engrase', 300, null], ['cadenaBici', 3000, null], ['pastillas', 2000, null], ['neumaticos2', 500, null],
  ['radios', 1000, null], ['cables', null, 12], ['bujes', null, 12]];
// a pie: el equipo (botas y bastones por km; lo demás, una vez al año o cada temporada)
GENERIC.pie = [['botas', 1000, null], ['impermeable', null, 12], ['tienda', null, 12], ['filtro', null, 6], ['botiquin', null, 12],
  ['bastones', 1500, null]];
/** Plan orientativo de un tipo de vehículo (todos tienen uno, sea cual sea la marca). */
export const genericMaint = type => ({...emptyMaint(), plan: 'generico',
  tasks: (GENERIC[type] || GENERIC.coche).map(([id, every, months, key = id]) => ({id, name: t(`maint.gen.${key}`), every, months, lastKm: null, lastDate: '', parts: '', src: t('maint.genSrc')}))}); // i18n: claves maint.gen.*

/**
 * Tarea tal como se ve: los textos del ejemplo que se guardaron en español (al crear el vehículo, a veces antes de cargar
 * el idioma) salen en el idioma de la app; lo que cambiaste sale tal cual (C-06). No cambia lo guardado.
 */
export function shownTask(x) {
  const out = {...x}, v = {page: x.page};
  const keys = {name: [`maint.task.${x.id}`, `maint.gen.${x.id}`, `maint.gen.${x.id}2`], parts: [`maint.parts.${x.id}`], src: ['maint.src', 'maint.genSrc']}; // i18n: claves maint.*
  for (const [f, ks] of Object.entries(keys)) {
    const k = x[f] && ks.find(k => esText(k, v) === x[f]);
    if (k) out[f] = t(k, v);
  }
  return out;
}

/** Cambia el plan: recalcula los intervalos de las tareas del manual (las tuyas no se tocan). */
export function applyPlan(m, plan) {
  m.plan = plan;
  m.tasks.forEach(t => { if (t.svc && PLANS[plan]) t.every = PLANS[plan][t.svc]; });
}

/** Intervalo efectivo en km (aceite a la mitad con gasóleo de más de 0,5 % de azufre, manual pág. 3). */
export const interval = (t, m) => t.every ? t.every * (t.oil && m.sulphur ? 0.5 : 1) : null;

/**
 * Estado de una tarea con el cuentakilómetros actual.
 * st: 'vencido', 'pronto' (menos del 10 % del intervalo o 30 días), 'ok', 'sindato' (falta cuándo se hizo).
 */
export function taskStatus(t, m, now = new Date()) {
  const every = interval(t, m), odo = m.odo != null && m.odo !== '' ? +m.odo : null;
  const r = {every, nextKm: null, left: null, due: null, daysLeft: null, st: 'sindato'};
  if (every && t.lastKm != null && t.lastKm !== '') {
    r.nextKm = +t.lastKm + every;
    if (odo != null) r.left = r.nextKm - odo;
  }
  if (t.months && t.lastDate) {
    r.due = new Date(new Date(t.lastDate + 'T12:00:00').getTime() + t.months * 30.44 * DAY);
    r.daysLeft = Math.round((r.due - now) / DAY);
  }
  if (r.left == null && r.daysLeft == null) return r;
  if ((r.left != null && r.left <= 0) || (r.daysLeft != null && r.daysLeft <= 0)) r.st = 'vencido';
  else if ((r.left != null && r.left < 0.1 * every) || (r.daysLeft != null && r.daysLeft < 30)) r.st = 'pronto';
  else r.st = 'ok';
  return r;
}

/**
 * Tareas que vencen durante el viaje: en qué km del viaje y en qué tramo, o por fecha antes de volver.
 * legs: tramos calculados (km, A, B, terrain); end: fecha de vuelta.
 */
export function tripDue(m, legs, start, end) {
  const out = [], total = legs.reduce((a, r) => a + (r.l?.terrain === 'ferry' ? 0 : r.km), 0);
  for (const task of m.tasks) {
    const s = taskStatus(task, m, start ? new Date(start + 'T12:00:00') : new Date());
    if (s.st === 'vencido') { out.push({t: shownTask(task), s, atKm: 0, where: t('maint.where.before')}); continue; }
    if (s.left != null && s.left <= total) {
      let acc = 0, where = '';
      for (const r of legs) {
        if (r.l?.terrain === 'ferry') continue;
        if (acc + r.km >= s.left) { where = `${r.A.name} → ${r.B.name}`; break; }
        acc += r.km;
      }
      out.push({t: shownTask(task), s, atKm: s.left, where});
    } else if (s.due && end && s.due <= end) out.push({t: shownTask(task), s, atKm: null, where: t('maint.where.date', {date: fdate(s.due)})});
  }
  return out.sort((a, b) => (a.atKm ?? 1e9) - (b.atKm ?? 1e9));
}

/** Avisos para el cálculo del escenario. */
export function maintWarnings(m, legs, start, end) {
  if (!m?.tasks?.length) return [];
  if (m.odo == null || m.odo === '') return [['warn', t('maint.w.noOdo')]];
  const due = tripDue(m, legs, start, end);
  if (!due.length) return [];
  const pre = due.filter(x => x.atKm === 0), road = due.filter(x => x.atKm !== 0);
  const w = [];
  if (pre.length) w.push(['bad', t('maint.w.pre', {list: pre.map(x => x.t.name.split(':')[0]).join('; ')})]);
  if (road.length) w.push(['warn', t('maint.w.road', {list: road.map(x => `${x.t.name.split(':')[0]} (${x.atKm != null ? t('maint.w.at', {km: fmt(x.atKm), where: x.where}) : x.where})`).join('; ')})]);
  return w;
}

/** Tipos de apunte del historial del vehículo (D-05): avería, arreglo o revisión (las de «Hecho» son revisiones). */
export const LOG_KINDS = ['averia', 'arreglo', 'revision']; // i18n: claves maint.log.kind.*
/** Icono de cada tipo de apunte del historial. */
export const LOG_ICON = {averia: '⚠️', arreglo: '🔧', revision: '✅'};
/** Historial del vehículo del más reciente al más antiguo (por fecha y, el mismo día, por km), con el coste de su gasto. */
export const logRows = (m, expenses = []) => (m.log || []).map(x => linkedCost(x, expenses)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.km ?? 0) - (a.km ?? 0));
/**
 * Apunte con el coste de su gasto enlazado (se cambia en Gastos: un solo sitio); si ese gasto ya no está, sin enlace y
 * con el coste que guardó.
 */
const linkedCost = (x, expenses) => {
  if (!x.expense) return x;
  const e = expenses.find(g => g.id === x.expense);
  if (!e) { const {expense: _, ...rest} = x; return rest; }
  return {...x, cost: e.amount, cur: e.cur};
};
/** Apunte del historial al pulsar «Hecho» en una tarea: queda la fecha y los km aunque la tarea se vuelva a hacer. */
export const doneLog = (x, km, date, id) => ({id, kind: 'revision', date, km, title: x.name.split(':')[0], task: x.id});
