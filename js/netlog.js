// Comprobador de conexiones: registro del último acierto y del último fallo de cada servicio en línea.
// No importa model.js (lo usa model.js): recibe el objeto donde guardar (S.live).

export const SERVICES = {
  db: 'Base de datos de la app', fx: 'Divisas', fxday: 'Cambio del día de los gastos', km: 'Km reales por carretera',
  fuel: 'Gasolineras de OpenStreetMap', shops: 'Talleres de OpenStreetMap', sites: 'Sitios útiles de OpenStreetMap', meteo: 'Tiempo en ruta (Open-Meteo)', relief: 'Alturas del relieve (Copernicus DEM vía Open-Meteo)', reliefAlt: 'Alturas de respaldo (OpenTopoData)', dust: 'Polvo sahariano (Copernicus CAMS vía Open-Meteo)', search: 'Buscador de lugares', tiles: 'Mapa callejero', maps: 'Mapa propio sin conexión', shade: 'Relieve sin conexión (sombreado)'
};

/** Anota el resultado de un intento: ok = true/false; detail = motivo del fallo. */
export function logNet(live, key, ok, detail = '') {
  live.net ??= {};
  const o = (live.net[key] ??= {}), now = new Date().toISOString();
  if (ok) Object.assign(o, {ok: true, okAt: now}); else Object.assign(o, {ok: false, failAt: now, err: String(detail).slice(0, 120)});
}

/** fetch que anota el resultado en el comprobador. Devuelve la respuesta (o lanza el error, como fetch). */
export async function tracked(live, key, url, opts) {
  try {
    const r = await fetch(url, opts);
    logNet(live, key, r.ok, r.ok ? '' : `HTTP ${r.status} en ${new URL(url, location.href).host}`);
    return r;
  } catch (e) {
    logNet(live, key, false, `${e.message || 'sin respuesta'} (${new URL(url, location.href).host})`);
    throw e;
  }
}
