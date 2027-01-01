// Utilidades generales. Solo dependen de i18n.js (idioma de los formatos).
import {locale, onLang, t} from './i18n.js';

/** Nombre de la app que ve el usuario (nombre propio: no se traduce). Igual que app.name de locales y name de manifest.webmanifest. */
export const APP_NAME = 'Xeito Overland'; // i18n: no

export const $ = sel => document.querySelector(sel);

/** Escapa texto para insertarlo en HTML. */
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** Solo deja pasar enlaces https. */
export const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';

/** Formateadores de números y fechas del idioma actual, guardados: crear uno cuesta mucho más que usarlo
 *  (toLocaleString crea uno en cada llamada). Se vacían al cambiar de idioma. */
const NF = {}, DF = {};
onLang(() => { for (const c of [NF, DF]) for (const k in c) delete c[k]; });
/** Número con el formato del idioma; evita «-0». */
export const fmt = (n, d = 0) => {
  if (n == null || isNaN(n)) return '—';
  const x = Math.abs(n) < 0.5 * 10 ** -d ? 0 : Number(n);
  return (NF[d] ??= new Intl.NumberFormat(locale(), {minimumFractionDigits: d, maximumFractionDigits: d})).format(x);
};
/** Número con los decimales que ya tenga (3,2 · 7,5 · 4), en el formato del idioma: medidas y límites tal cual. */
export const fmtDec = n => fmt(n, (String(n).split('.')[1] || '').length);
/**
 * Estilos de fecha y hora de la app (opciones de Intl.DateTimeFormat). Una sola forma en toda la app (Manu 2026-12-20):
 * el mes corto con letras en el idioma elegido («13 dic 2026»), nunca solo cifras; con hora, detrás.
 */
export const DATE = {
  day: {day: 'numeric', month: 'short', year: 'numeric'}, // 13 dic 2026
  dm: {day: 'numeric', month: 'short'}, // 13 dic
  weekday: {weekday: 'short', day: 'numeric', month: 'short'}, // sáb, 13 dic
  month: {month: 'short', year: 'numeric'}, // dic 2026
  when: {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}, // 13 dic, 18:30
  stamp: {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}, // 13 dic 2026, 18:30
  time: {hour: '2-digit', minute: '2-digit'}, // 18:30
  mon: {month: 'short'} // dic
};
/** Fecha (Date, milisegundos o AAAA-MM-DD) con un estilo de DATE en el idioma actual. tz: zona horaria (IANA), si hace falta.
 *  Un texto que no es fecha (p. ej. «primavera 2025» en un dato) sale tal cual. */
export function fdate(d, style = 'day', tz) {
  if (d == null || d === '') return '—';
  if (typeof d === 'string' && !/^\d{4}-\d{2}-\d{2}/.test(d)) return d; // no es una fecha: tal cual
  const x = d instanceof Date ? d : typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00') : new Date(d);
  if (isNaN(x)) return '—';
  return (DF[style + (tz || '')] ??= new Intl.DateTimeFormat(locale(), {...DATE[style], ...tz && {timeZone: tz}})).format(x);
}
/** Enlace que abre un punto {lat, lon} en la app de mapas del móvil (OsmAnd, Google Maps…). */
export const geoUrl = p => `geo:${p.lat},${p.lon}?q=${p.lat},${p.lon}`;
/** Enlace web a un punto {lat, lon} en OpenStreetMap: se abre en cualquier móvil, también desde WhatsApp o un SMS. */
export const mapLink = p => `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=14/${p.lat}/${p.lon}`;
/**
 * Comparte un texto con la hoja de compartir del móvil (WhatsApp, SMS, correo…); sin ella, lo copia.
 * Devuelve 'shared', 'copied', 'cancel' o 'fail'.
 */
export async function shareText(text, title = '') {
  if (navigator.share) {
    try { await navigator.share({title, text}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; } // i18n: no (nombre del error)
  }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'fail'; }
}
/** Comparte un archivo de texto (WhatsApp, Quick Share, correo…); si el móvil no puede, lo descarga. Devuelve 'shared', 'cancel' o 'downloaded'. */
export async function shareFile(name, text, title = '', type = 'application/json') {
  const file = new File([text], name, {type});
  if (navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file], title}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; } } // i18n: no (nombre del error)
  download(name, text, type);
  return 'downloaded';
}
/** Nombre de una moneda en el idioma actual («dírham marroquí»), del navegador; si no lo sabe, el código. */
export function curName(c) {
  try { return (DF.cur ??= new Intl.DisplayNames(locale(), {type: 'currency'})).of(c) || c; } catch { return c; }
}
/** Nombre de un país en el idioma actual («Países Bajos»), del navegador; si no lo sabe, el código. */
export function regionName(c) {
  try { return (DF.region ??= new Intl.DisplayNames(locale(), {type: 'region'})).of(c) || c; } catch { return c; }
}
/** «1 día», «12 días», «3,5 días»: n días con su plural y la cifra en el formato del idioma. */
export const days = n => t('u.days', {n: Math.round(n), num: fmt(n)});
/** Lista con la conjunción del idioma: «a, b y c» (type 'conjunction') o «a, b o c» ('disjunction'). */
export const list = (items, type = 'conjunction') => (DF['list' + type] ??= new Intl.ListFormat(locale(), {type})).format(items);
/** Nombre corto del mes (0 = enero) en el idioma actual. */
export const month = m => fdate(new Date(2001, m, 15), 'mon');
/** Separador decimal del idioma actual («,» en español, «.» en inglés). */
const decSep = () => NF.dec ??= new Intl.NumberFormat(locale()).formatToParts(1.5).find(p => p.type === 'decimal').value;
/** Número escrito por el usuario (NaN si está vacío o no es número). Se admiten coma y punto decimales, porque el
 *  teclado del móvil va con el idioma del móvil y no con el de la app: «12,5» y «12.5» son 12,5 en cualquier idioma.
 *  Con los dos, el último es el decimal («1.200,50» y «1,200.50»). Una coma seguida de grupos de 3 cifras, con la app
 *  en un idioma de punto decimal, es de miles («1,500» = 1500); en uno de coma decimal, «1.500.000» es un millón. */
export const toNum = v => {
  let s = String(v ?? '').trim().replace(/\s/g, '');
  if (s === '') return NaN;
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = decSep() === '.' && /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (decSep() === ',' && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
  return +s;
};

/** Número de un campo con toNum, o null si está vacío o no es un número (nunca NaN). */
export const numOrNull = v => { const n = toNum(v); return Number.isFinite(n) ? n : null; };
/** Valor de un campo de números: con el decimal del idioma y sin separador de miles, para que toNum lea lo mismo al
 *  guardar («1.234» en español sería 1,234). Lo que no es un número (vacío, un texto), tal cual. */
export const inputNum = v => typeof v === 'number' ? String(v).replace('.', decSep()) : v ?? '';

/** ¿Es un día «AAAA-MM-DD»? */
export const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
/** Fecha local (AAAA-MM-DD) de un momento (Date o lo que acepte new Date). */
export const localDay = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** Fecha local de hoy en formato AAAA-MM-DD. */
export const today = () => localDay();
/** Horas desde la fecha y hora iso hasta now. */
export const hoursAgo = (iso, now = new Date()) => (now - new Date(iso)) / 36e5;
/** Una duración en milisegundos como «2 h 05 min». */
export const hm = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return t('drv.hm', {h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0')}); };
/** Días enteros desde d (AAAA-MM-DD, a la hora local, o fecha y hora) hasta now. */
export const daysSince = (d, now = new Date()) => Math.floor((now - new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T00:00:00' : d)) / 864e5);
/** Identificador corto al azar (7 caracteres) para registros nuevos. */
export const uid = () => Math.random().toString(36).slice(2, 9);
/** Suma de una lista; lo que no sea número cuenta como 0. */
export const sum = arr => arr.reduce((a, b) => a + (+b || 0), 0);
/** Espera ms milisegundos. */
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Convierte texto con coma decimal en número; si no es número, devuelve el texto. */
export const parseValue = v => {
  const t = String(v).trim().toLowerCase();
  if (['sí', 'si', 'true'].includes(t)) return true; // i18n: no (valores de archivos importados)
  if (['no', 'false'].includes(t)) return false;
  const n = toNum(v);
  return !isNaN(n) ? n : v;
};

/**
 * Pregunta antes de borrar algo con datos (Manu 2026-12-20: en toda la app igual, con la ventana del móvil).
 * what: su nombre, si lo tiene; sin él, «¿Borrarlo?». Devuelve true si se confirma.
 */
export const sure = what => confirm(what ? t('u.delAsk', {what}) : t('u.delAskThis'));
/** Pregunta antes de tirar tus cambios y volver al dato de la base («Volver al original»). */
export const sureReset = () => confirm(t('u.resetAsk'));

let toastTimer;
/** Aviso breve abajo, de dos líneas como mucho (Manu 2026-12-22). fb = {kind, about, label}: añade un botón que abre «Sugerir o avisar» (feedback.js) y dura más. */
export function toast(msg, fb) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.style.display = 'flex';
  const long = twoLines(el, msg, fb && ` <button type="button" class="sm" data-fb="${esc(fb.kind)}" data-about="${esc(fb.about || '')}">${esc(fb.label)}</button>`);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.display = 'none'; }, fb || long ? 8000 : 3500);
}
/** Deja el aviso (con su botón extra, si lo lleva) en dos líneas; si no cabe, añade «Ver todo», que lo abre entero y lo deja hasta tocarlo otra vez. true si no cabía. */
function twoLines(el, msg, extra) {
  if (!el.replaceChildren) return false; // sin página (pruebas)
  const p = document.createElement('span'); p.className = 'two'; p.textContent = msg;
  el.replaceChildren(p);
  if (extra) el.insertAdjacentHTML('beforeend', extra); // antes de medir: estrecha el texto
  if (p.scrollHeight <= p.clientHeight + 2) return false;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sm'; b.textContent = t('u.seeAll'); // i18n: no (atributos)
  b.onclick = () => {
    clearTimeout(toastTimer);
    if (!p.classList.contains('two')) { el.style.display = 'none'; return; }
    p.classList.remove('two'); b.textContent = t('u.close');
  };
  el.append(b);
  return true;
}

/** Descarga un texto (o un Blob) como archivo con ese nombre y tipo MIME; luego libera su memoria. */
export function download(name, text, type, open = false) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(text instanceof Blob && !open ? text : new Blob([text], {type}));
  if (open) { a.target = '_blank'; a.rel = 'noopener'; } else a.download = name; // abrir en otra pestaña (PDF) o guardar
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3); // el navegador ya tiene el archivo
}

/** true si es un tipo de cambio usable: número finito mayor que 0 (B-12). */
export const validRate = v => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Teléfono para un enlace tel: (solo cifras y +). */
export const telOf = p => String(p || '').replace(/[^\d+]/g, '');

/** Minúsculas y sin tildes, para comparar o buscar texto («Citroën» = «citroen», «Ávila» = «avila»). */
export const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Texto apto para un nombre de archivo: letras sin tilde y cifras, lo demás «_» (algún navegador descarta un nombre con tildes). */
export const slug = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');

/** Bytes en MB (o en GB desde 1 GB), para el espacio que ocupa la app (Ajustes, fotos del día en Hoy). */
export const megas = b => b >= 1e9 ? fmt(b / 1e9, 1) + ' GB' : fmt(b / 1e6, b < 1e8 ? 1 : 0) + ' MB'; // i18n: no (unidad)

/** Distancia en línea recta (km) entre dos puntos {lat, lon}. */
export function haversine(a, b) {
  const R = 6371, t = Math.PI / 180;
  const dLa = (b.lat - a.lat) * t, dLo = (b.lon - a.lon) * t;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Km por grado de latitud (casi igual en todo el globo). */
export const KM_LAT = 110.57;
/** Km por grado de longitud a esa latitud; minCos pone un mínimo cerca de los polos (para que no tienda a 0). */
export const kmLon = (lat, minCos = 0) => 111.32 * Math.max(minCos, Math.cos(lat * Math.PI / 180));

/**
 * Distancia (km) de p al segmento a-b y fracción del segmento (0-1) donde cae: {d, t}. Proyección plana local
 * alrededor de p: vale para tramos cortos (pistas, trazados), no para cruzar continentes.
 */
export function segDist(p, a, b) {
  const k = kmLon(p.lat), ax = (a.lon - p.lon) * k, ay = (a.lat - p.lat) * KM_LAT, dx = (b.lon - a.lon) * k, dy = (b.lat - a.lat) * KM_LAT;
  const len2 = dx * dx + dy * dy, t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  return {d: Math.hypot(ax + t * dx, ay + t * dy), t};
}

/** Rumbo (grados desde el norte, 0-360) de a hacia b. */
export function bearing(a, b) {
  const t = Math.PI / 180, dLo = (b.lon - a.lon) * t;
  const y = Math.sin(dLo) * Math.cos(b.lat * t), x = Math.cos(a.lat * t) * Math.sin(b.lat * t) - Math.sin(a.lat * t) * Math.cos(b.lat * t) * Math.cos(dLo);
  return (Math.atan2(y, x) / t + 360) % 360;
}

/** Reduce una línea [[lon,lat],...] a unos `max` puntos. */
export const thin = (g, max = 150) => {
  const step = Math.max(1, Math.floor(g.length / max));
  return g.filter((_, i) => i % step === 0 || i === g.length - 1).map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]);
};

/** Nombre corto de un escenario para cabeceras y títulos: sin el paréntesis ni lo que va tras «:» (el completo queda en el título). */
export const shortName = n => (n || t('u.unnamed')).replace(/\s*\(.*\)\s*$/, '').split(/:| hasta | desde | por /)[0].trim() || n;

/** Posición actual del móvil ({lat, lon} con 5 decimales) o null si no hay permiso, GPS o tarda más de timeout (ms). */
export const here = (timeout = 10000, maximumAge = 60000) => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res({lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5)}), () => res(null), {enableHighAccuracy: true, timeout, maximumAge});
});
/**
 * Dónde estás, al pulsar «📍 Donde estoy» o lo que lo necesite: avisa mientras busca y, sin GPS o sin permiso, lo dice; así en
 * toda la app (Manu 2027-01-01). need: false si sirve igual sin él (no avisa del fallo). timeout: cuánto
 * espera. Una lectura de hace más de 5 s no vale: en marcha ya no estás ahí. null si no se sabe.
 */
export async function locate({need = true, timeout = need ? 20000 : 10000} = {}) {
  if (navigator.geolocation) toast(t('stops.locating'));
  const p = await here(timeout, 5000);
  if (!p && need) toast(t('stops.noGps'));
  return p;
}
