// Tiempo, viento, polvo y avisos oficiales (Open-Meteo, NWS, Environment Canada, NIFC y EFFIS) y cambios en las fichas de seguridad.
import {S} from './model.js';
import {logNet} from './netlog.js';
import {meteoUrl, parseMeteo, windUrl, dustUrl, parseWind, METEO_DAYS} from './meteo.js';
import {ALERT_SRC, inNorthAmerica, nwsPoint, nwsUrl, ecccUrl, firesUrl, parseNws, parseEccc, parseFires, parseEffis, mergeAlerts} from './alerts.js';
import {net} from './net.js';
import {SEC_SRC, cleanSecurity} from './safety.js';

/** Pide a la vez el tiempo y el polvo; el polvo es un extra: si falla, el tiempo vale igual. null si el tiempo no llegó. */
async function weather(pts, url, dust, parse) {
  if (!pts.length) return null;
  try {
    const [r, d] = await Promise.all([net('meteo', url), net('dust', dust).then(x => x.ok ? x.json() : null).catch(() => null)]);
    return r.ok ? parse(await r.json(), pts, await d) : null;
  } catch { return null; }
}

/** Previsión de 5 días de Open-Meteo para las paradas ({name, lat, lon}); se guarda para verla sin conexión. Devuelve true si llegó. */
export async function updateMeteo(pts) {
  const points = await weather(pts, meteoUrl(pts), dustUrl(pts, METEO_DAYS), parseMeteo);
  if (points) S.live.meteo = {at: new Date().toISOString(), points};
  return !!points;
}

/** Viento, tormentas y polvo de las próximas horas en los puntos de routeAhead(); se guarda con la hora y si salió del GPS. */
export async function updateWind(pts, gps = false) {
  const points = await weather(pts, windUrl(pts), dustUrl(pts), parseWind);
  if (points) S.live.wind = {at: new Date().toISOString(), gps, points};
  return !!points;
}

const jsonOf = r => r.ok ? r.json() : null;
/**
 * Avisos oficiales (NWS en EE. UU., Environment Canada) en los puntos del viento y incendios del NIFC cerca de la ruta
 * (firePts, más densos y más lejos). Solo los puntos de Norteamérica; fuera, no se pide nada y se borra lo guardado.
 * Cada fuente va por su lado: si una falla, las otras valen. Devuelve true si llegó al menos una.
 */
export async function updateAlerts(pts, firePts = pts) {
  const na = pts.filter(inNorthAmerica), nf = firePts.filter(inNorthAmerica), eu = firePts.filter(p => !inNorthAmerica(p));
  if (!firePts.length && !na.length) { delete S.live.alerts; return false; }
  const get = (key, url) => net(key, url, {headers: {Accept: 'application/geo+json, application/json'}}).then(jsonOf).catch(() => null); // i18n: no (cabecera)
  const [nws, eccc, fires, effis] = await Promise.all([
    Promise.all(na.filter(nwsPoint).map(p => get('alerts', nwsUrl(p)).then(j => j && parseNws(j, p)))),
    na.length ? get('alertsCa', ecccUrl(na)).then(j => j && parseEccc(j, na)) : null,
    nf.length ? get('fires', firesUrl(nf)).then(j => j && !j.error ? parseFires(j, nf) : null) : null,
    eu.length ? get('firesEu', ALERT_SRC.effis.api).then(j => j && parseEffis(j, eu)) : null
  ]);
  const okNws = nws.some(Boolean);
  // un punto del sur de Canadá o del mar contesta con error en el NWS: si otro punto respondió, el servicio funciona
  if (okNws) logNet(S.live, 'alerts', true);
  if (!okNws && !eccc && !fires && !effis) return false;
  // src: las fuentes que se consultaron, para citarlas (fuera de Norteamérica solo EFFIS)
  const src = [na.some(nwsPoint) && 'nws', na.length && 'eccc', nf.length && 'fires', eu.length && 'effis'].filter(Boolean);
  S.live.alerts = {at: new Date().toISOString(), pos: pts[0] && {lat: pts[0].lat, lon: pts[0].lon}, src,
    alerts: mergeAlerts([...nws.filter(Boolean), eccc || []]), fires: [...fires || [], ...effis || []].sort((a, b) => a.km - b.km || a.off - b.off),
    ok: {nws: okNws, eccc: !!eccc, fires: !!fires, effis: !!effis}};
  return true;
}

/**
 * Cambios recientes en las fichas de seguridad oficiales (MAEC, Reino Unido y EE. UU.; un archivo pequeño en Hugging Face,
 * el mismo para todos: no dice nada de tu viaje). Se guarda para verlo sin conexión. Devuelve true si llegó.
 */
export async function updateSecurity() {
  try {
    const r = await net('security', SEC_SRC.api);
    const j = r.ok ? cleanSecurity(await r.json()) : null;
    if (j) S.live.security = {...j, got: new Date().toISOString()};
    return !!j;
  } catch { return false; }
}
