// Clima y temporadas: avisos según las fechas en que estarás en cada sitio (normales climáticas, no previsión).
import {DB} from './model.js';
import {haversine} from './util.js';

/** Umbrales en °C de la media de máximas o mínimas del mes. */
export const HOT = 35, VERY_HOT = 40, COLD = 3;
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

/**
 * Clima de cada estancia: para cada país del calendario, las estaciones de sus lugares de ruta,
 * con la máxima y mínima media de los meses en que estarás allí, y las temporadas que coinciden.
 * places: lugares de la ruta. Devuelve [{c, from, to, months, stations: [{s, tmax, tmin, mmax, mmin}], seasons}].
 */
export function climateForStays(cal, places) {
  return cal.map(x => {
    const months = monthsBetween(x.from, x.to);
    const seen = new Map();
    places.filter(p => p.country === x.c).forEach(p => { const s = stationFor(p); if (s) seen.set(s.id, s); });
    const stations = [...seen.values()].map(s => {
      const mmax = months.reduce((a, m) => s.tmax[m] > s.tmax[a] ? m : a, months[0]);
      const mmin = months.reduce((a, m) => s.tmin[m] < s.tmin[a] ? m : a, months[0]);
      return {s, tmax: s.tmax[mmax], tmin: s.tmin[mmin], mmax, mmin};
    });
    const inZone = se => se.countries.includes(x.c) && places.some(p => p.country === x.c && (!se.max_lat || p.lat <= se.max_lat));
    const seasons = (DB.seasons || []).filter(se => inZone(se) && months.some(m => se.months.includes(m + 1)));
    return {...x, months, stations, seasons};
  });
}

/** Avisos [nivel, texto] a partir del clima de cada estancia. */
export function climateWarnings(stays, cname) {
  const out = [];
  stays.forEach(st => {
    const hot = st.stations.filter(x => x.tmax >= HOT).sort((a, b) => b.tmax - a.tmax)[0];
    if (hot) out.push([hot.tmax >= VERY_HOT ? 'bad' : 'warn', `${cname(st.c)}: calor ${hot.tmax >= VERY_HOT ? 'extremo' : 'fuerte'} en ${hot.s.name}, media de máximas ${String(hot.tmax).replace('.', ',')} °C en ${MONTHS[hot.mmax]}. Conduce temprano, vigila la temperatura del motor y lleva agua de sobra.`]);
    const cold = st.stations.filter(x => x.tmin <= COLD).sort((a, b) => a.tmin - b.tmin)[0];
    if (cold) out.push(['warn', `${cname(st.c)}: noches frías en ${cold.s.name}, media de mínimas ${String(cold.tmin).replace('.', ',')} °C en ${MONTHS[cold.mmin]}. Puede helar: las baterías de litio no deben cargarse por debajo de 0 °C; calefacción lista.`]);
    st.seasons.forEach(se => out.push([se.level, `${cname(st.c)}: ${se.text}`]));
  });
  return out;
}
