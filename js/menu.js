// Menú a medida (pedido por Manu el 2026-12-13): cada uno quita del menú las pantallas que no usa, con un perfil
// (Planificar desde casa, De viaje, Solo gastos) o casilla a casilla en Ajustes › Menú. Ocultar solo quita del menú:
// los datos y los cálculos siguen igual, y una pantalla oculta se abre igual desde un enlace o un tutorial.
// Dentro de cada pantalla, los bloques de consulta (BLOCKS) se ocultan solo desde Ajustes › Menú (no desde su «?», para no
// quitar uno sin querer; pedido por Manu el 2026-12-14) y vuelven desde ahí, con «Ver todo» o con el pie de la pantalla.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq, item} from './helpitems.js';
import {foldParts} from './fold.js';
import {S} from './model.js';
import {on, commit} from './events.js';
import {SECTIONS, HEADER, tabLabel, secLabel} from './nav.js';

/** Siempre en el menú: el inicio (y destino de un enlace roto), Ajustes (desde donde se vuelve a mostrar todo) y la ayuda. */
export const FIXED = ['panel', 'ajustes', 'guia', 'ayuda'];
/** Pantallas que se pueden quitar, en el orden del menú. */
export const OPTIONAL = [...SECTIONS, HEADER].flatMap(s => s.tabs).filter(x => !FIXED.includes(x));

/**
 * Perfiles: lo que dejan a la vista además de las fijas. Elegir uno solo marca las casillas. Nombre: menu.p.<id>.
 * «todo» (Ver todo) además vuelve a mostrar todos los bloques.
 */
export const PROFILES = {
  todo: OPTIONAL,
  casa: ['mapa', 'ruta', 'calendario', 'escenarios', 'presupuesto', 'vehiculo', 'combustible', 'paises', 'datos', 'foro'],
  viaje: ['mapa', 'hoy', 'enruta', 'diario', 'fronteras', 'papeles', 'gastos', 'presupuesto', 'mantenimiento', 'foro'],
  gastos: ['hoy', 'diario', 'gastos', 'presupuesto']
};
/** Pantallas que oculta un perfil. */
export const profileHidden = id => OPTIONAL.filter(x => !PROFILES[id].includes(x));

/** Pantallas ocultas (S.settings.hiddenTabs; se guarda lo oculto para que las pantallas nuevas salgan solas). */
export const hiddenTabs = (st = S.settings) => new Set((st.hiddenTabs || []).filter(x => OPTIONAL.includes(x)));
/** Perfil que corresponde a lo oculto, o 'medida' si se tocó alguna casilla suelta. */
export function profileOf(hidden = hiddenTabs()) {
  return Object.keys(PROFILES).find(id => { const h = profileHidden(id); return h.length === hidden.size && h.every(x => hidden.has(x)); }) || 'medida';
}

// i18n: claves menu.warn.*
/** Avisos de lo que deja de apuntarse al ocultar pantallas donde se escriben datos que usan otras. */
export function menuWarnings(hidden = hiddenTabs()) {
  const w = [];
  if (hidden.has('mapa') && hidden.has('ruta')) w.push('menu.warn.route');
  if (hidden.has('hoy')) w.push('menu.warn.hoy');
  if (hidden.has('vehiculo')) w.push('menu.warn.veh');
  if (hidden.has('gastos') && hidden.has('hoy') && !hidden.has('combustible')) w.push('menu.warn.gastos');
  return w;
}

/**
 * Bloques de consulta que se pueden ocultar dentro de su pantalla, por el id de su «?» (decidido por Manu el
 * 2026-12-13). Nunca los que apuntan datos que usan otras pantallas, los avisos ni las fuentes de las cifras.
 */
export const BLOCKS = ['panel.mapa', 'panel.dinero', 'mapa.gpx', 'calendario.clima', 'calendario.temporadas',
  'escenarios.variables', 'hoy.calc', 'hoy.medias', 'enruta.tiempo', 'enruta.clima', 'enruta.sitios',
  'diario.graficos', 'diario.paises', 'diario.recorrida', 'diario.exportar', 'diario.compartir', 'presupuesto.paises', 'presupuesto.garantias',
  'gastos.calc', 'gastos.real', 'gastos.importar', 'combustible.ahorro', 'combustible.paises', 'combustible.autonomia',
  'mantenimiento.talleres', 'datos.tipos', 'datos.historico', 'datos.notas'];
/** Bloques ocultos (S.settings.hiddenBlocks), solo los que se pueden ocultar. */
export const hiddenBlocks = (st = S.settings) => new Set((st.hiddenBlocks || []).filter(x => BLOCKS.includes(x)));
const setBlocks = list => { S.settings.hiddenBlocks = BLOCKS.filter(x => list.has(x)); return commit(); };
/** Oculta o vuelve a mostrar un bloque (desde Ajustes › Menú). */
export function toggleBlock(id, show = hiddenBlocks().has(id)) {
  if (!BLOCKS.includes(id)) return;
  const h = hiddenBlocks();
  h[show ? 'delete' : 'add'](id);
  return setBlocks(h);
}

/**
 * Elementos de la pantalla que forman el bloque de un «?»: su envoltorio .blk si lo tiene (bloques sin título, como el
 * mapa del Panel), su tarjeta o desplegable si el «?» está en su esquina,
 * en su <summary> o en el título con el que empieza; si no, el título y lo que le sigue hasta el siguiente título
 * del mismo nivel o el siguiente bloque con su propio «?».
 */
export function blockEls(btn, root) {
  const wrap = btn.closest('.blk'); // i18n: no (selector)
  if (wrap) return [wrap];
  const h = btn.closest('summary, h2, h3, h4'); // i18n: no (selector)
  if (btn.classList.contains('corner') || !h) return [btn.parentElement.closest(':not(.hq-nw)')]; // i18n: no (selector)
  if (h.tagName === 'SUMMARY') return [h.parentElement];
  const p = foldParts(btn, root); // el mismo bloque que se pliega con su título (js/fold.js)
  return p.box ? [p.box] : [p.head, ...p.body];
}

/** Esconde en la pantalla pintada los bloques ocultos y, al final, dice cuántos hay con un botón para verlos. */
export function hideBlocks(root, screen) {
  const ids = [...hiddenBlocks()].filter(id => id.startsWith(screen + '.'));
  let n = 0;
  for (const id of ids) {
    const btn = root.querySelector(`.hq[data-hq="${id}"]`); // i18n: no (selector)
    if (!btn) continue;
    blockEls(btn, root).forEach(e => e.classList.add('blk-off'));
    n++;
  }
  if (!n) return;
  const p = document.createElement('p');
  p.className = 'small muted blk-note'; // i18n: no (clases)
  p.innerHTML = String(html`${t('menu.blocks.here', {n})} <button class="sm" data-act="blocksShow" data-screen="${screen}">${t('menu.blocks.showAll')}</button>`);
  root.appendChild(p);
}

/** Marca para la Ayuda completa de un bloque oculto. */
export const blockMark = id => hiddenBlocks().has(id) ? ` · ${t('menu.hiddenMark')}` : '';

/** Casilla marcada si se ve: ch = acción (data-ch), id = pantalla o bloque. */
const box = (ch, id, label, off) => html`<label class="btn sm"><input type="checkbox" data-ch="${ch}" data-id="${id}" ${off ? '' : 'checked'}> ${label}</label>`;

/** Tarjeta de Ajustes › Menú: perfil, una casilla por pantalla agrupadas por sección y una por bloque agrupadas por pantalla. */
export function menuCard() {
  const hidden = hiddenTabs(), blocks = hiddenBlocks();
  // «Ver todo» solo está marcado si no falta nada: con todas las pantallas pero algún bloque oculto, es «A medida»
  const p = profileOf(hidden), prof = p === 'todo' && blocks.size ? 'medida' : p;
  const tab = x => box('menuTab', x, tabLabel(x), hidden.has(x));
  const group = (name, tabs) => tabs.some(x => OPTIONAL.includes(x))
    ? html`<p class="small"><b>${name}</b></p><div class="btns">${tabs.filter(x => OPTIONAL.includes(x)).map(tab)}</div>` : '';
  return html`<h2>${t('menu.title')} ${hq('ajustes.menu')}</h2>
  <div class="card">
    <div class="seg" role="group" aria-label="${t('menu.profile')}">${[...Object.keys(PROFILES), ...(prof === 'medida' ? ['medida'] : [])].map(id =>
      html`<button data-act="menuProfile" data-p="${id}" aria-pressed="${id === prof}" ${id === 'medida' ? 'disabled' : ''}>${t(`menu.p.${id}`)}</button>`)}</div>
    ${SECTIONS.map(s => group(`${s.icon} ${secLabel(s)}`, s.tabs))}${group(t('menu.header'), HEADER.tabs)}
    ${menuWarnings(hidden).map(k => html`<p class="warn small">${t(k)}</p>`)}
    <p class="small muted">${t('menu.note')}</p>
    <p class="small"><b>${t('menu.blocks.title')}</b> · ${t('menu.blocks.how')}</p>
    ${blocksList(blocks)}
  </div>`;
}

/** Marca para la Ayuda completa de una pantalla quitada del menú. */
export const hiddenMark = tab => hiddenTabs().has(tab) ? ` · ${t('menu.hiddenMark')}` : '';
/** Marca para un tutorial que pasa por pantallas quitadas del menú (el tutorial las abre igual). */
export const tourMark = steps => steps.some(s => hiddenTabs().has(s.tab)) ? ` · ${t('menu.tourHidden')}` : '';

/** Una casilla por bloque que se puede ocultar, agrupadas por pantalla en el orden del menú. */
function blocksList(blocks) {
  const screens = [...new Set(BLOCKS.map(id => id.split('.')[0]))];
  return screens.map(s => html`<p class="small">${tabLabel(s)}</p><div class="btns">${BLOCKS.filter(id => id.startsWith(s + '.'))
    .map(id => box('menuBlock', id, item(id).t, blocks.has(id)))}</div>`);
}

/** Franja de una pantalla oculta abierta desde un enlace: dice que está oculta y deja volver a mostrarla. */
export const hiddenNote = tab => hiddenTabs().has(tab)
  ? html`<p class="warn small">${t('menu.hiddenHere')} <button class="sm" data-act="menuShow" data-tab="${tab}">${t('menu.show')}</button></p>` : '';

const setHidden = list => { S.settings.hiddenTabs = OPTIONAL.filter(x => list.has(x)); return commit(); };
on('click', 'menuProfile', el => {
  const p = el.dataset.p;
  if (!PROFILES[p]) return;
  if (p === 'todo') S.settings.hiddenBlocks = []; // «Ver todo»: también los bloques (setHidden guarda)
  return setHidden(new Set(profileHidden(p)));
});
on('change', 'menuTab', el => { const h = hiddenTabs(); h[el.checked ? 'delete' : 'add'](el.dataset.id); return setHidden(h); });
on('change', 'menuBlock', el => toggleBlock(el.dataset.id, el.checked));
on('click', 'menuShow', el => { const h = hiddenTabs(); h.delete(el.dataset.tab); return setHidden(h); });
on('click', 'blocksShow', el => { const s = el.dataset.screen; return setBlocks(new Set(s ? [...hiddenBlocks()].filter(id => !id.startsWith(s + '.')) : [])); });
