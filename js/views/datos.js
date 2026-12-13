// Fuentes y fiabilidad de los datos: estado de la base, actualización, pendientes, desactualizados e histórico.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, datum, cname} from '../model.js';
import {updateAll} from '../online.js';
import {kpi, badge} from '../components.js';
import {on, render} from '../events.js';
import {fmt} from '../util.js';

/** Días tras los que un dato se considera desactualizado, por categoría. */
const MAX_AGE = {economia: 7, combustible: 30};
const DEFAULT_MAX_AGE = 180;
const ageDays = d => (Date.now() - new Date(d)) / 864e5;

export function view() {
  const all = DB.data.map(x => datum(x.id)), count = {};
  all.forEach(d => { count[d.status] = (count[d.status] || 0) + 1; });
  const old = DB.data.filter(x => x.consulted && ageDays(x.consulted) > (MAX_AGE[x.category] ?? DEFAULT_MAX_AGE));
  const pending = DB.data.filter(x => datum(x.id).status === 'pendiente');
  const history = [
    ...S.dbHistory.slice(-60).map(h => ({date: h.date, what: h.id, from: h.from, to: h.to})),
    ...S.live.fxHistory.slice(-60).map(h => ({date: h.date, what: 'Cambio ' + h.cur, from: fmt(h.from, 4), to: fmt(h.to, 4)}))
  ].sort((a, b) => b.date.localeCompare(a.date));
  return html`<h1>Fuentes y fiabilidad</h1>
  <div class="kpis">${['confirmado', 'estimado', 'contradictorio', 'pendiente', 'usuario'].map(s => kpi(count[s] || 0, badge(s)))}${kpi(old.length, 'desactualizados')}${hq('datos.estados', true)}</div>
  <div class="card">
    <p>Base de datos <b>${DB.meta.version}</b> (${DB.meta.region}). Última actualización con conexión: <b>${S.live.lastUpdate ? new Date(S.live.lastUpdate).toLocaleString('es-ES') : 'nunca'}</b>.</p>
    <div class="row"><button class="pri" data-act="updateNow">Actualizar ahora</button>${hq('datos.base')}</div>
    <p class="small muted">Con conexión se actualizan solos la base de datos (si hay versión nueva), los tipos de cambio y los km reales de la ruta activa. Combustible, visados, aduanas y ferris se revisan en el proyecto y llegan con la nueva versión de la base.</p>
  </div>
  <h2>Tipos de fuente ${hq('datos.tipos')}</h2>
  <p class="small">A oficial · B organismo internacional · C empresa u operador · D asociación profesional · E experiencia verificable de viajeros · F estimación estadística · U dato tuyo</p>
  <h2>Pendientes de investigar ${hq('datos.pendientes')}</h2>${pending.length ? html`<ul>${pending.map(x => html`<li>${cname(x.country)}: ${x.label}</li>`)}</ul>` : html`<p class="muted">Ninguno.</p>`}
  <h2>Desactualizados ${hq('datos.viejos')}</h2>${old.length ? html`<ul>${old.map(x => html`<li>${cname(x.country)}: ${x.label} (${x.consulted})</li>`)}</ul>` : html`<p class="muted">Ninguno.</p>`}
  <h2>Histórico de cambios ${hq('datos.historico')}</h2>
  ${history.length ? html`<div class="scroll"><table><thead><tr><th>Fecha</th><th>Dato</th><th class="n">Antes</th><th class="n">Ahora</th></tr></thead><tbody>${history.map(h => html`<tr><td>${h.date}</td><td>${h.what}</td><td class="n">${h.from}</td><td class="n">${h.to}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Todavía sin cambios.</p>`}
  <h2>Notas generales ${hq('datos.notas')}</h2><ul>${DB.meta.notes.map(n => html`<li>${n}</li>`)}</ul>`;
}

on('click', 'updateNow', () => updateAll(true, render));
