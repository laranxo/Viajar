// Avisos del grupo (Manu 2026-12-20, idea de Yandex Maps): cualquiera marca algo en un punto (gasolinera sin
// combustible, cola, solo efectivo, carretera cortada, peligro, agua, buen sitio para dormir u otra cosa) y lo manda a
// los demás por WhatsApp, SMS o correo. Sin servidor ni cuentas: el mensaje se lee tal cual y lleva un enlace
// #avisos=… que, abierto o pegado en la app, los añade al mapa. Cada aviso caduca solo (lo de una gasolinera cambia en
// horas). Lo que llega es de fuera: se valida entero antes de guardarlo. Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {fdate, fmt, haversine, mapLink} from './util.js';

/** Tipos de aviso: icono y días que vale de serie (0 = no caduca). */
export const GROUP_KINDS = {
  nofuel: {icon: '⛽', days: 2}, queue: {icon: '⏳', days: 1}, cash: {icon: '💵', days: 30}, limit: {icon: '🔢', days: 2},
  closed: {icon: '⛔', days: 30}, road: {icon: '🚧', days: 3}, border: {icon: '🛂', days: 1}, danger: {icon: '⚠️', days: 3},
  water: {icon: '💧', days: 30}, sleep: {icon: '🏕️', days: 0}, other: {icon: '📌', days: 7}
}; // i18n: no (iconos)
/** Lo que se puede elegir como «vale durante» (días; 0 = hasta que lo quites). */
export const GROUP_DAYS = [1, 2, 3, 7, 30, 0];
/** Largo máximo de la nota y del nombre de quien avisa (el enlace tiene que caber en un SMS largo o un WhatsApp). */
export const NOTE_MAX = 140, BY_MAX = 40;
/** Avisos como mucho en un mensaje y guardados en el móvil. */
export const SEND_MAX = 30, KEEP_MAX = 300;
/** Un aviso caducado se quita del móvil pasados estos días (antes se ve en gris en la lista, por si se quiere renovar). */
export const PURGE_DAYS = 30;
/** Distancia (km) a la que un aviso es «de» un sitio o una gasolinera (sale en su ficha). */
export const AT_SITE_KM = 0.15;
/** Prefijo del enlace con los avisos: https://…/#avisos=código. */
export const LINK_KEY = 'avisos';
const DAY = 864e5;
/** Más antiguo que esto, un aviso recibido no se acepta (fecha mal puesta o enlace muy viejo). */
const OLDEST = Date.UTC(2026, 0, 1);

/** Texto sin caracteres de control y con un largo máximo. */
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
/** Número de coordenada redondeado a 5 decimales (≈ 1 m), o NaN. */
const coord = (x, lim) => { const v = +x; return Number.isFinite(v) && Math.abs(v) <= lim ? Math.round(v * 1e5) / 1e5 : NaN; };
/** Base 36 con «m» por el signo menos: solo letras y números en los id. */
const b36 = n => (n < 0 ? 'm' : '') + Math.abs(Math.round(n)).toString(36);

/** Id de un aviso: el mismo en todos los móviles (tipo, punto y hora), así uno recibido dos veces no se duplica. */
export const alertId = a => `ga_${a.kind}_${b36(a.lat * 1e5)}_${b36(a.lon * 1e5)}_${b36(a.at)}`;

/**
 * Aviso limpio y completo, o null si no vale (tipo desconocido, punto fuera del mapa, fecha imposible).
 * Entrada: {kind, lat, lon, note, by, at (ms), until (ms; 0 = no caduca)}. now: para no aceptar fechas del futuro.
 */
export function cleanAlert(x, now = Date.now()) {
  if (!x || typeof x !== 'object' || !Object.hasOwn(GROUP_KINDS, x.kind)) return null;
  const lat = coord(x.lat, 90), lon = coord(x.lon, 180), at = Math.round(+x.at), until = Math.round(+x.until || 0);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !(at >= OLDEST && at <= now + DAY)) return null;
  if (until && !(until > at && until <= at + 400 * DAY)) return null;
  const a = {kind: x.kind, lat, lon, at, until: until || 0, note: clip(x.note, NOTE_MAX), by: clip(x.by, BY_MAX)};
  return {id: alertId(a), ...a};
}

/** Aviso nuevo en un punto: vale los días de su tipo (o los elegidos). */
export function newAlert({kind, lat, lon, note = '', by = '', days = GROUP_KINDS[kind]?.days ?? 7}, now = Date.now()) {
  return cleanAlert({kind, lat, lon, note, by, at: now, until: days > 0 ? now + days * DAY : 0}, now);
}

/** ¿Sigue valiendo? (no ha pasado su fecha). */
export const isLive = (a, now = Date.now()) => !a.until || a.until > now;
/** Los que siguen valiendo, del más nuevo al más viejo. */
export const liveAlerts = (list, now = Date.now()) => (list || []).filter(a => isLive(a, now)).sort((a, b) => b.at - a.at);

/** Quita los caducados hace más de PURGE_DAYS y deja como mucho KEEP_MAX (los más nuevos). Devuelve otra lista. */
export const purge = (list, now = Date.now()) => (list || []).filter(a => !a.until || a.until > now - PURGE_DAYS * DAY)
  .sort((a, b) => b.at - a.at).slice(0, KEEP_MAX);

/** Junta los recibidos con los de aquí, sin repetir (por id). Devuelve {list, added: cuántos eran nuevos}. */
export function mergeAlerts(list, got) {
  const out = [...(list || [])], ids = new Set(out.map(a => a.id));
  let added = 0;
  for (const a of got) if (!ids.has(a.id)) { ids.add(a.id); out.push(a); added++; }
  return {list: out, added};
}

/* ---------- Enlace con los avisos ---------- */
const toB64url = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

/** Largo máximo del código del enlace (lo que findCode acepta): con notas largas en otros alfabetos no caben 30. */
export const CODE_MAX = 12000;
/** Código de unos avisos para el enlace (como mucho SEND_MAX y CODE_MAX caracteres; sobran los últimos): JSON en base64 sin + ni /. */
export function encodeAlerts(list) {
  const a = list.slice(0, SEND_MAX).map(x => [x.kind, x.lat, x.lon, x.at, x.until || 0, x.note || '', x.by || '']);
  for (;;) { const c = toB64url(JSON.stringify({v: 1, a})); if (c.length <= CODE_MAX || a.length <= 1) return c; a.pop(); }
}
/** El código del enlace dentro de un texto (el mensaje entero pegado, o solo el enlace); null si no hay. */
export function findCode(text) {
  const m = String(text ?? '').match(new RegExp(`#${LINK_KEY}=([A-Za-z0-9_-]{8,${CODE_MAX}})`));
  return m ? m[1] : null;
}
/** Avisos de un código (los que valgan; lo demás se descarta). [] si el código está roto. */
export function decodeAlerts(code, now = Date.now()) {
  let o;
  try { o = JSON.parse(fromB64url(String(code))); } catch { return []; }
  if (!o || o.v !== 1 || !Array.isArray(o.a)) return [];
  const seen = new Set();
  return o.a.slice(0, SEND_MAX).map(r => Array.isArray(r) ? cleanAlert({kind: r[0], lat: r[1], lon: r[2], at: r[3], until: r[4], note: r[5], by: r[6]}, now) : null)
    .filter(a => a && !seen.has(a.id) && seen.add(a.id));
}

/* ---------- Textos ---------- */
/** Nombre del tipo («Sin combustible»), con o sin icono. */
export const kindName = (k, icon = true) => (icon ? GROUP_KINDS[k].icon + ' ' : '') + t(`ga.k.${k}`);
/** «hasta el 22 dic» o «sin fecha de fin». */
export const untilText = a => a.until ? t('ga.until', {d: fdate(a.until, 'when')}) : t('ga.forever');

/**
 * Mensaje con los avisos para mandarlo: se entiende sin la app (tipo, cuándo, quién, nota y enlace al mapa) y lleva al
 * final el enlace que los añade en la app. url: la dirección de la app.
 */
export function alertsText(list, url) {
  const L = list.slice(0, SEND_MAX);
  return [t('ga.msg.title', {app: t('app.name')}), '',
    ...L.flatMap(a => [`${kindName(a.kind)} · ${fdate(a.at, 'when')}${a.by ? ' · ' + a.by : ''}`, ...(a.note ? [`«${a.note}»`] : []), mapLink(a), untilText(a), '']),
    t('ga.msg.link'), `${url}#${LINK_KEY}=${encodeAlerts(L)}`].join('\n');
}

/**
 * Distancia para decirla o escribirla en un aviso: «300 metros» por debajo de 1 km (de 50 en 50, al menos 50), si no
 * «2,5 kilómetros»; con unidades imperiales (imp), en millas (con un decimal por debajo de 10).
 */
export const distText = (km, imp = false) => imp ? t('vc.dist.mi', {mi: fmt(km / 1.609344, km < 16 ? 1 : 0)})
  : km < 1 ? t('vc.dist.m', {m: Math.max(50, Math.round(km * 20) * 50)}) : t('vc.dist.km', {km: fmt(km, km < 10 ? 1 : 0)});

/** Avisos a menos de km de un punto, del más cercano al más lejano, con su distancia: [{a, km}]. */
export function alertsNear(list, p, km, now = Date.now()) {
  return liveAlerts(list, now).map(a => ({a, km: haversine(p, a)})).filter(x => x.km <= km).sort((x, y) => x.km - y.km);
}
