// Todo lo que necesita conexión: divisas, km reales, búsqueda de lugares y cálculo de rutas.
import {S, place, loadDB, save, scn} from './model.js';
import {legKey} from './geo.js';
import {today, toast, sleep, thin} from './util.js';

const CURRENCIES = ['MAD', 'TND', 'DZD', 'EGP', 'MRU', 'LYD', 'USD'];
const FX_SOURCES = [
  {name: 'ExchangeRate-API (open.er-api.com)', url: 'https://open.er-api.com/v6/latest/EUR', pick: j => j.rates},
  {name: 'fawazahmed0 currency-api (jsDelivr)', url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
    pick: j => Object.fromEntries(Object.entries(j.eur).map(([k, v]) => [k.toUpperCase(), v]))}
];
const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const ORS = 'https://api.openrouteservice.org/v2/directions/driving-hgv/geojson';
const NOMINATIM = 'https://nominatim.openstreetmap.org/';
const POLITE_DELAY = 1100; // los servicios públicos piden como máximo una petición por segundo

/** Actualiza los tipos de cambio y guarda el histórico. Devuelve cuántas divisas se actualizaron. */
export async function updateFx() {
  for (const src of FX_SOURCES) {
    try {
      const r = await fetch(src.url, {cache: 'no-store'}); if (!r.ok) continue;
      const rates = src.pick(await r.json()); let n = 0;
      CURRENCIES.forEach(c => {
        if (!rates[c]) return;
        const old = S.live.fx[c];
        if (old && Math.abs(old.rate - rates[c]) / old.rate > 1e-4) S.live.fxHistory.push({cur: c, date: today(), from: old.rate, to: rates[c]});
        S.live.fx[c] = {rate: rates[c], date: today(), src: src.name, url: src.url}; n++;
      });
      S.live.fxHistory = S.live.fxHistory.slice(-500);
      return n;
    } catch { /* probar la siguiente fuente */ }
  }
  return 0;
}

/** Ruta por carretera entre dos puntos: OpenRouteService camión si hay clave y se pide, si no OSRM coche. */
export async function routePair(a, b, engine = 'osrm') {
  const V = S.vehicle;
  if (engine === 'ors' && S.settings.orsKey) {
    const body = {coordinates: [[a.lon, a.lat], [b.lon, b.lat]], options: {vehicle_type: 'hgv', profile_params: {restrictions: {
      height: +V.height || 3.5, width: +V.width || 2.5, length: +V.length || 7.5, weight: (+V.mma || 12000) / 1000}}}};
    const r = await fetch(ORS, {method: 'POST', headers: {'Authorization': S.settings.orsKey, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    if (!r.ok) throw new Error('OpenRouteService ' + r.status);
    const f = (await r.json()).features[0];
    return {km: Math.round(f.properties.summary.distance / 1000), hours: +(f.properties.summary.duration / 3600).toFixed(1), geom: thin(f.geometry.coordinates), engine: 'ORS camión'};
  }
  const r = await fetch(`${OSRM}${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`);
  if (!r.ok) throw new Error('OSRM ' + r.status);
  const route = (await r.json()).routes?.[0];
  if (!route) throw new Error('Sin ruta por carretera');
  return {km: Math.round(route.distance / 1000), hours: +(route.duration / 3600).toFixed(1), geom: thin(route.geometry.coordinates), engine: 'OSRM coche'};
}

/** Calcula los km reales de los tramos del escenario que aún no los tienen. */
export async function updateLegs(sc, onProgress) {
  const todo = sc.legs.filter(l => l.terrain !== 'ferry' && !S.live.osrm[legKey(l)]);
  let n = 0;
  for (const l of todo) {
    const A = place(l.a), B = place(l.b); if (!A || !B) continue;
    try { S.live.osrm[legKey(l)] = {...await routePair(A, B), date: today()}; n++; onProgress?.(n, todo.length); } catch { /* tramo sin ruta (p. ej. pista) */ }
    await sleep(POLITE_DELAY);
  }
  return n;
}

/** Actualización completa al abrir la app con conexión. */
export async function updateAll(manual, done) {
  if (!navigator.onLine) { if (manual) toast('Sin conexión: se usan los datos guardados.'); return; }
  toast('Actualizando datos…');
  await loadDB(true);
  const nf = await updateFx();
  const sc = scn();
  const nl = sc ? await updateLegs(sc, (i, t) => toast(`Kilómetros por carretera: ${i} de ${t}`)) : 0;
  S.live.lastUpdate = new Date().toISOString();
  await save();
  toast(`Actualizado: ${nf} divisas, ${nl} tramos con km reales.`);
  done?.();
}

export async function searchPlaces(q) {
  const r = await fetch(`${NOMINATIM}search?format=jsonv2&addressdetails=1&limit=8&accept-language=es&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('Nominatim ' + r.status);
  return (await r.json()).map(x => ({name: x.display_name, short: x.name || x.display_name.split(',')[0], lat: +x.lat, lon: +x.lon, country: (x.address?.country_code || '').toUpperCase()}));
}
export async function reverseGeocode(lat, lon) {
  const r = await fetch(`${NOMINATIM}reverse?format=jsonv2&zoom=10&accept-language=es&lat=${lat}&lon=${lon}`);
  const j = await r.json(); const a = j.address || {};
  return {cc: (a.country_code || '').toUpperCase(), name: j.name || a.town || a.city || a.village || a.county || ''};
}
