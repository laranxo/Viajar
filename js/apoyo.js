// Apoyar Viajar (pedido por Manu el 2026-12-14). La app es gratis, sin anuncios, y funciona entera sin conexión.
// Quien quiere la apoya con una donación y recibe un código de apoyo con detalles que no hacen falta para viajar
// (colores extra, su nombre en «Gracias a»). Queda preparado para funciones de pago en el futuro ('pro'), con las
// mismas reglas:
//  - El código se comprueba en el móvil con la clave pública del autor (firma ECDSA P-256): sin servidor ni conexión.
//  - Lo que sirve para viajar no se cobra nunca, y un código que falta o caduca no bloquea datos ya apuntados.
//  - El código de la app es público: quien sepa puede saltarse la comprobación. Por eso va a confianza.
// Formato: base64url(JSON {v, n, p, i, x}) + «.» + base64url(firma). n = nombre, p = ventajas ('apoyo', 'pro'),
// i = fecha de emisión, x = caducidad (solo para lo que se pague por tiempo; el apoyo no caduca).
// La interfaz está en js/apoyoui.js; los códigos se crean en la propia app (modo autor) o con tools/apoyo.mjs.
import {today} from './util.js';
import {html} from './html.js';
import {t} from './i18n.js';

/** Dónde se dona (página de Ko-fi de Manu, plan gratuito: 0 % en propinas sueltas). Sin url no sale ningún enlace. */
export const DONATE = {url: 'https://ko-fi.com/viajarapp', name: 'Ko-fi'}; // i18n: no (dirección y nombre propio)
/** Clave pública que comprueba los códigos. La privada solo la tiene el autor. */
export const PUBLIC_KEY = {kty: 'EC', crv: 'P-256', x: 'YGZMIk8sC0CtKVIJuVmpXjhdoE7lwBK4Db6TEsexOc4', y: 'hqYsNX6IdkJptWIasogCinfZlZwO-b8oPBqFCjEYg1U'}; // i18n: no (clave)
/** Lo que pide cada función que no es gratis: 'apoyo' (quien dona) o 'pro' (de pago, futuro). Lo que no está aquí es gratis. */
export const FEATURES = {colores: 'apoyo'};
/** Ventajas que da cada tipo de código: el de pago incluye lo de apoyo. */
const GRANTS = {apoyo: ['apoyo'], pro: ['apoyo', 'pro']};
/** Personas que apoyan y aceptaron salir en Ajustes › Acerca de › «Gracias a». Solo con su permiso. */
export const SUPPORTERS = [];

const KEY = {code: 'xo.apoyo', author: 'xo.apoyo.autor', foot: 'xo.apoyo.pie'}; // i18n: no (claves de almacenamiento)
const ALG = {name: 'ECDSA', namedCurve: 'P-256'}, SIG = {name: 'ECDSA', hash: 'SHA-256'}; // i18n: no (algoritmo)
const MAX_NAME = 40;

const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin almacenamiento: vale para esta sesión */ } };

const toB64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Datos de un código sin comprobar la firma, o null si no tiene la forma de un código. */
export function readCode(code) {
  try {
    const [body, sig] = String(code).trim().split('.');
    if (!body || !sig) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64(body)));
    const ok = p && p.v === 1 && typeof p.n === 'string' && p.n.length <= MAX_NAME && Array.isArray(p.p) && p.p.every(x => GRANTS[x])
      && DAY.test(p.i) && (p.x == null || DAY.test(p.x));
    return ok ? p : null;
  } catch { return null; }
}

/** Datos del código si la firma es buena (comprobada en el móvil), o null. */
export async function verifyCode(code, jwk = PUBLIC_KEY) {
  const p = readCode(code);
  if (!p) return null;
  try {
    const [body, sig] = String(code).trim().split('.');
    const key = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['verify']);
    return await crypto.subtle.verify(SIG, key, fromB64(sig), new TextEncoder().encode(body)) ? p : null;
  } catch { return null; }
}

/** Firma un código con la clave privada del autor. */
export async function signCode({name, perks = ['apoyo'], until = ''}, privJwk) {
  const p = {v: 1, n: String(name).trim().slice(0, MAX_NAME), p: perks, i: today(), ...(until ? {x: until} : {})};
  const body = toB64(new TextEncoder().encode(JSON.stringify(p)));
  const key = await crypto.subtle.importKey('jwk', privJwk, ALG, false, ['sign']);
  return `${body}.${toB64(new Uint8Array(await crypto.subtle.sign(SIG, key, new TextEncoder().encode(body))))}`;
}

/** Caducado en la fecha del móvil (sin conexión no hay otra; se da el día entero de caducidad). */
export const expired = (p, day = today()) => !!p?.x && p.x < day;
/** Ventajas que da un código en vigor. */
export const grants = p => new Set(p && !expired(p) ? p.p.flatMap(x => GRANTS[x]) : []);

// Estado: lo guardado se da por bueno al abrir (para pintar ya con sus colores) y initApoyo() lo comprueba enseguida.
let code = readCode(get(KEY.code)) ? get(KEY.code) : '', author = get(KEY.author);

/** Datos del código en uso ({n, p, i, x}) o null. */
export const supporter = () => code ? readCode(code) : null;
/** Si este móvil tiene la clave del autor (crea códigos y tiene todo). */
export const isAuthor = () => !!author;
/** Si la función se puede usar: las gratis siempre; las demás, con un código en vigor que las dé. */
export const has = feature => !FEATURES[feature] || isAuthor() || grants(supporter()).has(FEATURES[feature]);

/** Clave privada del autor que corresponde a la pública de la app, o null. */
async function authorKey(text) {
  try {
    const k = typeof text === 'string' ? JSON.parse(text) : text;
    if (!k?.d || k.x !== PUBLIC_KEY.x || k.y !== PUBLIC_KEY.y) return null;
    const probe = await signCode({name: '-'}, k);
    return await verifyCode(probe) ? k : null;
  } catch { return null; }
}

/** Comprueba lo guardado y quita lo que no valga. true si cambió algo (hay que repintar). */
export async function initApoyo() {
  let changed = false;
  if (code && !await verifyCode(code)) { code = ''; put(KEY.code, ''); changed = true; }
  if (author && !await authorKey(author)) { author = ''; put(KEY.author, ''); changed = true; }
  return changed;
}

/**
 * Usa lo pegado: un código (o el enlace que lo lleva tras #apoyo=) o la clave privada del autor.
 * Devuelve {kind: 'code' | 'author', name} o {error: 'bad' | 'expired'}.
 */
export async function useCode(text) {
  const s = String(text || '').trim();
  if (s.startsWith('{')) {
    const k = await authorKey(s);
    if (!k) return {error: 'bad'};
    author = JSON.stringify(k); put(KEY.author, author);
    return {kind: 'author', name: ''};
  }
  const c = decodeURIComponent(s.replace(/^.*#apoyo=/, '')), p = await verifyCode(c);
  if (!p) return {error: 'bad'};
  if (expired(p)) return {error: 'expired'};
  code = c; put(KEY.code, c);
  return {kind: 'code', name: p.n};
}

/** Quita el código de este móvil (y la clave de autor, si la hay). */
export function forget() { code = ''; author = ''; put(KEY.code, ''); put(KEY.author, ''); }

/** Crea un código (solo con la clave del autor en este móvil). */
export const makeCode = opts => author ? signCode(opts, JSON.parse(author)) : Promise.reject(new Error('sin clave de autor')); // i18n: no (error interno);
/** Enlace que abre la app y aplica el código. */
export const codeLink = (c, base = location.origin + location.pathname) => `${base}#apoyo=${c}`;

/** Línea ☕ al pie de las pantallas: se quita con su ✕ y vuelve desde Ajustes › Apoya Viajar. */
export const footHidden = () => get(KEY.foot) === 'no';
export const setFootHidden = hide => put(KEY.foot, hide ? 'no' : '');
/** Si se ofrece la donación fuera de Ajustes: hay dónde donar, no la quitaste y este móvil no apoya ya. */
export const offerSupport = () => !!DONATE.url && !footHidden() && !supporter() && !isAuthor();

/** Línea ☕ para ventanas (Novedades), fuera de #main (la de las pantallas está en js/apoyoui.js): enlace directo, sin ✕ (se quita desde el pie o Ajustes). */
export function supportLink() {
  if (!offerSupport()) return '';
  return html`<p class="apoyo-pie small muted">☕ ${t('apoyo.foot')} <a href="${DONATE.url}" target="_blank" rel="noopener">${t('apoyo.footBtn')}</a></p>`;
}

