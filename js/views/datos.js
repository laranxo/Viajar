// Fuentes y fiabilidad de los datos: estado de la base, actualización, pendientes, desactualizados e histórico.
import {html, th, tmd} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans, titled} from '../helpitems.js';
import {S, DB, datum} from '../model.js';
import {cname} from '../countries.js';
import {updateAll} from '../online.js';
import {kpi, badge, foldGroups} from '../components.js';
import {on, render} from '../events.js';
import {goTo} from '../nav.js';
import {fmt, fdate, regionName} from '../util.js';

/** Días tras los que un dato se considera desactualizado, por categoría. */
const MAX_AGE = {economia: 7, combustible: 30};
const DEFAULT_MAX_AGE = 180;
const ageDays = d => (Date.now() - new Date(d)) / 864e5;

/** Con más países que estos, la lista entera va plegada tras su resumen (n.º 10 de «más intuitiva»). */
const FEW = 4;
/**
 * Lista de datos partida por país en bloques plegables, con cuántos tiene cada uno. Si son muchos países, plegada
 * entera tras una línea («35 datos en 22 países»), para que no abra de golpe una lista larga.
 */
function byCountry(id, list, line) {
  if (!list.length) return html`<p class="muted">${t('dat.none')}</p>`;
  const groups = foldGroups(id, list, x => x.country || '', {name: c => c ? cname(c) : t('dat.general'), first: [''],
    info: (k, xs) => html`<span class="small muted">${xs.length}</span>`, body: xs => html`<ul class="dense">${xs.map(x => html`<li>${line(x)}</li>`)}</ul>`});
  if (groups.length <= FEW) return groups;
  return html`<details class="card grp-all"><summary>${t('dat.inCountries', {n: list.length, c: groups.length})}</summary>${groups}</details>`;
}

/** Nombre de un dato; si depende del pasaporte (visados), también de qué país: sin él, «Coste del visado» salía repetido. */
const dataName = x => x.nationality ? `${x.label} · ${regionName(x.nationality)}` : x.label;

/** Pinta Datos: estado de la base, tipos de fuente, pendientes, desactualizados e histórico de cambios. */
export function view() {
  const all = DB.data.map(x => datum(x.id)), count = {};
  all.forEach(d => { count[d.status] = (count[d.status] || 0) + 1; });
  const old = DB.data.filter(x => x.consulted && ageDays(x.consulted) > (MAX_AGE[x.category] ?? DEFAULT_MAX_AGE));
  const pending = DB.data.filter(x => datum(x.id).status === 'pendiente');
  const history = [
    ...S.dbHistory.slice(-60).map(h => ({date: h.date, what: h.id, from: h.from, to: h.to})),
    ...S.live.fxHistory.slice(-60).map(h => ({date: h.date, what: h.held ? t('dat.fx.held', {cur: h.cur}) : t('dat.fx', {cur: h.cur}), from: fmt(h.from, 4), to: fmt(h.to, 4)}))
  ].sort((a, b) => b.date.localeCompare(a.date));
  return html`<h1>${t('dat.title')}</h1>
  <p class="small">${t('dat.notice')} <a href="#ajustes" data-act="goNotice">${t('app.notice.more')}</a></p>
  <div>${titled('datos.base')}
  <div class="kpis">${['confirmado', 'estimado', 'contradictorio', 'pendiente', 'usuario'].map(s => kpi(count[s] || 0, badge(s)))}${kpi(old.length, t('dat.old'))}${hq('datos.estados', true)}</div>
  <div class="card">
    <p>${th('dat.db', {v: html`<b>${DB.meta.version}</b>`, region: DB.meta.region, last: html`<b>${S.live.lastUpdate ? fdate(S.live.lastUpdate, 'stamp') : t('dat.never')}</b>`})}</p>
    <div class="row"><button class="pri" data-act="updateNow">↻ ${t('dat.update')}</button></div>
    <div class="small muted note">${tmd('dat.update.note')}</div>
  </div></div>
  <h2>${t('dat.types')} ${hq('datos.tipos')}</h2>
  <p class="small">${t('dat.types.list')}</p>
  <h2>${t('dat.pending')} ${hq('datos.pendientes')}${ans(fmt(pending.length))}</h2>${byCountry('datos.pendientes', pending, dataName)}
  <h2>${t('dat.oldTitle')} ${hq('datos.viejos')}${ans(fmt(old.length))}</h2>
  ${byCountry('datos.viejos', old, x => `${dataName(x)} (${fdate(x.consulted)})`)}
  <h2>${t('dat.history')} ${hq('datos.historico')}</h2>
  ${history.length ? html`<div class="scroll"><table><thead><tr><th>${t('hoy.date')}</th><th>${t('src.datum')}</th><th class="n">${t('dat.before')}</th><th class="n">${t('dat.now')}</th></tr></thead><tbody>${history.map(h => html`<tr><td>${fdate(h.date)}</td><td>${h.what}</td><td class="n">${h.from}</td><td class="n">${h.to}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">${t('dat.noHistory')}</p>`}
  <h2>${t('dat.notes')} ${hq('datos.notas')}</h2><ul>${DB.meta.notes.map(n => html`<li>${n}</li>`)}</ul>`;
}

on('click', 'updateNow', () => updateAll(true, render));

on('click', 'goNotice', (el, e) => { e.preventDefault(); goTo('ajustes', 'aviso'); });
