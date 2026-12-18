// Viaje en grupo (convoy): otros vehículos de la lista que van con el activo. La ruta tiene que valer para todos, así que
// los avisos salen con el más limitante: autonomía en el tramo más largo sin gasolinera, 4x4 en pistas y medidas en los
// sitios. Cada vehículo sigue con su presupuesto (el activo); el convoy no suma gastos. Sin DOM: se prueba con node --test.
import {S} from './model.js';
import {t} from './i18n.js';
import {fmt, sum} from './util.js';
import {hasEngine, isAwd, AWD_TERRAINS} from './vehicles.js';

/** Los otros vehículos del convoy (S.settings.convoy: sus id), sin el activo y sin los que ya no existen. */
export const convoyOthers = (st = S) => st.vehicles.filter(v => v.id !== st.vehicleId && st.settings.convoy?.includes(v.id));

/** Nombre de un vehículo para los avisos. */
const vname = v => v.name || t('u.unnamed');

/**
 * Medidas del más grande del convoy para ver si cabe en un sitio (siteLimits): la mayor altura, largo, anchura y MMA.
 * Sin convoy, el vehículo tal cual.
 */
export function envelope(V, others = convoyOthers()) {
  if (!others.length) return V;
  const max = k => Math.max(...[V, ...others].map(v => +v[k] || 0)) || V[k];
  // peso: de cada vehículo, el que seguro lleva (en marcha o, sin él, la MMA) y su MMA; del convoy, el mayor de cada uno
  const all = [V, ...others], run = Math.max(...all.map(v => +v.weight || +v.mma || 0)), mma = Math.max(...all.map(v => +v.mma || +v.weight || 0));
  return {...V, height: max('height'), length: max('length'), width: max('width'), mma: mma || V.mma, weight: run || V.weight};
}

/**
 * Cada vehículo del convoy en el tramo más largo sin gasolinera segura (fuelGap.max, calculado con el activo, V):
 * sus litros, a su consumo y carga frente a los del activo (mismos tipos de vía), y su capacidad útil.
 * Las bicis no cuentan. Devuelve [{v, liters, usable, ok, tight}] con el activo primero, o [] sin convoy o sin tramo.
 */
export function convoyFuel(V, fuelGap, others = convoyOthers()) {
  const g = fuelGap?.max, ref = (+V.cons || 0) * (+V.load || 1);
  if (!others.length || !g || !(ref > 0)) return [];
  return [V, ...others].filter(hasEngine).map(v => {
    const liters = g.liters * (+v.cons || 0) * (+v.load || 1) / ref, usable = sum(v.tanks || []) - (+v.reserve || 0);
    return {v, liters, usable, ok: liters <= usable, tight: liters > 0.8 * usable};
  });
}

/** Avisos del convoy: los otros que no llegan (o justos) en el tramo más largo y los que no son 4x4 en pista o arena. */
export function convoyWarnings(V, legs, fuelGap, others = convoyOthers()) {
  const w = [], g = fuelGap?.max;
  for (const x of convoyFuel(V, fuelGap, others).filter(x => x.v !== V && x.tight)) {
    const v = {veh: vname(x.v), from: g.from, to: g.to, km: fmt(g.km), l: fmt(x.liters), cap: fmt(x.usable)};
    w.push(x.ok ? ['warn', t('convoy.w.tight', v)] : ['bad', t('convoy.w.short', v)]);
  }
  const rough = legs.filter(r => AWD_TERRAINS.includes(r.l.terrain));
  if (rough.length) {
    const no = others.filter(v => hasEngine(v) && !isAwd(v));
    if (no.length) w.push(['bad', t('convoy.w.awd', {list: no.map(vname).join(', '), n: rough.length})]);
  }
  return w;
}
