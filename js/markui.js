// Navegar, fase 5 (Manu 2026-12-20): marcar un punto con un toque (luego, icono, foto y nota de voz) y grabar el
// recorrido mientras la pantalla está encendida. Todo va a Mapa › Mapas y pistas (S.layers), sin conexión.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, saveSoon} from './model.js';
import {on, commit, render} from './events.js';
import {photoBtns} from './components.js';
import {fmt, fdate, locate, toast, uid, today, sure} from './util.js';
import {fix, fresh, driving} from './drive.js';
import {MAX_TRACK_PTS, TRACK_COLORS} from './gpx.js';
import {recording, recStep, recGap, linesKm, MARK_ICONS, MARK_PREFIX} from './rec.js';
import {compress, putPhoto, getPhoto, showPhoto} from './photos.js';
import {dropPhotos} from './profiles.js';
import {layerId} from './migrate.js';
import {act} from './stats.js';
import {askOuting} from './outingsui.js';
import {prepare} from './follow.js';
import {RB_REC, DANGER_MAX, recRows, rbFrom, dangerMark} from './rbedit.js';

/** Lectura del GPS que vale para marcar (reciente, drive.js). */
const recent = () => fresh() ? fix : null;
/** Capa de los puntos marcados sin grabar (se crea con el primero). */
const marksLayer = () => S.layers.find(l => l.marks) || null;
/** Capa nueva de Mapas y pistas (con su id y el siguiente color de pista); extra: puntos, líneas, marks… */
export const newLayer = (name, extra) => ({id: layerId(), name, pts: [], lines: [], fine: true, color: TRACK_COLORS[S.layers.length % TRACK_COLORS.length], ...extra});

/** Avisa al Mapa de que cambiaron las pistas (punto nuevo, grabación que empieza o acaba): en Navegar se rehace al repintar. */
export const LAYERS_EVENT = 'xeito-layers'; // i18n: no (nombre de evento)
const changed = () => globalThis.dispatchEvent?.(new Event(LAYERS_EVENT));

/** El último punto marcado en esta sesión ({ly, p}), para ponerle icono, foto o voz; null si no hay o se cerró. */
let last = null;
/** ¿Sigue el punto en su capa? (aunque se haya cerrado su panel). */
const alive = L => S.layers.includes(L.ly) && L.ly.pts.includes(L.p);
/** El punto marcado en las capas actuales (tras sincronizar o borrar puede no estar). */
const lastPt = () => last && alive(last) ? last : null;

/** Suma una lectura a la grabación (si hay una en marcha) y cambia solo su línea de km. */
export function recFix(f) {
  const ly = recording(S.layers); if (!ly) return false;
  const r = recStep(ly, f, MAX_TRACK_PTS); if (!r) return false;
  const gap = recGap(ly, f); // como Gaia GPS: decir que la grabación se paró (con la pantalla apagada no se puede grabar)
  if (gap) toast(t('rec.gap', {min: fmt(gap)}));
  const grew = r.lines !== ly.lines;
  ly.lines = r.lines; ly.last = r.last;
  if (!grew) return false;
  // se cambia el texto que ya hay, sin poner otro nodo: si se cambiaba bajo el dedo, el iPhone perdía el toque en «Parar»
  const el = document.getElementById('drv-rec')?.firstChild;
  if (el) el.data = recLabel(ly);
  saveSoon();
  return true;
}
const recLabel = ly => `⏹ ${t('rec.stop')} · ${fmt(linesKm(ly.lines), 1)} km`; // i18n: no (unidad)

/** ¿Hace falta el GPS? (grabando). */
export const recNeedsGps = () => !!recording(S.layers);

/** Dato «Marcar y grabar»: 📍 marca donde estás; ⏺ graba. Tras marcar, iconos, 📷 foto y 🎤 voz para ese punto. */
export function markItem() {
  const ly = recording(S.layers), L = lastPt();
  return html`<div class="drive-mark"><div class="btns">
    <button data-act="markHere" aria-label="${t('mark.here')}">📍 <span class="lbl">${t('mark.here')}</span></button>
    <button data-act="recToggle" class="${ly ? 'rec-on' : ''}" aria-pressed="${!!ly}">${ly ? html`<span id="drv-rec">${recLabel(ly)}</span>`
      : html`⏺ <span class="lbl">${t('rec.start')}</span>`}</button></div>
    ${L ? html`<div class="mark-edit" aria-label="${t('mark.edit')}"><small>${t('mark.last', {name: L.p.name})}</small>
      <button class="sheet-x" data-act="markDone" aria-label="${t('u.close')}" title="${t('u.close')}">✕</button>
      <div class="btns">${MARK_ICONS.map(i => iconBtn(L, i))}</div>${ly === L.ly ? rbMarks(L) : ''}
      <div class="btns">${photoBtns({act: 'markPhoto', id: 'mk_photo', key: L.p.id, ...L.p.photo && {see: 'markPhotoSee', del: 'markPhotoDel'}})}
        ${canVoice() ? html`<button class="sm${voice ? ' rec-on' : ''}" data-act="markVoice">${voiceLabel(L.p)}</button>` : ''}
        <button class="sm" data-act="markDone">✓ ${t('mark.done')}</button></div></div>` : ''}</div>`;
}

/** El punto marcado con ese id, en la pista que sea ({ly, p}), para cambiar su foto también después, en su ficha del mapa. */
const ptOf = id => { for (const ly of S.layers) { const p = ly.pts?.find(x => x.id && x.id === id); if (p) return {ly, p}; } return null; };
/** Foto de un punto ya marcado, para el «⋯» de su ficha en el mapa. */
export const markPhotoBtns = p => p.id ? photoBtns({act: 'markPhoto', id: `mp_${p.id}`, key: p.id, ...p.photo && {see: 'markPhotoSee', del: 'markPhotoDel'}}) : [];
/** Cambia la foto de un punto (sin id, la quita), también en la viñeta del roadbook que se hizo con ella al grabar. */
function setPhoto({ly, p}, id) {
  const was = p.photo;
  for (const o of [p, ...(ly.rb?.rows || []).filter(r => was && r.photo === was)]) if (id) o.photo = id; else delete o.photo;
}
const ownPhoto = p => p.photo?.startsWith(MARK_PREFIX);
on('click', 'markPhotoSee', async el => { const p = ptOf(el.dataset.id)?.p, b = p?.photo && await getPhoto(p.photo); if (b) showPhoto(b, p.name); else toast(t('doc.photo.none')); });
on('click', 'markPhotoDel', async el => {
  const L = ptOf(el.dataset.id), p = L?.p; if (!p?.photo || !sure()) return;
  const id = p.photo, own = ownPhoto(p); setPhoto(L); changed();
  if (own) await dropPhotos([id]);
  return commit();
});
const iconBtn = (L, i) => html`<button class="sm${L.p.icon === i ? ' on' : ''}" data-act="markIcon" data-i="${i}" aria-pressed="${L.p.icon === i}">${i}</button>`;
/** Grabando: el punto como viñeta del roadbook (giro, peligro, vado…) y su peligro (! a !!!); al parar, roadbook hecho. */
const rbMarks = L => html`<div class="btns rb-mark" aria-label="${t('mark.rb')}"><small>📋 ${t('mark.rb')}</small>${RB_REC.map(i => iconBtn(L, i))}
  ${Array.from({length: DANGER_MAX}, (_, k) => html`<button class="sm${L.p.danger === k + 1 ? ' on' : ''}" data-act="markDanger" data-n="${k + 1}"
    aria-pressed="${L.p.danger === k + 1}" aria-label="${t('rb.danger')} ${k + 1}">${dangerMark(k + 1)}</button>`)}</div>`;
const voiceLabel = p => voice ? `⏹ ${t('mark.voice.stop')}` : `🎤 ${p.audio ? t('mark.voice.again') : t('mark.voice')}`;

/** Marca un punto donde estás: en la grabación si hay una; si no, en «Puntos marcados». */
on('click', 'markHere', async () => {
  const f = recent() || await locate();
  if (!f) return;
  let ly = recording(S.layers) || marksLayer();
  if (!ly) { ly = newLayer(t('mark.layer'), {marks: true}); S.layers.push(ly); }
  const at = Date.now(), p = {id: 'pt_' + uid(), lat: +(+f.lat).toFixed(5), lon: +(+f.lon).toFixed(5), name: `${MARK_ICONS[0]} ${fdate(at, 'time')}`, icon: MARK_ICONS[0], at};
  ly.pts.push(p); last = {ly, p}; changed();
  navigator.vibrate?.(80);
  toast(t('mark.saved', {name: ly.name}));
  return commit();
});
on('click', 'markIcon', el => {
  const L = lastPt(); if (!L || !(MARK_ICONS.includes(el.dataset.i) || L.ly.recOn && RB_REC.includes(el.dataset.i))) return;
  L.p.name = `${el.dataset.i} ${fdate(L.p.at, 'time')}`; L.p.icon = el.dataset.i; changed();
  return commit();
});
on('click', 'markDanger', el => { // otra vez el mismo: sin peligro
  const L = lastPt(), n = +el.dataset.n; if (!L?.ly.recOn || !(n >= 1 && n <= DANGER_MAX)) return;
  if (L.p.danger === n) delete L.p.danger; else L.p.danger = n;
  return commit();
});
on('click', 'markDone', () => { stopVoice(); last = null; render(); });
on('change', 'markPhoto', async el => {
  const L = ptOf(el.dataset.id) || lastPt(), f = el.files[0]; if (!L || !f) return;
  try {
    const id = MARK_PREFIX + uid();
    await putPhoto(id, await compress(f));
    if (ownPhoto(L.p)) await dropPhotos([L.p.photo]);
    setPhoto(L, id); changed();
  } catch { return toast(t('photo.shrinkFail')); }
  return commit();
});

/* ---------- Nota de voz (como mucho VOICE_S segundos) ---------- */
/** Segundos de una nota de voz como mucho (más, al volante, no hace falta y ocupa). */
export const VOICE_S = 60;
const canVoice = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
let voice = null, asking = false;
/** Para la nota de voz que se graba (al cerrar el punto o salir de Navegar se guarda igual). */
export const stopVoice = () => { if (voice?.state === 'recording') voice.stop(); };
on('click', 'markVoice', async () => {
  if (voice) return stopVoice();
  const L = lastPt(); if (!L || asking) return; // el permiso del micrófono aún sin contestar: un solo intento
  let stream;
  asking = true;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch { return toast(t('mark.voice.no')); } finally { asking = false; }
  if (lastPt() !== L || !driving()) { stream.getTracks().forEach(x => x.stop()); return; } // se cerró el punto o Navegar mientras se pedía el permiso
  const rec = new MediaRecorder(stream), parts = [];
  voice = rec;
  const stopAll = setTimeout(() => rec.state !== 'inactive' && rec.stop(), VOICE_S * 1000);
  rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
  rec.onstop = async () => {
    clearTimeout(stopAll); stream.getTracks().forEach(x => x.stop()); voice = null;
    const b = new Blob(parts, {type: rec.mimeType || 'audio/webm'}); // i18n: no (tipo)
    if (b.size && alive(L)) {
      const id = MARK_PREFIX + uid();
      try { await putPhoto(id, b); if (L.p.audio?.startsWith(MARK_PREFIX)) await dropPhotos([L.p.audio]); L.p.audio = id; } catch { toast(t('mark.voice.no')); }
    }
    commit();
  };
  rec.start();
  render();
});

/* ---------- Grabar el recorrido ---------- */
on('click', 'recToggle', () => {
  const ly = recording(S.layers);
  if (ly) { // parar: la pista se queda en Mapas y pistas; si no llegó a tener línea ni puntos, se quita
    delete ly.recOn; delete ly.last; ly.lines = ly.lines.filter(l => l.length > 1);
    if (!ly.lines.length && !ly.pts.length) S.layers.splice(S.layers.indexOf(ly), 1);
    else {
      // con viñetas marcadas al grabar, su roadbook queda hecho (Mapa › 📋 Roadbook, al seguir la pista)
      const T = ly.lines.length ? prepare(ly) : null, rows = recRows(ly, T);
      if (rows) ly.rb = rbFrom(ly, T, rows);
      ly.checked = today(); // la grabaste tú: comprobada por ti
      const v = {name: ly.name, km: fmt(linesKm(ly.lines), 1), n: rows?.length};
      toast(rows ? t('rec.savedRb', v) : t('rec.saved', v));
      askOuting(ly);
    }
    changed();
    return commit();
  }
  S.layers.push(newLayer(t('rec.name', {date: fdate(Date.now()), h: fdate(Date.now(), 'time')}), {recOn: true}));
  toast(t('rec.started')); changed(); act('grabacion');
  return commit();
});
