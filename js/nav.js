// Menú: 5 secciones por funcionalidad, fijas abajo y, arriba, las pantallas de la sección activa (se apartan al bajar
// y vuelven al subir: autoHideHeader).
import {html} from './html.js';
import {tourActive} from './tour.js';

/** Secciones del menú y sus pantallas, en orden. Cada pantalla está en una sola sección. */
export const SECTIONS = [
  {id: 'ruta', label: 'Ruta', icon: '🗺️', tabs: ['panel', 'mapa', 'ruta', 'escenarios', 'calendario']},
  {id: 'viaje', label: 'Viaje', icon: '🧭', tabs: ['hoy', 'enruta', 'diario', 'fronteras', 'papeles']},
  {id: 'dinero', label: 'Dinero', icon: '💶', tabs: ['presupuesto', 'gastos']},
  {id: 'veh', label: 'Vehículo', icon: '🚚', tabs: ['vehiculo', 'combustible', 'mantenimiento']},
  {id: 'datos', label: 'Datos', icon: '📚', tabs: ['paises', 'datos', 'guia', 'foro', 'ajustes']}
];
export const TAB_LABEL = {panel: 'Panel', ruta: 'Ruta', mapa: 'Mapa', presupuesto: 'Presupuesto', escenarios: 'Escenarios',
  hoy: 'Hoy', enruta: 'En ruta', diario: 'Diario', papeles: 'Papeles', calendario: 'Calendario', fronteras: 'Fronteras', gastos: 'Gastos',
  vehiculo: 'Vehículo', combustible: 'Combustible', mantenimiento: 'Mantenimiento',
  paises: 'Países', datos: 'Datos', guia: 'Guía', foro: 'Foro', ajustes: 'Ajustes'};

export const sectionOf = tab => SECTIONS.find(s => s.tabs.includes(tab)) || SECTIONS[0];

/** Última pantalla abierta en cada sección, para volver a ella al tocar la sección. */
const lastTab = {};

/** Pinta las pantallas de la sección (arriba) y marca la sección activa (abajo). */
export function drawNav(tab, available) {
  const sec = sectionOf(tab);
  lastTab[sec.id] = tab;
  document.getElementById('tabs').innerHTML = String(html`${sec.tabs.filter(t => available[t]).map(t =>
    html`<a href="#${t}" class="${t === tab ? 'on' : ''}">${TAB_LABEL[t]}</a>`)}`);
  document.getElementById('secs').innerHTML = String(html`${SECTIONS.map(s =>
    html`<a href="#${lastTab[s.id] && available[lastTab[s.id]] ? lastTab[s.id] : s.tabs.find(t => available[t])}" class="${s === sec ? 'on' : ''}"><span aria-hidden="true">${s.icon}</span>${s.label}</a>`)}`);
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
      // con un tutorial abierto no se esconde: el tutorial desplaza la página y cuenta con la línea de pestañas
      header.classList.toggle('oculta', d > 0 && y > header.offsetHeight && !header.contains(document.activeElement) && !tourActive());
    });
  }, {passive: true});
  header.addEventListener('focusin', () => header.classList.remove('oculta')); // con teclado, no esconder lo enfocado
}
