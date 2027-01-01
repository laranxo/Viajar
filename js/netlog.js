// Comprobador de conexiones: registro del último acierto y del último fallo de cada servicio en línea.
// No importa model.js (lo usa model.js): recibe el objeto donde guardar (S.live).
import {t, labels} from './i18n.js';

export const SERVICES = labels('net', ['db', 'fx', 'fxday', 'km', 'fuel', 'shops', 'sites', 'pistes', 'roadbook', 'limits', 'land', 'padus', 'meteo', 'reliefAlt', 'relief', 'dust', 'alerts', 'alertsCa', 'fires', 'firesEu', 'security', 'prices', 'search', 'tiles', 'maps', 'shade']); // i18n: claves net.*

/** Servicios que solo son el respaldo de otro: respaldo → principal. */
export const BACKUP = {relief: 'reliefAlt'};

/**
 * Estado de un servicio para enseñarlo: ok, none (sin probar), fail o warn (en ámbar: no es un fallo de la app), con el motivo.
 * Warn: un respaldo que falla mientras su principal funciona (no afecta) o un «429» (límite de uso gratuito, se renueva solo).
 */
export function netState(net, key) {
  const o = net?.[key];
  if (!o) return {state: 'none', why: ''};
  if (o.ok) return {state: 'ok', why: ''};
  if (net[BACKUP[key]]?.ok) return {state: 'warn', why: t('net.backupFine', {err: o.err})};
  if (/\b429\b/.test(o.err || '')) return {state: 'warn', why: t('net.limit', {err: o.err})};
  return {state: 'fail', why: o.err || ''};
}

/** Anota el resultado de un intento: ok = true/false; detail = motivo del fallo. */
export function logNet(live, key, ok, detail = '') {
  live.net ??= {};
  const o = (live.net[key] ??= {}), now = new Date().toISOString();
  if (ok) Object.assign(o, {ok: true, okAt: now}); else Object.assign(o, {ok: false, failAt: now, err: String(detail).slice(0, 120)});
}

/** Tiempo máximo para que una llamada a la red empiece a contestar (ms). */
export const NET_TIMEOUT = 30000;
/**
 * fetch que se corta si a los `ms` no ha empezado a contestar: con una raya de cobertura, mejor fallar y reintentar
 * luego que dejar la actualización colgada para siempre. Una vez que contesta, la descarga sigue lo que haga falta
 * (en un enlace lento, la base entera puede tardar más que eso). Rechaza con un error de nombre TimeoutError.
 */
export function fetchWithin(url, opts = {}, ms = NET_TIMEOUT) {
  const c = new AbortController(), timer = setTimeout(() => c.abort(new DOMException('timeout', 'TimeoutError')), ms); // i18n: no
  return fetch(url, {...opts, signal: c.signal}).finally(() => clearTimeout(timer));
}
/** fetch que anota el resultado en el comprobador, con fetchWithin. Devuelve la respuesta (o lanza el error, como fetch). */
export async function tracked(live, key, url, opts = {}, ms = NET_TIMEOUT) {
  try {
    const r = await fetchWithin(url, opts, ms);
    logNet(live, key, r.ok, r.ok ? '' : `HTTP ${r.status} (${new URL(url, location.href).host})`);
    return r;
  } catch (e) {
    const msg = e?.name === 'TimeoutError' ? t('net.timeout', {s: Math.round(ms / 1000)}) : e.message || t('net.noResp'); // i18n: no (nombre del error)
    logNet(live, key, false, `${msg} (${new URL(url, location.href).host})`);
    throw e;
  }
}
