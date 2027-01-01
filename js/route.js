// La ruta de un escenario como lista de paradas. Se guarda como tramos seguidos (legs[i].b === legs[i + 1].a), que es lo
// que usan los cálculos; aquí se editan las paradas y se rehacen los tramos conservando los datos de los que no cambian
// (km, peaje, ferri, tipo de vía, noches y visita en la llegada, lo que se evita en ese tramo). Sin DOM: se prueba con node --test.
import {place, newScenario, scn, keepJournals, settleTrip} from './model.js';
import {findFerry} from './geo.js';
import {haversine, KM_LAT, kmLon, uid} from './util.js';

/** Tramo nuevo entre dos lugares: «Ferri» si hay una línea de ferri entre ellos. */
export const newLeg = (a, b, terrain = 'convencional') => ({a, b, terrain: findFerry(a, b) ? 'ferry' : terrain === 'ferry' ? 'convencional' : terrain, km: null, toll: null, ferryEur: null});

/** Paradas del escenario (ids de lugar), de la salida a la llegada. Con una sola parada se guarda en sc.origin. */
export function stopsOf(sc) {
  const L = sc.legs || [];
  return L.length ? [L[0].a, ...L.map(l => l.b)] : sc.origin ? [sc.origin] : [];
}

/**
 * El tramo de antes que más se parece a uno nuevo de a a b: el mismo al revés (invertir, ida y vuelta) o, si no, el que
 * salía de a o el que llegaba a b (el que se partió al meter una parada).
 */
const legLike = (legs, a, b) => legs.find(l => l.a === b && l.b === a) || legs.find(l => l.a === a) || legs.find(l => l.b === b);
/**
 * Rehace los tramos para estas paradas. Un tramo entre las mismas dos paradas se conserva tal cual; uno nuevo hereda el
 * tipo de vía del tramo que salía de su parada de salida, las noches y horas de visita del que llegaba a su parada de llegada y lo que
 * evitaba el mismo tramo al revés o el que partió (legLike).
 */
export function setStops(sc, ids) {
  const orig = sc.legs || [], old = [...orig], take = test => { const i = old.findIndex(test); return i < 0 ? null : old.splice(i, 1)[0]; };
  const pairs = ids.slice(1).map((b, i) => [ids[i], b]);
  const kept = pairs.map(([a, b]) => take(l => l.a === a && l.b === b));
  sc.legs = pairs.map(([a, b], i) => {
    if (kept[i]) return kept[i];
    const from = old.find(l => l.a === a), to = take(l => l.b === b && (l.nights || l.visit)), avoid = legLike(orig, a, b)?.avoid;
    return {...newLeg(a, b, from?.terrain), ...to?.nights && {nights: to.nights}, ...to?.visit && !findFerry(a, b) && {visit: to.visit}, ...avoid != null && {avoid}};
  });
  sc.origin = ids.length === 1 ? ids[0] : null;
  return sc;
}

/* ---------- Operaciones sobre la lista de paradas (devuelven una lista nueva) ---------- */

const dist = (a, b) => { const A = place(a), B = place(b); return A && B ? haversine(A, B) : 0; };

/**
 * Dónde meter una parada para que alargue lo menos posible: índice en la lista (0 = nueva salida, n = nueva llegada).
 * No parte un tramo en ferri. inside: solo entre la salida y la llegada.
 */
export function bestIndex(ids, id, legs = [], inside = false) {
  if (!ids.length) return 0;
  let best = inside ? ids.length - 1 : ids.length, cost = inside ? Infinity : dist(ids.at(-1), id);
  if (!inside && dist(id, ids[0]) < cost) { best = 0; cost = dist(id, ids[0]); }
  for (let i = 1; i < ids.length; i++) {
    if (legs[i - 1]?.terrain === 'ferry') continue;
    const c = dist(ids[i - 1], id) + dist(id, ids[i]) - dist(ids[i - 1], ids[i]);
    if (c < cost) { best = i; cost = c; }
  }
  return best;
}

/** where: 'best', 'mid' (donde menos alargue, sin cambiar la salida ni la llegada), 'start', 'end' o el índice de la parada delante de la que va. */
export function insertStop(ids, id, where = 'end', legs = []) {
  const i = where === 'start' ? 0 : where === 'end' ? ids.length : where === 'best' || where === 'mid' ? bestIndex(ids, id, legs, where === 'mid') : Math.max(0, Math.min(ids.length, +where));
  return [...ids.slice(0, i), id, ...ids.slice(i)];
}
/** Quita la parada i. */
export const removeStop = (ids, i) => ids.filter((_, j) => j !== i);
/** Cambia la parada i por otro lugar. */
export const replaceStop = (ids, i, id) => ids.map((x, j) => j === i ? id : x);
/** Mueve la parada de la posición from a la posición to (acotada a la lista). */
export function moveStop(ids, from, to) {
  const out = [...ids], [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}
/** Invierte el orden de las paradas. */
export const reverseStops = ids => [...ids].reverse();
/** Ida y vuelta: vuelve a la salida por el mismo camino (si ya acaba en la salida, no cambia). */
export const roundTrip = ids => ids.length < 2 || ids.at(-1) === ids[0] ? ids : [...ids, ...ids.slice(0, -1).reverse()];
/** Una carretera es más larga que la circunferencia en línea recta: con este factor la vuelta sale de unos km km. */
const LOOP_WIND = 1.3;
/**
 * Vuelta circular de unos km km desde p: tres puntos en una circunferencia que pasa por p, hacia el norte (turn 0),
 * el este (1), el sur (2) o el oeste (3). La ruta va p → los tres → p, sin repetir camino.
 */
export function loopPoints(p, km, turn = 0) {
  const r = km / (2 * Math.PI * LOOP_WIND), th = (turn % 4) * Math.PI / 2, kx = kmLon(p.lat, 0.1);
  const c = {lat: p.lat + r * Math.cos(th) / KM_LAT, lon: p.lon + r * Math.sin(th) / kx};
  return [1, 2, 3].map(k => { const a = th + Math.PI + k * Math.PI / 2; return {lat: +(c.lat + r * Math.cos(a) / KM_LAT).toFixed(5), lon: +(c.lon + r * Math.sin(a) / kx).toFixed(5)}; });
}
/** Mete una vuelta circular (los lugares loop) tras la parada i, que vuelve a ella y sigue la ruta. */
export const insertLoop = (ids, i, loop) => [...ids.slice(0, i + 1), ...loop, ids[i], ...ids.slice(i + 1)];
/** Quita las paradas anteriores a la i (la i pasa a ser la salida). */
export const trimBefore = (ids, i) => ids.slice(i);
/** Quita las paradas posteriores a la i (la i pasa a ser la llegada). */
export const trimAfter = (ids, i) => ids.slice(0, i + 1);

/**
 * Ordena las paradas intermedias para hacer menos km (en línea recta), con la salida y la llegada fijas. Las dos paradas
 * de un ferri van juntas y en su sentido. Vecino más cercano y luego mejora 2-opt: cada cambio se mide solo por los dos
 * tramos que toca, con las distancias calculadas una vez, y como mucho OPT_MS (con cientos de paradas no congela la app).
 */
export function optimizeStops(ids, legs = [], ms = OPT_MS) {
  if (ids.length < 4) return ids;
  const blocks = [];
  for (let i = 1; i < ids.length - 1; i++) {
    if (legs[i]?.terrain === 'ferry' && i + 1 < ids.length - 1) { blocks.push([ids[i], ids[i + 1]]); i++; } else blocks.push([ids[i]]);
  }
  const first = ids[0], last = ids.at(-1), memo = new Map();
  const d = (a, b) => { const k = a < b ? a + '|' + b : b + '|' + a; let v = memo.get(k); if (v === undefined) memo.set(k, v = dist(a, b)); return v; };
  const route = [], left = [...blocks];
  let at = first;
  while (left.length) {
    let k = 0;
    left.forEach((b, j) => { if (d(at, b[0]) < d(at, left[k][0])) k = j; });
    const [b] = left.splice(k, 1); route.push(b); at = b.at(-1);
  }
  const end = Date.now() + ms, n = route.length;
  for (let better = true; better && Date.now() < end;) {
    better = false;
    for (let i = 0; i < n - 1; i++) {
      if (route[i].length > 1) continue; // un bloque de ferri no se da la vuelta
      const p = i ? route[i - 1].at(-1) : first, a = route[i][0];
      for (let j = i + 1; j < n && route[j].length === 1; j++) {
        const z = route[j][0], q = j + 1 < n ? route[j + 1][0] : last;
        if (d(p, z) + d(a, q) < d(p, a) + d(z, q) - 1e-9) {
          route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse()); better = true;
          break;
        }
      }
    }
  }
  return [first, ...route.flat(), last];
}
/** Tiempo máximo de la mejora 2-opt de «Optimizar orden» (ms). */
const OPT_MS = 400;

/* ---------- Deshacer y rehacer (mientras la app esté abierta) ---------- */
const undoStack = [], redoStack = [];
const MAX_UNDO = 30;
const snap = sc => ({id: sc.id, legs: structuredClone(sc.legs || []), origin: sc.origin ?? null});

/** ¿Está ese lugar en algo que se puede deshacer o rehacer? (borrarlo dejaría la ruta rota al deshacer). */
export const inHistory = id => [...undoStack, ...redoStack].some(x => x.origin === id || x.legs.some(l => l.a === id || l.b === id));

/** Cambia las paradas del escenario con fn(paradas, tramos) → paradas nuevas, guardando lo anterior para deshacer. */
export function editStops(sc, fn) {
  const before = snap(sc), ids = fn(stopsOf(sc), sc.legs || []);
  if (ids.join('|') === stopsOf(sc).join('|')) return false;
  delete sc.fit; // ya es tu ruta: sus noches y días no se reparten solos (js/fitdays.js)
  remember(before);
  setStops(sc, ids);
  nameRoute(sc);
  return true;
}
/** Marca una ruta vacía para que su nombre (autoName) y sus días por país (autoDays, js/fitdays.js) salgan solos. */
export const autoRoute = sc => Object.assign(sc, {autoName: true, autoDays: true});
/** Nombre de una ruta tuya a la que aún no se lo has puesto: «Salida → Llegada» (en una vuelta, hasta lo más lejos). */
export function nameRoute(sc) {
  const ids = stopsOf(sc), A = place(ids[0]), far = id => { const p = place(id); return A && p ? haversine(A, p) : 0; };
  const end = ids.at(-1) !== ids[0] ? ids.at(-1) : ids.reduce((a, b) => far(b) > far(a) ? b : a, ids[0]), B = place(end);
  if (sc.autoName && A && B && A !== B) sc.name = `${A.name} → ${B.name}`;
}
/**
 * Pone otra ruta en el sitio de la de un escenario: una ruta base o, sin r, una vacía. No queda nada de la de antes (notas,
 * motor, «evitar»…), que se guarda entera para Deshacer.
 */
export const applyRoute = (sc, r = null) => replaceRoute(sc, r ? newScenario(r) : autoRoute(newScenario(null)));
/** Lo mismo con una ruta ya montada (la de «Nueva ruta»). */
export function replaceRoute(sc, next) {
  remember({...snap(sc), all: structuredClone(sc)});
  keepJournals(sc);
  become(sc, {...next, id: sc.id, trip: uid()}); // mismo id, otro viaje (model.tripKey)
  if (sc === scn()) settleTrip(true); // con su diario, vacío; Deshacer vuelve al de antes
}
/** El escenario sc (el mismo objeto) pasa a tener justo los datos de x. */
function become(sc, x) { for (const k of Object.keys(sc)) delete sc[k]; Object.assign(sc, structuredClone(x)); }
/** Guarda lo anterior antes de un cambio en un tramo (tipo, km, noches…) para poder deshacerlo. */
export function rememberLegs(sc) { delete sc.fit; remember(snap(sc)); }
/** Apunta cómo estaba una ruta; lo que se había deshecho ya no se puede rehacer. */
function remember(x) { undoStack.push(x); if (undoStack.length > MAX_UNDO) undoStack.shift(); redoStack.length = 0; }
const swap = (from, to, sc) => {
  const i = from.findLastIndex(x => x.id === sc.id);
  if (i < 0) return false;
  const [s] = from.splice(i, 1);
  to.push(s.all ? {...snap(sc), all: structuredClone(sc)} : snap(sc));
  if (s.all) { keepJournals(sc, true); become(sc, s.all); if (sc === scn()) settleTrip(true); return true; } // se había cambiado la ruta entera: vuelve con su nombre, días y notas
  Object.assign(sc, {legs: s.legs, origin: s.origin});
  nameRoute(sc);
  delete sc.fit;
  return true;
};
/** Deshace el último cambio de tramos de este escenario; false si no hay nada que deshacer. */
export const undo = sc => swap(undoStack, redoStack, sc);
/** Rehace lo último deshecho en este escenario; false si no hay nada. */
export const redo = sc => swap(redoStack, undoStack, sc);
/** true si este escenario tiene algo que deshacer. */
export const canUndo = sc => undoStack.some(x => x.id === sc.id);
/** true si este escenario tiene algo que rehacer. */
export const canRedo = sc => redoStack.some(x => x.id === sc.id);
/** true si Deshacer o Rehacer devuelven una ruta con tramos a este escenario. */
export const hadLegs = sc => [...undoStack, ...redoStack].some(x => x.id === sc.id && x.legs.length > 0);
/** Olvida los cambios de una ruta que ya no está (el borrador de «Nueva ruta»). */
export const forgetEdits = sc => { for (const st of [undoStack, redoStack]) st.splice(0, st.length, ...st.filter(x => x.id !== sc.id)); };
/** Para las pruebas. */
export const clearHistory = () => { undoStack.length = 0; redoStack.length = 0; };
