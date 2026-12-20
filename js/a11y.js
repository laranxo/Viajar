// Accesibilidad (Manu 2026-12-20; objetivo WCAG 2.2 AA, pautas internacionales de accesibilidad):
// 1. Ajustes de este móvil (localStorage, como el tema; no van en la copia): tamaño de letra, contraste alto, menos
//    movimiento y leer en voz alta. Lo que ya pide el sistema (contraste alto, menos animaciones) se respeta aunque no
//    se marque aquí. En <html> quedan style.fontSize (% de la letra del navegador: también sigue la letra del sistema),
//    data-contraste y data-quieto; app.css pinta con ellos. index.html hace lo mismo antes de pintar (mismas claves).
// 2. Arreglos sobre lo pintado para lectores de pantalla (TalkBack, VoiceOver) y teclado: a11yPass().
import {localGet as get, localPut as put} from './local.js';

/** Tamaños de letra (% de la del navegador). Los textos de app.css van en rem: crece todo el texto y lo demás se recoloca. */
export const SIZES = [100, 115, 130, 150, 175, 200];
/** Desde este tamaño, las pantallas se recolocan (menos columnas, etiquetas encima): en el móvil no cabrían. */
export const BIG = 150;
const KEYS = {size: 'xo.letra', contrast: 'xo.contraste', calm: 'xo.quieto', read: 'xo.leer'}; // i18n: no (claves)
/** Lo que pide el sistema (Ajustes del móvil › Accesibilidad). */
const SYS = {
  contrast: globalThis.matchMedia?.('(prefers-contrast: more)'), // i18n: no (consultas CSS)
  calm: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') // i18n: no (consulta CSS)
};

/** Tamaño de letra elegido en este móvil (100 = el del navegador). */
export function getSize() {
  const n = +get(KEYS.size);
  return SIZES.includes(n) ? n : 100;
}
/** ¿Está marcado este ajuste (contrast, calm o read: botón «Leer en voz alta» en las ventanas de ayuda) en este móvil? */
export const getOpt = k => get(KEYS[k]) === '1';
/** ¿Lo pide el sistema (contrast o calm)? */
export const sysWants = k => !!SYS[k]?.matches;
/** Contraste alto: marcado aquí o pedido por el sistema. */
export const highContrast = () => getOpt('contrast') || sysWants('contrast');
/** Menos movimiento (sin animaciones ni desplazamientos suaves): marcado aquí o pedido por el sistema. */
export const lessMotion = () => getOpt('calm') || sysWants('calm');

/** Aplica en <html> la letra, el contraste y el movimiento. */
export function applyA11y() {
  const root = globalThis.document?.documentElement;
  if (!root) return;
  const n = getSize();
  root.style.fontSize = n === 100 ? '' : n + '%';
  root.toggleAttribute('data-grande', n >= BIG); // app.css: fichas y formularios en menos columnas
  root.toggleAttribute('data-contraste', highContrast());
  root.toggleAttribute('data-quieto', lessMotion());
}
/** Elige tamaño de letra (uno de SIZES), lo guarda en este móvil y lo aplica. */
export function setSize(n) {
  if (!SIZES.includes(+n)) return;
  put(KEYS.size, +n === 100 ? '' : String(n));
  applyA11y();
}
/** Marca o desmarca un ajuste (contrast, calm o read) en este móvil y lo aplica. */
export function setOpt(k, on) {
  if (!KEYS[k] || k === 'size') return;
  put(KEYS[k], on ? '1' : '');
  applyA11y();
}

/** ¿Pueden saltar con animación (desplazamientos suaves)? */
export const smoothOk = () => !lessMotion();

/**
 * Arreglos sobre lo pintado en root, para lector de pantalla y teclado:
 * - el «?» de un <summary> sale del <summary>: dentro, el lector lo lee como parte del botón de desplegar y no se
 *   puede tocar aparte (WCAG 4.1.2, controles anidados). Va junto al <details>, en un envoltorio .sum-w (dentro del
 *   <details> no se vería con el bloque plegado), y app.css lo deja donde estaba, al final de la primera línea;
 * - los botones de elegir archivo (<label class="btn" for> de un <input type=file hidden>) se alcanzan con el
 *   tabulador y el lector los anuncia como botones.
 */
export function a11yPass(root) {
  for (const q of root.querySelectorAll('summary .hq')) { // i18n: no (selector)
    const sum = q.closest('summary'), d = sum.parentElement;
    let w = d.parentElement;
    if (!w.classList.contains('sum-w')) {
      w = document.createElement('div');
      w.className = 'sum-w'; // i18n: no (clase)
      d.replaceWith(w);
      w.append(d);
      if (d.classList.contains('blk-off')) { d.classList.remove('blk-off'); w.classList.add('blk-off'); } // oculto en Ajustes › Menú: con su «?»
    }
    q.classList.add('sum-q');
    sum.classList.add('has-q');
    w.append(q);
  }
  for (const l of root.querySelectorAll('label.btn[for]')) {
    if (document.getElementById(l.htmlFor)?.type !== 'file') continue;
    l.setAttribute('role', 'button');
    l.tabIndex = 0;
  }
}

/** Sigue los cambios del sistema y hace que Intro y Espacio «toquen» los botones de archivo (ver a11yPass). */
export function initA11y() {
  applyA11y();
  for (const m of Object.values(SYS)) m?.addEventListener('change', applyA11y);
  // «Saltar al contenido» (index.html): primer botón con el tabulador; lleva el foco a la pantalla, sin tocar el #
  document.getElementById('skip')?.addEventListener('click', () => { const m = document.getElementById('main'); m.tabIndex = -1; m.focus(); });
  document.addEventListener('keydown', e => {
    const l = e.target.closest?.('label.btn[role=button]'); // i18n: no (selector)
    if (!l || (e.key !== 'Enter' && e.key !== ' ')) return; // i18n: no (teclas)
    e.preventDefault();
    l.click();
  });
}
