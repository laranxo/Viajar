// Papeles: documentos personales y del vehículo con su caducidad y una foto guardada solo en el móvil.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, scn} from '../model.js';
import {compute} from '../calc.js';
import {on, commit} from '../events.js';
import {uid, toast} from '../util.js';
import {compress, putPhoto, getPhoto, delPhoto, showPhoto} from '../photos.js';
import {DOC_TEMPLATES, docStatus} from '../docs.js';

const ST = {vencido: ['bad', 'Caducado'], viaje: ['bad', 'Caduca antes de volver'], pronto: ['warn', 'Caduca pronto'], ok: ['ok', 'Vigente'], sinfecha: ['mut', 'Sin fecha']};
const photoKey = id => 'doc_' + id;
const docs = () => (S.docs ??= DOC_TEMPLATES.map(([name, who]) => ({id: uid(), name, who, expires: '', margin: 0, number: '', notes: '', photo: false})));

export function view() {
  const list = docs(), end = compute(scn()).cal.at(-1)?.to;
  const order = {vencido: 0, viaje: 1, pronto: 2, ok: 3, sinfecha: 4};
  const rows = list.map(d => ({d, s: docStatus(d, end)})).sort((a, b) => order[a.s.st] - order[b.s.st]);
  return html`<h1>Papeles</h1>
  <p class="small muted">Vuelta prevista: ${end ? end.toLocaleDateString('es-ES') : '—'}. Las fotos se guardan solo en este móvil (y en «Descargar copia con fotos»), para tenerlas sin conexión. ${hq('papeles.lista')} ${hq('papeles.foto')}</p>
  ${rows.map(({d, s}) => { const [cls, txt] = ST[s.st]; return html`<details class="task ${cls}">
    <summary><span class="dot ${cls}" title="${txt}"></span><span class="tn">${d.name}${d.who ? html` <span class="small muted">· ${d.who}</span>` : ''}</span><span class="tl">${d.expires ? new Date(d.expires + 'T12:00:00').toLocaleDateString('es-ES', {month: 'short', year: 'numeric'}) : txt}</span></summary>
    <div class="row tight">
      <div><label>Documento</label><input data-ch="docSet" data-id="${d.id}" data-k="name" value="${d.name}"></div>
      <div><label>De quién</label><input data-ch="docSet" data-id="${d.id}" data-k="who" value="${d.who || ''}"></div>
      <div><label>Caduca</label><input type="date" data-ch="docSet" data-id="${d.id}" data-k="expires" value="${d.expires || ''}"></div>
      <div><label>Margen exigido (meses)</label><input type="number" inputmode="numeric" data-ch="docSet" data-id="${d.id}" data-k="margin" value="${d.margin || ''}"></div>
      <div><label>Número</label><input data-ch="docSet" data-id="${d.id}" data-k="number" value="${d.number || ''}"></div>
      <div class="wide-field"><label>Notas</label><input data-ch="docSet" data-id="${d.id}" data-k="notes" value="${d.notes || ''}"></div>
    </div>
    ${s.st === 'viaje' || s.st === 'vencido' ? html`<div class="warn bad">${txt}: renuévalo antes de salir.</div>` : ''}
    <div class="btns">
      <label class="btn sm" for="dp_${d.id}">📷 ${d.photo ? 'Cambiar foto' : 'Foto'}</label><input type="file" id="dp_${d.id}" accept="image/*" capture="environment" data-ch="docPhoto" data-id="${d.id}" hidden>
      ${d.photo ? html`<button class="sm" data-act="docSee" data-id="${d.id}">Ver</button>` : ''}
      <button class="sm" data-act="docDel" data-id="${d.id}">Quitar</button>
    </div>
  </details>`; })}
  <div class="btns"><button class="sm" data-act="docAdd">＋ Documento</button></div>
  <p class="small muted">«Margen exigido»: meses de validez que debe tener el documento después de la vuelta, si un país lo pide (compruébalo en su ficha o en el consulado). Los caducados o que caducan antes de volver salen también en los avisos del Panel. ${hq('papeles.margen')}</p>`;
}

const doc = id => docs().find(d => d.id === id);
on('change', 'docSet', el => { const d = doc(el.dataset.id), k = el.dataset.k; d[k] = k === 'margin' ? +el.value || 0 : el.value.trim(); return commit(); });
on('change', 'docPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { await putPhoto(photoKey(el.dataset.id), await compress(f)); doc(el.dataset.id).photo = true; toast('Foto guardada en el móvil'); return commit(); } catch { toast('No se pudo leer la foto.'); }
});
on('click', 'docSee', async el => { const p = await getPhoto(photoKey(el.dataset.id)), d = doc(el.dataset.id); if (p) showPhoto(p, d.name); else toast('Foto no encontrada en este móvil.'); });
on('click', 'docAdd', () => { docs().push({id: uid(), name: 'Documento nuevo', who: '', expires: '', margin: 0, number: '', notes: '', photo: false}); return commit(); });
on('click', 'docDel', async el => {
  if (!confirm('¿Quitar este documento?')) return;
  S.docs = docs().filter(d => d.id !== el.dataset.id); await delPhoto(photoKey(el.dataset.id));
  return commit();
});
