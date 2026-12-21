// Cruces y obstáculos de OpenStreetMap para el roadbook (fase 3 del editor de roadbooks, Manu 2026-12-21): con
// conexión, una vez, se piden a Overpass los caminos a pocos metros de la pista y sus barreras y vados; aquí se ve
// dónde hay un cruce (y si la pista sigue recta, gira o toma una bifurcación), rotondas, vados, puentes, túneles,
// barreras y cambios de firme. Se guarda con la pista y después todo funciona sin conexión. Los mapas sin conexión de
// la app (zoom 13, simplificados) no valen para contar ramales. Datos © OpenStreetMap (ODbL). Sin DOM ni red.
import {bearing, segDist} from './util.js';
import {snap} from './follow.js';
import {pointAt} from './rbedit.js';
import {turn, turnKind, JUNCTIONS} from './rbgen.js';
import {fitTags} from './fit.js';
import {fordDepth} from './limits.js';

/** Metros a cada lado de la pista en los que se buscan caminos (el GPS y los mapas no coinciden al metro). */
export const OSM_R = 20;
/** Puntos de la pista por consulta (Overpass rechaza consultas muy largas). */
export const OSM_CHUNK = 150;

/** Trozos de la pista preparada (follow.prepare) para las consultas: puntos {lat, lon}, cada uno empieza donde acaba el anterior. */
export function osmChunks(T, n = OSM_CHUNK) {
  const out = [];
  // por cada línea de la pista (el salto entre dos, donde T.dir es null, no se busca: serían km de nada)
  let a = 0;
  for (let i = 1; i <= T.line.length; i++) {
    if (i < T.line.length && T.dir[i] != null) continue;
    for (let k = a; k < i - 1; k += n - 1) out.push(T.line.slice(k, Math.min(i, k + n)));
    a = i;
  }
  return out.filter(c => c.length > 1);
}
/** Consulta de Overpass para un trozo: caminos a menos de r m con sus nodos, y barreras y vados sueltos. */
export function osmQuery(pts, r = OSM_R) {
  const a = `around:${r},${pts.map(p => `${+p.lat.toFixed(5)},${+p.lon.toFixed(5)}`).join(',')}`;
  return `[out:json][timeout:90];way(${a})["highway"]->.w;.w out body qt;node(w.w);out skel qt;node(${a})[~"^(barrier|ford)$"~"."];out body qt;`; // i18n: no (consulta)
}
/** Junta las respuestas de varios trozos: nodos por id (con sus etiquetas si las traen) y caminos sin repetir. */
export function parseOsm(jsons) {
  const nodes = new Map(), ways = new Map();
  for (const j of jsons) for (const e of j?.elements || []) {
    if (e.type === 'node' && Number.isFinite(e.lat) && Number.isFinite(e.lon)) nodes.set(e.id, {lat: e.lat, lon: e.lon, tags: e.tags || nodes.get(e.id)?.tags || null});
    else if (e.type === 'way' && Array.isArray(e.nodes)) ways.set(e.id, {id: e.id, nodes: e.nodes, tags: e.tags || {}});
  }
  return {nodes, ways: [...ways.values()]};
}

const PAVED = /^(asphalt|paved|concrete|concrete:.*|paving_stones|sett|chipseal|metal|wood)$/; // i18n: no (etiquetas OSM)
const UNPAVED = /^(unpaved|gravel|fine_gravel|dirt|earth|ground|sand|mud|grass|compacted|rock|pebblestone|grass_paver|woodchips|snow|ice|salt)$/; // i18n: no
const ROADS = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street)(_link)?$/; // i18n: no
/** Firme de un camino: 'paved', 'unpaved' o null si no se sabe (por su «surface» o, sin ella, por su tipo). */
export function surfaceOf(tags) {
  const s = tags?.surface || '';
  if (PAVED.test(s)) return 'paved';
  if (UNPAVED.test(s)) return 'unpaved';
  if (s) return null;
  const h = tags?.highway || '';
  return /^(track|path|bridleway)$/.test(h) ? 'unpaved' : ROADS.test(h) ? 'paved' : null; // i18n: no
}
/** Caminos que no cuentan como ramal de un cruce: aceras, pasos de peatones, entradas a casas, obras… */
const NEVER = /^(steps|platform|corridor|construction|proposed|elevator|bus_stop)$/; // i18n: no (etiquetas OSM)
const ignored = g => NEVER.test(g.highway || '') || /^(driveway|parking_aisle|drive-through)$/.test(g.service || '') || /^(sidewalk|crossing|traffic_island)$/.test(g.footway || ''); // i18n: no
/** Caminos solo para ir a pie o en bici: un cruce con ellos solo cuenta para el perfil de senderismo. */
const footOnly = g => /^(footway|path|cycleway|pedestrian|bridleway)$/.test(g.highway || ''); // i18n: no
/** Barreras que paran o hacen bajar (OSM barrier=…): cancela, barrera, cadena, paso canadiense… */
const GATES = {gate: 'gate', lift_gate: 'gate', swing_gate: 'gate', chain: 'gate', kissing_gate: 'gate', stile: 'gate', sliding_gate: 'gate', cattle_grid: 'cattle'}; // i18n: no

/**
 * Lo que dice OpenStreetMap a lo largo de la pista T (follow.prepare), con data = parseOsm(…): {items: [{km, kind, …}]
 * en orden, cover: tramos [desde, hasta] (km) con algún camino del mapa junto a la pista}. Clases: cruce donde sigues recto ('straight'), giras ('xturn', con side y angle) o tomas una bifurcación
 * ('fork', side), rotonda, vado, puente, túnel, barrera ('gate', 'cattle') y cambio de firme ('unpaved', 'paved').
 * ways: por qué camino va la pista, [[desde, hasta, etiquetas que cuentan para la aptitud (js/fit.js)]] en km.
 */
export function osmFeatures(T, data, r = OSM_R) {
  if (!T?.total || !data) return {items: [], cover: [], ways: []};
  const rk = r / 1000, out = [], {nodes, ways} = data;
  const near = p => { const s = snap(T, p); return s.off <= rk && s.along > 0.05 && s.along < T.total - 0.05 ? s.along : null; };
  // ramales de cada nodo: hacia el nodo anterior y el siguiente de cada camino que pasa por él (sin aceras ni entradas)
  const arms = new Map();
  for (const w of ways) if (!ignored(w.tags)) w.nodes.forEach((id, k) => {
    if (!nodes.has(id)) return;
    const list = arms.get(id) || []; arms.set(id, list);
    for (const nb of [w.nodes[k - 1], w.nodes[k + 1]]) if (nb != null && nodes.has(nb)) list.push({to: nb, way: w});
  });
  for (const [id, all] of arms) {
    // con vehículo, solo sus caminos; si solo es cruce con senderos, vale para ir a pie (foot)
    const car = all.filter(a => !footOnly(a.way.tags)), list = car.length >= 3 ? car : all, foot = car.length < 3;
    if (list.length < 3) continue; // un camino que sigue no es un cruce
    const n = nodes.get(id), km = near(n); if (km == null) continue;
    const inDir = bearing(pointAt(T, Math.max(0, km - 0.03)), pointAt(T, km)), outDir = bearing(pointAt(T, km), pointAt(T, Math.min(T.total, km + 0.03)));
    const dirs = list.map(a => bearing(n, nodes.get(a.to)));
    const back = (inDir + 180) % 360, from = argmin(dirs, d => Math.abs(turn(d, back))), take = argmin(dirs, d => Math.abs(turn(d, outDir)), from);
    if (take < 0) continue;
    // los otros caminos del cruce (grados respecto a por dónde llegas) para su dibujo (js/tulip.js)
    const arms = dirs.flatMap((d, i) => i === from || i === take ? [] : [Math.round(turn(inDir, d))]);
    const ring = [list[take].way, list[from]?.way].find(w => w?.tags.junction === 'roundabout'), f = foot ? {foot: true, arms} : {arms};
    if (ring) { out.push({km, kind: 'roundabout', icon: '🔄', ring: ring.id, ...f}); continue; }
    const t = turn(inDir, outDir), others = dirs.map((d, i) => i === from || i === take ? null : turn(dirs[take], d)).filter(x => x != null);
    const forkOther = others.find(x => Math.abs(x) < 60 && Math.abs(turn(inDir, dirs[take] + x)) < 90);
    if (forkOther != null) out.push({km, kind: 'fork', side: forkOther > 0 ? 'L' : 'R', icon: forkOther > 0 ? '↖' : '↗', angle: Math.round(t), ...f});
    else if (Math.abs(t) < 30) out.push({km, kind: 'straight', icon: '⬆', angle: Math.round(t), ...f});
    else { const k = turnKind(t); out.push({km, kind: 'xturn', side: k.side, icon: k.icon, angle: Math.round(t), ...f}); }
  }
  // vados y barreras sueltos (nodos con etiquetas)
  for (const n of nodes.values()) {
    const g = n.tags; if (!g) continue;
    const kind = g.ford && g.ford !== 'no' ? 'ford' : Object.hasOwn(GATES, g.barrier || '') ? GATES[g.barrier] : null; if (!kind) continue;
    const km = near(n), depth = kind === 'ford' ? fordDepth(g) : null;
    if (km != null) out.push({km, kind, icon: kind === 'ford' ? '🌊' : '🚧', ...depth != null ? {depth} : {}});
  }
  const {items, cover, runs} = alongWays(T, ways, nodes, rk);
  out.push(...items);
  // un sitio, una cosa: lo primero de cada clase a menos de 40 m, y una sola rotonda por rotonda (tiene muchos nodos)
  const res = [];
  for (const x of out.sort((a, b) => a.km - b.km)) if (!res.some(y => (y.kind === x.kind || isJunction(y) && isJunction(x)) && Math.abs(y.km - x.km) < 0.04
    || x.ring && y.ring === x.ring)) res.push(x);
  return {items: res.map(({ring: _r, ...x}) => ({...x, km: +x.km.toFixed(3)})), cover, ways: runs};
}

const isJunction = x => JUNCTIONS.has(x.kind);
/** Índice del menor f(x) de la lista sin contar skip (-1 si no hay). */
function argmin(list, f, skip = -1) {
  let best = -1;
  list.forEach((x, i) => { if (i !== skip && (best < 0 || f(x) < f(list[best]))) best = i; });
  return best;
}

/** Cada cuántos km se mira por qué camino va la pista (para puentes, túneles, vados largos y firme). */
const STEP = 0.025;
/** Firme igual durante al menos esto (km) antes de contar un cambio: un trozo suelto mal etiquetado no avisa. */
const SURFACE_KEEP = 0.2;
/**
 * Por qué camino va la pista cada STEP km, y dónde empieza un puente, un túnel o un vado por el que va, dónde cambia
 * el firme (de asfalto a tierra o al revés) y en qué tramos hay mapa (cover).
 */
function alongWays(T, ways, nodes, rk) {
  const cell = 0.005, grid = new Map(), key = (la, lo) => `${Math.floor(la / cell)}:${Math.floor(lo / cell)}`;
  for (const w of ways) for (let k = 1; k < w.nodes.length; k++) {
    const a = nodes.get(w.nodes[k - 1]), b = nodes.get(w.nodes[k]); if (!a || !b) continue;
    // en todas las celdas por las que pasa (en el desierto hay rectas de km sin nodos en medio), no solo en las de sus puntas
    const n = Math.ceil(Math.max(Math.abs(b.lat - a.lat), Math.abs(b.lon - a.lon)) / cell), ks = new Set();
    for (let i = 0; i <= n; i++) ks.add(key(a.lat + (b.lat - a.lat) * i / Math.max(n, 1), a.lon + (b.lon - a.lon) * i / Math.max(n, 1)));
    for (const c of ks) { const l = grid.get(c) || []; l.push({a, b, w}); grid.set(c, l); }
  }
  // el camino por el que va la pista: el de antes si sigue cerca; si no, el más cerca que vaya en su dirección (no uno
  // que la cruza por encima o por debajo: un puente sobre ella no es un puente por el que pasa)
  // las aceras y carriles bici junto a una carretera no cuentan si la carretera está a mano (para la aptitud, js/fit.js)
  const wayAt = (p, dir, prev) => {
    let road = null, any = null, again = false;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of grid.get(`${Math.floor(p.lat / cell) + i}:${Math.floor(p.lon / cell) + j}`) || []) {
      const {d} = segDist(p, s.a, s.b); if (d > rk) continue;
      if (s.w === prev) { again = true; continue; }
      const a = Math.abs(turn(bearing(s.a, s.b), dir)); if (a > 35 && a < 145) continue;
      if (!any || d < any.d) any = {d, w: s.w};
      if (!footOnly(s.w.tags) && !ignored(s.w.tags) && (!road || d < road.d)) road = {d, w: s.w};
    }
    if (again && (!road || !footOnly(prev.tags) && !ignored(prev.tags))) return prev;
    return road?.w || any?.w || null;
  };
  const out = [], cover = [], runs = [];
  let prev = null, surf = null, surfFrom = 0, cand = null, run = null;
  for (let km = 0; km <= T.total; km += STEP) {
    const dir = bearing(pointAt(T, Math.max(0, km - 0.015)), pointAt(T, Math.min(T.total, km + 0.015)));
    const w = wayAt(pointAt(T, km), dir, prev), g = w?.tags || {};
    if (w) { const c = cover.at(-1); if (c && km - c[1] <= STEP * 1.5) c[1] = +km.toFixed(3); else cover.push([+km.toFixed(3), +km.toFixed(3)]); }
    if (w) { // trozos seguidos por caminos con las mismas etiquetas: lo que hace falta para saber si cabe tu vehículo
      const g = fitTags(w.tags), sig = JSON.stringify(g), end = +Math.min(T.total, km + STEP).toFixed(3);
      if (run?.sig === sig && km - run.end <= STEP * 0.5) { run.end = end; run.r[1] = end; } else { run = {sig, end, r: [+km.toFixed(3), end, g]}; runs.push(run.r); }
    }
    const flag = k => g[k] && g[k] !== 'no' && !(prev?.tags[k] && prev.tags[k] !== 'no');
    if (w && km > 0.05) {
      if (flag('bridge')) out.push({km, kind: 'bridge', icon: '🌉'});
      if (flag('tunnel')) out.push({km, kind: 'tunnel', icon: '⚠'});
    }
    // un vado cuenta también si la pista empieza en él (para la aptitud, js/fit.js: los vados van por estos puntos)
    if (w && flag('ford')) { const depth = fordDepth(g); out.push({km, kind: 'ford', icon: '🌊', ...depth != null ? {depth} : {}}); }
    if (w) prev = w;
    const s = w ? surfaceOf(g) : null;
    if (s == null) continue;
    if (surf == null) { surf = s; surfFrom = km; continue; }
    if (s === surf) { cand = null; continue; }
    cand ??= km; // empieza otro firme: cuenta si dura
    if (km - cand < SURFACE_KEEP) continue;
    if (cand > 0.05 && cand - surfFrom >= SURFACE_KEEP) out.push({km: cand, kind: s, icon: s === 'unpaved' ? '🪨' : '🛣'});
    surf = s; surfFrom = cand; cand = null;
  }
  return {items: out, cover, runs};
}
