// Agua y víveres: autonomía en el tramo más largo sin dónde reponer. Víveres, entre lugares con gasolinera segura (donde
// suele haber tiendas); agua, contando además las fuentes y puntos de agua de OpenStreetMap o iOverlander junto a la ruta.
import {t} from './i18n.js';
import {fmt, fmtDec} from './util.js';
import {pointsAlongLeg, legKey, legLine} from './geo.js';
import {siteName} from './sites.js';

/**
 * Agua por persona y día si no pones la tuya: mínimo del Manual Esfera (beber 2,5-3 + aseo básico 2-6 + cocina 3-6 = 7,5-15 l).
 * Se toma el extremo bajo; se cambia en Vehículo.
 */
export const WATER_PP_DAY = 7.5;
export const WATER_SRC = {name: 'Manual Esfera 2018, tabla de necesidades básicas de agua para sobrevivir', url: 'https://spherestandards.org/handbook/', type: 'B'}; // i18n: no (título de la fuente, en el idioma de la edición citada)

/** ¿Se puede llenar agua aquí? Fuentes y puntos de agua, y campings o áreas que la ofrecen, salvo si dicen «no potable». */
export const isWater = s => (s.cat === 'agua' || !!s.svc?.includes('agua')) && s.potable !== 'no';
/** Desvío máximo, en km, para contar un punto de agua: más lejos ya no se va a por agua en el día. */
export const WATER_KM = 5;

let memo = null;
/**
 * Tramo más largo sin dónde llenar agua. Cuentan los lugares seguros para el combustible (along: R.fuelGap.along con
 * sure; pueblos, gasolineras, puertos y llegada) y los puntos de agua (sites, ya descargados o importados) a menos de
 * WATER_KM del trazado. legs: R.legs. Devuelve {max: {from, to, km} | null, sites: puntos de agua usados en la ruta}.
 * Se recuerda el último resultado: compute() lo pide en cada hipótesis y cruzar cientos de puntos con el trazado cuesta.
 */
export function waterGaps(legs, along, sites = []) {
  const ids = new Set(), pts = sites.filter(s => isWater(s) && !ids.has(s.id) && ids.add(s.id)); // un sitio de ★ Mis sitios también está en la descarga
  const key = legs.map(r => `${legKey(r.l)}:${r.km.toFixed(1)}`).join('|') + '#' + along.filter(x => x.sure).map(x => x.km.toFixed(1)).join();
  if (memo?.pts.length === pts.length && memo.pts.every((p, i) => p === pts[i]) && memo.key === key) return memo.res;
  const marks = along.filter(x => x.sure).map(x => ({name: x.name, km: x.km}));
  // en un pueblo o ciudad hay agua aunque no repostes en él (o vayas en bici); no en los lugares sin gasolinera o escasos
  const town = (p, km) => { if (p.fuel !== false && p.fuel !== 'escaso') marks.push({name: p.name, km}); };
  let km0 = 0, used = 0;
  for (const r of legs) {
    if (r.l.terrain === 'ferry') continue; // en el barco no cuentan los km (igual que en fuelGaps)
    town(r.A, km0); town(r.B, km0 + r.km);
    // primero los que caen en el rectángulo del trazado: cruzar cada punto con todo el trazado es lo caro
    const pad = WATER_KM / 55, b = legLine(r.l).reduce((m, q) => [Math.min(m[0], q.lat), Math.min(m[1], q.lon), Math.max(m[2], q.lat), Math.max(m[3], q.lon)], [90, 180, -90, -180]);
    const near = pts.filter(p => p.lat >= b[0] - pad && p.lat <= b[2] + pad && p.lon >= b[1] - pad && p.lon <= b[3] + pad);
    for (const {p, along: a} of pointsAlongLeg(r.l, near, WATER_KM)) { marks.push({name: siteName(p), km: km0 + a}); used++; }
    km0 += r.km;
  }
  marks.sort((a, b) => a.km - b.km);
  let max = null;
  for (let i = 1; i < marks.length; i++) {
    const km = marks[i].km - marks[i - 1].km;
    if (!max || km > max.km) max = {from: marks[i - 1].name, to: marks[i].name, km};
  }
  const res = {max, sites: used};
  memo = {pts, key, res};
  return res;
}

/**
 * Necesidades en los tramos más largos sin reponer: víveres entre lugares seguros (los mismos que para el combustible)
 * y agua con waterGaps (R.waterGap; sin él, como los víveres). kmDay: km al día de media en el escenario.
 * Devuelve null si no hay tramo largo.
 */
export function supplyNeeds(R, V) {
  const g = R.fuelGap?.max;
  if (!g || !R.kmTotal) return null;
  const kmDay = R.kmTotal / Math.max(1, R.totalDays);
  const daysFor = km => Math.max(1, Math.ceil(km / kmDay)) + 1; // +1 día de margen por avería, arena o espera
  const w = R.waterGap?.max || g, days = daysFor(g.km), wDays = daysFor(w.km);
  const occ = +V.occupants || 1, pp = +V.waterPP || WATER_PP_DAY;
  const water = occ * pp * wDays, have = +V.water || null, food = +V.foodDays || null;
  return {from: g.from, to: g.to, km: g.km, kmDay, days, water, have, food, pp, occ,
    w: {from: w.from, to: w.to, km: w.km, days: wDays, sites: R.waterGap?.sites || 0},
    waterOk: have == null ? null : have >= water, foodOk: food == null ? null : food >= days};
}

/** Avisos para el panel (solo si has puesto tu depósito de agua o tus días de comida). */
export function supplyWarnings(N) {
  if (!N) return [];
  const w = [];
  if (N.waterOk === false) w.push(['bad', t('sup.water', {from: N.w.from, to: N.w.to, days: fmt(N.w.days), occ: fmt(N.occ), pp: fmtDec(N.pp), need: fmt(N.water), have: fmt(N.have)})]);
  if (N.foodOk === false) w.push(['warn', t('sup.food', {from: N.from, to: N.to, days: fmt(N.days), food: fmt(N.food)})]);
  return w;
}
