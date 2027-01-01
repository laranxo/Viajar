// Menú: 5 secciones por funcionalidad, fijas abajo; arriba, las pantallas de la sección activa (se apartan al bajar
// y vuelven al subir: autoHideHeader) y, a la derecha de la cabecera, Foro, Ajustes y Ayuda.
import {html} from './html.js';
import {t} from './i18n.js';
import {tourActive} from './tour.js';
import {reveal} from './fold.js';
import {has} from './apoyo.js';
import {forumUrl} from './forum.js';
import {on} from './events.js';

/** Secciones del menú de abajo y sus pantallas, en orden de uso: lo menos usado al final. Nombre: nav.sec.<id>. */
export const SECTIONS = [
  // sub: pantallas de la sección sin pestaña propia (para que la línea de pestañas quepa): se abren con un botón.
  // El Cuaderno de ruta, desde el Panel.
  {id: 'ruta', icon: '🗺️', tabs: ['panel', 'mapa', 'ruta', 'calendario', 'escenarios'], sub: ['cuaderno']},
  {id: 'viaje', icon: '🧭', tabs: ['hoy', 'enruta', 'diario', 'fronteras', 'papeles'], sub: ['libro']}, // el Libro del viaje, desde Diario
  {id: 'dinero', icon: '💶', tabs: ['presupuesto', 'gastos']},
  {id: 'veh', icon: '🚚', tabs: ['vehiculo', 'combustible', 'mantenimiento']},
  {id: 'paises', icon: '🌍', tabs: ['paises', 'datos']}
];
/** Pantallas de la cabecera (botones de arriba a la derecha, en este orden; la ayuda, la última, como en casi todas
 *  las apps). No ocupan sección abajo; al abrir una, la línea de pestañas muestra esas pantallas y la Ayuda completa (decidido por Manu el 2026-12-13).
 *  sub: Guardar y compartir, sin pestaña, con un botón en Ajustes. */
export const HEADER = {id: 'app', tabs: ['foro', 'ajustes', 'ayuda'], sub: ['guardar'], btn: {foro: 'forumBtn', ajustes: 'setBtn', ayuda: 'helpBtn'}};
/** Abre una pantalla y baja hasta uno de sus bloques (id), desplegado, después de pintarla. */
export function goTo(tab, id) {
  const show = () => { const el = document.getElementById(id); if (el) { reveal(el); el.scrollIntoView(); } };
  if (location.hash === '#' + tab) return show();
  addEventListener('hashchange', show, {once: true}); // render se apuntó antes: el bloque ya está pintado
  location.hash = tab;
}

// botón que abre una pantalla en uno de sus bloques: data-act="goTo" data-tab="…" data-id="…"
on('click', 'goTo', el => goTo(el.dataset.tab, el.dataset.id));

/** Nombre de una pantalla en el idioma de la app. */
export const tabLabel = tab => t(`nav.tab.${tab}`);
/** Nombre de una sección del menú en el idioma de la app. */
export const secLabel = s => t(`nav.sec.${s.id}`);

/** Pantallas que dependen de una función de pago (js/apoyo.js FEATURES): sin ella no salen en el menú ni en la Ayuda. */
const FEATURE_OF = {libro: 'libro'};
const NEEDS = {foro: () => !!forumUrl()};
/** Si la pantalla se puede usar en este móvil: el Foro, si la base trae su dirección; el Libro del viaje, de Pro y aún sin estrenar
 *  (solo el administrador). Lo usan el menú, la Ayuda y los enlaces, sin cargar la pantalla. */
export const screenOn = tab => (NEEDS[tab]?.() ?? true) && (!FEATURE_OF[tab] || has(FEATURE_OF[tab]));

/** Sección (o cabecera) a la que pertenece una pantalla; la primera si no está en ninguna. */
export const sectionOf = tab => [...SECTIONS, HEADER].find(s => s.tabs.includes(tab) || s.sub?.includes(tab)) || SECTIONS[0];
/** Pantallas de una sección en orden: sus pestañas y luego las que no tienen pestaña (Ayuda completa, pruebas). */
export const screensOf = s => [...s.tabs, ...s.sub || []];

/** Última pantalla abierta en cada sección, para volver a ella al tocar la sección. */
const lastTab = {};

/** HTML de la línea de pestañas (pantallas de la sección) y del menú de abajo (secciones, con la activa marcada).
 *  available: pantallas a la vista; una sección sin ninguna no sale (Ajustes › Menú, js/menu.js). */
export function renderNav(tab, available) {
  const sec = sectionOf(tab);
  return {
    tabs: String(html`${sec.tabs.filter(x => available[x]).map(x => html`<a href="#${x}" class="${x === tab ? 'on' : ''}" aria-current="${x === tab ? 'page' : 'false'}">${tabLabel(x)}</a>`)}`),
    secs: String(html`${SECTIONS.filter(s => s.tabs.some(x => available[x])).map(s =>
      html`<a href="#${lastTab[s.id] && available[lastTab[s.id]] ? lastTab[s.id] : s.tabs.find(x => available[x])}" class="${s === sec ? 'on' : ''}" aria-current="${s === sec}"><span aria-hidden="true">${s.icon}</span>${secLabel(s)}</a>`)}`)
  };
}

/** Pinta las pantallas de la sección (arriba) y marca la sección activa (abajo) o el botón de la cabecera. */
export function drawNav(tab, available) {
  const sec = sectionOf(tab);
  if (!sec.sub?.includes(tab)) lastTab[sec.id] = tab; // al tocar la sección se vuelve a su pestaña, no a la que abrió un botón
  const {tabs, secs} = renderNav(tab, available);
  document.getElementById('tabs').innerHTML = tabs;
  document.getElementById('secs').innerHTML = secs;
  for (const [x, id] of Object.entries(HEADER.btn)) {
    const b = document.getElementById(id);
    b.classList.toggle('on', x === tab);
    if (x === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); // i18n: no (atributo)
    if (b.tagName === 'A') b.hidden = !available[x];
  }
}

/** Al bajar, la cabecera se esconde; al subir, vuelven las pestañas (pegadas arriba; el resto de la cabecera, solo
 *  arriba del todo). Así no se pierden y al leer no restan pantalla (pedido por Manu el 2026-12-13). */
export function autoHideHeader(header = document.getElementById('top')) {
  const bar = header.querySelector('.bar'), MIN = 8; // px: ignora temblores del dedo
  new ResizeObserver(() => { header.style.top = -bar.offsetHeight + 'px'; }).observe(bar);
  let last = Math.max(0, scrollY), queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const y = Math.max(0, scrollY), d = y - last; // iOS: scrollY < 0 al rebotar arriba
      if (Math.abs(d) < MIN) return;
      last = y;
      // lo enfocado con teclado no se esconde (:focus-visible: un toque en ⚙️ o 💬 deja el foco ahí, pero no cuenta)
      // con un tutorial abierto no se esconde: el tutorial desplaza la página y cuenta con la línea de pestañas
      header.classList.toggle('oculta', d > 0 && y > header.offsetHeight && !header.querySelector(':focus-visible') && !tourActive());
    });
  }, {passive: true});
  header.addEventListener('focusin', () => header.classList.remove('oculta')); // con teclado, no esconder lo enfocado
}
