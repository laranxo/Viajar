// Tutoriales guiados: van de pestaña en pestaña resaltando cada control con una explicación.
// Si un control no está en pantalla (p. ej. aún no hay paradas en el mapa), el paso se muestra centrado.
// La burbuja va abajo (o arriba) y la página se desplaza para que el control quede a la vista: cabe en vertical y horizontal.
import {reveal} from './fold.js';
import {APP_NAME} from './util.js';
import {t} from './i18n.js';
import {inExample} from './profiles.js';
import {withExample} from './ejemploui.js';

/** Tutorial: nombre y pasos [pestaña, selector CSS del control (opcional), botón que se pulsa antes (opcional)]; títulos y
 *  textos en locales/ (tour.<nombre>.*), leídos al pintarse: salen en el idioma de cada momento. */
const tour = (name, steps) => ({
  get title() { return t(`tour.${name}.title`); },
  steps: steps.map(([tab, sel, click], i) => ({tab, sel, click, get text() { return t(`tour.${name}.${i}`, {app: APP_NAME}); }}))
});
/** Selector del título de un bloque por su «?» (la clave de su ayuda): no cambia aunque cambie el texto o el idioma. */
const head = id => `:is(h2, h3):has([data-hq="${id}"])`; // i18n: no (selector)
/** Entrar en Navegar y salir de él (el botón solo existe en el modo contrario: si ya estás, no se pulsa nada). */
const NAV_IN = '[data-act=driveOn]', NAV_OUT = '[data-act=driveOff]';

/** Cada paso: tab (pestaña), sel (selector CSS del control, opcional), click (selector de un botón que se pulsa, si está, al
 *  llegar al paso, p. ej. para entrar o salir de Navegar), text. */
export const TUTORIALS = {
  inicio: tour('inicio', [
    ['panel'],
    ['panel', '#scnSel'],
    ['vehiculo', '[data-act=vehAdd]'],
    ['vehiculo', 'input[data-k=cons]'],
    ['vehiculo', 'input[data-ch=tanks]'],
    ['ruta', '[data-act=newRoute]'],
    ['combustible', '.kpis'],
    ['presupuesto', '.kpis'],
    ['panel', '.kpis']
  ]),
  mapa: tour('mapa', [
    ['mapa', '#lmap'],
    ['mapa', 'form[data-sub=stopSearch]'],
    ['mapa', '.stoplist'],
    ['mapa', '[data-act=legsReal]'],
    ['mapa', '[data-act=tripExport]']
  ]),
  ruta: tour('ruta', [
    ['ruta', 'input[data-ch=scnName]'],
    ['ruta', 'form[data-sub=stopSearch]'],
    ['ruta', '.stoplist'],
    ['ruta', '[data-act=legsReal]'],
    ['ruta', 'input[data-ch=days]']
  ]),
  combustible: tour('combustible', [
    ['combustible', '#if'],
    ['combustible', head('combustible.ahorro')],
    ['combustible', head('combustible.repostajes')],
    ['combustible', head('combustible.donde')]
  ]),
  presupuesto: tour('presupuesto', [
    ['presupuesto', '.kpis'],
    ['presupuesto', 'table'],
    ['presupuesto', 'select[data-ch=greenCard]'],
    ['presupuesto', 'input[data-ch=margin]']
  ]),
  gastos: tour('gastos', [
    ['gastos', '#q_amt'],
    ['gastos', '#qf button[data-fuel]'], // i18n: no (selectores)
    ['gastos', '#qf .chips'] // i18n: no
  ]),
  enruta: tour('enruta', [
    ['enruta', '#secs'],
    ['enruta', '.now'],
    ['enruta', '#tr_i'],
    ['enruta', '#tr_l'],
    ['enruta', '.kpis']
  ]),
  diario: tour('diario', [
    ['diario', '[data-act=jNew]'],
    ['diario', '[data-act=dayEdit]'],
    ['diario', '.chart-cfg'],
    ['diario', '[data-act=jXlsx]']
  ]),
  paises: tour('paises', [
    ['paises', 'select[data-ch=country]'],
    ['paises', '.st'],
    ['paises', '.dat > summary'], // i18n: no
    ['paises', head('paises.seguridad')]
  ]),
  datos: tour('datos', [
    ['datos', '[data-act=updateNow]'],
    ['ajustes', '[data-act=backupDownload]']
  ]),
  navegar: tour('navegar', [
    ['mapa', '.mapmodes', NAV_OUT],
    ['mapa', 'label[for=gpxIn]', NAV_OUT],
    ['mapa', '[data-act=mapRoadbook]', NAV_OUT],
    ['mapa', NAV_IN, NAV_OUT],
    ['mapa', '.drive', NAV_IN],
    ['mapa', '[data-act=markHere]', NAV_IN],
    ['mapa', '[data-act=recToggle]', NAV_IN],
    ['mapa', NAV_OUT, NAV_IN]
  ]),
  sitios: tour('sitios', [
    ['mapa', head('mapa.sitios'), NAV_OUT],
    ['mapa', head('mapa.propio'), NAV_OUT],
    ['mapa', head('mapa.zonas'), NAV_OUT],
    ['mapa', head('mapa.gpx'), NAV_OUT]
  ]),
  hoy: tour('hoy', [
    ['hoy', head('hoy.gasto')],
    ['hoy', '#hf'],
    ['hoy', 'label[for=h_photo]'],
    ['hoy', '[data-act=hoyReport]']
  ]),
  papeles: tour('papeles', [
    ['fronteras', 'input[data-ch=check]'],
    ['papeles', '[data-act=docAdd]'],
    ['papeles', head('papeles.emergencia')],
    ['papeles', '#equipaje']
  ]),
  calendario: tour('calendario', [
    ['calendario', '#start'],
    ['calendario', head('calendario.epoca')],
    ['calendario', '[data-act=icsGet]'],
    ['escenarios', '[data-act=scnDup]'],
    ['cuaderno', head('cuaderno.notas')]
  ]),
  mantenimiento: tour('mantenimiento', [
    ['mantenimiento', '#m_odo'],
    ['mantenimiento', head('mantenimiento.historial')],
    ['mantenimiento', '#talleres']
  ]),
  ajustes: tour('ajustes', [
    ['ajustes', '#set_q'],
    ['ajustes', head('ajustes.apariencia')],
    ['ajustes', head('ajustes.menu')],
    ['ajustes', '#conduccion'],
    ['ajustes', head('ajustes.perfiles')],
    ['ajustes', head('ajustes.sincronizar')]
  ])
};

let state = null, watch = null, queued = false;

/** Empieza un tutorial por su nombre. */
export function startTour(name) {
  if (!TUTORIALS[name]) return;
  state = {name, i: 0};
  show();
}

/** true mientras hay un tutorial en marcha. */
export const tourActive = () => !!state;

/** Recoloca la burbuja en el siguiente fotograma (una vez aunque se pida varias): tras dibujar, girar o cambiar el contenido. */
export function refreshTour() {
  if (!state || queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; place(); });
}

function end() {
  state = null;
  document.getElementById('tour')?.remove();
  document.querySelector('.tour-hl')?.classList.remove('tour-hl');
  removeEventListener('resize', refreshTour);
  watch?.disconnect(); watch = null;
}

function show() {
  const T = TUTORIALS[state.name], st = T.steps[state.i];
  if (location.hash !== '#' + st.tab) location.hash = st.tab; // el cambio de pestaña vuelve a dibujar y llama a refreshTour
  // el botón del paso, después de ese pintado (hashchange va antes que este temporizador); su propio pintado recoloca la burbuja
  if (st.click) setTimeout(() => { if (state) { document.querySelector(st.click)?.click(); refreshTour(); } }, 50);
  let box = document.getElementById('tour');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tour';
    box.setAttribute('role', 'dialog');
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-tour]')?.dataset.tour;
      if (a === 'x') end();
      else if (a === 'prev' && state.i > 0) { state.i--; show(); }
      else if (a === 'ex') { // el mismo tutorial, ya en el ejemplo; si no se abre, vuelve el tutorial donde estaba
        const name = state.name; end();
        withExample(() => startTour(name)).then(ok => ok || startTour(name), () => startTour(name));
      }
      else if (a === 'next') { if (state.i < TUTORIALS[state.name].steps.length - 1) { state.i++; show(); } else end(); }
    });
    document.body.appendChild(box);
    addEventListener('resize', refreshTour); // al girar el móvil o cambiar la barra del navegador, recolocar
    // si la pantalla cambia de alto después de dibujarse (gráficos, fotos, textos plegados), el control se mueve
    watch = new ResizeObserver(refreshTour); watch.observe(document.getElementById('main'));
  }
  const last = state.i === T.steps.length - 1;
  box.innerHTML = '';
  const head = document.createElement('div'); head.className = 'tour-h';
  head.textContent = `${T.title} · ${state.i + 1}/${T.steps.length}`;
  const x = document.createElement('button'); x.className = 'sm'; x.dataset.tour = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', t('tour.close'));
  head.appendChild(x);
  const p = document.createElement('p'); p.textContent = st.text;
  const nav = document.createElement('div'); nav.className = 'row';
  if (state.i > 0) { const b = document.createElement('button'); b.className = 'sm'; b.dataset.tour = 'prev'; b.textContent = t('tour.prev'); nav.appendChild(b); }
  // al empezar, fuera del ejemplo: hacerlo con el viaje de ejemplo, que tiene algo en cada pantalla
  if (state.i === 0 && !inExample()) { const e = document.createElement('button'); e.className = 'sm'; e.dataset.tour = 'ex'; e.textContent = '🎓 ' + t('ej.tour'); nav.appendChild(e); }
  const n = document.createElement('button'); n.className = 'sm pri'; n.dataset.tour = 'next'; n.textContent = last ? t('tour.end') : t('tour.next'); nav.appendChild(n); // i18n: no (clases)
  box.append(head, p, nav);
  refreshTour();
}

const GAP = 10; // separación entre la burbuja, el control y los bordes

/**
 * Franja libre de la pantalla: entre lo fijo de arriba (zona segura y, si la cabecera va pegada, lo que muestra al
 * subir; se reserva aunque ahora esté escondida, porque al desplazar puede volver) y el menú de abajo (si va abajo).
 */
function freeBand() {
  const css = getComputedStyle(document.documentElement), hdr = document.querySelector('header'), hcs = hdr && getComputedStyle(hdr);
  const head = hcs && /fixed|sticky/.test(hcs.position) ? (parseFloat(hcs.top) || 0) + hdr.offsetHeight : 0;
  const secs = document.getElementById('secs')?.getBoundingClientRect();
  return {top: Math.max(parseFloat(css.scrollPaddingTop) || 0, head) + GAP,
    // el menú solo resta abajo; en tablet y ordenador va a la izquierda, de arriba abajo (app.css)
    bottom: (secs?.height && secs.top > innerHeight / 2 && secs.top < innerHeight ? secs.top : innerHeight) - GAP};
}

/**
 * Coloca la burbuja pegada abajo (o arriba) de la franja libre y desplaza la página para que el control quede en el
 * hueco que deja: centrado si cabe y, si es más alto, se ve su principio. Así nunca tapa el control ni sale de la
 * pantalla; si el texto no cabe, la burbuja tiene su propia barra de desplazamiento.
 */
function place() {
  if (!state) return;
  const st = TUTORIALS[state.name].steps[state.i], box = document.getElementById('tour');
  document.querySelector('.tour-hl')?.classList.remove('tour-hl');
  const isFixed = e => getComputedStyle(e).position === 'fixed';
  // primero en la pantalla (#main): un selector general como «select» no debe dar con el de la cabecera
  const pick = root => [...root.querySelectorAll(st.sel)].find(e => e.checkVisibility?.() ?? (e.offsetParent !== null || isFixed(e))); // checkVisibility: lo de un «Más» cerrado no se ve
  const main = document.getElementById('main');
  // un control dentro de un bloque plegado: se despliega el bloque (solo en pantalla) para enseñarlo
  const el = st.sel ? pick(main) || pick(document) || (reveal(main.querySelector(st.sel) || main) ? pick(main) : null) : null;
  const {top: T, bottom: B} = freeBand();
  box.style.maxHeight = Math.round((B - T) * .6) + 'px'; // deja al menos el 40 % para el control; el texto largo se desplaza dentro
  const h = box.offsetHeight, Z = B - T - h - GAP; // Z: alto del hueco para el control
  const at = y => { box.style.top = Math.max(T, Math.min(y, B - h)) + 'px'; };
  if (!el) return at((T + B - h) / 2);
  el.classList.add('tour-hl');
  const r = el.getBoundingClientRect();
  if (isFixed(el)) return at(r.top + r.height / 2 > (T + B) / 2 ? T : B - h); // no se mueve con la página: al lado contrario
  el.scrollIntoView({block: 'nearest', inline: 'nearest'}); // contenedores con desplazamiento propio (tablas anchas)
  // hueco que deja la burbuja abajo (a mano del pulgar) o arriba; covered: px del control que quedan fuera del hueco
  const down = {y: B - h, from: T}, up = {y: T, from: T + h + GAP};
  const covered = d => { const q = el.getBoundingClientRect(), end = q.top + Math.min(q.height, Z); return Math.max(0, d.from - q.top) + Math.max(0, end - (d.from + Z)); };
  const aim = d => { const q = el.getBoundingClientRect(); scrollBy({top: q.top - d.from - Math.max(0, (Z - q.height) / 2), behavior: 'instant'}); return covered(d); };
  // al principio o al final de la página puede no desplazarse lo bastante: entonces se prueba arriba
  let best = down;
  const miss = aim(down);
  if (miss) { if (aim(up) < miss) best = up; else aim(down); }
  at(best.y);
}
