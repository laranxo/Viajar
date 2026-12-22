// Cálculos del modo conducción (Mapa › Navegar), sin DOM: dónde estás, llegar con luz, hora de dar la vuelta, el
// rumbo del GPS y lo que se dice por voz. La pantalla está en js/driveui.js; el GPS y la pantalla encendida, en
// js/drive.js. Se prueba con node --test (tests/drive.test.js y tests/vozruta.test.js).
import {t} from './i18n.js';
import {S} from './model.js';
import {cname} from './countries.js';
import {imperial} from './units.js';
import {walkHours} from './paths.js';
import {kmBefore} from './trip.js';
import {sunAt, pointAtKm} from './stages.js';
import {isFoot} from './vehicles.js';
import {distText} from './groupalerts.js';

/** Una lectura del GPS vale para «dónde estás» durante estos minutos. */
export const FIX_MIN = 2;
/** Si la lectura del GPS F es reciente (de los últimos FIX_MIN minutos). */
export const isFresh = (F, now = Date.now()) => !!F && now - F.at < FIX_MIN * 6e4;

/** Dónde estás: la lectura del GPS F si es reciente; si no, el punto del tramo según el cuentakilómetros. Con el país. */
export function placeNow(L, kmIn, F, now = Date.now()) {
  const cc = kmIn > (L.km || 0) / 2 ? L.B.country : L.A.country;
  if (isFresh(F, now)) return {lat: F.lat, lon: F.lon, country: cc, gps: true};
  const p = L.l.terrain === 'ferry' ? null : pointAtKm(L.l, kmIn, L.km);
  return {...(p || L.A), country: cc, gps: false};
}

/**
 * Llegar con luz: hora estimada de llegada a la siguiente parada con tu velocidad media, puesta de sol donde estás
 * y la última parada a la que llegas antes de que oscurezca. Sin DOM: se prueba con node --test.
 * Devuelve {eta, set, rise, night, polar, dark, reach: {name, km} | null} (instantes en ms).
 */
export function lightPlan(legs, i, kmIn, toNext, speed, at, now = Date.now()) {
  // el día solar de donde estás (no el de UTC: en América o Asia la fecha UTC ya puede ser otra)
  const day = ms => new Date(ms + at.lon * 240e3), sun = sunAt(day(now), at.lat, at.lon);
  if (sun.polar) return {polar: true};
  const v = +speed > 0 ? +speed : null, ferry = legs[i]?.l.terrain === 'ferry';
  const eta = v && !ferry ? now + toNext / v * 36e5 : null;
  // ya de noche: cuándo amanece (hoy si aún no ha salido el sol; si no, mañana)
  const night = now >= sun.set || now < sun.rise;
  const rise = now < sun.rise ? sun.rise : sunAt(day(now + 864e5), at.lat, at.lon).rise;
  // con la luz que queda, la parada más lejana de las siguientes a la que llegas
  let reach = null;
  if (v && !night) {
    const can = (sun.set - now) / 36e5 * v, base = kmBefore(legs, i) + kmIn;
    for (let k = i; k < legs.length; k++) {
      if (legs[k].l.terrain === 'ferry') break; // el ferri tiene su hora: ahí se para la cuenta
      const km = kmBefore(legs, k + 1) - base;
      if (km > can) break;
      reach = {name: legs[k].B.name, km};
    }
  }
  return {eta, set: sun.set, rise, night, dark: eta != null && !night && eta > sun.set, reach};
}

/**
 * Hora límite para dar la vuelta y llegar con luz a donde saliste (kmDone: km hechos en el tramo; se vuelve por el
 * mismo camino, a pie con la regla de Naismith y si no a tu velocidad media). Lo que sigas andando hasta esa hora
 * también hay que deshacerlo: con h horas de vuelta desde aquí, la hora es now + (puesta − now − h) / 2.
 */
export function backBy(set, kmDone, V, now = Date.now()) {
  const h = isFoot(V) ? walkHours(kmDone) : +V?.speed > 0 ? kmDone / V.speed : 0;
  return now + (set - now - h * 36e5) / 2;
}

/** El rumbo de una lectura, solo si te mueves (parado, el GPS da rumbos al azar); si no, null. */
export const heading = f => f.heading != null && f.speed > 3 ? f.heading : null;

/** Km a los que Navegar lo dice por voz: llegar a la parada, la última gasolinera antes de la reserva y la frontera. */
export const CUE_KM = {stop: 2, fuel: 25, border: 15};
/**
 * Lo que Navegar dice por voz al pintarse (al entrar, con «Llegué» o al cambiar los litros), si está puesta: [{item, key, text}]
 * (item: el dato de Navegar del que sale; si no se ve, no se dice).
 * Llegar a la parada, la última gasolinera antes de la reserva (o que no hay ninguna), la frontera y no llegar con luz.
 * Cada clave se dice una vez por salida a Navegar. C: el contexto de En ruta (ver ITEMS). Sin DOM: se prueba con node --test.
 */
export function routeCues(C, now = Date.now()) {
  const out = [], T = C.T, B = T.nextBorder, name = C.L.B.name;
  if (C.L.l.terrain !== 'ferry' && C.toNext <= CUE_KM.stop) out.push({item: 'next', key: `stop:${C.i}`, text: t('vc.stop', {name, d: distText(C.toNext, imperial(S.settings))})});
  if (C.engine && T.fuelLast && T.toLast <= CUE_KM.fuel) out.push({item: 'fuel', key: `fuel:${Math.round(T.fuelLast.km)}`, text: t('vc.fuel', {name: T.fuelLast.name || t('u.unnamed'), d: distText(T.toLast, imperial(S.settings))})});
  if (C.engine && !T.fuelLast) out.push({item: 'fuel', key: `fuel:none:${C.i}`, text: t('vc.fuel.none')});
  if (B) {
    const km = B.i === C.i ? C.toNext : Math.max(0, kmBefore(C.R.legs, B.i) - T.km);
    if (km <= CUE_KM.border) out.push({item: 'border', key: `border:${B.i}`, text: t('vc.border', {c: cname(B.to), d: distText(km, imperial(S.settings))})});
  }
  if (lightPlan(C.R.legs, C.i, C.kmIn, C.toNext, S.vehicle.speed, C.at, now).dark) out.push({item: 'light', key: `dark:${C.i}`, text: t('vc.dark', {name})});
  return out;
}
