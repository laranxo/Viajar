// Bloques plegables (pedido por Manu el 2026-12-13): los bloques largos o de consulta salen plegados, solo con su
// título, y se despliegan al tocarlo. Así cada pantalla empieza más corta y hay menos que desplazar. Lo que el usuario
// abre o cierra se recuerda (S.settings.folds). Nunca se pliegan avisos, fuentes ni lo que se apunta a diario.
import {S, save} from './model.js';
import {t} from './i18n.js';

/**
 * Bloques que empiezan plegados, por el id de su «?». Cada id debe tener su «?» en un título h2/h3 (la e2e lo comprueba).
 * Si un id sale varias veces en la pantalla (como los apartados de datos de Países), se pliegan todos.
 */
export const FOLDED = [
  'mapa.propio', 'mapa.zonas', 'mapa.gpx',
  'ruta.lugar',
  'escenarios.variables',
  'diario.exportar', 'diario.compartir',
  'presupuesto.hipotesis', 'presupuesto.parametros', 'presupuesto.paises', 'presupuesto.garantias',
  'gastos.real',
  'vehiculo.noches', 'vehiculo.factores',
  'combustible.ahorro', 'combustible.paises', 'combustible.autonomia', 'combustible.agua',
  'mantenimiento.talleres',
  'paises.datos', 'paises.fronteras', 'paises.ferris', 'paises.lugares', 'paises.nuevo',
  'datos.tipos', 'datos.historico', 'datos.notas',
  'ajustes.menu', 'ajustes.calculos', 'ajustes.partidas', 'ajustes.servicios', 'ajustes.perfiles', 'ajustes.copia',
  'ajustes.movil', 'ajustes.instalar', 'ajustes.acerca',
  'guia.tutoriales', 'guia.glosario'
];

const HEAD = /^H[1-4]$/;
/**
 * Título y cuerpo del bloque de un «?» que está en un título: si el título abre una tarjeta (o un envoltorio, box), el
 * cuerpo es el resto de la tarjeta; si no, lo que le sigue hasta el siguiente título del mismo nivel o el siguiente
 * bloque con su propio «?». Los «?» de un <summary> ya se pliegan solos; los de esquina o sueltos no tienen título.
 */
export function foldParts(btn, root) {
  const head = btn.closest('h2, h3, h4'); // i18n: no (selector)
  if (!head) return null;
  const box = head.parentElement, first = [...box.children].find(e => !e.classList.contains('hq'));
  if (box !== root && first === head) return {head, box, body: [...box.children].filter(e => e !== head && !e.classList.contains('hq'))};
  const lvl = +head.tagName[1], body = [];
  for (let n = head.nextElementSibling; n && !(HEAD.test(n.tagName) && +n.tagName[1] <= lvl) && !n.querySelector('.hq'); n = n.nextElementSibling) body.push(n);
  return {head, body};
}

/** ¿Está abierto el bloque? Lo que eligió el usuario manda; si no eligió, abierto salvo los de FOLDED. */
const isOpen = (key, id) => S.settings.folds?.[key] ?? !FOLDED.includes(id);

function show(b, open) {
  b.head.classList.toggle('fold-open', open);
  b.btn.setAttribute('aria-expanded', open);
  b.btn.setAttribute('aria-label', t(open ? 'fold.close' : 'fold.open')); // i18n: claves fold.*
  b.body.forEach(e => e.classList.toggle('fold-off', !open));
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
    const n = seen[id] = (seen[id] ?? -1) + 1, key = n ? `${id}#${n}` : id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fold-b'; // i18n: no (clase)
    parts.head.prepend(btn);
    parts.head.classList.add('fold-h');
    const b = {...parts, btn, key};
    blocks.set(parts.head, b);
    show(b, isOpen(key, id));
  }
}

/** Despliega o pliega un bloque y lo recuerda, sin repintar la pantalla (no se pierde lo que se esté escribiendo). */
function toggle(b) {
  const open = !b.head.classList.contains('fold-open');
  show(b, open);
  (S.settings.folds ||= {})[b.key] = open;
  save();
}

/** Abre, solo en pantalla y sin recordarlo, el bloque plegado donde está un elemento (enlaces y tutoriales). */
export function reveal(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const b = blocks.get(n) || (n.classList.contains('fold-off') && blocks.get(headOf(n)));
    if (b && !b.head.classList.contains('fold-open')) { show(b, true); return true; }
  }
  return false;
}
// título del bloque al que pertenece un elemento del cuerpo plegado
function headOf(el) {
  for (let n = el.previousElementSibling; n; n = n.previousElementSibling) if (blocks.has(n)) return n;
}

/** Tocar el ▸ o el título despliega o pliega; los botones, enlaces y campos del título hacen lo suyo (el «?», su ayuda). */
export function initFold() {
  document.addEventListener('click', e => {
    const h = e.target.closest('.fold-h');
    if (!h || (e.target.closest('button, a, input, select, label') && !e.target.closest('.fold-b'))) return;
    const b = blocks.get(h);
    if (b) toggle(b);
  });
}
