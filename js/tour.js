// Tutoriales guiados: van de pestaña en pestaña resaltando cada control con una explicación.
// Si un control no está en pantalla (p. ej. aún no hay paradas en el mapa), el paso se muestra centrado.
// La burbuja va abajo (o arriba) y la página se desplaza para que el control quede a la vista: cabe en vertical y horizontal.
import {reveal} from './fold.js';
import {APP_NAME} from './util.js';

/** Cada paso: tab (pestaña), sel (selector CSS del control, opcional), text. */
export const TUTORIALS = {
  inicio: {title: 'Primeros pasos', steps: [
    {tab: 'panel', text: `Bienvenido a ${APP_NAME}. En 2 minutos verás cómo preparar un viaje: vehículo, ruta, combustible y presupuesto. Puedes salir cuando quieras con ✕.`},
    {tab: 'panel', sel: '#scnSel', text: 'Este es el escenario activo: una versión del viaje. Vienen 5 rutas base (4 del Norte de África y 1 por los Balcanes y Turquía); todo lo que ves se calcula para el escenario elegido aquí.'},
    {tab: 'vehiculo', sel: '[data-act=vehAdd]', text: 'Primero, el vehículo. El bus Xeito es solo un ejemplo: pulsa «＋ Añadir mi vehículo» y elige el tipo del tuyo. Puedes tener varios y elegir el activo arriba; «Duplicar» copia el actual para cambiar solo lo que difiera.'},
    {tab: 'vehiculo', sel: 'input[data-k=cons]', text: 'Consumo de referencia en carretera convencional, en litros cada 100 km. La app lo multiplica por el factor de cada tipo de vía.'},
    {tab: 'vehiculo', sel: 'input[data-ch=tanks]', text: 'Depósitos separados por +. La capacidad útil es la suma menos la reserva: es lo que decide si llegas a la siguiente gasolinera.'},
    {tab: 'ruta', sel: '#preset', text: 'En Ruta cargas una ruta base o editas los tramos uno a uno: desde, hasta, tipo de vía, km y peajes o ferris.'},
    {tab: 'combustible', sel: '.kpis', text: 'Combustible: litros, repostajes recomendados y el ahorro frente a llenar sin mirar precios.'},
    {tab: 'presupuesto', sel: '.kpis', text: 'Presupuesto completo en tres hipótesis. Los avisos de abajo dicen qué datos faltan o qué riesgos hay.'},
    {tab: 'panel', sel: '.kpis', text: 'Y en el Panel tienes el resumen. El botón «?» de arriba te da la ayuda de cada pantalla y la guía completa con más tutoriales.'}
  ]},
  mapa: {title: 'Planificar una ruta en el mapa', steps: [
    {tab: 'mapa', sel: '#lmap', text: 'El mapa necesita conexión para el callejero y el buscador. Arriba a la derecha del mapa eliges capas: ruta, ferris, fronteras, gasolineras…'},
    {tab: 'mapa', sel: 'form[data-sub=stopSearch]', text: 'Escribe un pueblo, una dirección o unas coordenadas, o pega un enlace de Google Maps u OsmAnd, y pulsa «Añadir». 📍 añade donde estás. También puedes tocar el mapa y pulsar «Añadir a la ruta».'},
    {tab: 'mapa', sel: '.stoplist', text: 'Tus paradas, numeradas como en el mapa: es la misma ruta que en la pestaña Ruta. Arrastra ⠿ para ordenarlas.'},
    {tab: 'mapa', sel: '[data-act=legsReal]', text: '«Calcular km reales» traza la ruta por carretera. Con tu clave gratuita de OpenRouteService (en Ajustes) usa el perfil de tu vehículo: camión (altura, anchura y peso) si pasa de 3,5 t o 3 m de alto, si no turismo.'},
    {tab: 'mapa', sel: '[data-act=gpxScenario]', text: 'Exporta a GPX para navegarla en OsmAnd sin conexión, con repostajes, fronteras y ferris marcados.'}
  ]},
  ruta: {title: 'Editar las paradas y los tramos', steps: [
    {tab: 'ruta', sel: 'input[data-ch=scnName]', text: 'Nombre del escenario activo.'},
    {tab: 'ruta', sel: 'form[data-sub=stopSearch]', text: 'Añade paradas: pueblo, dirección, coordenadas o un enlace pegado. En «Dónde va» eliges si es la salida, la llegada o una parada por el camino.'},
    {tab: 'ruta', sel: '.stoplist', text: 'Las paradas en orden; arrastra ⠿ para moverlas. Entre cada dos, su tramo: tócalo para cambiar el tipo de vía (autopista, montaña, pista, arena…), los km, el ferri o las noches.'},
    {tab: 'ruta', sel: '[data-act=legsReal]', text: 'Con conexión, calcula los km reales por carretera de todos los tramos.'},
    {tab: 'ruta', sel: 'input[data-ch=days]', text: 'Días en cada país: cuentan para comida, camping, seguros por periodos y límites de visado.'}
  ]},
  combustible: {title: 'Combustible y ahorro', steps: [
    {tab: 'combustible', sel: '#if', text: 'Con cuánto combustible sales. Cambia el primer repostaje y el ahorro.'},
    {tab: 'combustible', sel: 'h2', text: 'El ahorro compara repostar con cabeza (comprar lo justo antes de un país más barato) con llenar cada vez que te acercas a la reserva.'},
    {tab: 'combustible', sel: 'table', text: 'Repostajes simulados: dónde, cuántos litros, precio local y coste. Es tu plan de repostaje.'},
    {tab: 'combustible', text: 'Más abajo, «Dónde repostar» avisa del tramo más largo sin gasolinera segura en el Sáhara y Mauritania. Si no cabe en tu capacidad útil, lleva bidones.'}
  ]},
  presupuesto: {title: 'Presupuesto, seguros y Carta Verde', steps: [
    {tab: 'presupuesto', sel: '.kpis', text: 'Total probable, por persona, por día y por km.'},
    {tab: 'presupuesto', sel: 'table', text: 'Cada categoría en las tres hipótesis. Los ferris, visados y aduanas son puntuales; combustible, vida y peajes, recurrentes.'},
    {tab: 'presupuesto', sel: 'select[data-ch=greenCard]', text: 'Si tu Carta Verde cubre Marruecos o Túnez (código sin tachar), márcalo y se quita el seguro fronterizo.'},
    {tab: 'presupuesto', sel: 'input[data-ch=hyp]', text: 'Hipótesis: multiplicadores de combustible, vida y km, y un colchón fijo en euros. Así ves el rango real del viaje.'}
  ]},
  gastos: {title: 'Apuntar gastos durante el viaje', steps: [
    {tab: 'gastos', sel: '#e_amt', text: 'Importe en la moneda local. La app lo pasa a euros con el cambio guardado.'},
    {tab: 'gastos', sel: 'details.fx summary', text: 'Si es combustible, despliega «Datos del repostaje» y pon litros, km y si llenaste: así sale tu consumo real.'},
    {tab: 'gastos', sel: '#exf button.pri', text: '«Apuntar» y listo. Arriba verás lo gastado, el gasto por día y la previsión final al ritmo real.'}
  ]},
  enruta: {title: 'Usar la app durante el viaje', steps: [
    {tab: 'enruta', sel: '#secs', text: 'Abajo, las secciones: Ruta, Viaje, Dinero, Vehículo y Países (las que no uses se quitan en Ajustes › Menú). Arriba, las pantallas de la sección y, a la derecha, 💬 Foro, ⚙️ Ajustes y ? Ayuda.'},
    {tab: 'enruta', sel: '#tr_i', text: 'El tramo donde estás. Avanza solo con el cuentakilómetros que apuntas en Hoy; si te desvías, elígelo a mano o pulsa «Llegué ▶».'},
    {tab: 'enruta', sel: '#tr_l', text: 'Los litros que llevas, si los sabes. Si no, se usan los de la simulación.'},
    {tab: 'enruta', sel: '.kpis', text: 'Km hechos, los que quedan y tu autonomía real con lo que llevas.'}
  ]},
  diario: {title: 'Diario del viaje', steps: [
    {tab: 'diario', sel: '#j_sel', text: 'Un diario por viaje. «＋ Diario» crea otro; todo lo que apuntes va al activo.'},
    {tab: 'diario', sel: '[data-act=dayEdit]', text: 'Cada día se apunta en Hoy: km del cuentakilómetros, dónde dormís y 📍. Para corregir uno pasado, toca ✎ en su fila.'},
    {tab: 'diario', sel: '.chart-cfg', text: 'Configura cada gráfico: qué (gastos, ingresos, balance), cómo agrupar y la medida.'},
    {tab: 'diario', sel: '[data-act=jXlsx]', text: 'Descarga todo en Excel para analizarlo a vuestro aire.'}
  ]},
  paises: {title: 'Revisar y corregir datos de un país', steps: [
    {tab: 'paises', sel: 'select[data-ch=country]', text: 'Elige el país.'},
    {tab: 'paises', sel: '.st', text: 'Cada dato lleva estado (confirmado, estimado, contradictorio, pendiente o usuario), fuente y fecha.'},
    {tab: 'paises', sel: 'details summary', text: 'Si tienes un dato mejor, «Corregir con dato propio». El original se conserva y puedes volver a él.'}
  ]},
  datos: {title: 'Actualizar y hacer copias', steps: [
    {tab: 'datos', sel: '[data-act=updateNow]', text: 'Con conexión trae divisas, km reales, gasolineras de OpenStreetMap y la última base de datos.'},
    {tab: 'ajustes', sel: '[data-act=backupDownload]', text: 'Descarga una copia de seguridad (archivo JSON) antes de viajar. Con «Restaurar copia» la recuperas en otro móvil.'}
  ]}
};

let state = null, watch = null, queued = false;

/** Empieza un tutorial por su nombre. */
export function startTour(name) {
  if (!TUTORIALS[name]) return;
  state = {name, i: 0};
  show();
}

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
  const t = TUTORIALS[state.name], st = t.steps[state.i];
  if (location.hash !== '#' + st.tab) location.hash = st.tab; // el cambio de pestaña vuelve a dibujar y llama a refreshTour
  let box = document.getElementById('tour');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tour';
    box.setAttribute('role', 'dialog');
    box.addEventListener('click', e => {
      const a = e.target.closest('[data-tour]')?.dataset.tour;
      if (a === 'x') end();
      else if (a === 'prev' && state.i > 0) { state.i--; show(); }
      else if (a === 'next') { if (state.i < TUTORIALS[state.name].steps.length - 1) { state.i++; show(); } else end(); }
    });
    document.body.appendChild(box);
    addEventListener('resize', refreshTour); // al girar el móvil o cambiar la barra del navegador, recolocar
    // si la pantalla cambia de alto después de dibujarse (gráficos, fotos, textos plegados), el control se mueve
    watch = new ResizeObserver(refreshTour); watch.observe(document.getElementById('main'));
  }
  const last = state.i === t.steps.length - 1;
  box.innerHTML = '';
  const head = document.createElement('div'); head.className = 'tour-h';
  head.textContent = `${t.title} · ${state.i + 1}/${t.steps.length}`;
  const x = document.createElement('button'); x.className = 'sm'; x.dataset.tour = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Cerrar tutorial');
  head.appendChild(x);
  const p = document.createElement('p'); p.textContent = st.text;
  const nav = document.createElement('div'); nav.className = 'row';
  if (state.i > 0) { const b = document.createElement('button'); b.className = 'sm'; b.dataset.tour = 'prev'; b.textContent = '← Anterior'; nav.appendChild(b); }
  const n = document.createElement('button'); n.className = 'sm pri'; n.dataset.tour = 'next'; n.textContent = last ? 'Terminar' : 'Siguiente →'; nav.appendChild(n);
  box.append(head, p, nav);
  refreshTour();
}

const GAP = 10; // separación entre la burbuja, el control y los bordes

/**
 * Franja libre de la pantalla: entre lo fijo de arriba (zona segura y, si la cabecera va pegada, lo que muestra al
 * subir; se reserva aunque ahora esté escondida, porque al desplazar puede volver) y el menú de abajo.
 */
function freeBand() {
  const css = getComputedStyle(document.documentElement), hdr = document.querySelector('header'), hcs = hdr && getComputedStyle(hdr);
  const head = hcs && /fixed|sticky/.test(hcs.position) ? (parseFloat(hcs.top) || 0) + hdr.offsetHeight : 0;
  const secs = document.getElementById('secs')?.getBoundingClientRect();
  return {top: Math.max(parseFloat(css.scrollPaddingTop) || 0, head) + GAP,
    bottom: (secs?.height && secs.top < innerHeight ? secs.top : innerHeight) - GAP};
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
  const pick = root => [...root.querySelectorAll(st.sel)].find(e => e.offsetParent !== null || isFixed(e));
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
