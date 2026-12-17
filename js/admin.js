// Herramientas del administrador (pedidas por Manu el 2026-12-17), todas sin servidor propio:
//  - Usuarios por día, semana y mes: los avisos anónimos de GoatCounter (js/stats.js), leídos de su contador público.
//  - Códigos regalados: lista en el móvil del administrador (a quién, de qué tipo, para qué móvil y hasta cuándo).
//  - Pro para todos, aviso en el Panel y códigos anulados: se publican editando data/pro.json en GitHub (la app lo lee
//    al abrir con conexión). Aquí se prepara el archivo entero, se copia y se abre el editor de GitHub.
//  - Contenido: país nuevo, corrección o dato dudoso → incidencia de GitHub ya rellena, para que Claude la haga.
// No toca el DOM (se prueba con node --test); la interfaz está en js/adminui.js.
import {periods} from './stats.js';
import {remote, cleanConfig, CONFIG_FILE} from './apoyo.js';

/** Repositorio de la app en GitHub. */
export const REPO = 'laranxo/viajar'; // i18n: no (nombre propio)
/** Editor de data/pro.json en GitHub (pide iniciar sesión con la cuenta del autor). */
export const editConfigUrl = () => `https://github.com/${REPO}/edit/main/${CONFIG_FILE}`;
/** Incidencias abiertas en GitHub (lo pendiente para Claude y lo que avisan los usuarios por ahí). */
export const issuesUrl = () => `https://github.com/${REPO}/issues`;

/* ---------- Códigos regalados ---------- */
const GIFTS = 'xo.apoyo.regalos'; // i18n: no (clave de almacenamiento)
const MAX_GIFTS = 200;
let giftsMem = null;
/** Códigos creados en este móvil, del más nuevo al más viejo: [{id, n, p, d, x, i, link}]. */
export const gifts = () => { try { return giftsMem ??= JSON.parse(localStorage.getItem(GIFTS) || '[]'); } catch { return giftsMem ??= []; } };
const saveGifts = list => { giftsMem = list.slice(0, MAX_GIFTS); try { localStorage.setItem(GIFTS, JSON.stringify(giftsMem)); } catch { /* sin almacenamiento: vale para esta sesión */ } };
/** Apunta un código creado (lo más nuevo, arriba). */
export const addGift = g => saveGifts([g, ...gifts().filter(x => x.id !== g.id)]);
/** Quita uno de la lista (no lo anula: para eso, data/pro.json). */
export const removeGift = id => saveGifts(gifts().filter(x => x.id !== id));

/* ---------- data/pro.json ---------- */
/**
 * Borrador de data/pro.json con los cambios del administrador sobre lo publicado:
 * {pro?: true|false, aviso?: {...}|null, anular?: [ids], quitar?: [ids]}. Devuelve el archivo entero, ordenado y limpio.
 */
export function configDraft(changes = {}, base = remote()) {
  const c = cleanConfig(base);
  if ('pro' in changes) c.pro = !!changes.pro;
  if ('aviso' in changes) c.aviso = cleanConfig({aviso: changes.aviso}).aviso;
  const out = new Set(changes.quitar || []);
  c.anulados = [...new Set([...c.anulados, ...changes.anular || []])].filter(x => !out.has(x));
  return {nota: 'Configuración del administrador (Ajustes › Administrador): Pro para todos, códigos anulados y aviso en el Panel. La app lo lee al abrir con conexión.', // i18n: no (para quien edita el archivo)
    pro: c.pro, anulados: c.anulados, aviso: c.aviso};
}
/** Texto del archivo, como lo guarda tools/apoyo.mjs. */
export const configText = draft => JSON.stringify(draft, null, 2) + '\n';
/** Si el borrador cambia algo de lo publicado. */
export const configChanged = (draft, base = remote()) => JSON.stringify(configDraft({}, draft)) !== JSON.stringify(configDraft({}, base));

/* ---------- Incidencias de GitHub ---------- */
/** Tipos de petición de contenido y su etiqueta en GitHub. */
export const ISSUE_KINDS = {pais: 'país nuevo', correccion: 'corrección', dudoso: 'dato dudoso', otro: 'administrador'}; // i18n: no (etiquetas de GitHub)
/** Dirección de una incidencia nueva ya rellena (el administrador la revisa y la envía con su cuenta). */
export function issueUrl({kind = 'otro', title = '', body = ''}) {
  const label = ISSUE_KINDS[kind] || ISSUE_KINDS.otro;
  const head = `[${label}] ${title.trim() || body.trim().split('\n')[0] || ''}`.slice(0, 120);
  return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(head)}&body=${encodeURIComponent(body.slice(0, 6000))}&labels=${encodeURIComponent(label)}`;
}

/* ---------- Usuarios (GoatCounter) ---------- */
/** Panel de GoatCounter (con la cuenta del autor). */
export const statsPanelUrl = code => `https://${code}.goatcounter.com`;
const ymd = d => periods(d).dia;
/** Primer día de cada periodo (día, semana de lunes a domingo y mes, como js/stats.js), para contar desde él. */
export function periodStarts(d = new Date()) {
  const day = ymd(d);
  return {dia: day, semana: ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)), mes: day.slice(0, 8) + '01'};
}
/** Contador público de un aviso desde una fecha (hay que activar «Allow adding visitor counts» en GoatCounter). */
export const counterUrl = (code, event, start, end) => `https://${code}.goatcounter.com/counter/${encodeURIComponent(event)}.json?start=${start}&end=${end}`;
/** «1.234» o «1,234» → 1234; lo que no es un número → null. */
export const parseCount = s => { const n = Number(String(s ?? '').replace(/[^\d]/g, '')); return String(s ?? '').match(/\d/) ? n : null; };
/** Usuarios de hoy, esta semana y este mes ({dia, semana, mes}: número o null si no se pudo leer). */
export async function userCounts(code, d = new Date()) {
  const starts = periodStarts(d), end = ymd(d), out = {};
  await Promise.all(Object.entries(starts).map(async ([p, start]) => {
    try {
      const r = await fetch(counterUrl(code, `usuario-${p}`, start, end), {cache: 'no-store', credentials: 'omit'});
      out[p] = r.ok ? parseCount((await r.json()).count) : r.status === 404 ? 0 : null; // 404: aún ningún aviso
    } catch { out[p] = null; }
  }));
  return out;
}
