// Idiomas. Los textos de la app están en locales/<idioma>.json por clave («nav.tab.hoy»); el español es el original y
// el de reserva: lo que falte en otro idioma sale en español y queda apuntado en missing() para las pruebas.
// Formatos (números, fechas, plurales) con Intl, del propio navegador: sin librerías ni servicios.
// Sin dependencias del resto de la app (solo local.js, que no importa nada): util.js y las pantallas lo importan.
import ES from '../locales/es.json' with {type: 'json'};
import {localGet, localPut} from './local.js';

/** Idiomas con archivo de textos. Código → nombre en su propio idioma (para el selector). */
export const LANGS = {es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano'}; // i18n: no (cada idioma, en el suyo)
/** Idioma elegido en Ajustes, guardado en este móvil (localStorage, como el tema; no va en la copia). Sin él, el del móvil. */
const LANG_KEY = 'xo.idioma'; // i18n: no (clave guardada)

let lang = 'es', dict = ES, plural = new Intl.PluralRules('es');
/** Textos de la base de datos en el idioma actual: {texto en español: traducción} (data/db/<parte>.<idioma>.json, js/dbtext.js). */
let dbd = {};
const missed = new Set();

/** Idioma actual («es», «en»…) y su etiqueta para Intl (con región: formatos de España para el español). */
export const getLang = () => lang;
/** Configuración regional para Intl: el idioma de la app o es-ES para el español. */
export const locale = () => lang !== 'es' && LANGS[lang] ? lang : 'es-ES';
/** Dirección de escritura del idioma actual: 'rtl' en árabe, 'ltr' en el resto. */
export const dir = () => ['ar', 'he', 'fa'].includes(lang) ? 'rtl' : 'ltr';

/** Idioma que conviene a este móvil entre los disponibles: el primero de navigator.languages que tengamos. */
export function systemLang(langs = globalThis.navigator?.languages || []) {
  for (const l of langs) { const c = String(l).slice(0, 2).toLowerCase(); if (LANGS[c]) return c; }
  return 'es';
}

/** Idioma elegido a mano en este móvil, o '' si sigue al del sistema. */
export function chosenLang() {
  const v = localGet(LANG_KEY);
  return LANGS[v] ? v : '';
}
/** Elige idioma ('' = el del móvil), lo carga y lo guarda. false si sus textos no están en el móvil y no hay conexión: todo sigue como estaba. */
export async function chooseLang(code) {
  code = LANGS[code] ? code : '';
  if (!await setLang(code || systemLang(), true)) return false;
  localPut(LANG_KEY, code);
  return true;
}
/** Al arrancar: el idioma elegido o, si no hay, el del móvil. */
export const startLang = () => setLang(chosenLang() || systemLang());

const listeners = new Set();
/** Avisa de cada cambio de idioma (p. ej. para vaciar las cachés de formateadores de util.js). */
export const onLang = fn => listeners.add(fn);

/** Apunta para el service worker el idioma en uso: solo guarda los textos de ese y del español (sw.js, LANG_CACHE). */
const noteLang = code => globalThis.caches?.open('xeito-idioma-v1').then(c => c.put('idioma', new Response(code))).catch(() => { /* sin caché: guarda el del móvil */ }); // i18n: no (nombres de caché)

/** Un archivo de textos (ruta desde js/). Si import() falla, con fetch(): Chrome recuerda el fallo y no lo pediría otra vez al volver la conexión. */
const loadJson = path => import(path, {with: {type: 'json'}}).then(m => m.default,
  () => fetch(new URL(path, import.meta.url)).then(r => { if (!r.ok) throw new Error(path); return r.json(); }));

/** Cambia el idioma: carga sus textos y los de la base de datos (de la red o de la copia guardada por el service
 *  worker). Sin archivo de textos, español; sin el de la base, la base sale en español. Con keep, si falta uno de los dos no cambia nada y devuelve false. */
export async function setLang(code, keep = false) {
  code = LANGS[code] ? code : 'es';
  const want = code;
  let d = ES, db = {};
  if (code !== 'es') {
    try { d = await loadJson(`../locales/${code}.json`); } catch { if (keep) return false; code = 'es'; }
    if (code !== 'es') db = await loadDbDict(code, keep);
    if (!db) return false;
  }
  dbLoads++; // una carga de setDbRegions que aún no acabó ya no vale
  useDict(code, d, db);
  noteLang(want); // el que se quiere, aunque hoy no haya podido cargarse
  if (globalThis.document?.documentElement) Object.assign(document.documentElement, {lang: code, dir: dir()});
  return true;
}

/** Regiones de la base en uso (model.loadDB): sus textos se cargan con los del núcleo (data/db/, js/regions.js). */
let dbRegions = [];
/** Textos de la base en un idioma: los del núcleo y los de cada región en uso. Lo que no se pueda bajar, en español (con strict, null si falta el del núcleo). */
async function loadDbDict(code, strict = false) {
  const parts = await Promise.allSettled(['core', ...dbRegions].map(p => loadJson(`../data/db/${p}.${code}.json`)));
  if (strict && parts[0].status === 'rejected') return null;
  return Object.assign({}, ...parts.filter(p => p.status === 'fulfilled').map(p => p.value));
}
/** La base en uso lleva estas regiones: carga sus textos en el idioma actual (antes de traducirla). */
export async function setDbRegions(regions) {
  dbRegions = [...regions];
  const n = ++dbLoads, code = lang;
  if (code === 'es') return;
  const d = await loadDbDict(code);
  if (n === dbLoads && code === lang) dbd = d; // otra carga o un cambio de idioma más nuevo manda
}
let dbLoads = 0;

/** Objeto {id: nombre} cuyos nombres salen de las claves «prefijo.id» en el idioma de cada momento (getters
 *  enumerables: valen Object.entries, {...x} y x[id]). Para listas fijas de opciones (partidas, terrenos, pagos…). */
export const labels = (prefix, ids) =>
  Object.defineProperties({}, Object.fromEntries(ids.map(k => [k, {get: () => t(`${prefix}.${k}`), enumerable: true}])));

/** Diccionario de los textos de la base en el idioma actual (vacío en español). */
export const dbDict = () => dbd;
/** Un texto de la base (p. ej. una unidad, «/30 días») en el idioma actual; si no está traducido, tal cual. */
export const dbText = s => (typeof s === 'string' && Object.hasOwn(dbd, s) && dbd[s]) || s;

/** Claves que faltaban en el idioma actual desde el último cambio (salieron en español). */
export const missing = () => [...missed];

/** Pone los {valores} en un texto. Un valor que falta se deja a la vista, para que se note en las pruebas. */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);

/** Texto de una clave en español (el original), con sus {valores}: para reconocer textos guardados en español. */
export function esText(key, v = {}) {
  const s = ES[key];
  return typeof s === 'string' ? fill(s, v) : null;
}
/** Texto de una clave con sus {valores}. Si el texto es un objeto de plurales ({one, other…}), elige con v.n. */
export function t(key, v = {}) {
  let s = dict[key];
  if (s == null) { s = ES[key]; if (lang !== 'es') missed.add(key); }
  if (s == null) return key;
  if (typeof s === 'object') s = s[plural.select(+v.n)] ?? s.other;
  return fill(s, v);
}

/** Claves del texto que el usuario ve en pantalla (sin mayúsculas ni {valores}): las de texto igual; si no hay, las 3
 *  más ajustadas que lo contienen; si no, las que caben dentro de lo copiado. Para que una sugerencia de traducción
 *  («Sugerir o avisar» › Traducción) diga qué texto hay que cambiar. */
export function findKeys(seen) {
  const norm = x => String(x).toLowerCase().replace(/^\s*(?:-|\d+\.)\s+/gm, ' ').replace(/\*\*/g, '').replace(/\{\w+\}/g, ' ').replace(/\s+/g, ' ').trim(), q = norm(seen);
  if (q.length < 2) return [];
  const all = Object.keys(ES).map(k => { const v = dict[k] ?? ES[k]; return [k, norm(typeof v === 'object' ? Object.values(v).join(' ') : v)]; });
  const best = list => list.sort((a, b) => a[1].length - b[1].length).slice(0, 3).map(([k]) => k);
  const same = all.filter(([, v]) => v === q);
  if (same.length) return same.map(([k]) => k);
  const wider = all.filter(([, v]) => v.includes(q));
  return best(wider.length ? wider : all.filter(([, v]) => v.length > 3 && q.includes(v)));
}

/** ¿Existe la clave? Para textos opcionales (p. ej. una pantalla sin subtítulo). */
export const has = key => key in ES;

/** Lista numerada de textos: los de «prefijo.1», «prefijo.2»… que haya en español (pasos y trucos de la ayuda).
 *  Cuántos hay lo dice locales/es.json: añadir un paso no toca el código. */
export function seq(prefix) {
  const out = [];
  for (let i = 1; has(`${prefix}.${i}`); i++) out.push(t(`${prefix}.${i}`));
  return out;
}

/** Usa un diccionario ya cargado: lo hace setLang y, en las pruebas, la seudolocalización (tests/i18n.test.js).
 *  db = textos de la base en ese idioma (si no se da, se quedan los que hubiera). */
export function useDict(code, d, db) {
  lang = code; dict = d; if (db) dbd = db; plural = new Intl.PluralRules(locale()); missed.clear();
  listeners.forEach(fn => fn(code));
}

/** Traduce lo fijo de index.html: data-i18n (texto) y data-i18n-<atributo> (p. ej. data-i18n-aria-label). */
export function translateDom(root = document) {
  for (const el of root.querySelectorAll('*')) {
    for (const a of [...el.attributes]) {
      if (a.name === 'data-i18n') el.textContent = t(a.value);
      else if (a.name.startsWith('data-i18n-')) el.setAttribute(a.name.slice(10), t(a.value));
    }
  }
}
