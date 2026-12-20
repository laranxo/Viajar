// Navegar, fase 5 (Manu 2026-12-20): marcar un punto con un toque (luego, icono, foto y nota de voz) y grabar el
// recorrido mientras la pantalla está encendida. Todo va a Mapa › Mapas y pistas (S.layers), sin conexión.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, save} from './model.js';
import {on, commit, render} from './events.js';
import {fmt, fdate, here, toast, uid} from './util.js';
import {fix, driving} from './drive.js';
import {MAX_TRACK_PTS, TRACK_COLORS} from './gpx.js';
import {recording, recStep, linesKm, MARK_ICONS, MARK_PREFIX} from './rec.js';
import {compress, putPhoto} from './photos.js';
import {dropPhotos} from './profiles.js';
import {layerId} from './migrate.js';

/** Lectura del GPS que vale para marcar (de los últimos 2 minutos). */
const recent = () => fix && Date.now() - fix.at < 12e4 ? fix : null;
/** Capa de los puntos marcados sin grabar (se crea con el primero). */
const marksLayer = () => S.layers.find(l => l.marks) || null;
/** Capa nueva con el siguiente color de pista. */
const newLayer = (name, extra) => ({id: layerId(), name, pts: [], lines: [], fine: true, color: TRACK_COLORS[S.layers.length % TRACK_COLORS.length], ...extra});

/** Avisa al Mapa de que cambiaron las pistas (punto nuevo, grabación que empieza o acaba): en Navegar se rehace al repintar. */
export const LAYERS_EVENT = 'xeito-layers'; // i18n: no (nombre de evento)
const changed = () => globalThis.dispatchEvent?.(new Event(LAYERS_EVENT));

/** El último punto marcado en esta sesión ({ly, p}), para ponerle icono, foto o voz; null si no hay o se cerró. */
let last = null;
/** El punto marcado en las capas actuales (tras sincronizar o borrar puede no estar). */
const lastPt = () => last && S.layers.includes(last.ly) && last.ly.pts.includes(last.p) ? last : null;

/** Cada cuánto, como mucho, se guarda la grabación mientras crece. */
const REC_SAVE_MS = 20000;
let recSaved = 0, recDirty = false;
/** Suma una lectura a la grabación (si hay una en marcha) y cambia solo su línea de km. */
export function recFix(f) {
  const ly = recording(S.layers); if (!ly) return false;
  const r = recStep(ly, f, MAX_TRACK_PTS); if (!r) return false;
  const grew = r.lines !== ly.lines;
  ly.lines = r.lines; ly.last = r.last;
  if (!grew) return false;
  recDirty = true;
  const el = document.getElementById('drv-rec');
  if (el) el.textContent = recLabel(ly);
  if (Date.now() - recSaved > REC_SAVE_MS) recFlush();
  return true;
}
/** Guarda la grabación si creció desde el último guardado (también al salir o al irse a otra app). */
export function recFlush() { if (recDirty) { recDirty = false; recSaved = Date.now(); save(); } }
const recLabel = ly => `⏹ ${t('rec.stop')} · ${fmt(linesKm(ly.lines), 1)} km`; // i18n: no (unidad)

/** ¿Hace falta el GPS? (grabando). */
export const recNeedsGps = () => !!recording(S.layers);

/** Dato «Marcar y grabar»: 📍 marca donde estás; ⏺ graba. Tras marcar, iconos, 📷 foto y 🎤 voz para ese punto. */
export function markItem() {
  const ly = recording(S.layers), L = lastPt();
  return html`<div class="drive-mark"><div class="btns">
    <button data-act="markHere">📍 ${t('mark.here')}</button>
    <button data-act="recToggle" class="${ly ? 'rec-on' : ''}" aria-pressed="${!!ly}">${ly ? html`<span id="drv-rec">${recLabel(ly)}</span>` : `⏺ ${t('rec.start')}`}</button></div>
    ${L ? html`<div class="mark-edit" aria-label="${t('mark.edit')}"><small>${t('mark.last', {name: L.p.name})}</small>
      <div class="btns">${MARK_ICONS.map(i => html`<button class="sm${L.p.icon === i ? ' on' : ''}" data-act="markIcon" data-i="${i}" aria-pressed="${L.p.icon === i}">${i}</button>`)}</div>
      <div class="btns"><label class="btn sm" for="mk_photo">📷 ${L.p.photo ? t('mark.photo.again') : t('mark.photo')}</label>
        <input type="file" id="mk_photo" accept="image/*" capture="environment" data-ch="markPhoto" hidden>
        ${canVoice() ? html`<button class="sm${voice ? ' rec-on' : ''}" data-act="markVoice">${voiceLabel(L.p)}</button>` : ''}
        <button class="sm" data-act="markDone">✓ ${t('mark.done')}</button></div></div>` : ''}</div>`;
}

const voiceLabel = p => voice ? `⏹ ${t('mark.voice.stop')}` : `🎤 ${p.audio ? t('mark.voice.again') : t('mark.voice')}`;

/** Marca un punto donde estás: en la grabación si hay una; si no, en «Puntos marcados». */
on('click', 'markHere', async () => {
  const f = recent() || await here();
  if (!f) return toast(t('mark.noGps'));
  let ly = recording(S.layers) || marksLayer();
  if (!ly) { ly = newLayer(t('mark.layer'), {marks: true}); S.layers.push(ly); }
  const at = Date.now(), p = {id: 'pt_' + uid(), lat: +(+f.lat).toFixed(5), lon: +(+f.lon).toFixed(5), name: `${MARK_ICONS[0]} ${fdate(at, 'time')}`, icon: MARK_ICONS[0], at};
  ly.pts.push(p); last = {ly, p}; changed();
  navigator.vibrate?.(80);
  toast(t('mark.saved', {name: ly.name}));
  return commit();
});
on('click', 'markIcon', el => {
  const L = lastPt(); if (!L || !MARK_ICONS.includes(el.dataset.i)) return;
  L.p.name = `${el.dataset.i} ${fdate(L.p.at, 'time')}`; L.p.icon = el.dataset.i; changed();
  return commit();
});
on('click', 'markDone', () => { stopVoice(); last = null; render(); });
on('change', 'markPhoto', async el => {
  const L = lastPt(), f = el.files[0]; if (!L || !f) return;
  try {
    const id = MARK_PREFIX + uid();
    await putPhoto(id, await compress(f));
    if (L.p.photo?.startsWith(MARK_PREFIX)) await dropPhotos([L.p.photo]);
    L.p.photo = id;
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
/** ¿Sigue el punto en su capa? (aunque se haya cerrado su panel). */
const alive = L => S.layers.includes(L.ly) && L.ly.pts.includes(L.p);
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
    else toast(t('rec.saved', {name: ly.name, km: fmt(linesKm(ly.lines), 1)}));
    recDirty = false; changed();
    return commit();
  }
  S.layers.push(newLayer(t('rec.name', {date: fdate(Date.now()), h: fdate(Date.now(), 'time')}), {recOn: true}));
  toast(t('rec.started')); changed();
  return commit();
});
globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') recFlush(); });
