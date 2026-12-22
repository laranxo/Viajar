// Vídeos de los tutoriales (con voz y subtítulos), grabados por tools/videos.mjs y publicados por el workflow Vídeos en
// Hugging Face. Solo con conexión: la Ayuda pide la lista del idioma de la app (o la española) y enseña 🎬 junto a
// los tutoriales que tienen vídeo; sin conexión o sin vídeos, no sale nada. No se guardan en el móvil (pesan mucho).
import {html} from './html.js';
import {t, getLang} from './i18n.js';
import {showPanel} from './panel.js';
import {on} from './events.js';
import {TUTORIALS} from './tour.js';

/** Dónde están: <idioma>/index.json (lista y voz), <idioma>/<tutorial>.mp4 y .vtt. */
export const VIDEOS_URL = 'https://huggingface.co/datasets/Laranxo/viajar-videos/resolve/main/';
/** Lista que se usa: {lang, voice, videos: {tutorial: {sec}}}; null mientras no se sepa o si no hay. */
let list = null, asked = false;

/** Pide la lista una vez por sesión (la del idioma de la app y, si no la hay, la española); llama a done al tenerla. */
export async function loadVideos(done) {
  if (asked || !navigator.onLine) return;
  asked = true;
  for (const lang of [...new Set([getLang(), 'es'])]) {
    try {
      const r = await fetch(VIDEOS_URL + lang + '/index.json', {cache: 'no-cache'});
      if (!r.ok) continue;
      const j = await r.json();
      if (j?.videos && Object.keys(j.videos).length) { list = {lang, voice: String(j.voice || ''), videos: j.videos}; return done(); }
    } catch { /* sin red o sin vídeos: no se enseña nada */ }
  }
}

/** Botón 🎬 de un tutorial (vacío si no tiene vídeo). */
export function videoBtn(name) {
  if (!list?.videos[name] || !TUTORIALS[name]) return '';
  const a = t('video.aria', {name: TUTORIALS[name].title});
  return html`<button class="sm" data-act="tourVideo" data-t="${name}" aria-label="${a}">🎬 ${t('video.btn')}</button>`;
}
/** Pone 🎬 junto a los botones de tutorial que ya están en pantalla (la lista llega después de pintarla). */
export const addVideoBtns = root => root.querySelectorAll('[data-act=tour]').forEach(b => {
  if (b.nextElementSibling?.dataset.act !== 'tourVideo') b.insertAdjacentHTML('afterend', String(videoBtn(b.dataset.t)));
});

/** Duración en «m:ss». */
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** Abre el vídeo de un tutorial en una ventana, con la voz que lo lee y qué hacer si no carga. */
function openVideo(name) {
  const v = list?.videos[name];
  if (!v || !TUTORIALS[name]) return;
  const title = TUTORIALS[name].title;
  const src = `${VIDEOS_URL}${list.lang}/${encodeURIComponent(name)}.mp4`;
  showPanel(String(html`<h3>🎬 ${title} <span class="small muted">· ${mmss(+v.sec || 0)}</span></h3>
    <video class="tour-video" controls playsinline preload="metadata" src="${src}"></video>
    <p class="small muted">${t('video.voice', {credit: list.voice})} · ${t('video.online')}</p>`));
  document.querySelector('.tour-video')?.addEventListener('error', e => e.target.replaceWith(Object.assign(document.createElement('p'), {className: 'warn', textContent: t('video.fail')})));
}

on('click', 'tourVideo', el => openVideo(el.dataset.t));
