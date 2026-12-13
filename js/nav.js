// Menú: 5 secciones por funcionalidad, fijas abajo; arriba, las pantallas de la sección activa (se apartan al bajar
// y vuelven al subir: autoHideHeader) y, a la derecha de la cabecera, Foro, Ajustes y Ayuda.
import {html} from './html.js';
import {tourActive} from './tour.js';

/** Secciones del menú de abajo y sus pantallas, en orden de uso: lo menos usado al final. */
export const SECTIONS = [
  {id: 'ruta', label: 'Ruta', icon: '🗺️', tabs: ['panel', 'mapa', 'ruta', 'calendario', 'escenarios']},
  {id: 'viaje', label: 'Viaje', icon: '🧭', tabs: ['hoy', 'enruta', 'diario', 'fronteras', 'papeles']},
  {id: 'dinero', label: 'Dinero', icon: '💶', tabs: ['presupuesto', 'gastos']},
  {id: 'veh', label: 'Vehículo', icon: '🚚', tabs: ['vehiculo', 'combustible', 'mantenimiento']},
  {id: 'paises', label: 'Países', icon: '🌍', tabs: ['paises', 'datos']}
];
/** Pantallas de la cabecera (botones de arriba a la derecha, en este orden; la ayuda, la última, como en casi todas
 *  las apps). No ocupan sección abajo; al abrir una, la línea de pestañas muestra esas pantallas y la Ayuda completa (decidido por Manu el 2026-12-13). */
export const HEADER = {id: 'app', tabs: ['foro', 'ajustes', 'guia', 'ayuda'], btn: {foro: 'forumBtn', ajustes: 'setBtn', guia: 'helpBtn'}};
export const TAB_LABEL = {panel: 'Panel', ruta: 'Ruta', mapa: 'Mapa', presupuesto: 'Presupuesto', escenarios: 'Escenarios',
  hoy: 'Hoy', enruta: 'En ruta', diario: 'Diario', papeles: 'Papeles', calendario: 'Calendario', fronteras: 'Fronteras', gastos: 'Gastos',
  vehiculo: 'Vehículo', combustible: 'Combustible', mantenimiento: 'Mantenimiento',
  paises: 'Países', datos: 'Fuentes', guia: 'Guía', ayuda: 'Ayuda', foro: 'Foro', ajustes: 'Ajustes'};

export const sectionOf = tab => [...SECTIONS, HEADER].find(s => s.tabs.includes(tab)) || SECTIONS[0];

/** Última pantalla abierta en cada sección, para volver a ella al tocar la sección. */
const lastTab = {};

/** Pinta las pantallas de la sección (arriba) y marca la sección activa (abajo) o el botón de la cabecera. */
export function drawNav(tab, available) {
  const sec = sectionOf(tab);
  lastTab[sec.id] = tab;
  document.getElementById('tabs').innerHTML = String(html`${sec.tabs.filter(t => available[t]).map(t =>
    html`<a href="#${t}" class="${t === tab ? 'on' : ''}">${TAB_LABEL[t]}</a>`)}`);
  document.getElementById('secs').innerHTML = String(html`${SECTIONS.map(s =>
    html`<a href="#${lastTab[s.id] && available[lastTab[s.id]] ? lastTab[s.id] : s.tabs.find(t => available[t])}" class="${s === sec ? 'on' : ''}"><span aria-hidden="true">${s.icon}</span>${s.label}</a>`)}`);
  for (const [t, id] of Object.entries(HEADER.btn)) {
    const b = document.getElementById(id);
    b.classList.toggle('on', t === tab);
    if (b.tagName === 'A') b.hidden = !available[t];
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
