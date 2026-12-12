// Apariencia: modo claro (estilo «Expedición moderna»), oscuro («Salpicadero nocturno») o el del sistema.
// La elección se guarda en este móvil (localStorage, no va en la copia de seguridad). En <html> quedan:
//   data-tema = lo elegido (sin atributo = como el sistema)   data-modo = el modo que se ve (claro | oscuro)
// app.css pinta con data-modo. index.html hace lo mismo antes de pintar (misma clave) para evitar un destello.
export const THEME_KEY = 'xo.tema';
export const THEMES = [{id: 'sistema', label: 'Como el sistema'}, {id: 'claro', label: 'Claro'}, {id: 'oscuro', label: 'Oscuro'}];
/** Color de la barra del sistema (Android) en cada modo: el de la cabecera. */
const BAR = {claro: '#0e7c86', oscuro: '#0f1113'};
const sysDark = matchMedia('(prefers-color-scheme: dark)');

export function getTheme() {
  try { const t = localStorage.getItem(THEME_KEY); return THEMES.some(x => x.id === t) ? t : 'sistema'; } catch { return 'sistema'; }
}

/** Modo que se ve con lo elegido. */
export const resolveMode = (t = getTheme()) => t === 'sistema' ? (sysDark.matches ? 'oscuro' : 'claro') : t;

export function applyTheme(t = getTheme()) {
  const root = document.documentElement, mode = resolveMode(t);
  if (t === 'sistema') delete root.dataset.tema; else root.dataset.tema = t;
  root.dataset.modo = mode;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', BAR[mode]);
}

export function setTheme(t) {
  if (!THEMES.some(x => x.id === t)) return;
  try { if (t === 'sistema') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, t); } catch { /* sin almacenamiento: vale para esta sesión */ }
  applyTheme(t);
}

/** Aplica el modo y sigue los cambios del sistema (p. ej. el modo oscuro automático al anochecer). */
export function initTheme() {
  applyTheme();
  sysDark.addEventListener('change', () => applyTheme());
}
