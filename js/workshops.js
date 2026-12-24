// Recambios y talleres por país para la marca del vehículo activo: su ficha de marca (buscador oficial y asistencia 24 h),
// las fichas de la base de esa marca (con fuente), las tuyas y las de OpenStreetMap.
import {hq} from './helpitems.js';
import {html} from './html.js';
import {t, labels} from './i18n.js';
import {S, DB, datum, scn, place} from './model.js';
import {cname} from './countries.js';
import {badge, link, field, readFields, doubtNote, rel} from './components.js';
import {on, commit, commitData, render} from './events.js';
import {uid, today, toast, fdate, telOf, fmt} from './util.js';
import {updateOsmShops} from './osmnet.js';
import {allSaved} from './sitefiles.js';
import {okBig} from './metered.js';
import {shopKind, SHOP_LABELS} from './vehicles.js';
import {brandOf, webSearchUrl} from './brands.js';

export const KINDS = labels('ws.kind', ['oficial', 'recambios', 'taller', 'asistencia']); // i18n: claves ws.kind.*
const ORDER = {oficial: 0, taller: 1, recambios: 2, asistencia: 3};
let sel = null, editing = null, adding = false, busy = false;

/** Marca del vehículo activo ({id, name, info} de brands.brandOf) o null si no tiene «Marca y modelo». */
export const myBrand = () => brandOf(S.vehicle, DB.brands);
/** ¿La ficha vale para la marca? Las de la base llevan brand (hoy, las de Iveco); las tuyas y las de OSM, no. */
const forBrand = (w, b) => !w.brand || w.brand === b?.id;

/** Países del escenario activo en orden de paso, y después el resto de los que tienen fichas para la marca. */
export function workshopCountries(b = myBrand()) {
  const route = [];
  for (const l of scn()?.legs || []) for (const id of [l.a, l.b]) { const c = place(id)?.country; if (c && !route.includes(c)) route.push(c); }
  const withData = [...new Set([...DB.workshops || [], ...S.customWorkshops].filter(w => forBrand(w, b)).map(w => w.country))];
  const others = Object.keys(DB.countries).concat(withData).filter((c, i, a) => a.indexOf(c) === i && !route.includes(c));
  return {route, others};
}

/**
 * Búsqueda de OpenStreetMap guardada para el país, si es del tipo de taller y de la marca del vehículo activo
 * (las antiguas, sin marca, valen para cualquiera; las más antiguas, sin tipo, son de camión).
 */
export function osmOf(c, b = myBrand()) {
  const o = S.live.osmShops?.[c];
  return o && (o.kind || 'camion') === shopKind(S.vehicle) && (o.brand == null || o.brand === (b?.id || '')) ? o : null;
}
/** Fichas de un país para la marca: base + tuyas + OpenStreetMap; primero las oficiales y, de OSM, las de la marca. */
export function workshopsOf(c, b = myBrand()) {
  const osm = osmOf(c, b)?.items || [];
  const known = new Set((DB.workshops || []).map(w => w.id));
  return (DB.workshops || []).filter(w => w.country === c && forBrand(w, b)).concat(osm.filter(w => !known.has(w.id)))
    .sort((x, y) => (ORDER[x.kind] ?? 9) - (ORDER[y.kind] ?? 9) || (x.source === 'osm') - (y.source === 'osm') || !!y.mark - !!x.mark);
}

/** Ficha de la marca: asistencia 24 h, notas, buscador oficial y búsqueda web en el país; o cómo poner la marca. */
function brandCard(b, c) {
  if (!b) return html`<div class="warn info">${t('ws.brand.none')} <a href="#vehiculo">${t('ws.brand.goVeh')}</a></div>`;
  const x = b.info;
  return html`<div class="card"><div class="row spread"><b>${t('ws.brand.title', {b: b.name})}</b>${x ? badge(x.status) : ''}</div>
    ${x?.phone ? html`<p>${t('ws.brand.phone')}: <b>${tel(x.phone)}</b>${x.phone2 ? html` · ${t('ws.brand.phone2')}: ${tel(x.phone2)}` : ''}</p>` : ''}
    ${x?.notes ? html`<p class="small">${x.notes}</p>${doubtNote(x)}` : ''}
    <div class="btns">${x?.locator ? html`<a class="btn sm" href="${x.locator}" target="_blank" rel="noopener">${t('ws.brand.locator')}</a>` : ''}<a class="btn sm" href="${webSearchUrl(t('ws.brand.q', {b: b.name, c: cname(c)}))}" target="_blank" rel="noopener">${t('ws.brand.web', {c: cname(c)})}</a></div>
    <p class="small muted">${x ? src(x) : t('ws.brand.noInfo', {b: b.name})}</p></div>`;
}

const tel = p => { const n = telOf((p || '').split('/')[0]); return n ? html`<a href="tel:${n}">${p}</a>` : p || '—'; };
const src = w => w.source === 'usuario' ? t('ws.mine') : html`${link(w.url, w.source_name)} · ${fdate(w.consulted)} · ${t('u.reliability', {r: rel(w.reliability)})}`;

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
function current(b = myBrand()) {
  const {route, others} = workshopCountries(b), all = route.concat(others);
  return {route, others, c: all.includes(sel) ? sel : all[0]};
}

/** Bloque de recambios y talleres del país elegido (Mantenimiento): fichas de la base, tuyas y de OpenStreetMap. */
export function workshopsView() {
  const b = myBrand(), {route, others, c} = current(b);
  if (!c) return '';
  const sum = b && datum(`${c}.mantenimiento.${b.id}`), list = workshopsOf(c, b), osm = osmOf(c, b);
  const L = {name: t('u.name'), kind: t('veh.type'), city: t('j.x.city'), phone: t('ws.phone'), address: t('ws.address'), notes: t('exp.th.notes'), src: t('fuel.th.src')};
  const head = html`<thead><tr>${Object.values(L).map(x => html`<th>${x}</th>`)}<th></th></tr></thead>`;
  return html`<h2 id="talleres">${t('ws.title')} ${hq('mantenimiento.talleres')}</h2>
  <div class="row tight">${route.map(x => html`<button class="sm ${x === c ? 'pri' : ''}" data-act="wsCountry" data-c="${x}">${cname(x)}</button>`)}
    <select data-ch="wsCountry" aria-label="${t('ws.other')}"><option value="">${t('ws.other')}…</option>${others.map(x => html`<option value="${x}" ${x === c ? 'selected' : ''}>${cname(x)}</option>`)}</select></div>
  ${brandCard(b, c)}
  ${sum ? html`<p class="small"><b>${sum.value ?? t('ws.pending')}</b>${sum.notes ? html`. ${sum.notes}` : ''} ${sum.source ? html`<span class="muted">(${link(sum.url, sum.source_name)})</span>` : ''}</p>${doubtNote(sum)}` : ''}
  ${list.length ? html`<div class="scroll"><table class="stack">${head}<tbody>
    ${list.map(w => html`<tr><td data-l="${L.name}">${w.name}</td><td data-l="${L.kind}">${KINDS[w.kind] || w.kind}</td><td data-l="${L.city}">${w.city}</td><td data-l="${L.phone}">${tel(w.phone)}</td>
      <td data-l="${L.address}" class="wide">${w.address}</td><td data-l="${L.notes}" class="wide small">${w.notes}${doubtNote(w)}</td>
      <td data-l="${L.src}" class="wide small muted">${badge(w.status)} ${src(w)}</td>
      <td class="wide"><div class="btns">${w.source === 'osm' ? '' : html`<button class="sm" data-act="wsEdit" data-id="${w.id}">✎ ${t('ws.fix')}</button>`}${w.source === 'usuario' ? html`<button class="sm" data-act="wsDel" data-id="${w.id}">${t('u.remove')}</button>` : ''}</div></td></tr>
      ${editing === w.id ? html`<tr><td class="wide" colspan="8">${form(w)}</td></tr>` : ''}`)}
  </tbody></table></div>` : html`<p class="muted">${t('ws.none', {c: cname(c)})}</p>`}
  ${adding ? form() : ''}
  <div class="btns"><button class="sm" data-act="wsOsm" data-c="${c}" ${busy ? 'disabled' : ''}>${busy ? t('hoy.locating') : (b ? t('ws.osmBrand', {kind: SHOP_LABELS[shopKind(S.vehicle)], b: b.name}) : t('ws.osm', {kind: SHOP_LABELS[shopKind(S.vehicle)]}))}</button><button class="sm" data-act="wsNew">${t('ws.new')}</button></div>
  ${osm ? html`<p class="small muted">${t('ws.osm.saved', {n: osm.items.length, kind: SHOP_LABELS[osm.kind || 'camion'], c: cname(c), date: fdate(osm.date)})}${osm.data ? ' ' + t('site.dataDate', {date: fdate(osm.data)}) : ''}${osm.total > osm.items.length ? ' ' + (osm.brand ? t('ws.osm.cutBrand', {n: fmt(osm.total)}) : t('ws.osm.cut', {n: fmt(osm.total)})) : ''}${osm.brand ? ' ' + t('ws.osm.savedBrand', {n: osm.items.filter(w => w.mark).length, b: b.name}) : ''}</p>` : ''}`;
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
  if (!navigator.onLine && !await allSaved([el.dataset.c])) return toast(t('ws.needNet'));
  busy = true; render();
  const n = await updateOsmShops(el.dataset.c, {ask: okBig});
  busy = false;
  if (n === undefined) return render();
  toast(n == null ? t('ws.osm.fail') : t('ws.osm.done', {n}));
  return commit();
});
