// Bloques plegables (pedido por Manu el 2026-12-13): los bloques largos o de consulta salen plegados, solo con su
// título, y se despliegan al tocarlo. Así cada pantalla empieza más corta y hay menos que desplazar. Lo que el usuario
// abre o cierra vale mientras sigue en la pantalla: al volver a ella sale otra vez como de serie (Manu 2026-12-21).
// Nunca se pliegan avisos, fuentes ni lo que se apunta a diario.
import {t} from './i18n.js';

/**
 * Bloques que empiezan plegados, por el id de su «?». Cada id debe tener su «?» en un título h2/h3 (la e2e lo comprueba).
 * Si un id sale varias veces en la pantalla (como los apartados de datos de Países), se pliegan todos.
 */
export const FOLDED = [
  'mapa.propio', 'mapa.zonas', 'mapa.gpx',
  'escenarios.variables',
  'diario.exportar', 'diario.compartir',
  'presupuesto.hipotesis', 'presupuesto.parametros', 'presupuesto.paises', 'presupuesto.garantias',
  'gastos.real',
  'vehiculo.factores',
  'combustible.ahorro', 'combustible.paises', 'combustible.autonomia', 'combustible.agua',
  'mantenimiento.talleres',
  'paises.datos', 'paises.fronteras', 'paises.ferris', 'paises.lugares', 'paises.nuevo',
  'datos.tipos', 'datos.historico', 'datos.notas',
  'ajustes.accesibilidad', 'ajustes.menu', 'ajustes.conduccion', 'ajustes.calculos', 'ajustes.partidas', 'ajustes.servicios', 'ajustes.perfiles', 'ajustes.copia',
  'ajustes.fotos', 'ajustes.movil', 'ajustes.regiones', 'ajustes.instalar', 'ajustes.apoyo', 'ajustes.acerca', 'ajustes.privacidad'
];

const HEAD = /^H[1-4]$/;
/**
 * Título y cuerpo del bloque de un «?» que está en un título: si el título abre una tarjeta (o un envoltorio, box), el
 * cuerpo es el resto de la tarjeta (salvo en las columnas de cols2, que no son tarjetas); si no, lo que le sigue
 * hasta el siguiente título del mismo nivel o el siguiente bloque con su propio «?». Los «?» de un <summary> ya se pliegan solos; los de esquina o sueltos no tienen título.
 */
export function foldParts(btn, root) {
  const head = btn.closest('h2, h3, h4'); // i18n: no (selector)
  if (!head) return null;
  const box = head.parentElement, first = [...box.children].find(e => !e.classList.contains('hq'));
  // las columnas de las pantallas anchas (cols2 de js/components.js) y la hoja del mapa no son tarjetas: sus títulos van por hermanos
  if (box !== root && first === head && !box.matches('.cols2 > *, .sheet-body')) return {head, box, body: [...box.children].filter(e => e !== head && !e.classList.contains('hq'))}; // i18n: no (selector)
  const lvl = +head.tagName[1], body = [];
  for (let n = head.nextElementSibling; n && !(HEAD.test(n.tagName) && +n.tagName[1] <= lvl) && !n.querySelector('.hq'); n = n.nextElementSibling) body.push(n);
  return {head, body};
}

/** Lo abierto o plegado en la visita a la pantalla (clave → abierto): bloques tocados, abiertos por un enlace o un
 *  tutorial (reveal), «Desplegar todo» / «Plegar todo» y grupos de foldGroups (js/components.js). Sigue así al repintarla
 *  (al escribir, al cambiar de país en Países…), no se guarda y se olvida al cambiar de pantalla: al volver, todo sale
 *  como de serie (Manu 2026-12-21: «que las secciones aparezcan plegadas al volver, no como ahora que recuerda la
 *  última situación»). */
const visit = new Map();
let visitOn = null;
/** Antes de pintar una pantalla: si es otra, empieza una visita nueva (todo como de serie). */
export const startVisit = screen => { if (visitOn !== screen) { visit.clear(); visitOn = screen; } };
/** Lo abierto o plegado en esta visita (undefined si no se tocó), para los grupos de foldGroups. */
export const visitOpen = key => visit.get(key);
/** Apunta lo abierto o plegado en esta visita, sin guardarlo. */
export const setVisitOpen = (key, open) => { visit.set(key, open); };

/** ¿Está abierto el bloque? Lo de esta visita; si no se tocó, abierto salvo los de FOLDED. */
const isOpen = (key, id) => visit.get(key) ?? !FOLDED.includes(id);

/** Clave de un bloque en la visita: su id; si el id se repite en la pantalla, el apartado que diga su título
 *  (data-fold, p. ej. la categoría en los datos de Países) o, si no lo dice, el orden (id#n). Con el orden solo, al
 *  cambiar de país se abría otra categoría: la que caía en el mismo puesto. */
export const foldKey = (id, n, sub) => sub ? `${id}#${sub}` : n ? `${id}#${n}` : id;

function show(b, open) {
  b.head.classList.toggle('fold-open', open);
  b.btn.setAttribute('aria-expanded', open);
  b.btn.setAttribute('aria-label', t(open ? 'fold.close' : 'fold.open', {t: b.name})); // i18n: claves fold.* — con el título: el lector no lee diez «Desplegar» iguales (C-16)
  b.body.forEach(e => e.classList.toggle('fold-off', !open));
}

/** Título de un bloque tal como se lee, sin su ▸ ni su «?». */
function headName(head) {
  const c = head.cloneNode(true);
  c.querySelectorAll('.hq, .fold-b').forEach(x => x.remove()); // i18n: no (selector)
  return c.textContent.replace(/\s+/g, ' ').trim();
}

/** Bloques plegables de la pantalla pintada, por título. */
const blocks = new WeakMap();

/**
 * Hace plegables los bloques con título de la pantalla pintada: un ▸ delante del título, que despliega o pliega el
 * bloque entero (también tocando el título). El «?» sigue a la vista con el bloque plegado.
 */
export function foldBlocks(root, screen) {
  const seen = {};
  for (const q of root.querySelectorAll('.hq[data-hq]')) {
    const id = q.dataset.hq;
    if (!id.startsWith(screen + '.')) continue;
    const parts = foldParts(q, root);
    if (!parts || !parts.body.length || blocks.has(parts.head)) continue;
    const n = seen[id] = (seen[id] ?? -1) + 1, key = foldKey(id, n, parts.head.dataset.fold);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fold-b'; // i18n: no (clase)
    parts.head.prepend(btn);
    parts.head.classList.add('fold-h');
    const b = {...parts, btn, key, name: headName(parts.head)};
    blocks.set(parts.head, b);
    show(b, isOpen(key, id));
  }
  syncAll();
}

/** Despliega o pliega un bloque durante la visita, sin repintar la pantalla (no se pierde lo que se esté escribiendo). */
function toggle(b) {
  const open = !opened(b);
  show(b, open);
  visit.set(b.key, open);
  syncAll();
}

const opened = b => b.head.classList.contains('fold-open');

/** Bloques plegables a la vista en la pantalla (sin los ocultos en Ajustes › Menú). */
const onScreen = () => [...document.querySelectorAll('#main .fold-h')].map(h => blocks.get(h)).filter(b => b && !b.head.closest('.blk-off')); // i18n: no (selector)

/** Qué hace el botón de todos: con alguno plegado, despliega todos; con todos abiertos, los pliega. Pura (pruebas). */
export const allAction = opens => opens.length < 2 ? null : opens.every(Boolean) ? 'close' : 'open';

let allBtn = null;
/** Pone al día el botón de plegar o desplegar todos: solo sale con dos o más bloques plegables en la pantalla. */
function syncAll() {
  if (!allBtn) return;
  const act = allAction(onScreen().map(opened));
  allBtn.hidden = !act;
  document.body.classList.toggle('pliegues', !!act); // deja sitio al final para que el botón no tape lo último
  if (!act) return;
  allBtn.textContent = t(`fold.all.${act}`); // i18n: claves fold.all.* (con texto: un icono solo no se entendía, Manu 2026-12-14)
}

/** Despliega todos los bloques de la pantalla si alguno está plegado, o los pliega todos si no, durante la visita. */
export function toggleAll() {
  const list = onScreen(), open = allAction(list.map(opened)) === 'open';
  for (const b of list) { show(b, open); visit.set(b.key, open); }
  syncAll();
}

/** Antes de imprimir (o guardar en PDF): abre los <details> de la pantalla para que salgan en el papel. Los bloques
 *  plegados salen solos por la hoja de impresión (app.css); nada de esto se recuerda. */
export const openForPrint = () => document.querySelectorAll('#main details').forEach(d => { d.open = true; }); // i18n: no (selector)

/** Abre, sin recordarlo, el bloque plegado donde está un elemento (enlaces y tutoriales); sigue abierto al repintar
 *  la misma pantalla, para que lo que se toque dentro no lo vuelva a plegar y mande arriba. */
export function reveal(el) {
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; // también <details> propios
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const b = blocks.get(n) || (n.classList.contains('fold-off') && blocks.get(headOf(n)));
    if (b && !opened(b)) { show(b, true); visit.set(b.key, true); syncAll(); return true; }
  }
  return false;
}
// título del bloque al que pertenece un elemento del cuerpo plegado
function headOf(el) {
  for (let n = el.previousElementSibling; n; n = n.previousElementSibling) if (blocks.has(n)) return n;
}

/**
 * Tocar el ▸ o el título despliega o pliega; los botones, enlaces y campos del título hacen lo suyo (el «?», su ayuda).
 * Además, el botón de plegar o desplegar todos (pedido por Manu el 2026-12-14) va con las flechas ↑ ↓ abajo a la
 * derecha (#jump, js/scrollnav.js): a mano del pulgar desde cualquier punto de la pantalla, sin ocupar otra línea.
 */
export function initFold(jump = document.getElementById('jump')) {
  if (jump) {
    allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'fold-all'; // i18n: no (clase)
    allBtn.hidden = true;
    allBtn.addEventListener('click', toggleAll);
    jump.prepend(allBtn);
  }
  document.addEventListener('click', e => {
    const h = e.target.closest('.fold-h');
    if (!h || (e.target.closest('button, a, input, select, label') && !e.target.closest('.fold-b'))) return; // i18n: no (selector)
    const b = blocks.get(h);
    if (b) toggle(b);
  });
}
