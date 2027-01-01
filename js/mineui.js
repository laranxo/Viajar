// «Mis rutas», «Mis vehículos» y «Mis diarios» (Manu 2027-01-01): elegir cuál usas se hace igual en Ruta, Vehículo y Diario.
// Un botón abre la lista, cada uno sale con su resumen y tocar uno lo pone en uso en toda la app y cierra la lista.
import {html} from './html.js';
import {t} from './i18n.js';
import {on, render} from './events.js';
import {$} from './util.js';

/** Nombre de cada lista. */
const TITLE = {rutas: 'mine.t', vehiculos: 'mine.veh.t', diarios: 'mine.j.t'}; // i18n: claves mine.*
/** Tarjeta abierta arriba de la pantalla, solo una a la vez: una de TITLE, 'nueva' (js/newrouteui.js) o null. */
let shown = null;
/** ¿Está abierta esa tarjeta? */
export const mineShown = kind => shown === kind;
/** Abre una tarjeta y cierra la que hubiera. */
export const openMine = kind => { shown = kind; };
/** Cierra la tarjeta (al elegir, al abrir otra tarjeta o al salir de la pantalla). */
export const closeMine = () => { shown = null; };

/** Una opción: botón ancho con su nombre y, debajo, una línea con su resumen. */
export const choice = (act, name, what, attr = '') => html`<button class="choice" data-act="${act}" ${attr}><b>${name}</b><span class="small muted">${what}</span></button>`;

/** El botón que abre la lista; '' con ella ya abierta. */
export const mineBtn = kind => shown === kind ? '' : html`<button class="sm" data-act="mine" data-k="${kind}">🗂 ${t(TITLE[kind])}</button>`;

/**
 * La lista, arriba de su pantalla; '' si no está abierta. cur: el que está en uso; groups: [[título, [los demás]]]; row(x):
 * su [nombre, resumen]; act: lo que hace tocar uno; more: otro botón junto a «Cerrar».
 */
export function mineCard(kind, {cur, groups, row, act, more = ''}) {
  if (shown !== kind) return '';
  const [name, size] = row(cur);
  return html`<div class="card welcome newr" id="mine"><h3>${t(TITLE[kind])}</h3>
    <p class="small muted">${t('mine.d')}</p>
    ${choice('mineClose', `★ ${name}`, `${t('mine.cur')} · ${size}`, html`aria-current="true"`)}
    ${groups.map(([title, rows]) => rows.length ? html`${title ? html`<h4>${title}</h4>` : ''}${rows.map(x => choice(act, ...row(x), html`data-id="${x.id}"`))}` : '')}
    <div class="row"><button data-act="mineClose">${t('u.close')}</button>${more}</div></div>`;
}
/** El foco vuelve al botón que abre la lista. */
export const focusMine = () => $('[data-act=mine]')?.focus(); // i18n: no (selector)
on('click', 'mine', el => { openMine(el.dataset.k); render(); $('#mine button')?.focus(); }); // i18n: no (selector)
on('click', 'mineClose', () => { closeMine(); render(); focusMine(); });
