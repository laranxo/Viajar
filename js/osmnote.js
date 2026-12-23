// Avisar a OpenStreetMap desde la ficha de un sitio (D-13): «cerrado», «prohibido pernoctar», «sin agua» u otra
// cosa, como nota anónima de OSM (API 0.6, sin cuenta) en el punto del sitio, para que lo arregle quien mapea la zona.
// Mejora la fuente libre en vez de crear reseñas propias. Solo se manda lo que el usuario escribe y la posición del
// SITIO (nunca la suya). Sin conexión queda en cola (S.osmNotes) y sale sola al volver la red.
import {html} from './html.js';
import {S, save} from './model.js';
import {t} from './i18n.js';
import {net} from './net.js';
import {showPanel} from './panel.js';
import {render} from './events.js';
import {today, uid, toast} from './util.js';

/** Motivos; su nombre en pantalla es osmn.k.<motivo>. */
export const NOTE_KINDS = ['closed', 'nosleep', 'nowater', 'other'];
// La nota la leen mapeadores de cualquier país: el motivo va en inglés, y detrás lo que escriba el usuario
const KIND_EN = {closed: 'Closed or no longer exists', nosleep: 'Overnight parking/camping not allowed', nowater: 'No water available', other: 'Needs checking'}; // i18n: no
const API = 'https://api.openstreetmap.org/api/0.6/notes.json';
/** Notas que se guardan como mucho (las enviadas, para ver su enlace). */
export const NOTES_MAX = 50;

/** Texto de la nota: motivo, sitio (nombre y objeto de OSM) y lo que escribió el usuario; como mucho 2.000 caracteres. */
export function noteText(kind, site, text = '') {
  const osm = /^OSM_(node|way|relation)_(\d+)$/.exec(site.id || '');
  return [`${KIND_EN[kind] || KIND_EN.other}: ${site.name || '?'}`, osm ? `https://www.openstreetmap.org/${osm[1]}/${osm[2]}` : '', // i18n: no
    String(text).trim(), '#XeitoOverland'].filter(Boolean).join('\n').slice(0, 2000); // i18n: no
}

/** Pone una nota en la cola y la intenta mandar. */
export async function queueNote(kind, site, text) {
  if (!Number.isFinite(+site.lat) || !Number.isFinite(+site.lon) || site.lat === '' || site.lon === '') return 0;
  (S.osmNotes ||= []).push({id: uid(), lat: +(+site.lat).toFixed(6), lon: +(+site.lon).toFixed(6), text: noteText(kind, site, text), date: today()});
  S.osmNotes = S.osmNotes.slice(-NOTES_MAX);
  await save();
  return flushNotes();
}

let flushing = null;
/**
 * Manda las notas pendientes (sin conexión, nada). Devuelve cuántas salieron; cada una guarda su número de nota.
 * Una sola tanda a la vez (al abrir, al volver la red y al avisar pueden coincidir): nunca se manda dos veces.
 * Un rechazo que no se arregla reintentando (4xx salvo 429) deja la nota como fallida y sigue con las demás.
 */
export async function flushNotes() {
  if (flushing) { await flushing; }
  return (flushing = sendNotes().finally(() => { flushing = null; }));
}
async function sendNotes() {
  const todo = (S.osmNotes || []).filter(n => !n.sent && !n.failed);
  if (!todo.length || globalThis.navigator?.onLine === false) return 0;
  let n = 0, changed = false;
  for (const x of todo) {
    try {
      const r = await net('osmnote', API, {method: 'POST', body: new URLSearchParams({lat: x.lat, lon: x.lon, text: x.text})});
      if (r.status >= 400 && r.status < 500 && r.status !== 429) { x.failed = r.status; changed = true; continue; }
      if (!r.ok) break;
      x.sent = (await r.json())?.properties?.id || true; n++; changed = true;
    } catch { break; }
  }
  if (changed) await save();
  return n;
}

/** Enlace a una nota enviada. */
export const noteUrl = x => typeof x.sent === 'number' ? `https://www.openstreetmap.org/note/${x.sent}` : 'https://www.openstreetmap.org/'; // i18n: no

/** Hoja para avisar de un sitio: motivo, texto y qué se manda. */
export function openNote(site) {
  const close = showPanel(String(html`<h2>⚑ ${t('osmn.title')}</h2>
    <p class="small"><b>${site.name || ''}</b></p>
    <div class="seg many" role="group">${NOTE_KINDS.map((k, i) => html`<button class="sm" data-nk="${k}" aria-pressed="${String(!i)}">${t(`osmn.k.${k}`)}</button>`)}</div>
    <label for="osmn_text">${t('osmn.text')}</label><textarea id="osmn_text" rows="3" placeholder="${t('osmn.ph')}"></textarea>
    <p class="small muted">${t('osmn.privacy')}</p>
    <div class="row"><button class="sm pri" data-nsend="1">${t('osmn.send')}</button><button class="sm" data-help="close">${t('u.cancel')}</button></div>`));
  const box = document.getElementById('helpPanel');
  let kind = NOTE_KINDS[0];
  box.addEventListener('click', async e => {
    const k = e.target.closest('[data-nk]');
    if (k) { kind = k.dataset.nk; box.querySelectorAll('[data-nk]').forEach(b => b.setAttribute('aria-pressed', String(b === k))); return; }
    if (!e.target.closest('[data-nsend]')) return;
    const text = box.querySelector('#osmn_text').value;
    if (kind === 'other' && !text.trim()) { toast(t('osmn.empty')); return; }
    close();
    toast(await queueNote(kind, site, text) ? t('osmn.sent') : t('osmn.queued'));
    render();
  });
}
