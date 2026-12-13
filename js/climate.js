// Clima y temporadas: avisos según las fechas en que estarás en cada sitio (normales climáticas, no previsión).
// Máximas y mínimas: tabla de la estación. Lluvia, viento, sol y punto de rocío: NASA POWER (s.power), modelo de
// cuadrícula de unos 50 km, fiabilidad media.
import {DB} from './model.js';
import {haversine, fmt} from './util.js';

/** Umbrales en °C de la media de máximas o mínimas del mes. */
export const HOT = 35, VERY_HOT = 40, COLD = 3;
/** Índice de calor (°C) del Servicio Meteorológico de EE. UU.: precaución extrema desde 32, peligro desde 39. */
export const MUGGY = 32, VERY_MUGGY = 39;
/** Lluvia: zona árida por debajo de ARID mm al año; mes lluvioso desde WET días de lluvia; en zona árida avisa desde ARID_DAYS. */
const ARID = 300, ARID_DAYS = 2, WET = 12;
/** Viento: media del mes en km/h o días al mes con viento fuerte (39 km/h, fuerza 6 de Beaufort) desde los que avisa. */
const WINDY = 20, WINDY_DAYS = 3;
/** Rendimiento real de una placa solar (calor, polvo, regulador): Wh al día por cada W de placa = horas de sol pico × PR. */
const PR = 0.75;
/** Distancia máxima (km) a la estación climática para usar sus datos. */
const MAX_STATION_KM = 450;
export const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Estación climática más cercana a un lugar, o null si está demasiado lejos. */
export function stationFor(p) {
  let best = null, d = Infinity;
  (DB.climate || []).forEach(s => { const x = haversine(p, s); if (x < d) { d = x; best = s; } });
  return d <= MAX_STATION_KM ? best : null;
}

/** Meses (0-11) que toca un intervalo de fechas. */
export function monthsBetween(from, to) {
  const out = new Set(), d = new Date(from);
  d.setDate(1);
  while (d <= to) { out.add(d.getMonth()); d.setMonth(d.getMonth() + 1); }
  if (!out.size) out.add(new Date(from).getMonth());
  return [...out];
}

/** Índice de calor (°C) con temperatura y punto de rocío en °C (fórmula de Rothfusz con los ajustes del NWS). */
export function heatIndex(t, td) {
  const rh = 100 * Math.exp(17.625 * td / (243.04 + td) - 17.625 * t / (243.04 + t));
  const T = t * 9 / 5 + 32;
  let hi = 0.5 * (T + 61 + (T - 68) * 1.2 + rh * 0.094);
  if ((hi + T) / 2 >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * rh - 0.22475541 * T * rh - 6.83783e-3 * T * T - 5.481717e-2 * rh * rh
      + 1.22874e-3 * T * T * rh + 8.5282e-4 * T * rh * rh - 1.99e-6 * T * T * rh * rh;
    if (rh < 13 && T <= 112) hi -= (13 - rh) / 4 * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    else if (rh > 85 && T <= 87) hi += (rh - 85) / 10 * (87 - T) / 5;
  }
  return Math.round((hi - 32) * 5 / 9 * 10) / 10;
}

/** Datos de NASA POWER del mes m de una estación, o null si no los tiene. t: máxima del mes; hi: su índice de calor. */
export function monthPower(s, m) {
  const p = s.power;
  if (!p) return null;
  return {rdays: p.rdays[m], prcp: p.prcp[m], wind: p.wind[m], wdays: p.wdays[m], sun: p.sun[m],
    wh100: Math.round(p.sun[m] * 100 * PR), t: s.tmax[m], hi: heatIndex(s.tmax[m], p.td[m])};
}

/** El mes de `months` que da el mayor valor de f (el peor caso de la estancia). */
const worst = (months, f) => months.reduce((a, m) => f(m) > f(a) ? m : a, months[0]);

/** Orden de viento: primero los días de viento fuerte, luego la media. */
const windScore = p => p.wdays * 10 + p.wind;

/** ¿Hay bochorno? El índice de calor llega a MUGGY y pesa más que la temperatura (con aire seco queda por debajo). */
export const muggy = (hi, tmax) => hi >= MUGGY && hi > tmax + 1;

/**
 * Clima de cada estancia: para cada país del calendario, las estaciones de sus lugares de ruta con el peor mes de
 * cada dato en las fechas en que estarás allí, y las temporadas que coinciden.
 * places: lugares de la ruta. Devuelve [{c, from, to, months, stations: [{s, tmax, tmin, mmax, mmin, rain, wind, sun, hi}], seasons}];
 * rain, wind, sun e hi son {m, ...monthPower} del mes más lluvioso, ventoso, nublado y bochornoso (null sin datos de NASA POWER).
 */
export function climateForStays(cal, places) {
  return cal.map(x => {
    const months = monthsBetween(x.from, x.to);
    const seen = new Map();
    places.filter(p => p.country === x.c).forEach(p => { const s = stationFor(p); if (s) seen.set(s.id, s); });
    const stations = [...seen.values()].map(s => {
      const mmax = worst(months, m => s.tmax[m]), mmin = worst(months, m => -s.tmin[m]);
      const at = f => { if (!s.power) return null; const m = worst(months, n => f(monthPower(s, n))); return {m, ...monthPower(s, m)}; };
      return {s, tmax: s.tmax[mmax], tmin: s.tmin[mmin], mmax, mmin,
        rain: at(p => p.rdays), wind: at(windScore), sun: at(p => -p.sun), hi: at(p => p.hi - (muggy(p.hi, p.t) ? 0 : 100))};
    });
    const inZone = se => se.countries.includes(x.c) && places.some(p => p.country === x.c && (!se.max_lat || p.lat <= se.max_lat));
    const seasons = (DB.seasons || []).filter(se => inZone(se) && months.some(m => se.months.includes(m + 1)));
    return {...x, months, stations, seasons};
  });
}

const n1 = v => fmt(v, 1);
/** «1 día», «3 días» (redondeado). */
export const days = n => `${fmt(n)} ${fmt(n) === '1' ? 'día' : 'días'}`;
const top = (list, f) => list.filter(f.ok).sort((a, b) => f.by(b) - f.by(a))[0];

/** Avisos [nivel, texto] a partir del clima de cada estancia. */
export function climateWarnings(stays, cname) {
  const out = [];
  stays.forEach(st => {
    const C = cname(st.c), S = st.stations;
    const hot = top(S, {ok: x => x.tmax >= HOT, by: x => x.tmax});
    if (hot) out.push([hot.tmax >= VERY_HOT ? 'bad' : 'warn', `${C}: calor ${hot.tmax >= VERY_HOT ? 'extremo' : 'fuerte'} en ${hot.s.name}, media de máximas ${n1(hot.tmax)} °C en ${MONTHS[hot.mmax]}. Conduce temprano, vigila la temperatura del motor y lleva agua de sobra.`]);
    const cold = top(S, {ok: x => x.tmin <= COLD, by: x => -x.tmin});
    if (cold) out.push(['warn', `${C}: noches frías en ${cold.s.name}, media de mínimas ${n1(cold.tmin)} °C en ${MONTHS[cold.mmin]}. Puede helar: las baterías de litio no deben cargarse por debajo de 0 °C; calefacción lista.`]);
    const hum = top(S, {ok: x => x.hi && muggy(x.hi.hi, x.hi.t), by: x => x.hi.hi});
    if (hum) out.push([hum.hi.hi >= VERY_MUGGY ? 'bad' : 'warn', `${C}: bochorno en ${hum.s.name} en ${MONTHS[hum.hi.m]}: con la humedad, ${n1(hum.hi.t)} °C se sienten como ${n1(hum.hi.hi)} °C (índice de calor, estimado). El sudor no refresca: descansa en las horas centrales, bebe aunque no tengas sed y ventila el habitáculo.`]);
    const arid = x => x.rain && x.s.power.prcp.reduce((a, b) => a + b, 0) < ARID;
    const flood = top(S, {ok: x => arid(x) && x.rain.rdays >= ARID_DAYS, by: x => x.rain.rdays});
    if (flood) out.push(['warn', `${C}: lluvias en zona seca cerca de ${flood.s.name}, ${days(flood.rain.rdays)} de lluvia en ${MONTHS[flood.rain.m]}. Son pocas pero de golpe: no duermas en cauces secos (oued), un vado puede cortarse en minutos y la pista quedar de barro.`]);
    const wet = top(S, {ok: x => x.rain && !arid(x) && x.rain.rdays >= WET, by: x => x.rain.rdays});
    if (wet) out.push(['warn', `${C}: mes lluvioso en ${wet.s.name}, ${days(wet.rain.rdays)} de lluvia y ${fmt(wet.rain.prcp)} mm en ${MONTHS[wet.rain.m]}. Las pistas de tierra se embarran: con un vehículo pesado, prefiere asfalto y mira el parte antes de salir.`]);
    const windy = top(S, {ok: x => x.wind && (x.wind.wind >= WINDY || x.wind.wdays >= WINDY_DAYS), by: x => windScore(x.wind)});
    if (windy) out.push(['warn', `${C}: viento en ${windy.s.name} en ${MONTHS[windy.wind.m]}, media de ${fmt(windy.wind.wind)} km/h y ${days(windy.wind.wdays)} de viento fuerte (39 km/h o más). En un vehículo alto el viento de lado empuja: baja la velocidad, cuenta con más gasóleo y, en el desierto, con arena en el aire.`]);
    st.seasons.forEach(se => out.push([se.level, `${C}: ${se.text}`]));
  });
  return out;
}
