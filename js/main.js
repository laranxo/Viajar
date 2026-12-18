// Arranque, navegación por pestañas (#hash) y despacho de eventos.
import {S, DB, loadState, loadDB, save, ensureScenario, stopSaving, optIn} from './model.js';
import {paintPass} from './calc.js';
import {claimWindow} from './onewin.js';
import {adoptBase, fitAll} from './fitdays.js';
import {loadProfiles, prunePhotos} from './profiles.js';
import {updateAll} from './online.js';
import {setRenderer, handler, render, commit, on} from './events.js';
import {$, toast, shortName, esc} from './util.js';
import {drawNav, autoHideHeader, goTo, screenOn} from './nav.js';
import {forumUrl} from './forum.js';
import {hiddenTabs, hiddenNote, hideBlocks} from './menu.js';
import {initScrollNav} from './scrollnav.js';
import {foldNotes, resetPages} from './components.js';
import {glueHelp} from './helpitems.js';
import {foldBlocks, initFold, openForPrint} from './fold.js';
import {maxify} from './maxi.js';
import {initInstall, promptInstall, onInstallChange, canInstall, isIOS, isInstalled, askUpdate, pendingVersion, applyUpdate, postponeUpdate, VERSION} from './install.js';
import {openChangelog} from './changelog.js';
import * as panel from './views/panel.js';
import * as ruta from './views/ruta.js';
import * as gastos from './views/gastos.js';
import * as enruta from './views/enruta.js';
import * as hoy from './views/hoy.js';
import * as ajustes from './views/ajustes.js';
import {initStats} from './stats.js';
import {loadRouteInfo} from './routeinfo.js';
import {openHelp, openItem} from './help.js';
import {openFeedback} from './feedback.js';
import {refreshTour, tourActive, startTour} from './tour.js';
import {html, tmd} from './html.js';
import {t, translateDom, startLang} from './i18n.js';
import {initTheme, applyTheme} from './theme.js';
import {localizeHtml} from './units.js';
import {initApoyo} from './apoyo.js';
import {supportFoot, linkCode} from './apoyoui.js';
import {catchGlobal, logError} from './errors.js';
import {persist} from './store.js';
import {flushNotes} from './osmnote.js';

/** Actualizar solo al abrir o al volver la conexión: si no lo has quitado en Ajustes › Privacidad ni el móvil está en ahorro de datos (A-18). */
const autoUpdate = () => optIn('autoUpdate') && !navigator.connection?.saveData;

/** Pantallas en el orden del menú. */
const NAMES = ['hoy', 'enruta', 'diario', 'papeles', 'panel', 'mapa', 'ruta', 'combustible', 'presupuesto', 'calendario', 'fronteras', 'escenarios',
  'gastos', 'paises', 'vehiculo', 'mantenimiento', 'datos', 'guia', 'ayuda', 'foro', 'ajustes', 'cuaderno', 'libro'];
// Las de cada día van con la app; las demás se cargan al abrirlas (A-15), del service worker también sin conexión
const VIEWS = {hoy, enruta, panel, ruta, gastos, ajustes};
const LAZY = {diario: () => import('./views/diario.js'), papeles: () => import('./views/papeles.js'), mapa: () => import('./views/mapa.js'),
  combustible: () => import('./views/combustible.js'), presupuesto: () => import('./views/presupuesto.js'), calendario: () => import('./views/calendario.js'),
  fronteras: () => import('./views/fronteras.js'), escenarios: () => import('./views/escenarios.js'), paises: () => import('./views/paises.js'),
  vehiculo: () => import('./views/vehiculo.js'), mantenimiento: () => import('./views/mantenimiento.js'), datos: () => import('./views/datos.js'),
  guia: () => import('./views/guia.js'), ayuda: () => import('./views/ayuda.js'), foro: () => import('./views/foro.js'),
  cuaderno: () => import('./views/cuaderno.js'), libro: () => import('./views/libro.js')};
/** Pantallas que solo salen si tienen lo que necesitan (sin cargarlas): el Foro con su dirección, el Libro con Pro. */
const ENABLED = {foro: () => !!forumUrl(), libro: () => screenOn('libro')};
let loadingView = null;
let current = null;

/** Pantallas que salen en el menú: las que no ocultó el usuario (Ajustes › Menú) y que tienen lo que necesitan
 *  (Foro, solo si la base trae su dirección). La abierta sale siempre, aunque se llegue a ella por un enlace. */
const shown = name => { const off = hiddenTabs(); return Object.fromEntries(NAMES.filter(k => (k === name || !off.has(k)) && (ENABLED[k]?.() ?? true)).map(k => [k, true])); };

function draw() {
  const name = NAMES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'panel';
  if (!VIEWS[name]) { // la primera vez que se abre: se carga y se pinta (si sigue siendo la pedida)
    if (loadingView !== name) {
      loadingView = name;
      LAZY[name]().then(m => { VIEWS[name] = m; }, e => {
        // sin el archivo (sin conexión y sin caché, o un fallo): se dice y, si sigue pedida, se vuelve al Panel
        logError(e, name, t('app.viewFail'));
        if (location.hash === '#' + name) location.hash = '#panel';
      }).finally(() => { loadingView = null; render(); });
    }
    return;
  }
  const v = VIEWS[name], changed = current !== v;
  if (current && changed) { current.leave?.(); resetPages(); }
  current = v;
  drawNav(name, shown(name));
  $('#scnSel').innerHTML = S.scenarios.map(s => `<option value="${esc(s.id)}" ${s.id === S.active ? 'selected' : ''}></option>`).join(''); // el id llega de copias y envíos: escapado
  [...$('#scnSel').options].forEach((o, i) => { o.textContent = shortName(S.scenarios[i].name); o.title = S.scenarios[i].name; });
  $('#net').textContent = navigator.onLine ? t('app.online') : t('app.offline');
  $('#net').classList.toggle('off', !navigator.onLine);
  const first = String(notice(name) || welcome(name)); // de una en una, para que el plan se vea (C-18): primero el aviso, luego la bienvenida y luego la del contador
  // al repintar la misma pantalla, las fichas abiertas (<details id>) siguen abiertas: escribir en una no la cierra
  const keep = changed ? [] : [...document.querySelectorAll('#main details[open][id]')].map(d => d.id); // i18n: no (selector)
  paintPass(true);
  try { $('#main').innerHTML = localizeHtml(first + String(first || tourActive() ? '' : ajustes.statsNote(name)) + String(hiddenNote(name)) + String(v.view()), S.settings); } // millas, galones… si se eligen
  finally { paintPass(false); }
  foldNotes($('#main'));
  glueHelp($('#main')); // después de plegar las notas: el «?» ya está en su sitio
  hideBlocks($('#main'), name); // después de plegar las notas: pliegue y nota son un solo elemento
  foldBlocks($('#main'), name); // bloques con título: ▸ para desplegar (los ocultos siguen ocultos)
  maxify($('#main')); // ⛶ en tablas, mapa del Panel y gráficos
  $('#main').insertAdjacentHTML('beforeend', String(supportFoot(name))); // después de plegar: que no caiga dentro de un bloque
  keep.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  v.after?.();
  if (changed) scrollTo(0, 0); // otra pantalla: se abre arriba; al repintar la misma, se queda donde estaba
  refreshTour();
}

/** Aviso sobre los datos (fuentes citadas, orientativos, sin responsabilidad): una vez, en el Panel, hasta «Entendido».
 *  Lo ven también quienes ya usaban la app. El texto completo sigue en Ajustes › Acerca de. */
function notice(name) {
  if (S.settings.noticeOk || name !== 'panel' || tourActive()) return '';
  return html`<div class="card welcome"><h3>${t('app.notice.title')}</h3>${tmd('app.notice')}
    <div class="row"><button class="pri" data-act="noticeOk">${t('app.notice.ok')}</button></div></div>`;
}

/** Tarjeta de bienvenida la primera vez: ofrece el tutorial de primeros pasos. */
function welcome(name) {
  if (S.settings.welcomed || name !== 'panel' || tourActive()) return '';
  return html`<div class="card welcome"><h3>${t('app.welcome.title')}</h3>
    <p>${t('app.welcome.text')}</p>
    <div class="row"><button class="pri" data-act="welcomeTour">${t('app.welcome.tour')}</button><a class="btn" href="#guia">${t('app.welcome.guide')}</a><button data-act="welcomeClose">${t('app.welcome.later')}</button></div></div>`;
}
on('click', 'welcomeTour', () => { S.settings.welcomed = true; save(); startTour('inicio'); });
on('click', 'noticeOk', () => { S.settings.noticeOk = true; return commit(); });
on('click', 'welcomeClose', () => { S.settings.welcomed = true; return commit(); });

/** Aviso de versión nueva: no se usa hasta que el usuario pulsa «Actualizar». */
function drawUpdate() {
  const el = $('#upd'), v = pendingVersion();
  el.hidden = !askUpdate();
  if (!el.hidden) el.innerHTML = String(html`<p id="updT"><b>${v ? t('app.update.askV', {v}) : t('app.update.ask')}</b> ${t('app.update.keep')}</p>
    <div class="row"><button class="pri" id="updYes">${t('app.update.yes')}</button><button id="updNo">${t('app.update.no')}</button><button id="updNews">${t('app.update.news')}</button></div>`);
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

/**
 * No se pudieron leer los datos guardados (fallo del almacenamiento del móvil): la app no arranca, para no
 * empezar vacía y guardar encima. «Reintentar» vuelve a abrirla; casi siempre basta.
 */
function readFailScreen(err) {
  window.xoStarted = true; // el vigilante de index.html no tiene que decir nada: esto ya lo explica
  logError(err, 'leer', false); // i18n: no (dónde, para el registro)
  const [p, b] = reloadBox(t('app.readFail'), t('app.retry'));
  p.className = 'bad';
  $('#main').replaceChildren(p, b);
}
/** Aviso con un botón principal que vuelve a abrir la app (recarga): [<p>, <button>]. */
function reloadBox(msg, btn) {
  const p = document.createElement('p'), b = document.createElement('button');
  p.textContent = msg;
  b.className = 'pri'; b.textContent = btn; b.onclick = () => location.reload();
  return [p, b];
}

/** La app se ha abierto en otra ventana: esta deja de guardar y lo tapa todo con el aviso y «Usar aquí». */
function otherWindowScreen() {
  stopSaving();
  const d = document.createElement('div'), [p, b] = reloadBox(t('app.otherWindow'), t('app.useHere'));
  d.id = 'otherWin'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true');
  d.append(p, b); document.body.append(d); b.focus();
}

async function start() {
  const lang = startLang(); // a la vez que el candado: no depende de la ventana
  await claimWindow(otherWindowScreen); // antes de leer: la ventana que ya estaba abierta deja de guardar
  await lang; // antes de leer: los nombres de serie («Mi viaje») salen ya en tu idioma (C-05)
  try { await Promise.all([loadState(), loadProfiles()]); } catch (e) { translateDom(); return readFailScreen(e); }
  translateDom(); // lo fijo de index.html (en español ya viene escrito: así se ve bien antes de cargar)
  persist(); // que Android no borre el diario si el móvil se queda sin espacio
  await loadDB(false);
  if (!DB) { window.xoStarted = true; $('#main').textContent = t('app.noDb'); return; }
  if (ensureScenario() + adoptBase() + fitAll()) await save(); // rutas base: días en noches por parada (js/fitdays.js)
  setTimeout(() => prunePhotos(S).catch(e => logError(e)), 20000); // fotos de días ya borrados (p. ej. en otro móvil): con la app ya abierta
  setRenderer(draw);
  const main = $('#main');
  main.addEventListener('click', dispatch('click', 'data-act'));
  main.addEventListener('change', dispatch('change', 'data-ch'));
  main.addEventListener('input', dispatch('input', 'data-in'));
  main.addEventListener('submit', dispatch('submit', 'data-sub'));
  $('#scnSel').addEventListener('change', e => { S.active = e.target.value; commit(); });
  history.scrollRestoration = 'manual'; // también con «atrás»: cada pantalla se abre arriba
  window.addEventListener('hashchange', async () => { if (!await linkCode()) render(); }); // #apoyo=código lleva a Ajustes
  window.addEventListener('online', () => { flushNotes(); if (autoUpdate()) updateAll(false, render); else render(); }); // y el aviso de conexión al día
  window.addEventListener('offline', render);
  // imprimir desde el menú del navegador también: la pantalla se prepara (beforePrint) y se despliega lo plegado
  window.addEventListener('beforeprint', () => { current?.beforePrint?.(); openForPrint(); });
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
    if (e.target.id === 'updYes') { e.target.disabled = true; e.target.textContent = t('app.update.doing'); applyUpdate(); }
    else if (e.target.id === 'updNo') { postponeUpdate(); toast(t('app.update.later')); }
    else if (e.target.id === 'updNews') openChangelog({since: VERSION});
  });
  inst.addEventListener('click', async () => {
    if (canInstall()) { if (await promptInstall() === 'accepted') toast(t('app.installing')); return; }
    goTo('ajustes', 'instalar');
  });
  if (await initApoyo()) applyTheme(); // el código de apoyo guardado, comprobado en el móvil (sin conexión)
  if (!await linkCode()) render();
  window.xoStarted = true; // ya se ve la app: el vigilante de arranque de index.html no salta
  if (navigator.onLine && autoUpdate()) updateAll(false, render);
  if (S.osmNotes?.some(n => !n.sent && !n.failed)) flushNotes(); // avisos a OSM que quedaron en cola sin conexión (D-13)
  // fichas de las rutas base (sin conexión, la copia del service worker): repinta solo las pantallas que las enseñan,
  // para no borrar lo que se esté escribiendo en otra
  loadRouteInfo().then(ok => { if (ok && ['ruta', 'cuaderno'].includes(location.hash.slice(1))) render(); }); // i18n: no (pantallas)
  initStats(); // contador anónimo (js/stats.js): como mucho un aviso por día, semana y mes
}
catchGlobal();
initTheme();
autoHideHeader();
initScrollNav();
initFold();
initInstall();
start();
