// Papeles: documentos personales y del vehículo con su caducidad y una foto guardada solo en el móvil.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, scn} from '../model.js';
import {compute} from '../calc.js';
import {on, commit} from '../events.js';
import {uid, toast, fdate} from '../util.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {docTemplates, docStatus} from '../docs.js';

/** Clase de color de cada estado; su nombre, en locales/ (doc.st.*). */
const ST = {vencido: 'bad', viaje: 'bad', pronto: 'warn', ok: 'ok', sinfecha: 'mut'};
const photoKey = id => 'doc_' + id;
const docs = () => (S.docs ??= docTemplates().map(([name, who]) => ({id: uid(), name, who, expires: '', margin: 0, number: '', notes: '', photo: false})));

export function view() {
  const list = docs(), end = compute(scn()).cal.at(-1)?.to;
  const order = {vencido: 0, viaje: 1, pronto: 2, ok: 3, sinfecha: 4};
  const rows = list.map(d => ({d, s: docStatus(d, end)})).sort((a, b) => order[a.s.st] - order[b.s.st]);
  return html`<h1>${t('nav.tab.papeles')}</h1>
  <p class="small muted">${t('doc.back', {date: fdate(end, 'num')})} ${hq('papeles.lista')} ${hq('papeles.foto')}</p>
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
  <p class="small muted">${t('doc.margin.note')} ${hq('papeles.margen')}</p>`;
}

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
