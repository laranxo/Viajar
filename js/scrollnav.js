// Flechas ↑ y ↓ para ir arriba o abajo del todo en las pantallas largas (pedido por Manu el 2026-12-13).
// Salen solas, abajo a la derecha sobre el menú: ↑ cuando ya has bajado y ↓ cuando aún queda bastante por debajo.
// Valen para todas las pantallas (Ayuda completa, Guía, Países…), también las que se alargan al desplegar un bloque.
// A su izquierda, abajo, el botón de plegar o desplegar todos los bloques (js/fold.js).
// Mientras bajas se apartan (no tapan el texto) y vuelven al parar o al subir.
import {t} from './i18n.js';

/** Una pantalla es larga si mide más de LONG alturas de ventana; cada flecha sale si hay más de EDGE alturas hacia su lado. */
const LONG = 2, EDGE = 0.5;
/** Al bajar, los botones se apartan para no tapar lo que lees; vuelven al subir o tras REST ms quieto (n.º 11 de la
 *  propuesta «más intuitiva», aprobada por Manu el 2026-12-20). MIN px: ignora temblores del dedo, como la cabecera. */
const REST = 900, MIN = 8;

/** Qué flechas tocan: pura, para poder probarla sin navegador. */
export function arrows(y, view, total) {
  const long = total > LONG * view;
  return {long, up: long && y > EDGE * view, down: long && total - view - y > EDGE * view};
}

const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches; // i18n: no (consulta CSS)
const jump = top => scrollTo({top, behavior: smooth() ? 'smooth' : 'auto'});

/** Crea las flechas ↑ ↓ y las enseña u oculta según lo que queda por encima y por debajo de main. */
export function initScrollNav(main = document.getElementById('main')) {
  const box = document.createElement('div');
  box.id = 'jump';
  const arr = document.createElement('div');
  arr.className = 'arr'; // i18n: no (clase)
  arr.innerHTML = ['up', 'down'].map(d => `<button type="button" data-to="${d}" aria-label="${t(`jump.${d}`)}" title="${t(`jump.${d}.short`)}">${d === 'up' ? '↑' : '↓'}</button>`).join('');
  box.append(arr);
  document.body.append(box);
  const [up, down] = arr.children;
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-to]');
    if (b) jump(b.dataset.to === 'up' ? 0 : document.documentElement.scrollHeight);
  });
  let queued = false, last = Math.max(0, scrollY), rest = 0;
  const away = on => box.classList.toggle('away', on && !box.contains(document.activeElement));
  const moved = () => {
    const y = Math.max(0, scrollY), d = y - last;
    if (Math.abs(d) < MIN) return;
    last = y;
    away(d > 0);
    clearTimeout(rest);
    rest = setTimeout(() => away(false), REST);
  };
  const update = () => {
    queued = false;
    const a = arrows(Math.max(0, scrollY), innerHeight, document.documentElement.scrollHeight);
    document.body.classList.toggle('larga', a.long); // deja sitio al final para que las flechas no tapen lo último
    up.hidden = !a.up; down.hidden = !a.down;
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', () => { moved(); queue(); }, {passive: true});
  addEventListener('resize', queue);
  // otra pantalla, un bloque desplegado (class), la búsqueda de la ayuda… Con MutationObserver y no ResizeObserver: en WebKit,
  // un ResizeObserver sobre #main junto a los de Leaflet salta «ResizeObserver loop completed» en el mapa.
  new MutationObserver(queue).observe(main, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class']});
  queue();
  return box;
}
