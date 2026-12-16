// Agua y víveres: autonomía en el tramo más largo sin dónde reponer, igual que con el combustible.
import {t} from './i18n.js';
import {fmt, fmtDec} from './util.js';

/**
 * Agua por persona y día si no pones la tuya: mínimo del Manual Esfera (beber 2,5-3 + aseo básico 2-6 + cocina 3-6 = 7,5-15 l).
 * Se toma el extremo bajo; se cambia en Vehículo.
 */
export const WATER_PP_DAY = 7.5;
export const WATER_SRC = {name: 'Manual Esfera 2018, tabla de necesidades básicas de agua para sobrevivir', url: 'https://spherestandards.org/handbook/', type: 'B'}; // i18n: no (título de la fuente, en el idioma de la edición citada)

/**
 * Necesidades en el tramo más largo sin lugar seguro de la ruta (los mismos puntos que para el combustible).
 * kmDay: km que se hacen al día de media en el escenario. Devuelve null si no hay tramo largo.
 */
export function supplyNeeds(R, V) {
  const g = R.fuelGap?.max;
  if (!g || !R.kmTotal) return null;
  const kmDay = R.kmTotal / Math.max(1, R.totalDays);
  const days = Math.max(1, Math.ceil(g.km / kmDay)) + 1; // +1 día de margen por avería, arena o espera
  const occ = +V.occupants || 1, pp = +V.waterPP || WATER_PP_DAY;
  const water = occ * pp * days, have = +V.water || null, food = +V.foodDays || null;
  return {from: g.from, to: g.to, km: g.km, kmDay, days, water, have, food, pp, occ,
    waterOk: have == null ? null : have >= water, foodOk: food == null ? null : food >= days};
}

/** Avisos para el panel (solo si has puesto tu depósito de agua o tus días de comida). */
export function supplyWarnings(N) {
  if (!N) return [];
  const w = [];
  if (N.waterOk === false) w.push(['bad', t('sup.water', {from: N.from, to: N.to, days: fmt(N.days), occ: fmt(N.occ), pp: fmtDec(N.pp), need: fmt(N.water), have: fmt(N.have)})]);
  if (N.foodOk === false) w.push(['warn', t('sup.food', {from: N.from, to: N.to, days: fmt(N.days), food: fmt(N.food)})]);
  return w;
}
