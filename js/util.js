// Utilidades generales sin dependencias del resto de la app.

export const $ = sel => document.querySelector(sel);

/** Escapa texto para insertarlo en HTML. */
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** Solo deja pasar enlaces https. */
export const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';

/** Formateadores por número de decimales: crear uno cuesta mucho más que usarlo (toLocaleString crea uno en cada llamada). */
const NF = {};
/** Número con formato español; evita «-0». */
export const fmt = (n, d = 0) => {
  if (n == null || isNaN(n)) return '—';
  const x = Math.abs(n) < 0.5 * 10 ** -d ? 0 : Number(n);
  return (NF[d] ??= new Intl.NumberFormat('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d})).format(x);
};
export const eur = (n, d = 0) => n == null || isNaN(n) ? '—' : fmt(n, d) + ' €';

/** Fecha local de hoy en formato AAAA-MM-DD. */
export const today = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
export const uid = () => Math.random().toString(36).slice(2, 9);
export const sum = arr => arr.reduce((a, b) => a + (+b || 0), 0);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Convierte texto con coma decimal en número; si no es número, devuelve el texto. */
export const parseValue = v => {
  const t = String(v).trim().toLowerCase();
  if (['sí', 'si', 'true'].includes(t)) return true;
  if (['no', 'false'].includes(t)) return false;
  const n = +String(v).replace(',', '.');
  return v !== '' && !isNaN(n) ? n : v;
};

let toastTimer;
/** Aviso breve abajo. fb = {kind, about, label}: añade un botón que abre «Sugerir o avisar» (feedback.js) y dura más. */
export function toast(msg, fb) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.style.display = 'block';
  if (fb) t.insertAdjacentHTML?.('beforeend', ` <button type="button" class="sm" data-fb="${esc(fb.kind)}" data-about="${esc(fb.about || '')}">${esc(fb.label)}</button>`);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.display = 'none'; }, fb ? 8000 : 3500);
}

export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

/** Distancia en línea recta (km) entre dos puntos {lat, lon}. */
export function haversine(a, b) {
  const R = 6371, t = Math.PI / 180;
  const dLa = (b.lat - a.lat) * t, dLo = (b.lon - a.lon) * t;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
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
export const shortName = n => (n || 'Sin nombre').replace(/\s*\(.*\)\s*$/, '').split(/:| hasta | desde | por /)[0].trim() || n;

/** Posición actual del móvil ({lat, lon} con 5 decimales) o null si no hay permiso, GPS o tarda más de 10 s. */
export const here = () => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res({lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5)}), () => res(null), {enableHighAccuracy: true, timeout: 10000, maximumAge: 60000});
});
