// Mantenimiento por kilómetros: plan del fabricante, estado de cada tarea y qué toca durante el viaje.
// Plan por defecto: Iveco Eurocargo 4x4, «Programa de mantenimiento» (manual Mantenimiento.pdf, págs. 3-6).
// Recambios: Repuestos_overland_Xeito.xlsx (referencias del anexo de despieces del Xeito).
import {fmt} from './util.js';

const SRC = 'Manual Iveco Eurocargo 4x4 «Programa de mantenimiento»';

/** Intervalos de cada servicio en km (manual, pág. 3). «R» carretera, «H» uso gravoso (todo terreno). */
export const PLANS = {
  H: {name: 'H · todo terreno, aceite D5', MI: 10000, M2: 20000, M3: 60000, first: 10000},
  R5: {name: 'R · carretera, aceite D5', MI: 40000, M2: 80000, M3: 120000, first: 30000, note: 'En R con aceite D5 el manual no tiene M3: sus tareas van en el A3, cada 120.000 km.'},
  R4: {name: 'R · carretera, aceite D4 / API CE', MI: 30000, M2: 60000, M3: 120000, first: 30000}
};

/** Tareas del plan. svc = servicio del manual que fija el intervalo; oil = se acorta a la mitad con gasóleo de más de 0,5 % de azufre. */
const TASKS = [
  {id: 'aceite', svc: 'MI', oil: true, name: 'Aceite motor y filtros de aceite', page: 5,
    parts: 'Aceite 15W-40 ACEA E3/E5 (Iveco 18-1804), 10,5 l con filtros · 2 filtros de aceite 1903628 → 2994057 (Mann WP 1144, Knecht OC 248)'},
  {id: 'gasoil', svc: 'MI', name: 'Filtros de gasóleo', page: 5, parts: '2 filtros 1902138 (Mann WK 842/2, Mahle KC 18)'},
  {id: 'engrase', svc: 'MI', months: 12, name: 'Engrase general y ejes de transmisión (al menos una vez al año)', page: 5, parts: 'Grasa de litio EP 2'},
  {id: 'controlesMI', svc: 'MI', name: 'Controles: frenos (nivel, pastillas, zapatas), fugas, manguitos de admisión e intercooler, estanqueidad de tubos de frenos y refrigeración', page: 5, parts: ''},
  {id: 'prefiltro', svc: 'M2', name: 'Prefiltro de gasóleo', page: 5, parts: 'Prefiltro 1907539 → 1908547 (Mann WK 950/6, Mahle KC 186)'},
  {id: 'controlesM2', svc: 'M2', name: 'Controles: correas y tensión, anticongelante con densímetro, faros, apriete de ruedas, dirección, juntas de cardán', page: 5,
    parts: 'De repuesto: correa alternador 98436428 → 98465812 (AVX13×950) · juego bomba agua/ventilador 98420262 (2 × AVX13×1300)'},
  {id: 'refrigerante', svc: 'M3', name: 'Cambio de líquido refrigerante', page: 6, parts: 'Refrigerante orgánico: circuito 18 l al 50 %'},
  {id: 'valvulas', svc: 'M3', name: 'Reglaje de la holgura de empujadores (válvulas)', page: 6, parts: ''},
  {id: 'aire', svc: 'M3', name: 'Cartucho del filtro de aire en seco', page: 6, parts: 'Cartucho principal 1902465 (Mann C 23 440/1, Donaldson P771508) · de seguridad 4731334'},
  {id: 'embrague', svc: 'M3', name: 'Líquido del mando hidráulico del embrague', page: 6, parts: 'DOT 4, 0,4 l'},
  {id: 'cambio', svc: 'M3', name: 'Aceite del cambio y limpieza de respiraderos', page: 6, parts: 'Tutela ZC 90 (80W-90 GL-3 sin EP); nunca 85W-140 en la caja'},
  {id: 'puentes', svc: 'M3', name: 'Aceite de los puentes y reductores laterales delanteros (cubos)', page: 6, parts: 'Tutela W 140/M-DA (85W-140 GL-5): puente del. 5 l, tras. 10 l, cubos 0,6 l'},
  {id: 'transfer', svc: 'M3', name: 'Aceite del reductor-repartidor (transfer) y respiraderos', page: 6, parts: 'Tutela ZC 90'},
  {id: 'direccion', svc: 'M3', name: 'Filtro de la dirección hidráulica', page: 6, parts: 'Filtro 1902137 (febi 15761) · ATF Dexron II-D, circuito 2 l'},
  {id: 'secador', svc: 'M3', name: 'Filtro del secador de aire (instalación neumática)', page: 6, parts: 'Cartucho 1907612 → 2992261 (mirar marca del secador)'},
  {id: 'frenos', svc: 'M3', name: 'Líquido de frenos (Mod. 95E)', page: 6, parts: 'DOT 4, 1,9 l'},
  {id: 'controlesM3', svc: 'M3', name: 'Controles: válvula del freno motor, corrector de frenado, interferencias de piezas móviles', page: 6, parts: ''}
];

const DAY = 864e5;

/** Plan de mantenimiento por defecto (Eurocargo 4x4, uso gravoso). */
export function defaultMaint(plan = 'H') {
  return {odo: null, odoDate: '', plan, sulphur: false, tasks: TASKS.map(t => ({
    ...t, every: PLANS[plan][t.svc], lastKm: null, lastDate: '', src: `${SRC}, pág. ${t.page}; intervalos pág. 3`
  }))};
}
/** Mantenimiento vacío para un vehículo que no es un Eurocargo. */
const emptyMaint = () => ({odo: null, odoDate: '', plan: '', sulphur: false, tasks: []});

/**
 * Planes orientativos por tipo para quien no tiene el manual a mano. Son intervalos habituales supuestos, no del
 * fabricante (lo dice cada tarea): hay que cambiarlos por los del manual. [id, nombre, km, meses].
 */
export const GENERIC_SRC = 'Plan orientativo: intervalo habitual supuesto, no del fabricante. Pon el de tu manual';
const CAR = [['aceite', 'Aceite y filtro de aceite', 15000, 12], ['aire', 'Filtro de aire', 30000, 24], ['combustible', 'Filtro de combustible', 30000, 24],
  ['frenosRev', 'Revisar pastillas y discos de freno', 20000, 12], ['frenos', 'Líquido de frenos', null, 24], ['refrigerante', 'Líquido refrigerante', 60000, 48],
  ['distribucion', 'Correa de distribución (si la lleva)', 120000, 60], ['neumaticos', 'Neumáticos: presión, desgaste y la rueda de repuesto', 5000, null]];
export const GENERIC = {
  coche: CAR,
  furgoneta: [...CAR, ['celula', 'Estanqueidad de la célula (juntas y claraboyas)', null, 12], ['gas', 'Instalación de gas: revisión y caducidad del latiguillo', null, 24]],
  caravana: [...CAR, ['remolque', 'Caravana: rodamientos, frenos de inercia y enganche', 10000, 12], ['neumCaravana', 'Caravana: edad de los neumáticos (cambiar aunque no estén gastados)', null, 72],
    ['celula', 'Estanqueidad de la caravana', null, 12], ['gas', 'Instalación de gas: revisión y caducidad del latiguillo', null, 24]],
  moto: [['aceite', 'Aceite y filtro de aceite', 6000, 12], ['cadena', 'Cadena: limpiar, engrasar y tensar', 600, null], ['transmision', 'Kit de transmisión (cadena, piñón y corona)', 25000, null],
    ['aire', 'Filtro de aire (más a menudo con polvo)', 12000, 24], ['bujias', 'Bujías', 12000, null], ['frenos', 'Líquido de frenos', null, 24],
    ['pastillas', 'Revisar pastillas de freno', 6000, null], ['neumaticos', 'Neumáticos: presión y desgaste', 1000, null], ['valvulas', 'Reglaje de válvulas', 24000, null]]
};
GENERIC.autocaravana = GENERIC.furgoneta;
GENERIC.todoterreno = [...CAR, ['diferenciales', 'Aceite de diferenciales y reductora', 60000, null]];
/** Plan orientativo de un tipo de vehículo (vacío si no hay, como el camión, que tiene el plan del manual Iveco). */
export const genericMaint = type => ({...emptyMaint(), plan: GENERIC[type] ? 'generico' : '',
  tasks: (GENERIC[type] || []).map(([id, name, every, months]) => ({id, name, every, months, lastKm: null, lastDate: '', parts: '', src: GENERIC_SRC}))});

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
  for (const t of m.tasks) {
    const s = taskStatus(t, m, start ? new Date(start + 'T12:00:00') : new Date());
    if (s.st === 'vencido') { out.push({t, s, atKm: 0, where: 'antes de salir'}); continue; }
    if (s.left != null && s.left <= total) {
      let acc = 0, where = '';
      for (const r of legs) {
        if (r.l?.terrain === 'ferry') continue;
        if (acc + r.km >= s.left) { where = `${r.A.name} → ${r.B.name}`; break; }
        acc += r.km;
      }
      out.push({t, s, atKm: s.left, where});
    } else if (s.due && end && s.due <= end) out.push({t, s, atKm: null, where: `por fecha, ${s.due.toLocaleDateString('es-ES')}`});
  }
  return out.sort((a, b) => (a.atKm ?? 1e9) - (b.atKm ?? 1e9));
}

/** Avisos para el cálculo del escenario. */
export function maintWarnings(m, legs, start, end) {
  if (!m?.tasks?.length) return [];
  if (m.odo == null || m.odo === '') return [['warn', 'Mantenimiento: apunta los kilómetros actuales del cuentakilómetros en Mantenimiento para saber qué toca en el viaje.']];
  const due = tripDue(m, legs, start, end);
  if (!due.length) return [];
  const pre = due.filter(x => x.atKm === 0), road = due.filter(x => x.atKm !== 0);
  const w = [];
  if (pre.length) w.push(['bad', `Mantenimiento vencido antes de salir: ${pre.map(x => x.t.name.split(':')[0]).join('; ')}.`]);
  if (road.length) w.push(['warn', `Mantenimiento durante el viaje: ${road.map(x => `${x.t.name.split(':')[0]} (${x.atKm != null ? `km ${fmt(x.atKm)} del viaje, ${x.where}` : x.where})`).join('; ')}. Lleva los recambios.`]);
  return w;
}
