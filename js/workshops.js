// Recambios Iveco y talleres de camión por país: fichas de la base (con fuente), las tuyas y las de OpenStreetMap.
import {hq} from './helpitems.js';
import {html} from './html.js';
import {t, labels} from './i18n.js';
import {S, DB, datum, cname, scn, place} from './model.js';
import {badge, link, field, readFields, doubtNote, rel} from './components.js';
import {on, commit, commitData, render} from './events.js';
import {uid, today, toast, fdate} from './util.js';
import {updateOsmShops} from './online.js';
import {shopKind, SHOP_LABELS} from './vehicles.js';

export const KINDS = labels('ws.kind', ['oficial', 'recambios', 'taller', 'asistencia']); // i18n: claves ws.kind.*
const ORDER = {oficial: 0, taller: 1, recambios: 2, asistencia: 3};
let sel = null, editing = null, adding = false, busy = false;

/** Países del escenario activo en orden de paso, y después el resto de los que tienen fichas. */
export function workshopCountries() {
  const route = [];
  for (const l of scn()?.legs || []) for (const id of [l.a, l.b]) { const c = place(id)?.country; if (c && !route.includes(c)) route.push(c); }
  const withData = [...new Set([...DB.workshops || [], ...S.customWorkshops].map(w => w.country))];
  const others = Object.keys(DB.countries).concat(withData).filter((c, i, a) => a.indexOf(c) === i && !route.includes(c));
  return {route, others};
}

/** Búsqueda de OpenStreetMap guardada para el país, si es del tipo de taller del vehículo activo (las antiguas son de camión). */
const osmOf = c => { const o = S.live.osmShops?.[c]; return o && (o.kind || 'camion') === shopKind(S.vehicle) ? o : null; };
/** Fichas de un país: base + tuyas + OpenStreetMap, primero las oficiales. */
export function workshopsOf(c) {
  const osm = osmOf(c)?.items || [];
  const known = new Set((DB.workshops || []).map(w => w.id));
  return (DB.workshops || []).filter(w => w.country === c).concat(osm.filter(w => !known.has(w.id)))
    .sort((a, b) => (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9) || (a.source === 'osm') - (b.source === 'osm'));
}

const tel = p => { const n = (p || '').split('/')[0].replace(/[^\d+]/g, ''); return n ? html`<a href="tel:${n}">${p}</a>` : p || '—'; };
const src = w => w.source === 'usuario' ? t('ws.mine') : html`${link(w.url, w.source_name)} · ${w.consulted} · ${t('u.reliability', {r: rel(w.reliability)})}`;

function form(w = {}) {
  return html`<div class="card row" id="wsf">
    ${field('name', t('u.name'), w.name, 'text')}${field('city', t('j.x.city'), w.city, 'text')}
    ${field('kind', t('veh.type'), w.kind || 'taller', 'select', Object.entries(KINDS))}${field('phone', t('ws.phone'), w.phone, 'text')}
    <div class="wide-field">${field('address', t('ws.address'), w.address, 'text')}</div>
    <div class="wide-field">${field('notes', t('ws.notesHint'), w.notes, 'text')}</div>
    <div class="btns"><button class="sm pri" data-act="${w.id ? 'wsSave' : 'wsAdd'}" data-id="${w.id || ''}">${t('ws.save')}</button><button class="sm" data-act="wsCancel">${t('u.cancel')}</button>
    ${w.id && S.edit.workshops[w.id] ? html`<button class="sm" data-act="wsReset" data-id="${w.id}">${t('ws.reset')}</button>` : ''}</div></div>`;
}

/** País que se está viendo: el elegido o el primero de la ruta. */
function current() {
  const {route, others} = workshopCountries(), all = route.concat(others);
  return {route, others, c: all.includes(sel) ? sel : all[0]};
}

/** Bloque de recambios y talleres del país elegido (Mantenimiento): fichas de la base, tuyas y de OpenStreetMap. */
export function workshopsView() {
  const {route, others, c} = current();
  if (!c) return '';
  const sum = datum(c + '.mantenimiento.iveco'), list = workshopsOf(c), osm = osmOf(c);
  const L = {name: t('u.name'), kind: t('veh.type'), city: t('j.x.city'), phone: t('ws.phone'), address: t('ws.address'), notes: t('exp.th.notes'), src: t('fuel.th.src')};
  const head = html`<thead><tr>${Object.values(L).map(x => html`<th>${x}</th>`)}<th></th></tr></thead>`;
  return html`<h2 id="talleres">${t('ws.title')} ${hq('mantenimiento.talleres')}</h2>
  <div class="row tight">${route.map(x => html`<button class="sm ${x === c ? 'pri' : ''}" data-act="wsCountry" data-c="${x}">${cname(x)}</button>`)}
    <select data-ch="wsCountry" aria-label="${t('ws.other')}"><option value="">${t('ws.other')}…</option>${others.map(x => html`<option value="${x}" ${x === c ? 'selected' : ''}>${cname(x)}</option>`)}</select></div>
  ${sum ? html`<p class="small"><b>${sum.value ?? t('ws.pending')}</b>${sum.notes ? html`. ${sum.notes}` : ''} ${sum.source ? html`<span class="muted">(${link(sum.url, sum.source_name)})</span>` : ''}</p>${doubtNote(sum)}` : ''}
  ${list.length ? html`<div class="scroll"><table class="stack">${head}<tbody>
    ${list.map(w => html`<tr><td data-l="${L.name}">${w.name}</td><td data-l="${L.kind}">${KINDS[w.kind] || w.kind}</td><td data-l="${L.city}">${w.city}</td><td data-l="${L.phone}">${tel(w.phone)}</td>
      <td data-l="${L.address}" class="wide">${w.address}</td><td data-l="${L.notes}" class="wide small">${w.notes}${doubtNote(w)}</td>
      <td data-l="${L.src}" class="wide small muted">${badge(w.status)} ${src(w)}</td>
      <td class="wide"><div class="btns">${w.source === 'osm' ? '' : html`<button class="sm" data-act="wsEdit" data-id="${w.id}">${t('ws.fix')}</button>`}${w.source === 'usuario' ? html`<button class="sm" data-act="wsDel" data-id="${w.id}">${t('u.remove')}</button>` : ''}</div></td></tr>
      ${editing === w.id ? html`<tr><td class="wide" colspan="8">${form(w)}</td></tr>` : ''}`)}
  </tbody></table></div>` : html`<p class="muted">${t('ws.none', {c: cname(c)})}</p>`}
  ${adding ? form() : ''}
  <div class="btns"><button class="sm" data-act="wsOsm" data-c="${c}" ${busy ? 'disabled' : ''}>${busy ? t('hoy.locating') : t('ws.osm', {kind: SHOP_LABELS[shopKind(S.vehicle)]})}</button><button class="sm" data-act="wsNew">${t('ws.new')}</button></div>
  ${osm ? html`<p class="small muted">${t('ws.osm.saved', {n: osm.items.length, kind: SHOP_LABELS[osm.kind || 'camion'], c: cname(c), date: fdate(osm.date, 'num')})}</p>` : ''}`;
}

on('click', 'wsCountry', el => { sel = el.dataset.c; editing = null; adding = false; render(); });
on('change', 'wsCountry', el => { if (el.value) { sel = el.value; editing = null; adding = false; render(); } });
on('click', 'wsEdit', el => { editing = el.dataset.id; adding = false; render(); });
on('click', 'wsNew', () => { adding = true; editing = null; render(); });
on('click', 'wsCancel', () => { adding = false; editing = null; render(); });
on('click', 'wsSave', el => {
  const id = el.dataset.id, o = readFields(document.getElementById('wsf')), mine = S.customWorkshops.find(w => w.id === id);
  if (mine) Object.assign(mine, o, {consulted: today()}); else S.edit.workshops[id] = o;
  editing = null; toast(t('ws.saved'));
  return commitData();
});
on('click', 'wsReset', el => { delete S.edit.workshops[el.dataset.id]; editing = null; return commitData(); });
on('click', 'wsAdd', () => {
  const o = readFields(document.getElementById('wsf'));
  if (!o.name) return toast(t('u.noName'));
  S.customWorkshops.push({id: 'U_' + uid(), country: current().c, ...o, lat: null, lon: null, approx: false, source: 'usuario', source_name: t('ws.mine'), url: '',
    consulted: today(), source_type: 'U', reliability: 'alta', status: 'usuario'});
  adding = false;
  return commitData();
});
on('click', 'wsDel', el => {
  if (!confirm(t('ws.del.confirm'))) return;
  S.customWorkshops = S.customWorkshops.filter(w => w.id !== el.dataset.id);
  return commitData();
});
on('click', 'wsOsm', async el => {
  if (!navigator.onLine) return toast(t('ws.needNet'));
  busy = true; render();
  const n = await updateOsmShops(el.dataset.c);
  busy = false;
  toast(n == null ? t('ws.osm.fail') : t('ws.osm.done', {n}));
  return commit();
});
