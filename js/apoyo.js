// Apoyar Xeito Overland (pedido por Manu el 2026-12-14). La app es gratis, sin anuncios, y funciona sin conexión.
// Quien quiere la apoya con una donación y recibe un código de apoyo con detalles que no hacen falta para viajar
// (colores extra, su nombre en «Gracias a»). Queda preparado para funciones de pago en el futuro ('pro'), con las
// mismas reglas:
//  - El código se comprueba en el móvil con la clave pública del autor (firma ECDSA P-256): sin servidor ni conexión.
//  - Lo que sirve para viajar no se cobra nunca, y un código que falta o caduca no bloquea datos ya apuntados.
//  - El código de la app es público: quien sepa puede saltarse la comprobación. Por eso va a confianza.
// Formato: base64url(JSON {v, n, p, i, x, d}) + «.» + base64url(firma). n = nombre, p = ventajas ('apoyo', 'pro'),
// i = fecha de emisión, x = caducidad (solo para lo que se pague por tiempo; el apoyo no caduca), d = código del móvil.
// Pro (pedido por Manu el 2026-12-17): versión gratis y Pro preparadas, pero Pro APAGADA (PRO_ON) hasta que haya muchos
// usuarios; mientras, todo sigue abierto. Un código Pro va ligado a UN móvil (d, el código anónimo de este móvil): en otro
// no vale. Para cambiar de móvil, el autor crea otro código para el nuevo y anula el viejo en data/pro.json, que la app
// lee al abrir con conexión (sin conexión sigue con lo último que leyó).
// La interfaz está en js/apoyoui.js; los códigos se crean en la propia app (modo autor) o con tools/apoyo.mjs.
import {today, sleep} from './util.js';
import {html} from './html.js';
import {t} from './i18n.js';

/** Dónde se dona (página de Ko-fi de Manu, plan gratuito: 0 % en propinas sueltas). Sin url no sale ningún enlace. */
export const DONATE = {url: 'https://ko-fi.com/viajarapp', name: 'Ko-fi'}; // i18n: no (dirección y nombre propio)
/** Clave pública que comprueba los códigos. La privada solo la tiene el autor. */
export const PUBLIC_KEY = {kty: 'EC', crv: 'P-256', x: 'YGZMIk8sC0CtKVIJuVmpXjhdoE7lwBK4Db6TEsexOc4', y: 'hqYsNX6IdkJptWIasogCinfZlZwO-b8oPBqFCjEYg1U'}; // i18n: no (clave)
/** Lo que pide cada función que no es gratis: 'apoyo' (quien dona) o 'pro' (de pago, futuro). Lo que no está aquí es gratis. */
export const FEATURES = {colores: 'apoyo', escenarios: 'pro', vehiculos: 'pro', perfiles: 'pro', excel: 'pro', libro: 'pro', fotos: 'pro'};
/** Funciones de Pro aún sin estrenar: con Pro apagada no se abren para todos como las demás, solo para el administrador
 *  (y quien tenga un código Pro), para probarlas antes de encender Pro. El Libro del viaje, pedido por Manu el 2026-12-18. */
export const PREVIEW = new Set(['libro']);
/** Cuántos se pueden crear gratis de lo que Pro deja tener sin límite. Lo que ya existe nunca se quita ni se bloquea. */
export const LIMITS = {escenarios: 2, vehiculos: 1, perfiles: 1, fotos: 2}; // fotos: por día del diario
/** Pro encendida de serie. Apagada (Manu, 2026-12-17): nadie ve límites ni ofertas de Pro hasta que haya muchos usuarios.
 *  El administrador la enciende para todos con «pro»: true en data/pro.json, sin versión nueva (proOn). */
export let PRO_ON = false;
/** Solo para las pruebas: enciende o apaga Pro de serie. */
export const setProOn = on => { PRO_ON = !!on; };
/** Ventajas que da cada tipo de código: el de pago incluye lo de apoyo. */
const GRANTS = {apoyo: ['apoyo'], pro: ['apoyo', 'pro']};
/** Personas que apoyan y aceptaron salir en Ajustes › Acerca de › «Gracias a». Solo con su permiso. */
export const SUPPORTERS = [];

const KEY = {code: 'xo.apoyo', author: 'xo.apoyo.autor', device: 'xo.movil', remote: 'xo.apoyo.remoto', view: 'xo.apoyo.vista'}; // i18n: no (claves de almacenamiento)
/** La ✕ de la línea ☕ guardaba aquí que se quitó; ya no se puede quitar (Manu, 2026-12-14) y se borra al abrir. */
const OLD_FOOT = 'xo.apoyo.pie'; // i18n: no (clave de almacenamiento)
const ALG = {name: 'ECDSA', namedCurve: 'P-256'}, SIG = {name: 'ECDSA', hash: 'SHA-256'}; // i18n: no (algoritmo)
const MAX_NAME = 40;

const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin almacenamiento: vale para esta sesión */ } };

const toB64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Código del móvil: 8 letras y cifras sin las que se confunden (I, O, 0, 1), como ABCD-2345. */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', DEVICE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/; // i18n: no (alfabeto)
/** true si s tiene la forma del código del móvil (ABCD-2345). */
export const isDevice = s => DEVICE.test(s);
/** Pasa lo escrito a la forma del código del móvil (mayúsculas y guion), o '' si no lo es. */
export const cleanDevice = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const d = `${c.slice(0, 4)}-${c.slice(4)}`; return c.length === 8 && isDevice(d) ? d : ''; };

/** Datos de un código sin comprobar la firma, o null si no tiene la forma de un código. */
export function readCode(code) {
  try {
    const [body, sig] = String(code).trim().split('.');
    if (!body || !sig) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64(body)));
    const ok = p && p.v === 1 && typeof p.n === 'string' && p.n.length <= MAX_NAME && Array.isArray(p.p) && p.p.every(x => GRANTS[x])
      && DAY.test(p.i) && (p.x == null || DAY.test(p.x)) && (p.d == null ? !p.p.includes('pro') : isDevice(p.d));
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
export async function signCode({name, perks = ['apoyo'], until = '', device = ''}, privJwk) {
  const p = {v: 1, n: String(name).trim().slice(0, MAX_NAME), p: perks, i: today(), ...(until ? {x: until} : {}), ...(device ? {d: device} : {})};
  if (perks.includes('pro') && !isDevice(device)) throw new Error('Pro necesita el código del móvil'); // i18n: no (error interno)
  const body = toB64(new TextEncoder().encode(JSON.stringify(p)));
  const key = await crypto.subtle.importKey('jwk', privJwk, ALG, false, ['sign']);
  return `${body}.${toB64(new Uint8Array(await crypto.subtle.sign(SIG, key, new TextEncoder().encode(body))))}`;
}

/** Identificador de un código para anularlo (el principio de su firma): es lo que va en data/pro.json. */
export const codeId = c => String(c).trim().split('.')[1]?.slice(0, 16) || '';

/** Caducado en la fecha del móvil (sin conexión no hay otra; se da el día entero de caducidad). */
export const expired = (p, day = today()) => !!p?.x && p.x < day;
/** Ventajas que da un código en vigor. */
export const grants = p => new Set(p && !expired(p) ? p.p.flatMap(x => GRANTS[x]) : []);

let device = '';
/** Código anónimo de este móvil: se crea al azar la primera vez y solo vive en este navegador (no va en copias ni al
 *  sincronizar). No sale del móvil salvo que el usuario lo copie y se lo mande al autor. Si se borran los datos, cambia. */
export function deviceId() {
  let d = device || get(KEY.device);
  if (!isDevice(d)) {
    const r = crypto.getRandomValues(new Uint8Array(8)), c = [...r].map(x => ABC[x % 32]).join('');
    d = `${c.slice(0, 4)}-${c.slice(4)}`; put(KEY.device, d);
  }
  return (device = d);
}
/**
 * Configuración que publica el administrador en data/pro.json (se edita en GitHub, sin versión nueva de la app):
 * {pro: encender Pro para todos, anulados: [identificadores de códigos], aviso: {texto, hasta, grave} para el Panel}.
 * Lo último leído se guarda para cuando no haya conexión.
 */
export const CONFIG_FILE = 'data/pro.json'; // i18n: no (ruta)
let remoteMem = null;
/** Deja solo lo que la app entiende, con su tipo. */
export function cleanConfig(j) {
  const a = j?.aviso, txt = typeof a?.texto === 'string' ? a.texto.trim().slice(0, 300) : '';
  return {pro: j?.pro === true, anulados: Array.isArray(j?.anulados) ? j.anulados.filter(x => typeof x === 'string') : [],
    aviso: txt ? {texto: txt, hasta: DAY.test(a.hasta) ? a.hasta : '', grave: a.grave === true} : null};
}
/** Configuración publicada (lo último leído). */
export const remote = () => { try { return remoteMem ??= cleanConfig(JSON.parse(get(KEY.remote) || '{}')); } catch { return cleanConfig({}); } };
/** Guarda la configuración leída (también para las pruebas). */
export const setRemote = j => { remoteMem = cleanConfig(j); put(KEY.remote, JSON.stringify(remoteMem)); };
/** Atajo para las pruebas: solo la lista de anulados. */
export const setRevoked = list => setRemote({...remote(), anulados: list});
const revoked = () => remote().anulados;
/** Aviso para todos en vigor (hasta su fecha incluida), o null. */
export const notice = (day = today()) => { const a = remote().aviso; return a && (!a.hasta || a.hasta >= day) ? a : null; };
/** Por qué no vale un código bien firmado en este móvil: 'expired', 'device', 'revoked' o '' si vale. */
export function problem(c, p, day = today()) {
  if (expired(p, day)) return 'expired';
  if (p.d && p.d !== deviceId()) return 'device';
  if (revoked().includes(codeId(c))) return 'revoked';
  return '';
}
/** Lee data/pro.json si hay conexión y lo guarda para cuando no la haya. */
export async function loadRemote() {
  try {
    const r = await fetch(CONFIG_FILE, {cache: 'no-cache'});
    if (r.ok) setRemote(await r.json());
  } catch { /* sin conexión: vale lo de la última vez */ }
}

// Estado: lo guardado se da por bueno al abrir (para pintar ya con sus colores) y initApoyo() lo comprueba enseguida.
let code = readCode(get(KEY.code)) ? get(KEY.code) : '', author = get(KEY.author);

/** Datos del código en uso ({n, p, i, x}) o null. */
export const supporter = () => code ? readCode(code) : null;
/** Si este móvil tiene la clave del autor (crea códigos y tiene todo). */
export const isAuthor = () => !!author;
/** Si Pro está encendida: de serie o porque el administrador la encendió en data/pro.json. */
export const proOn = () => PRO_ON || remote().pro;
/** Vistas del administrador para probar la app como la verá cada usuario (con Pro encendida): '' (todo), 'gratis' o 'pro'. */
export const VIEWS = ['', 'gratis', 'pro'];
/** Cómo ve la app el administrador ahora; quien no lo es, siempre ''. */
export const adminView = () => isAuthor() && VIEWS.includes(get(KEY.view)) ? get(KEY.view) : '';
/** Elige cómo ve la app el administrador ('', 'gratis' o 'pro'); un valor desconocido vuelve a '' (todo). */
export const setAdminView = v => put(KEY.view, VIEWS.includes(v) ? v : '');
/** Si la función se puede usar: las gratis siempre; con Pro apagada, también las de Pro (salvo las aún sin estrenar,
 *  PREVIEW); las demás, con un código en vigor que las dé. El administrador lo tiene todo, salvo que esté viendo la app
 *  como un usuario gratis o Pro. */
export function has(feature) {
  const need = FEATURES[feature], view = adminView();
  if (!need || (need === 'pro' && !proOn() && !view && !PREVIEW.has(feature))) return true;
  if (view) return view === 'pro';
  return isAuthor() || grants(supporter()).has(need);
}
/** Si se puede crear otro (escenario, vehículo, perfil) teniendo ya n: gratis hasta LIMITS, sin límite con Pro. */
export const canAdd = (feature, n) => has(feature) || n < LIMITS[feature];
/** Si este móvil tiene Pro en vigor (con Pro apagada no se enseña). */
export const isPro = () => grants(supporter()).has('pro');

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
  put(OLD_FOOT, '');
  let changed = false;
  put('xo.apoyo.anulados', ''); // i18n: no (clave antigua, de antes de data/pro.json con más campos)
  // con la red muy lenta no se espera más de 3 s: vale lo de la última vez y la descarga queda para la próxima
  await Promise.race([loadRemote(), sleep(3000)]);
  if (code) { // un código caducado se queda (sale «Vale hasta»); uno falso, de otro móvil o anulado se quita
    const p = await verifyCode(code), why = p ? problem(code, p) : 'bad';
    if (why && why !== 'expired') { code = ''; put(KEY.code, ''); changed = true; }
  }
  if (author && !await authorKey(author)) { leaveAdmin(); changed = true; }
  return changed;
}

/**
 * Usa lo pegado: un código (o el enlace que lo lleva tras #apoyo=) o la clave privada del autor.
 * Devuelve {kind: 'code' | 'author', name, pro} o {error: 'bad' | 'expired' | 'device' | 'revoked'}.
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
  const why = problem(c, p);
  if (why) return {error: why};
  code = c; put(KEY.code, c);
  return {kind: 'code', name: p.n, pro: p.p.includes('pro')};
}

/** Quita el código de este móvil (la clave del administrador se quita aparte, con leaveAdmin). */
export function forget() { code = ''; put(KEY.code, ''); }
/** Deja de ser administrador en este móvil (borra la clave y la vista de prueba). */
export function leaveAdmin() { author = ''; put(KEY.author, ''); put(KEY.view, ''); }

/** Crea un código (solo con la clave del autor en este móvil). */
export const makeCode = opts => author ? signCode(opts, JSON.parse(author)) : Promise.reject(new Error('sin clave de autor')); // i18n: no (error interno);
/** Enlace que abre la app y aplica el código. */
export const codeLink = (c, base = location.origin + location.pathname) => `${base}#apoyo=${c}`;

/** Si se ofrece la donación fuera de Ajustes: hay dónde donar y este móvil no apoya ya. No se puede quitar (Manu, 2026-12-14). */
export const offerSupport = () => !!DONATE.url && !supporter() && (!isAuthor() || adminView() === 'gratis');

/** Línea ☕ para ventanas (Novedades), fuera de #main (la de las pantallas está en js/apoyoui.js): enlace directo. */
export function supportLink() {
  if (!offerSupport()) return '';
  return html`<p class="apoyo-pie small muted">☕ ${t('apoyo.foot')} <a href="${DONATE.url}" target="_blank" rel="noopener">${t('apoyo.footBtn')}</a></p>`;
}

