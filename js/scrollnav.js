// Flechas ↑ y ↓ para ir arriba o abajo del todo en las pantallas largas (pedido por Manu el 2026-12-13).
// Salen solas, abajo a la derecha sobre el menú: ↑ cuando ya has bajado y ↓ cuando aún queda bastante por debajo.
// Valen para todas las pantallas (Ayuda completa, Guía, Países…), también las que se alargan al desplegar un bloque.

/** Una pantalla es larga si mide más de LONG alturas de ventana; cada flecha sale si hay más de EDGE alturas hacia su lado. */
const LONG = 2, EDGE = 0.5;

/** Qué flechas tocan: pura, para poder probarla sin navegador. */
export function arrows(y, view, total) {
  const long = total > LONG * view;
  return {long, up: long && y > EDGE * view, down: long && total - view - y > EDGE * view};
}

const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const jump = top => scrollTo({top, behavior: smooth() ? 'smooth' : 'auto'});

export function initScrollNav(main = document.getElementById('main')) {
  const box = document.createElement('div');
  box.id = 'jump';
  box.innerHTML = '<button type="button" data-to="up" aria-label="Subir arriba del todo" title="Arriba del todo">↑</button>'
    + '<button type="button" data-to="down" aria-label="Bajar abajo del todo" title="Abajo del todo">↓</button>';
  document.body.append(box);
  const [up, down] = box.children;
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) jump(b.dataset.to === 'up' ? 0 : document.documentElement.scrollHeight);
  });
  let queued = false;
  const update = () => {
    queued = false;
    const a = arrows(Math.max(0, scrollY), innerHeight, document.documentElement.scrollHeight);
    document.body.classList.toggle('larga', a.long); // deja sitio al final para que las flechas no tapen lo último
    up.hidden = !a.up; down.hidden = !a.down;
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, {passive: true});
  addEventListener('resize', queue);
  // otra pantalla, un bloque desplegado, la búsqueda de la ayuda… Con MutationObserver y no ResizeObserver: en WebKit,
  // un ResizeObserver sobre #main junto a los de Leaflet salta «ResizeObserver loop completed» en el mapa.
  new MutationObserver(queue).observe(main, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open']});
  queue();
}
