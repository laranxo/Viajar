// Contador de usuarios anónimo con GoatCounter (gratis, sin cookies, no guarda la IP): cuántos móviles usan la app
// cada día, semana y mes, sin saber quién es nadie.
// - Cada móvil avisa como mucho UNA vez por periodo: «usuario-dia», «usuario-semana» y «usuario-mes». La fecha del último
//   aviso solo se guarda en este móvil (localStorage, no va en la copia). Así, los avisos de un mes = usuarios de ese mes.
// - Con el aviso del día van también: abierta instalada o en el navegador, la versión y el idioma de la app. Al instalarla
//   (solo Android avisa), «instalada». Nunca la ruta, los gastos, la ubicación ni ningún identificador.
// - No envía nada si el usuario lo apaga (Ajustes › Privacidad), si el navegador pide no rastrear (DNT o GPC), sin conexión,
//   en pruebas (localhost) o si la base no trae el código del contador (DB.stats.goatcounter): se enciende y se apaga
//   publicando la base, sin versión nueva.
import {DB} from './model.js';
import {VERSION, isInstalled} from './install.js';
import {getLang} from './i18n.js';

const KEY = 'xo.stats';
/** Periodos que se cuentan, del más corto al más largo. */
export const PERIODS = ['dia', 'semana', 'mes'];
/** Direcciones de pruebas: ahí no se cuenta. */
const LOCAL = /^(localhost|127\.|\[?::1\]?$|$)/;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* sin almacenamiento: no se apunta */ } };
const change = fn => { const o = read(); fn(o); write(o); };

/** Código del contador en GoatCounter (la parte de código.goatcounter.com), o '' si la base no trae uno válido. */
export const statsCode = () => /^[a-z0-9][a-z0-9-]{1,48}$/.test(DB?.stats?.goatcounter || '') ? DB.stats.goatcounter : '';
/** true si el navegador pide no rastrear (Do Not Track o Global Privacy Control): entonces no se envía nada. */
export const privacySignal = () => globalThis.navigator?.doNotTrack === '1' || globalThis.doNotTrack === '1' || globalThis.navigator?.globalPrivacyControl === true;
/** Interruptor «Enviar estadísticas anónimas» de este móvil (encendido de serie). */
export const statsOn = () => read().off !== true;
/** Enciende o apaga el interruptor de las estadísticas anónimas en este móvil. */
export const setStatsOn = on => change(o => { if (on) delete o.off; else o.off = true; });
/** true si este móvil cuenta: interruptor encendido, sin DNT/GPC, con código y fuera de pruebas (host: el de la página). */
export const counting = (host = globalThis.location?.hostname ?? '') => statsOn() && !privacySignal() && !!statsCode() && !LOCAL.test(host);

/** Aviso de la primera vez («la app cuenta de forma anónima…»): si ya se vio. */
export const noteSeen = () => !!read().seen;
/** Apunta que ya se vio el aviso de la primera vez. */
export const markNoteSeen = () => change(o => { o.seen = true; });
/** Fecha (AAAA-MM-DD) del último aviso enviado desde este móvil, o ''. */
export const lastSent = () => read().sent?.dia || '';

const pad = n => String(n).padStart(2, '0');
/** Día, semana ISO (lunes a domingo, «2026-W51») y mes de una fecha, en la hora del móvil. */
export function periods(d = new Date()) {
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const th = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - (d.getDay() + 6) % 7); // jueves de esa semana
  const w1 = new Date(th.getFullYear(), 0, 4); // el 4 de enero siempre cae en la semana 1
  const week = 1 + Math.round(((th - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7);
  return {dia: day, semana: `${th.getFullYear()}-W${pad(week)}`, mes: day.slice(0, 7)};
}

/**
 * Avisos que tocan ahora: [{period, events}] por cada periodo sin avisar aún. El del día lleva además cómo se abrió,
 * la versión y el idioma (ctx: {installed, version, lang}).
 */
export function due(sent = {}, now = periods(), ctx = {}) {
  return PERIODS.filter(p => sent[p] !== now[p]).map(p => ({period: p, events: [`usuario-${p}`,
    ...p === 'dia' ? [`abierta-${ctx.installed ? 'instalada' : 'navegador'}`, `version-${ctx.version}`, `idioma-${ctx.lang}`] : []]}));
}

/** Dirección del aviso: GoatCounter lo cuenta como evento (e=true). Sin título, referencia ni tamaño de pantalla. */
export const countUrl = (code, event) => `https://${code}.goatcounter.com/count?p=${encodeURIComponent(event)}&e=true&rnd=${Math.random().toString(36).slice(2, 8)}`;

/** Un aviso: sin cookies ni caché. Devuelve false si no llegó (sin red): se reintenta la próxima vez. */
async function ping(event) {
  try {
    await fetch(countUrl(statsCode(), event), {mode: 'no-cors', credentials: 'omit', cache: 'no-store', keepalive: true});
    return true;
  } catch { return false; }
}

let busy = false;
/** Envía los avisos que toquen (al abrir la app, al volver a ella y al recuperar la conexión). Nunca falla.
 *  host: el de la página; las pruebas en el navegador (localhost) pasan el de la web publicada. */
export async function sendStats(host) {
  if (busy || !counting(host) || globalThis.navigator?.onLine === false) return;
  busy = true;
  try {
    const now = periods(), ctx = {installed: isInstalled(), version: VERSION, lang: getLang()};
    for (const {period, events} of due(read().sent, now, ctx)) {
      for (const ev of events) if (!await ping(ev)) return;
      change(o => { (o.sent ??= {})[period] = now[period]; }); // apuntado solo si llegó
    }
  } finally { busy = false; }
}

/** Empieza a contar: ahora, al volver a la app y al recuperar la conexión; y avisa una vez al instalarla (Android). */
export function initStats() {
  const send = () => sendStats();
  send();
  addEventListener('online', send);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') send(); });
  addEventListener('appinstalled', () => { if (counting()) ping('instalada'); });
}
