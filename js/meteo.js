// Previsión del tiempo en las próximas paradas: Open-Meteo, gratis y sin clave (licencia CC BY 4.0).
// Aquí solo la URL, la lectura de la respuesta y los avisos: la descarga está en online.js.

export const METEO_SRC = {name: 'Open-Meteo (CC BY 4.0)', url: 'https://open-meteo.com/'};
export const METEO_DAYS = 5;
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max';
/** Avisos: viento fuerte (km/h), lluvia (mm al día), calor y helada (°C). Pensados sobre todo para moto. */
export const METEO_LIMITS = {wind: 60, rain: 20, hot: 40, frost: 0};

/** Una sola petición para todas las paradas. */
export const meteoUrl = pts => `https://api.open-meteo.com/v1/forecast?latitude=${pts.map(p => (+p.lat).toFixed(3)).join(',')}` +
  `&longitude=${pts.map(p => (+p.lon).toFixed(3)).join(',')}&daily=${DAILY}&timezone=auto&forecast_days=${METEO_DAYS}`;

/** Respuesta de Open-Meteo (un objeto con una parada, una lista con varias) → [{name, days: [{d, max, min, rain, wind, code}]}]. */
export function parseMeteo(json, pts) {
  return [].concat(json).map((j, k) => ({name: pts[k].name, days: (j.daily?.time || []).map((d, i) => ({d,
    max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], rain: j.daily.precipitation_sum[i], wind: j.daily.wind_speed_10m_max[i], code: j.daily.weather_code[i]}))}));
}

/** Icono del código de tiempo de la OMO (WMO) que usa Open-Meteo. */
export const meteoIcon = c => c == null ? '' : c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌦️' : c <= 86 ? '🌨️' : '⛈️';

/** Lo que merece aviso en la previsión: viento, lluvia fuerte, calor o helada, con la parada y el día. */
export function meteoWarnings(points) {
  const L = METEO_LIMITS;
  return points.flatMap(p => p.days.flatMap(x => [
    x.wind >= L.wind && `viento de ${Math.round(x.wind)} km/h`, x.rain >= L.rain && `${Math.round(x.rain)} mm de lluvia`,
    x.max >= L.hot && `${Math.round(x.max)} °C`, x.min <= L.frost && `helada (${Math.round(x.min)} °C)`
  ].filter(Boolean).map(t => `${p.name}, ${x.d.slice(8)}/${x.d.slice(5, 7)}: ${t}`)));
}
