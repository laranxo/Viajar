// Menú a medida (pedido por Manu el 2026-12-13): cada uno quita del menú las pantallas que no usa, con un perfil
// (Planificar desde casa, De viaje, Solo gastos) o casilla a casilla en Ajustes › Menú. Ocultar solo quita del menú:
// los datos y los cálculos siguen igual, y una pantalla oculta se abre igual desde un enlace o un tutorial.
// Dentro de cada pantalla, los bloques de consulta (BLOCKS) se ocultan desde su «?» y vuelven desde Ajustes o el pie.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq, item} from './helpitems.js';
import {S} from './model.js';
import {on, commit} from './events.js';
import {SECTIONS, HEADER, tabLabel, secLabel} from './nav.js';

/** Siempre en el menú: el inicio (y destino de un enlace roto), Ajustes (desde donde se vuelve a mostrar todo) y la ayuda. */
export const FIXED = ['panel', 'ajustes', 'guia', 'ayuda'];
/** Pantallas que se pueden quitar, en el orden del menú. */
export const OPTIONAL = [...SECTIONS, HEADER].flatMap(s => s.tabs).filter(x => !FIXED.includes(x));

/** Perfiles: lo que dejan a la vista además de las fijas. Elegir uno solo marca las casillas. Nombre: menu.p.<id>. */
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
/** Oculta o vuelve a mostrar un bloque (desde su «?», Ajustes o el pie de la pantalla). */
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
  if (btn.classList.contains('corner') || !h) return [btn.parentElement];
  if (h.tagName === 'SUMMARY') return [h.parentElement];
  const box = h.parentElement;
  if (box !== root && h === box.firstElementChild) return [box];
  const lvl = +h.tagName[1], out = [h];
  for (let n = h.nextElementSibling; n && !(/^H[1-4]$/.test(n.tagName) && +n.tagName[1] <= lvl) && !n.querySelector('.hq'); n = n.nextElementSibling) out.push(n);
  return out;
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

/** Botón de la ventana de un «?» para ocultar (o volver a mostrar) su bloque, si es de los que se pueden ocultar. */
export const blockToggle = id => BLOCKS.includes(id)
  ? html`<button class="sm" data-blk="${id}" data-help="close">${hiddenBlocks().has(id) ? t('menu.blocks.show') : t('menu.blocks.hide')}</button>` : '';
/** Marca para la Ayuda completa de un bloque oculto. */
export const blockMark = id => hiddenBlocks().has(id) ? ` · ${t('menu.hiddenMark')}` : '';

/** Tarjeta de Ajustes › Menú: perfil y una casilla por pantalla, agrupadas por sección. */
export function menuCard() {
  const hidden = hiddenTabs(), prof = profileOf(hidden);
  const box = x => html`<label class="btn sm"><input type="checkbox" data-ch="menuTab" data-tab="${x}" ${hidden.has(x) ? '' : 'checked'}> ${tabLabel(x)}</label>`;
  const group = (name, tabs) => tabs.some(x => OPTIONAL.includes(x))
    ? html`<p class="small"><b>${name}</b></p><div class="btns">${tabs.filter(x => OPTIONAL.includes(x)).map(box)}</div>` : '';
  return html`<h2>${t('menu.title')} ${hq('ajustes.menu')}</h2>
  <div class="card">
    <div class="seg" role="group" aria-label="${t('menu.profile')}">${[...Object.keys(PROFILES), ...(prof === 'medida' ? ['medida'] : [])].map(id =>
      html`<button data-act="menuProfile" data-p="${id}" aria-pressed="${id === prof}" ${id === 'medida' ? 'disabled' : ''}>${t(`menu.p.${id}`)}</button>`)}</div>
    ${SECTIONS.map(s => group(`${s.icon} ${secLabel(s)}`, s.tabs))}${group(t('menu.header'), HEADER.tabs)}
    ${menuWarnings(hidden).map(k => html`<p class="warn small">${t(k)}</p>`)}
    <p class="small muted">${t('menu.note')}</p>
    <p class="small"><b>${t('menu.blocks.title')}</b> · ${t('menu.blocks.how')}</p>
    ${blocksList()}
  </div>`;
}

/** Marca para la Ayuda completa de una pantalla quitada del menú. */
export const hiddenMark = tab => hiddenTabs().has(tab) ? ` · ${t('menu.hiddenMark')}` : '';
/** Marca para un tutorial que pasa por pantallas quitadas del menú (el tutorial las abre igual). */
export const tourMark = steps => steps.some(s => hiddenTabs().has(s.tab)) ? ` · ${t('menu.tourHidden')}` : '';

/** Bloques ocultos en Ajustes, con su pantalla y un botón para mostrar cada uno o todos. */
function blocksList() {
  const list = [...hiddenBlocks()];
  if (!list.length) return html`<p class="small muted">${t('menu.blocks.none')}</p>`;
  return html`<div class="btns">${list.map(id => html`<button class="sm" data-act="blockShow" data-id="${id}">${tabLabel(id.split('.')[0])} › ${item(id).t} ✕</button>`)}
    <button class="sm" data-act="blocksShow">${t('menu.blocks.showAll')}</button></div>`;
}

/** Franja de una pantalla oculta abierta desde un enlace: dice que está oculta y deja volver a mostrarla. */
export const hiddenNote = tab => hiddenTabs().has(tab)
  ? html`<p class="warn small">${t('menu.hiddenHere')} <button class="sm" data-act="menuShow" data-tab="${tab}">${t('menu.show')}</button></p>` : '';

const setHidden = list => { S.settings.hiddenTabs = OPTIONAL.filter(x => list.has(x)); return commit(); };
on('click', 'menuProfile', el => PROFILES[el.dataset.p] && setHidden(new Set(profileHidden(el.dataset.p))));
on('change', 'menuTab', el => { const h = hiddenTabs(); h[el.checked ? 'delete' : 'add'](el.dataset.tab); return setHidden(h); });
on('click', 'menuShow', el => { const h = hiddenTabs(); h.delete(el.dataset.tab); return setHidden(h); });
on('click', 'blockShow', el => toggleBlock(el.dataset.id, true));
on('click', 'blocksShow', el => { const s = el.dataset.screen; return setBlocks(new Set(s ? [...hiddenBlocks()].filter(id => !id.startsWith(s + '.')) : [])); });
