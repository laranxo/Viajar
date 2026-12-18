// Papeles: documentos personales y del vehículo con su caducidad y una foto guardada solo en el móvil, y la lista de equipaje.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, scn, isEurope, cname} from '../model.js';
import {compute} from '../calc.js';
import {on, commit} from '../events.js';
import {uid, toast, fdate} from '../util.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto, docPhotoId as photoKey} from '../photos.js';
import {docTemplates, docStatus} from '../docs.js';
import {petPlan, PET_SRC} from '../pets.js';
import {radioPlan, RADIO_SRC} from '../radio.js';
import {link} from '../components.js';
import {PACK_GROUPS, packContext, packTemplate, missingItems, packProgress} from '../packing.js';

/** Clase de color de cada estado; su nombre, en locales/ (doc.st.*). */
const ST = {vencido: 'bad', viaje: 'bad', pronto: 'warn', ok: 'ok', sinfecha: 'mut'};
const docs = () => (S.docs ??= docTemplates().map(([name, who]) => ({id: uid(), name, who, expires: '', margin: 0, number: '', notes: '', photo: false})));

/** Pinta Papeles: documentos con su caducidad y foto, margen antes de vencer y lista de equipaje. */
export function view() {
  const list = docs(), R = compute(scn()), end = R.cal.at(-1)?.to;
  const order = {vencido: 0, viaje: 1, pronto: 2, ok: 3, sinfecha: 4};
  const rows = list.map(d => ({d, s: docStatus(d, end)})).sort((a, b) => order[a.s.st] - order[b.s.st]);
  return html`<h1>${t('nav.tab.papeles')}</h1>
  <p class="small muted">${t('doc.back', {date: fdate(end, 'num')})} ${hq('papeles.lista')}</p>
  ${rows.map(({d, s}) => { const cls = ST[s.st], txt = t(`doc.st.${s.st}`); return html`<details class="task ${cls}">
    <summary><span class="dot ${cls}" title="${txt}"></span><span class="tn">${d.name}${d.who ? html` <span class="small muted">· ${d.who}</span>` : ''}</span><span class="tl">${d.expires ? fdate(d.expires, 'month') : txt}</span></summary>
    <div class="row tight">
      <div><label>${t('doc.f.name')}</label><input data-ch="docSet" data-id="${d.id}" data-k="name" value="${d.name}"></div>
      <div><label>${t('doc.f.who')}</label><input data-ch="docSet" data-id="${d.id}" data-k="who" value="${d.who || ''}"></div>
      <div><label>${t('doc.f.expires')}</label><input type="date" data-ch="docSet" data-id="${d.id}" data-k="expires" value="${d.expires || ''}"></div>
      <div><label>${t('doc.f.margin')}</label><input type="number" inputmode="numeric" data-ch="docSet" data-id="${d.id}" data-k="margin" value="${d.margin || ''}"></div>
      <div><label>${t('doc.f.number')}</label><input data-ch="docSet" data-id="${d.id}" data-k="number" value="${d.number || ''}"></div>
      <div class="wide-field"><label>${t('doc.f.notes')}</label><input data-ch="docSet" data-id="${d.id}" data-k="notes" value="${d.notes || ''}"></div>
    </div>
    ${s.st === 'viaje' || s.st === 'vencido' ? html`<div class="warn bad">${t('doc.renew', {st: txt})}</div>` : ''}
    <div class="btns">
      <label class="btn sm" for="dp_${d.id}">📷 ${d.photo ? t('doc.photo.change') : t('doc.photo')}</label><input type="file" id="dp_${d.id}" accept="image/*" capture="environment" data-ch="docPhoto" data-id="${d.id}" hidden>
      ${d.photo ? html`<button class="sm" data-act="docSee" data-id="${d.id}">${t('map.see')}</button>` : ''}
      <button class="sm" data-act="docDel" data-id="${d.id}">${t('u.remove')}</button>
    </div>
  </details>`; })}
  <div class="btns"><button class="sm" data-act="docAdd">${t('doc.add')}</button></div>
  <p class="small muted">${t('doc.margin.note')} ${hq('papeles.margen')}</p>
  ${petView(R)}
  ${radioView(R)}
  ${packView(R)}`;
}

/* ---------- Lista de equipaje ---------- */
const ctx = R => packContext(S.vehicle, R, isEurope);
/** La lista del usuario; la primera vez, las sugerencias para su vehículo y su ruta. */
const packing = R => (S.packing ??= packTemplate(ctx(R)));
const PET_LVL = ['info', '', 'bad'];
/** Viajar con perro, gato o hurón: casilla y, si la marcas, lo que piden los países de la ruta y la vuelta a la UE. */
function petView(R) {
  const on = !!S.settings.pet;
  return html`<h2>🐾 ${t('pet.title')} ${hq('papeles.mascotas')}</h2>
  <label class="small"><input type="checkbox" data-ch="petSet" ${on ? 'checked' : ''}> ${t('pet.with')}</label>
  ${on ? petPlan(R.visited).map(x => html`<div class="warn ${PET_LVL[x.lvl]} small">${t(`pet.${x.k}`, {list: (x.cc || []).map(cname).join(', ')})}${x.src ? html` <span class="muted">(${link(PET_SRC[x.src].url, PET_SRC[x.src].name)})</span>` : ''}</div>`) : ''}`;
}
/** Walkies y emisoras: qué se puede usar sin licencia en los países de la ruta, con su fuente. */
const radioView = R => html`<h2>📻 ${t('radio.title')} ${hq('papeles.radio')}</h2>
  ${radioPlan(R.visited).map(x => html`<div class="warn ${PET_LVL[x.lvl]} small"><b>${x.cc.map(cname).join(', ')}</b>: ${t(`radio.${x.k}`)}${x.src ? html` <span class="muted">(${link(RADIO_SRC[x.src].url, RADIO_SRC[x.src].name)}${x.k === 'us' ? html` · ${link(RADIO_SRC.gmrs.url, RADIO_SRC.gmrs.name)}` : ''})</span>` : ''}</div>`)}`;
on('change', 'petSet', el => { S.settings.pet = el.checked; return commit(); });

/** Grupos abiertos: siguen abiertos al marcar, añadir o quitar (cada cambio repinta la pantalla). */
const openGroups = new Set();

function packView(R) {
  const list = packing(R), p = packProgress(list), missing = missingItems(list, ctx(R)).length;
  return html`<h2 id="equipaje">${t('pack.title')} ${hq('papeles.equipaje')}</h2>
  <p class="small muted">${t('pack.progress', {done: p.done, n: p.n})}</p>
  ${PACK_GROUPS.map(g => { const b = p.by[g], items = list.filter(x => x.g === g); return html`<details class="task${b.n && b.done === b.n ? ' ok' : ''}"${openGroups.has(g) ? ' open' : ''}>
    <summary data-act="packOpen" data-g="${g}"><span class="tn">${t(`pack.g.${g}`)}</span><span class="tl">${b.done}/${b.n}</span></summary>
    <ul class="checks">${items.map(x => html`<li class="pk"><label><input type="checkbox" data-ch="packCheck" data-id="${x.id}" ${x.done ? 'checked' : ''}> ${x.name}</label>
      <button class="sm" data-act="packDel" data-id="${x.id}" aria-label="${t('pack.del', {name: x.name})}">✕</button></li>`)}</ul>
    <form class="row tight" data-sub="packAdd" data-g="${g}"><div><input name="name" aria-label="${t('pack.addTo', {group: t(`pack.g.${g}`)})}" placeholder="${t('pack.addPh')}"></div><div><button class="sm">${t('u.add')}</button></div></form>
  </details>`; })}
  <div class="btns">${p.done ? html`<button class="sm" data-act="packReset">${t('pack.reset')}</button>` : ''}${missing ? html`<button class="sm" data-act="packMissing">${t('pack.missing', {n: missing})}</button>` : ''}</div>`;
}

const packItem = id => S.packing?.find(x => x.id === id);
on('click', 'packOpen', el => { const g = el.dataset.g; if (openGroups.has(g)) openGroups.delete(g); else openGroups.add(g); }); // el navegador abre y cierra; sin repintar
on('change', 'packCheck', el => { const x = packItem(el.dataset.id); if (x) x.done = el.checked; return commit(); });
on('click', 'packDel', el => { S.packing = S.packing.filter(x => x.id !== el.dataset.id); return commit(); });
on('submit', 'packAdd', el => {
  const name = el.elements.name.value.trim();
  if (!name) return;
  S.packing.push({id: uid(), g: el.dataset.g, name, done: false});
  return commit();
});
on('click', 'packReset', () => { if (!confirm(t('pack.resetAsk'))) return; S.packing.forEach(x => { x.done = false; }); return commit(); });
on('click', 'packMissing', () => { S.packing.push(...missingItems(S.packing, ctx(compute(scn())))); toast(t('pack.added')); return commit(); });

const doc = id => docs().find(d => d.id === id);
on('change', 'docSet', el => { const d = doc(el.dataset.id), k = el.dataset.k; d[k] = k === 'margin' ? +el.value || 0 : el.value.trim(); return commit(); });
on('change', 'docPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { await putPhoto(photoKey(el.dataset.id), await compress(f)); doc(el.dataset.id).photo = true; toast(t('doc.photo.saved')); return commit(); } catch { toast(t('doc.photo.fail')); }
});
on('click', 'docSee', async el => { const p = await getPhoto(photoKey(el.dataset.id)), d = doc(el.dataset.id); if (p) showPhoto(p, d.name); else toast(t('doc.photo.none')); });
on('click', 'docAdd', () => { docs().push({id: uid(), name: t('doc.new'), who: '', expires: '', margin: 0, number: '', notes: '', photo: false}); return commit(); });
on('click', 'docDel', async el => {
  if (!confirm(t('doc.confirmDel'))) return;
  S.docs = docs().filter(d => d.id !== el.dataset.id); await delPhoto(photoKey(el.dataset.id));
  return commit();
});
