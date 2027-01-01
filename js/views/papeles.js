// Papeles: documentos personales y del vehículo con su caducidad y una foto guardada solo en el móvil, y la lista de equipaje.
import {html, raw} from '../html.js';
import {t} from '../i18n.js';
import {hq, ans, titled} from '../helpitems.js';
import {S, DB, scn, nightsOf} from '../model.js';
import {isEurope, cname} from '../countries.js';
import {hasEngine} from '../vehicles.js';
import {compute} from '../calc.js';
import {on, commit} from '../events.js';
import {uid, toast, fdate, shareFile, telOf, sure} from '../util.js';
import {ICE_FIELDS, normIce, iceFilled, iceImage} from '../ice.js';
import {compress, putPhoto, getPhoto, showPhotos, docPhotoId as photoKey, docFileId, isPdfId, DOC_FILES, PDF_MAX} from '../photos.js';
import {dropPhotos} from '../profiles.js';
import {docTemplates, docStatus, DOC_CLASS} from '../docs.js';
import {petPlan, PET_SRC} from '../pets.js';
import {radioPlan, RADIO_SRC} from '../radio.js';
import {dronePlan, DRONE_SRC} from '../drones.js';
import {link, field, rowBtns, photoMenu} from '../components.js';
import {openForm} from '../formui.js';
import {PACK_GROUPS, packContext, packTemplate, missingItems, packProgress} from '../packing.js';

/** Botón «📞 Llamar» a un teléfono (en su propio párrafo con p), o nada si no hay número. */
const callBtn = (phone, p) => { const n = telOf(phone); if (!n) return ''; const a = html`<a class="btn sm pri" href="tel:${n}">📞 ${t('doc.call', {phone})}</a>`; return p ? html`<p>${a}</p>` : a; };
const PDF_TAG = '📄 PDF', MANY = raw('multiple'); // i18n: no (marca y atributo)
const docs = () => (S.docs ??= docTemplates().map(([name, who]) => ({id: uid(), name, who, expires: '', margin: 0, number: '', notes: '', photo: false})));

/** Pinta Papeles: documentos con su caducidad y foto, margen antes de vencer y lista de equipaje. */
export function view() {
  const list = docs(), R = compute(scn()), end = R.cal.at(-1)?.to;
  const order = {vencido: 0, viaje: 1, pronto: 2, ok: 3, sinfecha: 4};
  const rows = list.map(d => ({d, s: docStatus(d, end)})).sort((a, b) => order[a.s.st] - order[b.s.st]);
  return html`<h1>${t('nav.tab.papeles')}</h1>
  ${titled('papeles.lista')}
  <p class="small muted">${t('doc.back', {date: fdate(end)})}</p>
  ${rows.map(({d, s}) => { const cls = DOC_CLASS[s.st], txt = t(`doc.st.${s.st}`); return html`<details class="task ${cls}" id="doc_${d.id}">
    <summary><span class="dot ${cls}" title="${txt}"></span><span class="tn">${d.name}${d.who ? html` <span class="small muted">· ${d.who}</span>` : ''}</span><span class="tl">${d.expires ? fdate(d.expires, 'month') : txt}</span></summary>
    <p class="small">${[[t('doc.f.expires'), d.expires && fdate(d.expires)], [t('doc.f.margin'), d.margin || ''], [t('doc.f.number'), d.number]].filter(x => x[1]).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
    ${d.notes ? html`<p class="small nl">${d.notes}</p>` : ''}
    ${callBtn(d.phone, true)}
    ${d.files?.length ? html`<p class="small">${d.files.map((f, i) => html`<span class="docf">${isPdfId(f) ? PDF_TAG : '🖼'} ${i + 2} <button class="sm" data-act="docFileDel" data-id="${d.id}" data-f="${f}" aria-label="${t('u.delete')}">✕</button></span> `)}</p>` : ''}
    ${s.st === 'viaje' || s.st === 'vencido' ? html`<div class="warn bad">${t('doc.renew', {st: txt})}</div>` : ''}
    ${rowBtns('docEdit', d.id, 'docDel', html`
      ${photoMenu({act: 'docPhoto', id: `dp_${d.id}`, key: d.id, has: !!d.photo, see: 'docPhotoSee', del: 'docPhotoDel'})}
      ${(d.files?.length || 0) < DOC_FILES ? html`<label class="btn sm" for="df_${d.id}">📂 ${t('doc.file.add')}</label><input type="file" id="df_${d.id}" accept="image/*,application/pdf" ${MANY} data-ch="docFiles" data-id="${d.id}" hidden>` : ''}
      ${d.photo || d.files?.length ? html`<button class="sm pri" data-act="docSee" data-id="${d.id}">🛂 ${t('doc.show')}</button>` : ''}`)}
  </details>`; })}
  <div class="btns"><button class="sm" data-act="docAdd">${t('doc.add')}</button></div>
  <p class="small muted">${t('doc.margin.note')} ${hq('papeles.margen')}</p>
  ${iceView(R)}
  ${petView(R)}
  ${radioView(R)}
  ${packView(R)}`;
}

/* ---------- Ficha de emergencia (D-04) ---------- */
const ice = () => (S.ice = normIce(S.ice));
/** Ficha de emergencia: datos médicos y contactos (con «Llamar»), imagen para la pantalla de bloqueo y la ficha oficial de la embajada en cada país de la ruta. */
function iceView(R) {
  const I = ice(), es = S.settings.nationality === 'ES', cs = R.crossed.filter(c => DB.safety?.[c]?.url); // i18n: no (código de país)
  return html`<h2>🆘 ${t('ice.title')} ${hq('papeles.emergencia')}${ans(iceFilled(I) ? '✅' : t('fold.a.empty'))}</h2>
  <details class="task${iceFilled(I) ? '' : ' warn'}" id="iceBox"><summary><span class="tn">${iceFilled(I) ? t('ice.filled') : t('ice.empty')}</span></summary>
    <div class="row tight">${ICE_FIELDS.map(k => field(k, t(`ice.f.${k}`), I[k], k === 'birth' ? 'date' : k === 'insPhone' ? 'tel' : 'text', [], 'data-ch="iceSet"'))}</div>
    ${I.contacts.map((c, i) => html`<div class="row tight">${['name', 'rel', 'phone'].map(k => field(k, t(`ice.c.${k}`, {n: i + 1}), c[k], k === 'phone' ? 'tel' : 'text', [], `data-ch="iceC" data-i="${i}"`))}
      ${callBtn(c.phone)}</div>`)}
    ${callBtn(I.insPhone, true)}
  </details>
  ${iceFilled(I) ? html`<div class="btns"><button class="sm pri" data-act="iceShow">🛂 ${t('doc.show')}</button><button class="sm" data-act="iceImg">💾 ${t('ice.img')}</button></div>` : ''}
  <h3 class="small">${t('ice.embassy')}</h3>
  ${es ? html`<ul class="dense small">${cs.map(c => html`<li>${cname(c)}: ${link(DB.safety[c].url, t('ice.embassyLink'))} <span class="muted">(${DB.safety[c].source_name}, ${fdate(DB.safety[c].consulted || DB.safety[c].updated)})</span></li>`)}</ul>
    <p class="small muted">${t('ice.embassyNote')}</p>` : html`<p class="small muted">${t('ice.embassyOther')}</p>`}`;
}
on('change', 'iceSet', el => { ice()[el.dataset.k] = el.value.trim(); return commit(); });
on('change', 'iceC', el => { ice().contacts[+el.dataset.i][el.dataset.k] = el.value.trim(); return commit(); });
on('click', 'iceShow', async () => showPhotos([await iceImage(ice(), innerWidth, innerHeight, 0)], t('ice.title')));
on('click', 'iceImg', async () => {
  const b = await iceImage(ice()), name = `${t('ice.file')}.png`;
  if (await shareFile(name, b, t('ice.title'), 'image/png') === 'cancel') return;
  toast(t('ice.imgDone'));
});

/* ---------- Lista de equipaje ---------- */
const ctx = R => packContext(S.vehicle, R, isEurope, DB.equipment, nightsOf());
/** La lista del usuario; la primera vez, las sugerencias para su vehículo y su ruta. */
const packing = R => (S.packing ??= packTemplate(ctx(R)));
const PET_LVL = ['info', '', 'bad'];
/** Viajar con perro, gato o hurón: casilla y, si la marcas, lo que piden los países de la ruta y la vuelta a la UE. */
function petView(R) {
  const on = !!S.settings.pet;
  return html`<h2>🐾 ${t('pet.title')} ${hq('papeles.mascotas')}${ans(t(on ? 'u.yes' : 'u.no'))}</h2>
  <label class="small"><input type="checkbox" data-ch="petSet" ${on ? 'checked' : ''}> ${t('pet.with')}</label>
  ${on ? petPlan(R.visited).map(x => html`<div class="warn ${PET_LVL[x.lvl]} small">${t(`pet.${x.k}`, {list: (x.cc || []).map(cname).join(', ')})}${x.src ? html` <span class="muted">(${link(PET_SRC[x.src].url, PET_SRC[x.src].name)})</span>` : ''}</div>`) : ''}`;
}
/** Un grupo de países con su regla (walkies o drones): color, «Dato dudoso» si toca, texto y fuentes con su fecha. */
const ruleRow = (x, text, SRC) => { const src = x.src.map(k => SRC[k]); return html`<div class="warn ${PET_LVL[x.lvl]} small"><b>${x.cc.map(cname).join(', ')}</b>: ${text}${x.doubt ? html` <b>${t('doubt.title')}</b>` : ''}${src.length ? html` <span class="muted">(${src.map((s, i) => html`${i ? ' · ' : ''}${link(s.url, s.name)}`)}, ${t('pc.consulted', {date: fdate(src.map(s => s.date).sort().at(-1))})})</span>` : ''}</div>`; };
/** Walkies, emisoras y drones: qué se puede llevar y usar en los países de la ruta, con su fuente. */
const radioView = R => html`<h2>📻 ${t('radio.title')} ${hq('papeles.radio')}</h2>
  ${radioPlan(R.visited).map(x => ruleRow(x, t(`radio.${x.k}`), RADIO_SRC))}
  ${R.visited.length ? html`<h3 class="small">🛸 ${t('drone.title')}</h3>
  ${dronePlan(R.visited).map(x => ruleRow(x, t(`drone.${x.k}`), DRONE_SRC))}
  <p class="small muted">${t('drone.zones')}</p>` : ''}`;
on('change', 'petSet', el => { S.settings.pet = el.checked; return commit(); });

/** Grupos abiertos: siguen abiertos al marcar, añadir o quitar (cada cambio repinta la pantalla). */
const openGroups = new Set();

/** Invierno en un país (db.json equipment.winter): qué se exige y cuándo, en una línea. */
function winterText(w) {
  const md = s => fdate(`2026-${s}`, 'dm');
  const what = w.snow ? t('pack.w.snow') : w.from ? t('pack.w.dates', {from: md(w.from), to: md(w.to)}) : t('pack.w.tyres');
  return [what, w.sign && t('pack.w.sign'), w.heavy && t('pack.w.heavy')].filter(Boolean).join(' ');
}
/** Equipo obligatorio de los países de la ruta (D-16): invierno, fuente de cada país y los que no tienen fuente oficial. */
function gearNote(R) {
  if (!hasEngine(S.vehicle)) return '';
  const cc = R.crossed || R.visited, E = DB.equipment || {}, known = cc.filter(c => E[c]), unknown = cc.filter(c => !E[c]);
  if (!cc.length) return '';
  return html`<div class="small">
    ${known.filter(c => E[c].winter).map(c => html`<p>❄️ <b>${cname(c)}</b>: ${winterText(E[c].winter)}</p>`)}
    ${known.length ? html`<p class="muted">⚖ ${t('pack.src')} ${known.map((c, i) => html`${i ? ' · ' : ''}${link(E[c].url, cname(c))} (${fdate(E[c].checked)})`)}</p>` : ''}
    ${unknown.length ? html`<p class="muted">${t('pack.noSrc', {list: unknown.map(cname).join(', ')})}</p>` : ''}</div>`;
}

function packView(R) {
  const list = packing(R), p = packProgress(list), C = ctx(R), missing = missingItems(list, C).length, req = C.required;
  return html`<h2 id="equipaje">${t('pack.title')} ${hq('papeles.equipaje')}${ans(`${p.done}/${p.n}`)}</h2>
  <p class="small muted">${t('pack.progress', {done: p.done, n: p.n})}</p>
  ${PACK_GROUPS.map(g => { const b = p.by[g], items = list.filter(x => x.g === g); return html`<details class="task${b.n && b.done === b.n ? ' ok' : ''}"${openGroups.has(g) ? ' open' : ''}>
    <summary data-act="packOpen" data-g="${g}"><span class="tn">${t(`pack.g.${g}`)}</span><span class="tl">${b.done}/${b.n}</span></summary>
    <ul class="checks">${items.map(x => html`<li class="pk"><label><input type="checkbox" data-ch="packCheck" data-id="${x.id}" ${x.done ? 'checked' : ''}> ${x.name}</label>
      ${req[x.k] ? html`<span class="small muted">⚖ ${t('pack.req', {list: req[x.k].join(', ')})}</span>` : ''}
      <button class="sm" data-act="packDel" data-id="${x.id}" aria-label="${t('pack.del', {name: x.name})}">✕</button></li>`)}</ul>
    <form class="row tight" data-sub="packAdd" data-g="${g}"><div><input name="name" aria-label="${t('pack.addTo', {group: t(`pack.g.${g}`)})}" placeholder="${t('pack.addPh')}"></div><div><button class="sm">${t('u.add')}</button></div></form>
  </details>`; })}
  ${gearNote(R)}
  <div class="btns">${p.done ? html`<button class="sm" data-act="packReset">${t('pack.reset')}</button>` : ''}${missing ? html`<button class="sm" data-act="packMissing">${t('pack.missing', {n: missing})}</button>` : ''}</div>`;
}

const packItem = id => S.packing?.find(x => x.id === id);
on('click', 'packOpen', el => { const g = el.dataset.g; if (openGroups.has(g)) openGroups.delete(g); else openGroups.add(g); }); // el navegador abre y cierra; sin repintar
on('change', 'packCheck', el => { const x = packItem(el.dataset.id); if (x) x.done = el.checked; return commit(); });
on('click', 'packDel', el => { if (!sure(S.packing.find(x => x.id === el.dataset.id)?.name)) return; S.packing = S.packing.filter(x => x.id !== el.dataset.id); return commit(); });
on('submit', 'packAdd', el => {
  const name = el.elements.name.value.trim();
  if (!name) return;
  S.packing.push({id: uid(), g: el.dataset.g, name, done: false});
  return commit();
});
on('click', 'packReset', () => { if (!confirm(t('pack.resetAsk'))) return; S.packing.forEach(x => { x.done = false; }); return commit(); });
on('click', 'packMissing', () => { S.packing.push(...missingItems(S.packing, ctx(compute(scn())))); toast(t('pack.added')); return commit(); });

const doc = id => docs().find(d => d.id === id);
/** La ventana de un documento: la misma para «＋ Documento» y para «✎ Editar». */
function openDoc(d = {}) {
  openForm({title: d.id ? t('doc.edit') : t('doc.new'), help: 'papeles.lista', body: html`
    <div class="row">${field('name', t('doc.f.name'), d.name || '', 'long')}${field('who', t('doc.f.who'), d.who || '', 'text')}${field('expires', t('doc.f.expires'), d.expires || '', 'date')}
      ${field('margin', t('doc.f.margin'), d.margin || '')}${field('number', t('doc.f.number'), d.number || '', 'text')}${field('phone', t('doc.f.phone'), d.phone || '', 'tel')}</div>
    <div class="row">${field('notes', t('doc.f.notes'), d.notes || '', 'area')}</div>`, save: f => {
    for (const k of ['name', 'who', 'number', 'phone', 'notes']) f[k] = f[k].trim();
    f.margin ||= 0;
    if (!f.name) { toast(t('u.noName')); return false; }
    if (d.id) Object.assign(doc(d.id), f); else docs().push({id: uid(), photo: false, ...f});
  }});
}
on('click', 'docEdit', el => openDoc(doc(el.dataset.id)));
on('change', 'docPhoto', async el => {
  const f = el.files[0]; if (!f) return;
  try { await putPhoto(photoKey(el.dataset.id), await compress(f)); doc(el.dataset.id).photo = true; toast(t('doc.photo.saved')); return commit(); } catch { toast(t('doc.photo.fail')); }
});
on('click', 'docPhotoSee', async el => { const d = doc(el.dataset.id), p = await getPhoto(photoKey(d.id)); if (p) showPhotos([p], d.name); else toast(t('doc.photo.none')); });
on('click', 'docPhotoDel', async el => { if (!sure()) return; const d = doc(el.dataset.id); d.photo = false; await dropPhotos([photoKey(d.id)]); return commit(); });
on('change', 'docFiles', async el => {
  const d = doc(el.dataset.id), files = [...el.files].slice(0, DOC_FILES - (d.files?.length || 0));
  el.value = '';
  let bad = 0;
  for (const f of files) {
    const pdf = f.type === 'application/pdf';
    if (pdf && f.size > PDF_MAX) { bad++; continue; }
    try { const id = docFileId(pdf); await putPhoto(id, pdf ? f : await compress(f)); (d.files ||= []).push(id); } catch { bad++; }
  }
  toast(bad ? t('doc.file.fail', {n: bad, mb: PDF_MAX / 1e6}) : t('doc.photo.saved'));
  return commit();
});
on('click', 'docFileDel', async el => { if (!sure()) return; const d = doc(el.dataset.id), f = el.dataset.f; d.files = (d.files || []).filter(x => x !== f); await dropPhotos([f]); return commit(); });
/** «Enseñar»: todas las fotos del documento a pantalla completa (para un control) y sus PDF, sin conexión. */
on('click', 'docSee', async el => {
  const d = doc(el.dataset.id), ids = [...(d.photo ? [photoKey(d.id)] : []), ...(d.files || [])];
  const got = await Promise.all(ids.map(id => getPhoto(id).catch(() => null)));
  const imgs = got.filter((b, i) => b && !isPdfId(ids[i])), pdfs = got.filter((b, i) => b && isPdfId(ids[i]));
  if (!imgs.length && !pdfs.length) return toast(t('doc.photo.none'));
  showPhotos(imgs, [d.name, d.number].filter(Boolean).join(' · '), pdfs);
});
on('click', 'docAdd', () => openDoc());
on('click', 'docDel', async el => {
  if (!confirm(t('doc.confirmDel'))) return;
  const d = doc(el.dataset.id);
  S.docs = docs().filter(x => x !== d); await dropPhotos([photoKey(d.id), ...d.files || []]);
  return commit();
});
