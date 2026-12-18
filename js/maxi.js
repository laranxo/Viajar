// Ampliar a pantalla completa lo principal de cada pantalla (pedido por Manu el 2026-12-18, junto con las pantallas
// grandes): las tablas, el mapa del Panel y los gráficos llevan un ⛶ en su esquina que los abre a toda la pantalla, y
// ✕ (o Esc) los devuelve a su sitio. Se pone solo tras cada pintado, como los pliegues (js/fold.js), así que cualquier
// tabla nueva lo tiene sin tocar su pantalla. El mapa del planificador tiene su propio ⛶ (js/views/mapa.js).
import {t} from './i18n.js';

/** Una tabla merece ⛶ a partir de MIN_ROWS filas: las más cortas ya se ven enteras. */
export const MIN_ROWS = 5;
/** ¿Lleva ⛶ una tabla de `rows` filas? Pura, para las pruebas. */
export const worthMax = rows => rows >= MIN_ROWS;

/** Lo que se puede ampliar: tablas con desplazamiento, el mapa del Panel (dentro de su .blk) y los gráficos. */
const targets = root => [
  ...[...root.querySelectorAll('.scroll')].filter(s => worthMax(s.querySelectorAll('tbody tr').length)), // i18n: no (selector)
  ...[...root.querySelectorAll('svg#map')].map(m => m.parentElement), // i18n: no (selector)
  ...root.querySelectorAll('.chartbox') // i18n: no (selector)
];

let open = null;
/** El ⛶ de un elemento ampliable (hijo directo, el primero). */
const btnOf = box => box.querySelector(':scope > .maxb'); // i18n: no (selector)

/** Pone el botón en su estado: ⛶ para ampliar o ✕ para volver. */
function label(btn, on) {
  btn.textContent = on ? '✕' : '⛶';
  btn.title = btn.ariaLabel = t(on ? 'max.close' : 'max.open'); // i18n: claves max.*
  btn.setAttribute('aria-expanded', on);
}

/** Abre a pantalla completa un elemento ampliable (o lo cierra si ya lo está). */
function toggle(box) {
  const on = open !== box;
  closeMax();
  if (!on) return;
  open = box;
  box.classList.add('max-on');
  document.body.classList.add('maxi-on');
  label(btnOf(box), true);
}

/** Devuelve a su sitio lo que esté a pantalla completa. */
export function closeMax() {
  if (!open) return;
  open.classList.remove('max-on');
  const btn = btnOf(open);
  if (btn) label(btn, false);
  open = null;
  document.body.classList.remove('maxi-on');
}

/** Añade el ⛶ a todo lo ampliable de la pantalla pintada (llamar tras cada pintado: lo de antes ya no está). */
export function maxify(root) {
  open = null;
  document.body.classList.remove('maxi-on');
  for (const box of targets(root)) {
    if (btnOf(box)) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'maxb'; // i18n: no (clase)
    label(btn, false);
    btn.addEventListener('click', () => toggle(box));
    box.classList.add('maxable');
    box.prepend(btn);
  }
}

globalThis.addEventListener?.('keydown', e => { if (e.key === 'Escape') closeMax(); }); // i18n: no (tecla)
