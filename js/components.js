// Piezas de interfaz reutilizables.
import {html, raw} from './html.js';
import {CATS, DB, allPlaces, cname} from './model.js';
import {eur, uid} from './util.js';

export const badge = s => html`<span class="st st-${s}">${s}</span>`;
export const kpi = (value, label) => html`<div class="kpi"><b>${value}</b><span>${label}</span></div>`;
export const link = (url, text) => /^https:\/\//.test(url || '') ? html`<a href="${url}" target="_blank" rel="noopener">${text}</a>` : html`${text}`;

const FLAG_TEXT = {
  km: 'Kilómetros estimados en línea recta × 1,25 (se recalculan con OSRM al actualizar con conexión).',
  ferry: 'Precio de ferri estimado a partir del «desde» de autocaravana, o pendiente: pide cotización para tu vehículo y apúntala en Ruta.',
  fuel: 'En algún país falta el precio del gasóleo: se usa tu precio por defecto.',
  visa: 'Falta el coste de algún visado.',
  seguro: 'Falta el coste del seguro fronterizo en algún país.',
  vida: 'Coste de vida sin fuente en algún país: se usan tus valores por defecto.'
};
export const warnings = R => html`${R.warn.map(([k, t]) => html`<div class="warn ${k === 'bad' ? 'bad' : ''}">${t}</div>`)}${[...R.flags].map(f => html`<div class="warn info">${FLAG_TEXT[f]}</div>`)}`;

export function bars(rows) {
  const max = Math.max(...rows.map(r => r.v), 1e-9);
  return html`<div class="bars">${rows.map(r => html`<div class="b"><span>${r.label}</span><span class="t"><i style="width:${(r.v / max * 100).toFixed(1)}%"></i></span><span class="n">${r.text ?? eur(r.v)}</span></div>`)}</div>`;
}
export const costBars = cost => bars(Object.keys(CATS).filter(k => cost[k] > 0.5).sort((a, b) => cost[b] - cost[a]).map(k => ({label: CATS[k], v: cost[k]})));

export const options = (list, selected) => list.map(([v, t]) => html`<option value="${v}" ${v === selected ? 'selected' : ''}>${t}</option>`);
export const placeOptions = (sel, filter = () => true) => options(allPlaces().filter(filter).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name)).map(p => [p.id, `${cname(p.country)} · ${p.name}`]), sel);
export const countryOptions = (sel, extra = []) => options(Object.keys(DB.countries).concat(extra).map(c => [c, cname(c)]), sel);

/**
 * Campo de formulario con etiqueta. type: text, number, date, select (opts = [[valor, texto]]).
 * attrs: atributos extra ya preparados, p. ej. data-ch.
 */
export function field(key, label, value, type = 'number', opts = [], attrs = '') {
  const id = 'f_' + uid();
  const input = type === 'select'
    ? html`<select id="${id}" data-k="${key}" ${raw(attrs)}>${options(opts, value)}</select>`
    : html`<input id="${id}" data-k="${key}" type="${type}" step="any" value="${value ?? ''}" ${raw(attrs)}>`;
  return html`<div><label for="${id}">${label}</label>${input}</div>`;
}
/** Lee los campos data-k de un contenedor. */
export function readFields(el) {
  const o = {};
  el.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value; });
  return o;
}
