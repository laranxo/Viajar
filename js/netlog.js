// Comprobador de conexiones: registro del último acierto y del último fallo de cada servicio en línea.
// No importa model.js (lo usa model.js): recibe el objeto donde guardar (S.live).
import {t, labels} from './i18n.js';

export const SERVICES = labels('net', ['db', 'fx', 'fxday', 'km', 'fuel', 'shops', 'sites', 'meteo', 'relief', 'reliefAlt', 'dust', 'search', 'tiles', 'maps', 'shade']); // i18n: claves net.*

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
    logNet(live, key, r.ok, r.ok ? '' : `HTTP ${r.status} (${new URL(url, location.href).host})`);
    return r;
  } catch (e) {
    logNet(live, key, false, `${e.message || t('net.noResp')} (${new URL(url, location.href).host})`);
    throw e;
  }
}
