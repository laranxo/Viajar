// Clima y temporadas: avisos según las fechas en que estarás en cada sitio (normales climáticas, no previsión).
// Máximas y mínimas: tabla de la estación. Lluvia, viento, sol y punto de rocío: NASA POWER (s.power), modelo de
// cuadrícula de unos 50 km, fiabilidad media.
import {DB} from './model.js';
import {haversine, fmt, month, days} from './util.js';
import {t, labels} from './i18n.js';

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

/** Zona árida (menos de ARID mm al año): ahí pocos días de lluvia bastan para que un cauce baje de golpe. */
const arid = s => !!s.power && s.power.prcp.reduce((a, b) => a + b, 0) < ARID;
/** Mes de viento: media alta o varios días de viento fuerte. */
const isWindy = p => p.wind >= WINDY || p.wdays >= WINDY_DAYS;

/** Icono de cada riesgo del clima, el mismo en etapas, mejor época y leyendas. */
export const RISK_ICON = {hot: '🔥', cold: '❄', muggy: '🥵', rain: '☔', flood: '☔', wind: '💨'};
/** Nombre de cada riesgo en el idioma de la app. */
export const RISK_NAME = labels('clima.risk', Object.keys(RISK_ICON)); // i18n: claves clima.risk.*

/**
 * Riesgos del mes m en la estación s, con los mismos umbrales que los avisos: [[clave, nivel]], nivel 2 grave y 1 a revisar.
 * Claves: hot (calor), cold (noches frías), muggy (bochorno), flood (lluvia en zona seca), rain (mes lluvioso), wind.
 */
export function monthRisks(s, m) {
  const out = [];
  if (s.tmax[m] >= HOT) out.push(['hot', s.tmax[m] >= VERY_HOT ? 2 : 1]);
  if (s.tmin[m] <= COLD) out.push(['cold', 1]);
  const p = monthPower(s, m);
  if (p) {
    if (muggy(p.hi, p.t)) out.push(['muggy', p.hi >= VERY_MUGGY ? 2 : 1]);
    if (arid(s) ? p.rdays >= ARID_DAYS : p.rdays >= WET) out.push([arid(s) ? 'flood' : 'rain', 1]);
    if (isWindy(p)) out.push(['wind', 1]);
  }
  return out;
}

/** Nivel de un mes: 2 si hay algún riesgo grave, 1 si hay alguno a revisar, 0 si ninguno. */
export const riskLevel = risks => risks.reduce((a, [, l]) => Math.max(a, l), 0);

/** Clima normal de un punto en una fecha: estación más cercana, máxima y mínima del mes y sus riesgos (null sin estación). */
export function dayClimate(at, date) {
  const s = at && stationFor(at);
  if (!s) return null;
  const m = new Date(date).getUTCMonth();
  return {s, m, tmax: s.tmax[m], tmin: s.tmin[m], risks: monthRisks(s, m)};
}

/**
 * El mejor mes para salir: para cada mes, el calendario de países movido a esa fecha de salida (el próximo día 1 de
 * ese mes desde «from», normalmente hoy), con sus avisos de clima y temporadas. cal y places como en climateForStays.
 * Devuelve [{m, start: 'AAAA-MM-DD', bad, warn}] de enero a diciembre.
 */
export function departureMonths(cal, places, from, cname) {
  const base = cal[0]?.from;
  if (!base) return [];
  const f = new Date(from + 'T00:00:00Z');
  return Array.from({length: 12}, (_, m) => {
    let d = new Date(Date.UTC(f.getUTCFullYear(), m, 1, 12));
    if (d < f) d = new Date(Date.UTC(f.getUTCFullYear() + 1, m, 1, 12));
    const shift = d - base, moved = cal.map(x => ({...x, from: new Date(+x.from + shift), to: new Date(+x.to + shift)}));
    const w = climateWarnings(climateForStays(moved, places), cname);
    return {m, start: d.toISOString().slice(0, 10), bad: w.filter(x => x[0] === 'bad').length, warn: w.filter(x => x[0] !== 'bad').length};
  });
}

/** Lo malo de salir en un mes (departureMonths): un aviso rojo pesa como diez naranjas. El más bajo, el mejor mes. */
export const monthScore = x => x.bad * 10 + x.warn;

const n1 = v => fmt(v, 1);
const top = (list, f) => list.filter(f.ok).sort((a, b) => f.by(b) - f.by(a))[0];

/** Avisos [nivel, texto] a partir del clima de cada estancia. */
export function climateWarnings(stays, cname) {
  const out = [];
  stays.forEach(st => {
    const C = cname(st.c), S = st.stations;
    const hot = top(S, {ok: x => x.tmax >= HOT, by: x => x.tmax});
    if (hot) out.push(hot.tmax >= VERY_HOT ? ['bad', t('clima.veryHot', {pais: C, lugar: hot.s.name, t: n1(hot.tmax), mes: month(hot.mmax)})]
      : ['warn', t('clima.hot', {pais: C, lugar: hot.s.name, t: n1(hot.tmax), mes: month(hot.mmax)})]);
    const cold = top(S, {ok: x => x.tmin <= COLD, by: x => -x.tmin});
    if (cold) out.push(['warn', t('clima.cold', {pais: C, lugar: cold.s.name, t: n1(cold.tmin), mes: month(cold.mmin)})]);
    const hum = top(S, {ok: x => x.hi && muggy(x.hi.hi, x.hi.t), by: x => x.hi.hi});
    if (hum) out.push([hum.hi.hi >= VERY_MUGGY ? 'bad' : 'warn', t('clima.muggy', {pais: C, lugar: hum.s.name, mes: month(hum.hi.m), t: n1(hum.hi.t), hi: n1(hum.hi.hi)})]);
    const flood = top(S, {ok: x => x.rain && arid(x.s) && x.rain.rdays >= ARID_DAYS, by: x => x.rain.rdays});
    if (flood) out.push(['warn', t('clima.flood', {pais: C, lugar: flood.s.name, dias: days(flood.rain.rdays), mes: month(flood.rain.m)})]);
    const wet = top(S, {ok: x => x.rain && !arid(x.s) && x.rain.rdays >= WET, by: x => x.rain.rdays});
    if (wet) out.push(['warn', t('clima.wet', {pais: C, lugar: wet.s.name, dias: days(wet.rain.rdays), mm: fmt(wet.rain.prcp), mes: month(wet.rain.m)})]);
    const windy = top(S, {ok: x => x.wind && isWindy(x.wind), by: x => windScore(x.wind)});
    if (windy) out.push(['warn', t('clima.windy', {pais: C, lugar: windy.s.name, mes: month(windy.wind.m), kmh: fmt(windy.wind.wind), dias: days(windy.wind.wdays)})]);
    st.seasons.forEach(se => out.push([se.level, `${C}: ${se.text}`]));
  });
  return out;
}
