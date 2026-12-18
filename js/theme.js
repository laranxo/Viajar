// Apariencia: modo claro (estilo «Expedición moderna»), oscuro («Salpicadero nocturno») o el del sistema, y colores.
// La elección se guarda en este móvil (localStorage, no va en la copia de seguridad). En <html> quedan:
//   data-tema = lo elegido (sin atributo = como el sistema)   data-modo = el modo que se ve (claro | oscuro)
//   data-colores = la gama de colores (sin atributo = «Mar», la de serie)
// app.css pinta con data-modo y data-colores. index.html hace lo mismo antes de pintar (mismas claves) para evitar un
// destello. Las gamas que no son la de serie son un detalle para quien apoya la app (js/apoyo.js, función 'colores').
import {t} from './i18n.js';
import {has} from './apoyo.js';

export const THEME_KEY = 'xo.tema', COLORS_KEY = 'xo.colores', GLOVES_KEY = 'xo.guantes';
export const THEMES = ['sistema', 'claro', 'oscuro'].map(id => ({id, get label() { return t(`theme.${id}`); }}));
/** Gamas de colores: color de acento en claro y en oscuro (el de la barra del sistema en claro y la muestra del botón). */
export const COLORS = [['mar', '#0e7c86', '#ffb020'], ['desierto', '#b4532a', '#ff8a4c'], ['bosque', '#2f6f4e', '#5ad48f'], ['atlas', '#3949ab', '#8fa8ff']] // i18n: no (ids y colores)
  .map(([id, claro, oscuro]) => ({id, claro, oscuro, get label() { return t(`theme.colors.${id}`); }}));
/** Color de la barra del sistema (Android) en oscuro: el de la cabecera. */
const DARK_BAR = '#0f1113';
const sysDark = matchMedia('(prefers-color-scheme: dark)'); // i18n: no (consulta CSS)
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin almacenamiento: vale para esta sesión */ } };

/** Apariencia elegida en este móvil: 'claro', 'oscuro' o 'sistema'. */
export function getTheme() {
  const v = get(THEME_KEY);
  return THEMES.some(x => x.id === v) ? v : 'sistema';
}

/** Gama elegida en este móvil (aunque ahora no se pueda usar). */
export const chosenColors = () => COLORS.find(c => c.id === get(COLORS_KEY))?.id || 'mar';
/** Gama que se ve: la elegida si se puede usar; si no, la de serie (sin borrar la elección). */
export const getColors = () => has('colores') ? chosenColors() : 'mar';

/** Modo guantes (C-10) en este móvil: botones, casillas y menús más grandes para tocarlos con guantes o en marcha. */
export const getGloves = () => get(GLOVES_KEY) === '1';
/** Enciende o apaga el modo guantes en este móvil y lo aplica. */
export function setGloves(on) { put(GLOVES_KEY, on ? '1' : ''); applyTheme(); }

/** Modo que se ve con lo elegido. */
export const resolveMode = (v = getTheme()) => v === 'sistema' ? (sysDark.matches ? 'oscuro' : 'claro') : v;

/** Aplica en <html> la apariencia, la gama y el modo guantes (data-tema, data-modo, data-colores, data-guantes) y el color de la barra del sistema. */
export function applyTheme(v = getTheme()) {
  const root = document.documentElement, mode = resolveMode(v), c = getColors();
  if (v === 'sistema') delete root.dataset.tema; else root.dataset.tema = v;
  if (c === 'mar') delete root.dataset.colores; else root.dataset.colores = c;
  root.toggleAttribute('data-guantes', getGloves());
  root.dataset.modo = mode;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mode === 'oscuro' ? DARK_BAR : COLORS.find(x => x.id === c).claro);
}

/** Elige la apariencia ('claro', 'oscuro' o 'sistema'), la guarda en este móvil y la aplica. */
export function setTheme(v) {
  if (!THEMES.some(x => x.id === v)) return;
  put(THEME_KEY, v === 'sistema' ? '' : v);
  applyTheme(v);
}

/** Elige gama. false si es de apoyo y este móvil no tiene código (no cambia nada). */
export function setColors(id) {
  if (!COLORS.some(x => x.id === id) || (id !== 'mar' && !has('colores'))) return false;
  put(COLORS_KEY, id === 'mar' ? '' : id);
  applyTheme();
  return true;
}

/** Aplica el modo y sigue los cambios del sistema (p. ej. el modo oscuro automático al anochecer). */
export function initTheme() {
  applyTheme();
  sysDark.addEventListener('change', () => applyTheme());
}
