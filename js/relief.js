// Relieve: perfil de altura de cada tramo (teselas de AWS Terrain Tiles, pedidas por online.js; de respaldo, Copernicus
// DEM vía Open-Meteo), desnivel, techo, pendientes sostenidas, subidas y bajadas largas, y su efecto en litros y horas según
// el peso y la potencia del vehículo. No toca el DOM ni la red: se prueba con node --test. Todas las cifras de efecto son estimaciones físicas.
import {S} from './model.js';
import {legKey, legKm, pointsAlongLeg} from './geo.js';
import {t} from './i18n.js';
import {haversine, fmt} from './util.js';
import {vtype, fuelKey, hasEngine, isFoot, HGV_KG} from './vehicles.js';
import {walkHours} from './paths.js';
import {CURVY_M_KM} from './curves.js';

/** Una altura cada 250 m del trazado. */
export const STEP_KM = 0.25;
/** Las pendientes se miden por cada km: con 90 m de resolución, la de 250 m sería sobre todo ruido. */
export const SEG_KM = 1;
/** Subida por km que ya va en el consumo de referencia (carretera convencional con algo de cuesta), estimado. */
export const BASE_M_KM = 5;
/** Desnivel mínimo para listar una subida o una bajada (m). */
export const CLIMB_MIN = 300;
/** Cambios de altura menores que esto no cuentan como sube y baja: el modelo mide la superficie (árboles, casas). */
export const NOISE_M = 15;
/** Entre dos cimas, hay que bajar al menos esto para que cuenten como dos subidas (m). */
const TURN_M = 60;
/** Física: gravedad, rodadura de neumático en asfalto, rendimiento de la transmisión, parte de la potencia que se
 * sostiene en una subida larga y vatios por CV. Supuestos razonables, no medidos en cada vehículo. */
const G = 9.81, CRR = 0.012, DRIVE = 0.85, SUSTAIN = 0.6, CV_W = 735.5;
/** Vatios que sostiene en una subida larga quien viaja en bici con alforjas (supuesto: cicloturista medio). */
export const BIKE_W = 100;
/** Vatios sostenidos que llegan a las ruedas subiendo: los de la potencia apuntada o, en bici, BIKE_W. */
const sustainedW = V => hasEngine(V) ? +V.power * CV_W * DRIVE * SUSTAIN : BIKE_W;
/** Energía del combustible (MJ por litro, poder calorífico inferior) y rendimiento medio del motor subiendo. */
export const ENERGY = {gasoleo: {mj: 35.8, eff: 0.30}, gasolina: {mj: 32.2, eff: 0.25}};
/** Bajadas: desde esta pendiente se baja con marcha corta, a esta velocidad como mucho (estimado, por seguridad). */
export const DOWN_GRADE = 0.06, DOWN_KMH = 40;
/** Avisos: pendiente sostenida (1 km) para vehículos de más de 3,5 t, para bicis y para el resto; bajada larga; altitud. */
export const STEEP_HEAVY = 0.10, STEEP_BIKE = 0.08, STEEP_LIGHT = 0.15, LONG_DOWN_KM = 8, HIGH_M = 2500;
/** De dónde salen las alturas (se cita en Ruta y en Fuentes). */
export const RELIEF_SRC = {
  name: 'Copernicus DEM GLO-90', url: 'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM', // i18n: no (nombre propio)
  // opentopodata: perfiles guardados antes de la 2.146.0 (no manda CORS: desde el navegador nunca llegaba)
  via: {'open-meteo': ['Open-Meteo', 'https://open-meteo.com/en/docs/elevation-api'], opentopodata: ['OpenTopoData (SRTM 90 m)', 'https://www.opentopodata.org'], // i18n: no (nombres propios)
    terrain: ['AWS Terrain Tiles (SRTM y GMTED2010 del USGS, EU-DEM de Copernicus en Europa)', 'https://registry.opendata.aws/terrain-tiles/']}, // i18n: no (atribución obligatoria)
  license: '© DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, Copernicus (UE y ESA)' // i18n: no (atribución obligatoria)
};

/**
 * Fuente principal, sin límite de uso: teselas de altura «Terrarium» (PNG de 256 px) del Open Data de AWS, con CORS. A zoom 11
 * cada píxel mide unos 76 m en el ecuador (menos hacia el norte), como el modelo de 90 m de Open-Meteo.
 */
export const TERRAIN = {z: 11, size: 256, url: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`};
/** Tesela (x, y) y píxel (px, py) de un punto a zoom z (proyección web Mercator). */
export function tileOf({lat, lon}, z = TERRAIN.z, size = TERRAIN.size) {
  const n = 2 ** z, r = lat * Math.PI / 180;
  const fx = (lon + 180) / 360 * n, fy = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  const x = Math.min(n - 1, Math.floor(fx)), y = Math.min(n - 1, Math.max(0, Math.floor(fy)));
  return {x, y, px: Math.min(size - 1, Math.floor((fx - x) * size)), py: Math.min(size - 1, Math.max(0, Math.floor((fy - y) * size)))};
}
/** Altura (m) del píxel (px, py) de una tesela Terrarium ya leída (RGBA): rojo × 256 + verde + azul / 256 − 32768. */
export function terrarium(rgba, px, py, size = TERRAIN.size) {
  const i = (py * size + px) * 4;
  return rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256 - 32768;
}

const r4 = p => ({lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5)});

/**
 * Puntos cada step km a lo largo de una línea [[lon, lat], …] (la geometría completa de OSRM u ORS), con el primero
 * y el último. Devuelve {points: [{lat, lon}], km} (km = longitud de la línea).
 */
export function sampleLine(coords, step = STEP_KM) {
  const points = [];
  if (!coords?.length) return {points, km: 0};
  let acc = 0, next = step, a = {lon: coords[0][0], lat: coords[0][1]};
  points.push(r4(a));
  for (let i = 1; i < coords.length; i++) {
    const b = {lon: coords[i][0], lat: coords[i][1]}, d = haversine(a, b);
    for (; d > 0 && next <= acc + d; next += step) {
      const f = (next - acc) / d;
      points.push(r4({lat: a.lat + f * (b.lat - a.lat), lon: a.lon + f * (b.lon - a.lon)}));
    }
    acc += d; a = b;
  }
  if (acc > next - step + 1e-3) points.push(r4(a)); // el final exacto, si no cayó justo en un paso
  return {points, km: +acc.toFixed(2)};
}

/** Rellena huecos (null) interpolando entre vecinos; si todo falta, null. */
function fill(z) {
  const known = z.map((v, i) => v == null || !isFinite(v) ? -1 : i).filter(i => i >= 0);
  if (!known.length) return null;
  return z.map((v, i) => {
    if (v != null && isFinite(v)) return +v;
    const b = known.find(k => k > i), a = known.findLast(k => k < i);
    if (a == null) return +z[b]; if (b == null) return +z[a];
    return z[a] + (z[b] - z[a]) * (i - a) / (b - a);
  });
}

/**
 * Índices donde el perfil cambia de subir a bajar (o al revés) en h metros o más, con el primero y el último.
 * En un llano se toma el último punto del llano: la subida empieza donde de verdad empieza a subir.
 */
function turns(s, h) {
  const out = [0];
  let dir = 0, lo = 0, hi = 0, ext = 0;
  for (let i = 1; i < s.length; i++) {
    if (!dir) { // aún sin rumbo: el punto más bajo y el más alto hasta aquí
      if (s[i] <= s[lo]) lo = i;
      if (s[i] >= s[hi]) hi = i;
      if (s[i] - s[lo] >= h) { dir = 1; if (lo) out.push(lo); ext = i; } else if (s[hi] - s[i] >= h) { dir = -1; if (hi) out.push(hi); ext = i; }
      continue;
    }
    if (dir > 0 ? s[i] >= s[ext] : s[i] <= s[ext]) ext = i;
    else if (Math.abs(s[i] - s[ext]) >= h) { out.push(ext); dir = -dir; ext = i; }
  }
  if (dir && ext !== out.at(-1)) out.push(ext);
  if (out.at(-1) !== s.length - 1) out.push(s.length - 1);
  return out;
}

/**
 * Cifras del perfil P = {z: [m], step: km, km: longitud}: desnivel positivo y negativo, techo y punto más bajo,
 * pendientes sostenidas por km (la mayor subiendo y bajando, con el km donde empiezan), subidas y bajadas de
 * CLIMB_MIN m o más, y «excess»: metros de subida por encima de los que ya incluye el consumo de referencia.
 * x y s (posición en km y altura suavizada) sirven para dibujarlo.
 */
export function profileStats(P) {
  const z = fill(P?.z || []);
  if (!z || z.length < 2) return null;
  const n = z.length, step = +P.step || STEP_KM, km = +P.km || (n - 1) * step;
  const x = z.map((_, i) => Math.min(i * step, km));
  // media de 3 puntos (750 m): quita picos sueltos del modelo sin aplanar los puertos
  const s = z.map((_, i) => (z[Math.max(0, i - 1)] + z[i] + z[Math.min(n - 1, i + 1)]) / 3);
  // desnivel entre los cambios de sentido de más de NOISE_M: lo que sube y baja menos es ruido
  let up = 0, down = 0;
  const small = turns(s, NOISE_M);
  for (let k = 1; k < small.length; k++) { const d = s[small[k]] - s[small[k - 1]]; if (d > 0) up += d; else down -= d; }
  const w = Math.max(1, Math.round(SEG_KM / step)), segs = [];
  for (let i = 0; i < n - 1; i += w) {
    const j = Math.min(i + w, n - 1), len = x[j] - x[i];
    if (len > 0) segs.push({at: x[i], km: len, dh: s[j] - s[i], grade: (s[j] - s[i]) / (len * 1000)});
  }
  const steepest = sign => segs.reduce((b, g) => g.grade * sign > (b?.grade ?? 0) * sign ? g : b, null);
  const climbs = [], descents = [], tp = turns(s, TURN_M);
  for (let k = 1; k < tp.length; k++) {
    const a = tp[k - 1], b = tp[k], dh = s[b] - s[a], len = x[b] - x[a];
    if (Math.abs(dh) < CLIMB_MIN || !(len > 0)) continue;
    (dh > 0 ? climbs : descents).push({from: x[a], to: x[b], km: len, dh: Math.abs(dh), grade: Math.abs(dh) / (len * 1000), top: Math.max(s[a], s[b])});
  }
  const hi = s.indexOf(Math.max(...s));
  return {up, down, top: s[hi], topAt: x[hi], low: Math.min(...s), maxUp: steepest(1), maxDown: steepest(-1), climbs, descents,
    excess: segs.reduce((a, g) => a + Math.max(0, g.dh - BASE_M_KM * g.km), 0), segs, x, s, km, src: P.src, date: P.date};
}

/** Masa del vehículo para el relieve (kg) y de dónde sale: báscula, orden de marcha, MMA o típica del tipo. */
export function vehicleMass(V) {
  for (const k of ['scale', 'weight', 'mma']) if (+V[k] > 0) return {kg: +V[k], src: k};
  return {kg: vtype(V).v.mma || 3500, src: 'type'};
}

/**
 * Efecto del relieve de un tramo (st = profileStats) en el vehículo V:
 * litros = masa × g × metros de subida de más ÷ (rendimiento × energía del litro); en bajada no se ahorra (freno motor).
 * horas de más: en cada km, la velocidad que da la potencia sostenida en esa pendiente (o DOWN_KMH bajando fuerte),
 * si es menor que tu velocidad media. Sin potencia apuntada (y sin ser bici), hours = null. A pie, la regla de Naismith:
 * una hora más por cada 600 m de subida.
 */
export function reliefEffect(st, V) {
  const {kg, src} = vehicleMass(V), E = ENERGY[fuelKey(V.fuel)] || ENERGY.gasoleo;
  if (isFoot(V)) return {liters: 0, hours: walkHours(0, st.up), kg, massSrc: src};
  const liters = hasEngine(V) ? kg * G * st.excess / (E.eff * E.mj * 1e6) : 0;
  const watts = sustainedW(V), v0 = +V.speed || 60;
  let hours = null;
  if (watts > 0) {
    hours = 0;
    for (const g of st.segs) {
      const v = g.grade > 0 ? Math.min(v0, watts / (kg * G * (g.grade + CRR)) * 3.6) : g.grade <= -DOWN_GRADE ? Math.min(v0, DOWN_KMH) : v0;
      hours += g.km / v - g.km / v0;
    }
  }
  return {liters, hours, kg, massSrc: src};
}

/** Velocidad sostenida (km/h) del vehículo en una pendiente (0,08 = 8 %), o null sin potencia. */
export function climbSpeed(V, grade) {
  const watts = isFoot(V) ? 0 : sustainedW(V);
  return watts > 0 ? Math.min(+V.speed || 60, watts / (vehicleMass(V).kg * G * (grade + CRR)) * 3.6) : null;
}

const memo = new WeakMap();
/** Cifras del relieve de un tramo de la ruta (en el sentido desde → hasta) o null si aún no se ha descargado. */
export function legRelief(l) {
  const own = S.live.osrm[legKey(l)], rev = !own && S.live.osrm[`${l.b}>${l.a}`], p = (own || rev)?.relief;
  if (!p?.z?.length) return null;
  let m = memo.get(p);
  if (!m) memo.set(p, m = {});
  return (m[rev ? 'r' : 'f'] ??= profileStats(rev ? {...p, z: [...p.z].reverse()} : p));
}

/**
 * Curvas de un tramo en el sentido desde → hasta, como trozos {at, km, v} (km desde la salida, largo y m de curva por
 * km; curves.js curveSegs) o null si no se guardaron. Guardado en el otro sentido, se da la vuelta.
 */
export function legCurves(l) {
  const own = S.live.osrm[legKey(l)], rev = !own && S.live.osrm[`${l.b}>${l.a}`], c = (own || rev)?.relief?.curves;
  if (!c?.v?.length || !(c.km > 0)) return null;
  const segs = c.v.map((v, s) => ({at: s, km: Math.min(1, c.km - s), v}));
  return rev ? segs.reverse().map(x => ({...x, at: c.km - x.at - x.km})) : segs;
}
/**
 * Curvas por delante, desde el tramo i, kmIn km dentro de él, hasta max km: el primer trecho seguido de km con
 * CURVY_M_KM o más ({in, km, perKm}: dónde empieza, cuánto dura y su media), {none: true} si no hay ninguno
 * y null si falta el dato de algún tramo (se guarda con «Calcular km reales»).
 */
export function curvesAhead(legs, i, kmIn, max = 30) {
  let base = -kmIn, run = null;
  const end = () => ({in: run.in, km: run.km, perKm: run.m / run.km});
  for (let j = i; j < legs.length && base < max; j++) {
    const r = legs[j];
    if (r.l.terrain === 'ferry' || !(r.km > 0)) { base += r.km || 0; continue; }
    const c = legCurves(r.l); if (!c) return run && end();
    const k = r.km / (c.at(-1).at + c.at(-1).km); // el trazado y los km del tramo pueden no cuadrar del todo
    for (const g of c) {
      const at = base + g.at * k, len = Math.min(g.km * k, at + g.km * k, max - at); // del km en el que estás, lo que queda
      if (len <= 0) { if (at >= max) break; continue; }
      if (g.v >= CURVY_M_KM) { run ??= {in: Math.max(0, at), km: 0, m: 0}; run.km += len; run.m += g.v * len; }
      else if (run) return end();
    }
    base += r.km;
  }
  return run ? end() : {none: true};
}

/** Km del trazado a los que puede estar un puerto de montaña de OpenStreetMap para contarlo como suyo. */
export const PASS_KM = 1.5;
/** Km de margen entre la cima de una subida del perfil (o el inicio de una bajada) y el puerto. */
export const PASS_NEAR = 3;
const named = new WeakMap();
/**
 * Cifras del relieve con el nombre del puerto de montaña (sitios de OpenStreetMap de la categoría paso) en la cima de
 * cada subida y al empezar cada bajada: x.pass = {name, ele, id}. Sin puertos en el tramo, st tal cual.
 * l: el tramo; passes: los puertos descargados. Se recuerda por perfil y lista de puertos (no se cambia st, compartido).
 */
export function withPasses(st, l, passes) {
  if (!st || !passes?.length) return st;
  const key = passes.map(p => p.id).join();
  let m = named.get(st);
  if (m?.key === key) return m.out;
  // posición de cada puerto en km del perfil (pointsAlongLeg da km del tramo)
  const scale = (st.km || 1) / (legKm(l).km || st.km || 1);
  const near = pointsAlongLeg(l, passes.filter(p => p.name), PASS_KM).map(x => ({p: x.p, at: x.along * scale}));
  const find = at => near.reduce((b, x) => Math.abs(x.at - at) <= PASS_NEAR && (!b || Math.abs(x.at - at) < Math.abs(b.at - at)) ? x : b, null)?.p;
  const tag = (list, end) => list.map(x => { const p = find(x[end]); return p ? {...x, pass: {name: p.name, ele: p.ele, id: p.id}} : x; });
  const out = near.length ? {...st, climbs: tag(st.climbs, 'to'), descents: tag(st.descents, 'from')} : st;
  named.set(st, {key, out});
  return out;
}

/** Tramos de la ruta que tienen trazado pero aún no relieve (o lo pidieron sin éxito antes de hoy; con retry, también hoy). */
export const needsRelief = (l, cached, today, retry = false) => l.terrain !== 'ferry' && (!cached || !cached.relief?.z && (retry || cached.relief?.failed !== today));
/** Puntos de altura como mucho por tramo: el servicio gratuito cuenta cada punto (600 por minuto y 10.000 al día). */
export const MAX_POINTS = 400;
/** Paso de muestreo para un tramo de km: cada 250 m, o más largo (en cuartos de km) si pasaría de MAX_POINTS. */
export const stepFor = km => Math.max(STEP_KM, Math.ceil((+km || 0) / MAX_POINTS / STEP_KM) * STEP_KM);

/** Pendiente (0,083) como porcentaje redondeado («8»). */
export const pct = g => fmt(Math.abs(g) * 100, 0);
/**
 * Avisos del relieve: pendiente fuerte sostenida, bajada larga y altitud alta. legs = R.legs con r.relief.
 * A pie solo la altitud: las cuestas fuertes son lo normal en un sendero y en bajada no hay frenos que se calienten.
 */
export function reliefWarnings(legs, V) {
  const foot = isFoot(V), out = [], steep = foot ? Infinity : !hasEngine(V) ? STEEP_BIKE : vehicleMass(V).kg > HGV_KG ? STEEP_HEAVY : STEEP_LIGHT;
  legs.forEach(r => {
    const st = r.relief; if (!st) return;
    const leg = `${r.A.name} → ${r.B.name}`;
    if (st.maxUp?.grade >= steep) out.push(['warn', t('relief.w.steep', {leg, pct: pct(st.maxUp.grade), km: fmt(st.maxUp.at)})]);
    const d = !foot && st.descents.find(x => x.km >= LONG_DOWN_KM && x.grade >= DOWN_GRADE);
    if (d) out.push(['warn', t('relief.w.down', {leg, km: fmt(d.km), pct: pct(d.grade), m: fmt(d.dh)})]);
    if (st.top >= HIGH_M) out.push(['warn', t('relief.w.high', {leg, m: fmt(st.top)})]);
  });
  return out;
}

/** Totales del relieve de la ruta: desnivel, techo, litros y horas de más, y cuántos tramos lo tienen de cuántos. */
export function reliefTotals(legs) {
  const road = legs.filter(r => r.l.terrain !== 'ferry'), withR = road.filter(r => r.relief);
  if (!withR.length) return {n: 0, of: road.length};
  const top = withR.reduce((b, r) => r.relief.top > b.relief.top ? r : b);
  const sum = f => withR.reduce((a, r) => a + (f(r) || 0), 0);
  return {n: withR.length, of: road.length, up: sum(r => r.relief.up), down: sum(r => r.relief.down), top: top.relief.top, topLeg: top,
    liters: sum(r => r.climb.liters), hours: withR.some(r => r.climb.hours != null) ? sum(r => r.climb.hours) : null};
}

/**
 * Subidas largas y bajadas fuertes por delante: desde el tramo i, kmIn km dentro de él, hasta max km.
 * Las posiciones del perfil se escalan a los km del tramo. Cada una: {kind: 'up'|'down', in: km hasta su inicio
 * (0 si ya estás en ella), km, dh, grade, top}. R.legs = legs de compute().
 */
export function reliefAhead(legs, i, kmIn, max = 150, V = S?.vehicle) {
  const out = [], downs = !isFoot(V); // a pie las bajadas largas no son un aviso (reliefWarnings)
  let base = -kmIn;
  for (let j = i; j < legs.length && base < max; j++) {
    const r = legs[j], st = r.relief;
    if (r.l.terrain === 'ferry' || !(r.km > 0)) continue;
    if (st) {
      const k = r.km / (st.km || r.km), add = (kind, x) => {
        const from = base + x.from * k, to = base + x.to * k;
        // subida por colores (ClimbPro de Garmin): la pendiente de cada km de la subida que queda
        const bar = kind === 'up' ? (st.segs || []).filter(g => g.at + g.km > x.from && g.at < x.to && base + (g.at + g.km) * k > 0)
          .map(g => ({km: g.km * k, grade: g.grade})) : undefined;
        if (to > 0 && from < max) out.push({...x, kind, in: Math.max(0, from), km: x.km * k, ...bar && {bar}});
      };
      st.climbs.forEach(x => add('up', x));
      if (downs) st.descents.filter(x => x.km >= LONG_DOWN_KM && x.grade >= DOWN_GRADE).forEach(x => add('down', x));
    }
    base += r.km;
  }
  return out.sort((a, b) => a.in - b.in);
}
