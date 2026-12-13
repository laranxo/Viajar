// Arranque, navegación por pestañas (#hash) y despacho de eventos.
import {S, DB, loadState, loadDB, save, newScenario} from './model.js';
import {updateAll} from './online.js';
import {setRenderer, handler, render, commit} from './events.js';
import {$, toast, shortName} from './util.js';
import {drawNav, autoHideHeader} from './nav.js';
import {initScrollNav} from './scrollnav.js';
import {foldNotes} from './components.js';
import {initInstall, promptInstall, onInstallChange, canInstall, isIOS, isInstalled, askUpdate, pendingVersion, applyUpdate, postponeUpdate} from './install.js';
import * as panel from './views/panel.js';
import * as mapa from './views/mapa.js';
import * as ruta from './views/ruta.js';
import * as combustible from './views/combustible.js';
import * as presupuesto from './views/presupuesto.js';
import * as calendario from './views/calendario.js';
import * as escenarios from './views/escenarios.js';
import * as gastos from './views/gastos.js';
import * as paises from './views/paises.js';
import * as vehiculo from './views/vehiculo.js';
import * as mantenimiento from './views/mantenimiento.js';
import * as enruta from './views/enruta.js';
import * as diario from './views/diario.js';
import * as hoy from './views/hoy.js';
import * as papeles from './views/papeles.js';
import * as datos from './views/datos.js';
import * as guia from './views/guia.js';
import * as ajustes from './views/ajustes.js';
import * as foro from './views/foro.js';
import * as fronteras from './views/fronteras.js';
import * as ayuda from './views/ayuda.js';
import {openHelp, openItem} from './help.js';
import {openFeedback} from './feedback.js';
import {refreshTour, tourActive, startTour} from './tour.js';
import {html} from './html.js';
import {initTheme} from './theme.js';
import {catchGlobal, logError} from './errors.js';
import {persist} from './store.js';

const VIEWS = {hoy, enruta, diario, papeles, panel, mapa, ruta, combustible, presupuesto, calendario, fronteras, escenarios, gastos, paises, vehiculo, mantenimiento, datos, guia, ayuda, foro, ajustes};
let current = null;

/** Pantallas que salen en el menú: alguna depende de los datos (Foro, solo si la base trae su dirección). */
const shown = () => Object.fromEntries(Object.entries(VIEWS).filter(([, v]) => v.enabled?.() ?? true));

function draw() {
  const name = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'panel';
  const v = VIEWS[name], changed = current !== v;
  if (current && changed) current.leave?.();
  current = v;
  const views = shown();
  drawNav(name, views);
  $('#scnSel').innerHTML = S.scenarios.map(s => `<option value="${s.id}" ${s.id === S.active ? 'selected' : ''}></option>`).join('');
  [...$('#scnSel').options].forEach((o, i) => { o.textContent = shortName(S.scenarios[i].name); o.title = S.scenarios[i].name; });
  $('#net').textContent = navigator.onLine ? 'con conexión' : 'sin conexión';
  $('#net').classList.toggle('off', !navigator.onLine);
  $('#main').innerHTML = String(welcome(name)) + String(v.view());
  foldNotes($('#main'));
  v.after?.();
  if (changed) scrollTo(0, 0); // otra pantalla: se abre arriba; al repintar la misma, se queda donde estaba
  refreshTour();
}

/** Tarjeta de bienvenida la primera vez: ofrece el tutorial de primeros pasos. */
function welcome(name) {
  if (S.settings.welcomed || name !== 'panel' || tourActive()) return '';
  return html`<div class="card welcome"><h3>👋 Bienvenido a Xeito Overland</h3>
    <p>Planifica rutas overland con combustible, presupuesto, calendario y datos de cada país, sin conexión. ¿Te enseño cómo en 2 minutos?</p>
    <div class="row"><button class="pri" data-act="welcomeTour">▶ Empezar tutorial</button><a class="btn" href="#guia">Leer la guía</a><button data-act="welcomeClose">Ahora no</button></div></div>`;
}

/** Aviso de versión nueva: no se usa hasta que el usuario pulsa «Actualizar». */
function drawUpdate() {
  const el = $('#upd'), v = pendingVersion();
  el.hidden = !askUpdate();
  if (!el.hidden) el.innerHTML = String(html`<p id="updT"><b>Hay una versión nueva de la app${v ? ` (${v})` : ''}.</b> ¿Actualizar ahora? Tus datos y viajes se conservan.</p>
    <div class="row"><button class="pri" id="updYes">Actualizar</button><button id="updNo">Más tarde</button></div>`);
}

/** Delegación: data-act (clic), data-ch (cambio), data-in (cada tecla) y data-sub (formulario) → manejadores registrados con on(). */
function dispatch(type, attr) {
  return e => {
    const el = e.target.closest(`[${attr}]`);
    if (!el) return;
    const fn = handler(type, el.getAttribute(attr));
    if (!fn) return;
    if (type === 'submit') e.preventDefault();
    const fail = err => logError(err, `${type}/${el.getAttribute(attr)}`);
    try { Promise.resolve(fn(el, e)).catch(fail); } catch (err) { fail(err); } // fallos síncronos y asíncronos
  };
}

/** Etiquetas de columna para las tablas que se apilan en el móvil: cada celda lleva el título de su columna en data-l.
 * Se calcula una vez por tabla (no por celda): con miles de apuntes, buscar la cabecera celda a celda tardaba segundos. */
function labelStackedTables() {
  new MutationObserver(() => {
    for (const t of document.querySelectorAll('table.stack')) {
      const head = t.rows[0]; if (!head || !t.querySelector('td:not([data-l])')) continue;
      const names = [...head.cells].flatMap(c => Array(c.colSpan).fill(c.textContent));
      for (const r of [...t.rows].slice(1)) {
        let i = 0;
        for (const c of r.cells) { if (c.tagName === 'TD' && !c.hasAttribute('data-l')) c.dataset.l = names[i] || ''; i += c.colSpan; }
      }
    }
  }).observe(document.documentElement, {childList: true, subtree: true});
}

async function start() {
  await loadState();
  persist(); // que Android no borre el diario si el móvil se queda sin espacio
  await loadDB(false);
  if (!DB) { $('#main').textContent = 'No se pudo cargar la base de datos. Abre la app una vez con conexión.'; return; }
  if (!S.scenarios.length) { DB.routes.forEach(r => S.scenarios.push(newScenario(r))); S.active = S.scenarios[0].id; await save(); }
  setRenderer(draw);
  const main = $('#main');
  main.addEventListener('click', dispatch('click', 'data-act'));
  main.addEventListener('change', dispatch('change', 'data-ch'));
  main.addEventListener('input', dispatch('input', 'data-in'));
  main.addEventListener('submit', dispatch('submit', 'data-sub'));
  $('#scnSel').addEventListener('change', e => { S.active = e.target.value; commit(); });
  history.scrollRestoration = 'manual'; // también con «atrás»: cada pantalla se abre arriba
  window.addEventListener('hashchange', render);
  window.addEventListener('online', () => updateAll(false, render));
  window.addEventListener('offline', render);
  labelStackedTables();
  $('#helpBtn').addEventListener('click', () => openHelp(location.hash.slice(1) || 'panel', startTour));
  // «?» de cada bloque: en captura y sin la acción por defecto, para que dentro de un <summary> no pliegue ni despliegue
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hq]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    openItem(b.dataset.hq);
  }, true);
  // «💡 Sugerir o avisar» (data-fb): en pantallas, ventanas de ayuda y avisos. Tras el cierre de la ventana de la que sale.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fb]');
    if (b) openFeedback(b.dataset.fb, b.dataset.about || '');
  });
  const inst = $('#instBtn');
  // En iPhone no hay diálogo de instalación: el botón lleva a los pasos de Ajustes › Instalar en el móvil.
  const iosHelp = isIOS() && !isInstalled();
  const showInst = () => { inst.hidden = !canInstall() && !iosHelp; };
  // Solo Ajustes muestra el estado de instalación y de versión: repintar otra pantalla borraría lo que se esté escribiendo.
  onInstallChange(() => { showInst(); drawUpdate(); if (location.hash === '#ajustes') render(); });
  showInst();
  $('#upd').addEventListener('click', e => {
    if (e.target.id === 'updYes') { e.target.disabled = true; e.target.textContent = 'Actualizando…'; applyUpdate(); }
    else if (e.target.id === 'updNo') { postponeUpdate(); toast('Puedes actualizar cuando quieras en Ajustes › Acerca de.'); }
  });
  inst.addEventListener('click', async () => {
    if (canInstall()) { if (await promptInstall() === 'accepted') toast('Instalando… aparecerá en el cajón de aplicaciones'); return; }
    const show = () => $('#instalar')?.scrollIntoView();
    if (location.hash === '#ajustes') return show();
    addEventListener('hashchange', show, {once: true}); // después de pintar Ajustes (render se apuntó antes)
    location.hash = 'ajustes';
  });
  render();
  if (navigator.onLine) updateAll(false, render);
}
catchGlobal();
initTheme();
autoHideHeader();
initScrollNav();
initInstall();
start();
