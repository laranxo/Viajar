// Tiempo en ruta con Open-Meteo, gratis y sin clave (licencia CC BY 4.0): previsión de 5 días en las próximas paradas
// y viento, rachas, tormentas y polvo de las próximas horas donde estás y por delante.
// Aquí solo las URL, la lectura de las respuestas y los avisos: la descarga está en online.js.
import {t} from './i18n.js';

export const METEO_SRC = {name: 'Open-Meteo (CC BY 4.0)', short: 'Open-Meteo', url: 'https://open-meteo.com/'}; // i18n: no (nombre propio de la fuente)
/** El polvo sahariano lo da Open-Meteo con la previsión de Copernicus CAMS (hay que citar a los dos). */
export const DUST_SRC = {name: 'Copernicus CAMS (Open-Meteo)', url: 'https://open-meteo.com/en/docs/air-quality-api'}; // i18n: no (nombre propio)
export const METEO_DAYS = 5;
/** Horas por delante del aviso de viento y tormentas, y antigüedad (h) a partir de la cual se renueva solo al abrir En ruta. */
export const WIND_HOURS = 12;
export const WIND_STALE = 1;
/** Km por delante de la posición donde se mira el viento (0 = aquí). */
export const WIND_STEPS = [0, 50, 100, 150];
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max';
const NOW = 'wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code';
const FORECAST = 'https://api.open-meteo.com/v1/forecast', AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
/** Avisos de la previsión de 5 días: lluvia (mm al día), calor y helada (°C). El viento usa gustLimits(). */
export const METEO_LIMITS = {rain: 20, hot: 40, frost: 0};
/**
 * Rachas (km/h) de aviso y de peligro. Normal: los umbrales amarillo y naranja de racha más comunes de AEMET Meteoalerta.
 * Expuesto (más de 2,5 m de alto, moto o caravana) con el viento de costado: 20 km/h menos (estimado).
 */
export const GUST_LIMITS = {normal: [70, 90], expuesto: [50, 70]};
export const GUST_SRC = {name: 'AEMET Meteoalerta', url: 'https://www.aemet.es/documentos/es/eltiempo/prediccion/avisos/plan_meteoalerta/METEOALERTA_ANX1_Umbrales_y_niveles_de_aviso.pdf'}; // i18n: no (nombre propio)
/** Polvo cerca del suelo (µg/m³): calima que quita visibilidad y tormenta de polvo (estimado). CAPE (J/kg) con ambiente de tormenta. */
export const DUST_LIMITS = [150, 500];
export const CAPE_STORM = 1000;

/** Vehículos a los que el viento les afecta más: altos, motos, bicis, a pie y coche con caravana. */
export const exposed = V => ['moto', 'bici', 'pie', 'caravana'].includes(V?.type) || +V?.height > 2.5;
/** Rachas de aviso y peligro para el vehículo: con viento de costado (o rumbo desconocido) los expuestos tienen umbrales más bajos. */
export const gustLimits = (V, side = true) => GUST_LIMITS[exposed(V) && side ? 'expuesto' : 'normal'];

const coords = pts => `latitude=${pts.map(p => (+p.lat).toFixed(3)).join(',')}&longitude=${pts.map(p => (+p.lon).toFixed(3)).join(',')}`;
/** Una sola petición para todas las paradas (o puntos). */
export const meteoUrl = pts => `${FORECAST}?${coords(pts)}&daily=${DAILY}&timezone=auto&forecast_days=${METEO_DAYS}`;
/** Viento ahora y hora a hora en las próximas horas (rachas, dirección, código de tiempo y CAPE). */
export const windUrl = pts => `${FORECAST}?${coords(pts)}&current=${NOW}&hourly=${NOW},cape&forecast_hours=${WIND_HOURS}&timezone=auto`;
/** Polvo hora a hora: las próximas horas (days = 0) o varios días (para la tabla de las paradas). */
export const dustUrl = (pts, days = 0) => `${AIR}?${coords(pts)}&hourly=dust&${days ? `forecast_days=${days}` : `forecast_hours=${WIND_HOURS}`}&timezone=auto`;

const list = json => [].concat(json ?? []);
/** Polvo por hora de cada punto: {«AAAA-MM-DDTHH:MM»: µg/m³}. Sin respuesta, vacío. */
const dustByHour = json => list(json).map(j => Object.fromEntries((j?.hourly?.time || []).map((t, i) => [t, j.hourly.dust?.[i]])));
const dayMax = (byHour = {}, d) => { const v = Object.entries(byHour).filter(([t, x]) => t.startsWith(d) && x != null).map(([, x]) => x); return v.length ? Math.max(...v) : null; };

/** Respuesta de Open-Meteo (un objeto con una parada, una lista con varias) → [{name, days: [{d, max, min, rain, wind, gust, code, dust}]}]. */
export function parseMeteo(json, pts, dust) {
  const D = dustByHour(dust);
  return list(json).map((j, k) => ({name: pts[k].name, days: (j.daily?.time || []).map((d, i) => {
    const y = j.daily;
    return {d, max: y.temperature_2m_max[i], min: y.temperature_2m_min[i], rain: y.precipitation_sum[i], wind: y.wind_speed_10m_max[i],
      gust: y.wind_gusts_10m_max?.[i] ?? null, code: y.weather_code[i], dust: dayMax(D[k], d)};
  })}));
}

/** Viento ahora y por horas en cada punto ({lat, lon, km, bearing, to}) con el polvo de su hora (si llegó). */
export function parseWind(json, pts, dust) {
  const D = dustByHour(dust);
  return list(json).map((j, k) => {
    const h = j.hourly || {}, c = j.current;
    return {...pts[k], now: c && {t: c.time, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, dir: c.wind_direction_10m, code: c.weather_code},
      hours: (h.time || []).map((t, i) => ({t, wind: h.wind_speed_10m[i], gust: h.wind_gusts_10m[i], dir: h.wind_direction_10m[i],
        code: h.weather_code[i], cape: h.cape?.[i] ?? null, dust: D[k]?.[t] ?? null}))};
  });
}

/** Icono del código de tiempo de la OMO (WMO) que usa Open-Meteo. */
export const meteoIcon = c => c == null ? '' : c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️';
/** Tormenta según el código de la OMO: 95 y 97 tormenta ('storm'), 96 y 99 con granizo ('hail'). */
const storm = c => c >= 95 ? (c === 96 || c === 99 ? 'hail' : 'storm') : '';

const COMPASS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
/** Punto cardinal de donde viene el viento, en palabras. */
export const compass = d => d == null ? '' : t(`wx.dir.${COMPASS[Math.round(((d % 360) + 360) % 360 / 45) % 8]}`);
/** Cómo te da el viento (dir = de donde viene) yendo con rumbo bearing: 'head' (de cara), 'tail' (de cola) o 'side'
 *  (de costado). Sin rumbo, ''. */
export function windSide(dir, bearing) {
  if (dir == null || bearing == null) return '';
  const a = Math.abs(((dir - bearing) % 360 + 540) % 360 - 180);
  return a < 45 ? 'head' : a > 135 ? 'tail' : 'side';
}
/** windSide() en palabras: «de cara», «de cola», «de costado». */
export const sideName = s => s ? t(`wx.side.${s}`) : '';

/** Riesgos de una hora en un punto: [{lvl: 1 aviso | 2 peligro, kind, text}], según el vehículo. */
export function hourRisks(x, bearing, V) {
  const side = windSide(x.dir, bearing), [warn, bad] = gustLimits(V, side !== 'head' && side !== 'tail'), out = [];
  if (x.gust >= warn) out.push({lvl: x.gust >= bad ? 2 : 1, kind: 'viento', text: side ? t('wx.gustSide', {n: Math.round(x.gust), side: sideName(side)}) : t('wx.gust', {n: Math.round(x.gust)})});
  const s = storm(x.code);
  if (s) out.push({lvl: s === 'hail' ? 2 : 1, kind: 'tormenta', text: t(`wx.${s}`)});
  else if (x.cape >= CAPE_STORM) out.push({lvl: 1, kind: 'tormenta', text: t('wx.stormy')});
  if (x.dust >= DUST_LIMITS[0]) out.push({lvl: x.dust >= DUST_LIMITS[1] ? 2 : 1, kind: 'polvo', text: x.dust >= DUST_LIMITS[1] ? t('wx.dustStorm') : t('wx.haze')});
  return out;
}

const hourOf = at => at ? at.slice(11, 13) : '';
/**
 * Resumen para la franja de En ruta: el nivel peor (0 tranquilo, 1 aviso, 2 peligro) y, por cada clase de riesgo,
 * el primer momento y sitio en que aparece en las próximas horas (lo más grave si coinciden). V = vehículo.
 */
export function windSummary(points, V) {
  const first = {};
  points.forEach(p => p.hours.forEach(x => hourRisks(x, p.bearing, V).forEach(r => {
    const f = first[r.kind];
    if (!f || r.lvl > f.lvl || (r.lvl === f.lvl && x.t < f.t)) first[r.kind] = {...r, t: x.t, where: p.km ? t('wx.ahead', {km: p.km, to: p.to}) : t('wx.here')};
  })));
  const items = Object.values(first).sort((a, b) => b.lvl - a.lvl || a.t.localeCompare(b.t));
  return {lvl: Math.max(0, ...items.map(r => r.lvl)), items: items.map(r => ({...r, text: t('wx.at', {what: r.text, where: r.where, h: hourOf(r.t)})}))};
}

/** Lo que merece aviso en la previsión de 5 días: viento, tormenta, polvo, lluvia fuerte, calor o helada, con la parada y el día. */
export function meteoWarnings(points, V) {
  const L = METEO_LIMITS;
  return points.flatMap(p => p.days.flatMap(x => [
    ...hourRisks({gust: x.gust ?? x.wind, code: x.code, dust: x.dust}, null, V).map(r => r.text),
    x.rain >= L.rain && t('wx.rain', {n: Math.round(x.rain)}), x.max >= L.hot && `${Math.round(x.max)} °C`, x.min <= L.frost && t('wx.frost', {n: Math.round(x.min)})
  ].filter(Boolean).map(w => `${p.name}, ${x.d.slice(8)}/${x.d.slice(5, 7)}: ${w}`)));
}

/** Dónde mirar los avisos oficiales del país (los servicios meteorológicos no dejan copiarlos en la app; se enlazan). */
const OFFICIAL = {
  ES: ['AEMET', 'https://www.aemet.es/es/eltiempo/prediccion/avisos'], PT: ['IPMA', 'https://www.ipma.pt/pt/otempo/prev-sam/'],
  FR: ['Météo-France', 'https://vigilance.meteofrance.fr/'], MA: ['Maroc Météo (DGM)', 'https://www.marocmeteo.ma/'], // i18n: no (nombres propios)
  TR: ['MGM', 'https://www.mgm.gov.tr/meteouyari/turkiye.aspx'], US: ['NWS', 'https://www.weather.gov/'],
  GB: ['Met Office', 'https://www.metoffice.gov.uk/weather/warnings-and-advice/uk-warnings'], // i18n: no (nombre propio)
  CA: ['Environment Canada', 'https://weather.gc.ca/'], MX: ['SMN (Conagua)', 'https://smn.conagua.gob.mx/'] // i18n: no (nombres propios)
};
/** [nombre, url] de los avisos oficiales de un país: su servicio, Meteoalarm en Europa o el centro de la OMM en el resto. */
export const officialWarnings = (cc, region) => OFFICIAL[cc] || (['europa', 'ue', 'resto_europa', 'este', 'balcanes'].includes(region)
  ? ['Meteoalarm', 'https://www.meteoalarm.org/'] : [t('wx.wmo'), 'https://severeweather.wmo.int/']); // i18n: no (nombre propio)
