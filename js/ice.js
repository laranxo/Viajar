// Ficha de emergencia (ICE, «in case of emergency», D-04): tus datos médicos y contactos para que te puedan ayudar si
// no puedes hablar, sin conexión; una imagen para el fondo de la pantalla de bloqueo, y dónde están la embajada o los
// consulados de tu país en cada país de la ruta (la ficha oficial del MAEC, con su fuente). Todo queda en este móvil.
import {t} from './i18n.js';
import {telOf} from './util.js';

/** Campos de la ficha, en el orden en que salen (nombres en locales/: ice.f.*). */
export const ICE_FIELDS = ['name', 'birth', 'blood', 'allergies', 'meds', 'conditions', 'insurer', 'policy', 'insPhone', 'lang']; // i18n: claves ice.f.*
/** Contactos de emergencia que caben en la ficha. */
export const ICE_CONTACTS = 3;

const FONT = 'system-ui, sans-serif'; // i18n: no (tipo de letra)
const blank = () => ({name: '', rel: '', phone: ''});
/** Ficha vacía. */
export const emptyIce = () => ({...Object.fromEntries(ICE_FIELDS.map(k => [k, ''])), contacts: Array.from({length: ICE_CONTACTS}, blank)});
/** Ficha con todos sus campos y ICE_CONTACTS contactos, aunque venga incompleta (de una copia antigua o tocada a mano). */
export function normIce(x) {
  const I = {...emptyIce(), ...(x && typeof x === 'object' ? x : {})}, cs = Array.isArray(I.contacts) ? I.contacts : [];
  I.contacts = Array.from({length: ICE_CONTACTS}, (_, i) => ({...blank(), ...(cs[i] && typeof cs[i] === 'object' ? cs[i] : {})}));
  return I;
}
/** Lo primero en la imagen (si no cabe todo, lo demás se queda fuera): quién eres, lo médico y a quién llamar. */
const FIRST = ['name', 'blood', 'allergies', 'meds', 'conditions'];
/** ¿Tiene algo escrito la ficha? */
export const iceFilled = ice => !!ice && (ICE_FIELDS.some(k => String(ice[k] || '').trim()) || (ice.contacts || []).some(c => telOf(c.phone)));

/** Líneas de la ficha con algo escrito: [[etiqueta, valor]] (los contactos, «nombre (relación) teléfono»). */
export function iceLines(ice) {
  const line = k => String(ice?.[k] || '').trim() ? [[t(`ice.f.${k}`), String(ice[k]).trim()]] : [];
  return [...FIRST.flatMap(line),
    ...(ice?.contacts || []).filter(c => telOf(c.phone)).map((c, i) => [t('ice.contact', {n: i + 1}), [c.name, c.rel && `(${c.rel})`, c.phone].filter(Boolean).join(' ')]),
    ...ICE_FIELDS.filter(k => !FIRST.includes(k)).flatMap(line)];
}

/** Parte un texto en líneas que caben en w px con el tipo de letra del contexto g. */
function wrap(g, text, w) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > w) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * Imagen para la pantalla de bloqueo (PNG, Blob), del tamaño de la pantalla del móvil: arriba en blanco para el reloj,
 * y la ficha en letra grande sobre fondo rojo oscuro. w y h en px de la pantalla (se multiplican por la densidad); top: fracción
 * de arriba que se deja libre (0 para enseñarla en la app).
 */
export async function iceImage(ice, w = screen.width, h = screen.height, top = 0.32, dpr = devicePixelRatio || 1) {
  const c = document.createElement('canvas'), W = Math.round(w * dpr), H = Math.round(h * dpr), g = c.getContext('2d'), u = W / 400;
  c.width = W; c.height = H;
  g.fillStyle = '#5b0f0f'; g.fillRect(0, 0, W, H);
  let y = H * top + 34 * u; // el reloj de la pantalla de bloqueo va arriba
  g.fillStyle = '#fff'; g.font = `700 ${26 * u}px ${FONT}`;
  g.fillText(`✚ ${t('ice.imgTitle')}`, 20 * u, y); y += 14 * u;
  for (const [k, v] of iceLines(ice)) {
    g.font = `500 ${18 * u}px ${FONT}`;
    const ls = wrap(g, v, W - 40 * u);
    if (y + (20 + 22 * ls.length) * u > H - 20 * u) break; // no cabe entera: lo importante va primero
    g.font = `600 ${13 * u}px ${FONT}`; g.fillStyle = '#ffb3b3'; y += 20 * u; g.fillText(k.toUpperCase(), 20 * u, y);
    g.font = `500 ${18 * u}px ${FONT}`; g.fillStyle = '#fff';
    for (const l of ls) { y += 22 * u; g.fillText(l, 20 * u, y); }
  }
  return new Promise(r => c.toBlob(r, 'image/png'));
}
