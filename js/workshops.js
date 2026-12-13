// Recambios Iveco y talleres de camión por país: fichas de la base (con fuente), las tuyas y las de OpenStreetMap.
import {hq} from './helpitems.js';
import {html} from './html.js';
import {S, DB, datum, cname, scn, place} from './model.js';
import {badge, link, field, readFields, doubtNote} from './components.js';
import {on, commit, commitData, render} from './events.js';
import {uid, today, toast} from './util.js';
import {updateOsmShops} from './online.js';
import {shopKind, SHOP_LABELS} from './vehicles.js';

export const KINDS = {oficial: 'Iveco oficial', recambios: 'Recambios', taller: 'Taller', asistencia: 'Asistencia 24 h'};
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
const src = w => w.source === 'usuario' ? 'Dato tuyo' : html`${link(w.url, w.source_name)} · ${w.consulted} · fiabilidad ${w.reliability || '—'}`;

function form(w = {}) {
  return html`<div class="card row" id="wsf">
    ${field('name', 'Nombre', w.name, 'text')}${field('city', 'Ciudad', w.city, 'text')}
    ${field('kind', 'Tipo', w.kind || 'taller', 'select', Object.entries(KINDS))}${field('phone', 'Teléfono', w.phone, 'text')}
    <div class="wide-field">${field('address', 'Dirección', w.address, 'text')}</div>
    <div class="wide-field">${field('notes', 'Notas (qué tienen, de dónde sale el dato)', w.notes, 'text')}</div>
    <div class="btns"><button class="sm pri" data-act="${w.id ? 'wsSave' : 'wsAdd'}" data-id="${w.id || ''}">Guardar</button><button class="sm" data-act="wsCancel">Cancelar</button>
    ${w.id && S.edit.workshops[w.id] ? html`<button class="sm" data-act="wsReset" data-id="${w.id}">Volver al original</button>` : ''}</div></div>`;
}

/** País que se está viendo: el elegido o el primero de la ruta. */
function current() {
  const {route, others} = workshopCountries(), all = route.concat(others);
  return {route, others, c: all.includes(sel) ? sel : all[0]};
}

export function workshopsView() {
  const {route, others, c} = current();
  if (!c) return '';
  const sum = datum(c + '.mantenimiento.iveco'), list = workshopsOf(c), osm = osmOf(c);
  return html`<h2 id="talleres">Recambios y talleres ${hq('mantenimiento.talleres')}</h2>
  <div class="row tight">${route.map(x => html`<button class="sm ${x === c ? 'pri' : ''}" data-act="wsCountry" data-c="${x}">${cname(x)}</button>`)}
    <select data-ch="wsCountry" aria-label="Otro país"><option value="">Otro país…</option>${others.map(x => html`<option value="${x}" ${x === c ? 'selected' : ''}>${cname(x)}</option>`)}</select></div>
  ${sum ? html`<p class="small"><b>${sum.value ?? 'Pendiente de verificar'}</b>${sum.notes ? html`. ${sum.notes}` : ''} ${sum.source ? html`<span class="muted">(${link(sum.url, sum.source_name)})</span>` : ''}</p>${doubtNote(sum)}` : ''}
  ${list.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Nombre</th><th>Tipo</th><th>Ciudad</th><th>Teléfono</th><th>Dirección</th><th>Notas</th><th>Fuente</th><th></th></tr></thead><tbody>
    ${list.map(w => html`<tr><td data-l="Nombre">${w.name}</td><td data-l="Tipo">${KINDS[w.kind] || w.kind}</td><td data-l="Ciudad">${w.city}</td><td data-l="Teléfono">${tel(w.phone)}</td>
      <td data-l="Dirección" class="wide">${w.address}</td><td data-l="Notas" class="wide small">${w.notes}${doubtNote(w)}</td>
      <td data-l="Fuente" class="wide small muted">${badge(w.status)} ${src(w)}</td>
      <td class="wide"><div class="btns">${w.source === 'osm' ? '' : html`<button class="sm" data-act="wsEdit" data-id="${w.id}">Corregir</button>`}${w.source === 'usuario' ? html`<button class="sm" data-act="wsDel" data-id="${w.id}">Quitar</button>` : ''}</div></td></tr>
      ${editing === w.id ? html`<tr><td class="wide" colspan="8">${form(w)}</td></tr>` : ''}`)}
  </tbody></table></div>` : html`<p class="muted">Sin fichas para ${cname(c)}. Busca en OpenStreetMap o añade las que conozcas.</p>`}
  ${adding ? form() : ''}
  <div class="btns"><button class="sm" data-act="wsOsm" data-c="${c}" ${busy ? 'disabled' : ''}>${busy ? 'Buscando…' : `Buscar talleres ${SHOP_LABELS[shopKind(S.vehicle)]} en OpenStreetMap`}</button><button class="sm" data-act="wsNew">＋ Taller propio</button></div>
  ${osm ? html`<p class="small muted">OpenStreetMap: ${osm.items.length} talleres o tiendas ${SHOP_LABELS[osm.kind || 'camion']} en ${cname(c)} (búsqueda del ${osm.date}); quedan guardados para usarlos sin conexión.</p>` : ''}`;
}

on('click', 'wsCountry', el => { sel = el.dataset.c; editing = null; adding = false; render(); });
on('change', 'wsCountry', el => { if (el.value) { sel = el.value; editing = null; adding = false; render(); } });
on('click', 'wsEdit', el => { editing = el.dataset.id; adding = false; render(); });
on('click', 'wsNew', () => { adding = true; editing = null; render(); });
on('click', 'wsCancel', () => { adding = false; editing = null; render(); });
on('click', 'wsSave', el => {
  const id = el.dataset.id, o = readFields(document.getElementById('wsf')), mine = S.customWorkshops.find(w => w.id === id);
  if (mine) Object.assign(mine, o, {consulted: today()}); else S.edit.workshops[id] = o;
  editing = null; toast('Guardado');
  return commitData();
});
on('click', 'wsReset', el => { delete S.edit.workshops[el.dataset.id]; editing = null; return commitData(); });
on('click', 'wsAdd', () => {
  const o = readFields(document.getElementById('wsf'));
  if (!o.name) return toast('Pon al menos el nombre');
  S.customWorkshops.push({id: 'U_' + uid(), country: current().c, ...o, lat: null, lon: null, approx: false, source: 'usuario', source_name: 'Dato tuyo', url: '',
    consulted: today(), source_type: 'U', reliability: 'alta', status: 'usuario'});
  adding = false;
  return commitData();
});
on('click', 'wsDel', el => {
  if (!confirm('¿Quitar este taller?')) return;
  S.customWorkshops = S.customWorkshops.filter(w => w.id !== el.dataset.id);
  return commitData();
});
on('click', 'wsOsm', async el => {
  if (!navigator.onLine) return toast('Sin conexión: la búsqueda necesita red.');
  busy = true; render();
  const n = await updateOsmShops(el.dataset.c);
  busy = false;
  toast(n == null ? 'OpenStreetMap no responde; prueba más tarde.' : `${n} resultados de OpenStreetMap`);
  return commit();
});
