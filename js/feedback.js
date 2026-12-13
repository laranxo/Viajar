// «💡 Sugerir o avisar»: ideas, fallos y datos erróneos, desde cualquier sitio de la app (botón con data-fb).
// Una hoja propia recoge el texto y lo envía como elija el usuario, sin servicios nuevos ni cuentas de pago:
// - Correo (DB.feedback.email): privado y sin cuenta; sin conexión se queda en la bandeja de salida del móvil.
// - Foro: tema nuevo ya relleno en la categoría de ideas (DB.forum.categories.ideas); público, con cuenta y conexión.
// Correo y categoría vienen de la base: se cambian publicando otra base, sin versión nueva de la app.
// No se manda nada que el usuario no vea: lo técnico (versión, pantalla, navegador y últimos errores) se enseña antes.
import {html} from './html.js';
import {DB} from './model.js';
import {VERSION, isInstalled} from './install.js';
import {errorLog} from './errors.js';
import {forumUrl} from './forum.js';
import {showPanel} from './panel.js';
import {toast} from './util.js';

export const KINDS = {idea: '💡 Idea o mejora', fallo: '🐞 Algo falla', dato: '⚑ Dato erróneo'};
const SUBJECT = {idea: 'Idea', fallo: 'Fallo', dato: 'Dato erróneo'};
const DRAFT = 'xo.sugerencia', FORUM_MAX = 1800; // la dirección del tema nuevo lleva el texto: que no pase de unos 2.000 caracteres

/** Correo de sugerencias de la base, o '' si no hay o no parece un correo. */
export const feedbackEmail = () => /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(DB?.feedback?.email || '') ? DB.feedback.email : '';
/** Slug de la categoría de ideas del foro, o '' si no hay foro. */
const ideasSlug = () => forumUrl() && DB?.forum?.categories?.ideas?.slug || '';

/**
 * Botón que abre la hoja. kind: idea | fallo | dato. about: de qué va, que se añade al mensaje (p. ej. «Marruecos ·
 * Gasóleo: 0,93 €/l»). Sin correo ni foro en la base, nada.
 */
export function feedbackBtn(text = '💡 Sugerir o avisar', kind = 'idea', about = '', cls = 'sm') {
  if (!feedbackEmail() && !ideasSlug()) return '';
  return html`<button type="button" class="${cls}" data-fb="${kind}"${about ? html` data-about="${about}"` : ''}>${text}</button>`;
}

/** Línea «¿Falta algo o algo está mal?» con su botón, para el final de ayudas y guías (about: ver feedbackBtn). */
export const feedbackLine = (about = '') => {
  const b = feedbackBtn(undefined, 'idea', about);
  return b ? html`<p class="small fb-line">¿Falta algo o algo está mal? ${b}</p>` : '';
};

/** Lo técnico que ayuda a entender el mensaje: versión, pantalla, navegador y, si algo falla, los últimos errores. */
export function techInfo(kind) {
  const screen = (globalThis.location?.hash || '').slice(1) || 'panel';
  const lines = [`Viajar ${VERSION} · ${isInstalled() ? 'app instalada' : 'navegador'} · pantalla ${screen}`,
    `Navegador: ${globalThis.navigator?.userAgent || '—'}`,
    `Idioma ${globalThis.navigator?.language || '—'} · pantalla ${globalThis.innerWidth || '?'}×${globalThis.innerHeight || '?'}`];
  const errs = kind === 'fallo' ? errorLog().slice(-5) : [];
  if (errs.length) lines.push('Últimos errores:', ...errs.map(e => `${e.t} ${e.where}: ${e.msg}`));
  return lines.join('\n');
}

/** Asunto y cuerpo del mensaje. */
export function compose({kind, about = '', text = '', tech = ''}) {
  const first = (text.trim().split('\n')[0] || about || '').slice(0, 70);
  const subject = `[Viajar] ${SUBJECT[kind] || SUBJECT.idea}${first ? ': ' + first : ''}`;
  const body = [about && `Sobre: ${about}`, text.trim(), tech && `---\n${tech}`].filter(Boolean).join('\n\n');
  return {subject, body};
}

/** Dirección mailto: con el mensaje ya escrito. */
export function mailUrl(m) {
  const to = feedbackEmail();
  return to ? `mailto:${to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}` : '';
}

/** Dirección del formulario de tema nuevo del foro, ya relleno, en la categoría de ideas. */
export function forumTopicUrl(m) {
  const slug = ideasSlug();
  if (!slug) return '';
  const body = m.body.length > FORUM_MAX ? m.body.slice(0, FORUM_MAX) + '…' : m.body;
  // Discourse pide al menos 15 caracteres en el título
  const title = m.subject.replace(/^\[Viajar\] /, '').padEnd(15, '.');
  return `${forumUrl()}/new-topic?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&category=${encodeURIComponent(slug)}`;
}

const draft = {
  get: () => { try { return localStorage.getItem(DRAFT) || ''; } catch { return ''; } },
  set: v => { try { v ? localStorage.setItem(DRAFT, v) : localStorage.removeItem(DRAFT); } catch { /* sin almacenamiento */ } }
};

/** Contenido de la hoja. */
export function feedbackContent(kind, about) {
  const mail = feedbackEmail(), forum = ideasSlug(), online = globalThis.navigator?.onLine !== false;
  return html`<h2>💡 Sugerir o avisar</h2>
  <p class="small muted">Ideas, fallos o datos que estén mal: todo se lee y ayuda a mejorar la app.</p>
  <div class="seg" role="group" aria-label="Tipo de mensaje">${Object.entries(KINDS).map(([k, t]) => html`<button type="button" data-fbk="${k}" aria-pressed="${k === kind}">${t}</button>`)}</div>
  ${about ? html`<p class="small"><b>Sobre:</b> <span id="fb_about">${about}</span></p>` : ''}
  <label for="fb_text">Cuéntalo</label>
  <textarea id="fb_text" rows="5" placeholder="Qué echas en falta, qué ha pasado o cuál es el dato bueno (y de dónde sale)">${draft.get()}</textarea>
  <label class="small"><input type="checkbox" id="fb_tech" checked> Añadir datos técnicos (versión, pantalla y navegador; si algo falla, los últimos errores)</label>
  <details class="small"><summary>Ver qué se añade</summary><pre id="fb_techtxt" class="fb-tech">${techInfo(kind)}</pre></details>
  <div class="row">${mail ? html`<button class="sm pri" data-fbsend="mail">✉️ Enviar por correo</button>` : ''}
    ${forum ? html`<button class="sm${mail ? '' : ' pri'}" data-fbsend="foro"${online ? '' : ' disabled'}>💬 Publicar en el foro</button>` : ''}
    <button class="sm" data-help="close">Cancelar</button></div>
  <p class="small muted">${mail ? html`Correo: privado y sin cuenta; sin conexión se queda en la bandeja de salida hasta que haya cobertura. ` : ''}${forum ? html`Foro: público, otros pueden apoyarlo; necesita conexión y cuenta gratuita del foro. ` : ''}No se envía nada más: ni tu ruta, ni tus gastos, ni dónde estás.</p>`;
}

/** Abre la hoja. */
export function openFeedback(kind = 'idea', about = '') {
  if (!KINDS[kind]) kind = 'idea';
  if (!feedbackEmail() && !ideasSlug()) return toast('Esta versión de la base no trae dónde enviar sugerencias: actualiza con conexión.');
  const close = showPanel(String(feedbackContent(kind, about)));
  const box = document.getElementById('helpPanel'), q = s => box.querySelector(s);
  const text = q('#fb_text');
  text.addEventListener('input', () => draft.set(text.value));
  box.addEventListener('click', e => {
    const k = e.target.closest('[data-fbk]');
    if (k) {
      kind = k.dataset.fbk;
      box.querySelectorAll('[data-fbk]').forEach(b => b.setAttribute('aria-pressed', b === k));
      q('#fb_techtxt').textContent = techInfo(kind);
      return;
    }
    const s = e.target.closest('[data-fbsend]');
    if (!s) return;
    if (!text.value.trim() && !about) { toast('Escribe primero qué quieres contar.'); text.focus(); return; }
    const m = compose({kind, about, text: text.value, tech: q('#fb_tech').checked ? techInfo(kind) : ''});
    if (s.dataset.fbsend === 'mail') location.href = mailUrl(m);
    // como los enlaces del foro (forum.js): instalada, en la misma ventana (se abre encima de la app); si no, en otra pestaña
    else if (isInstalled()) location.href = forumTopicUrl(m);
    else open(forumTopicUrl(m), '_blank', 'noopener');
    draft.set('');
    close();
    toast(s.dataset.fbsend === 'mail' ? `Gracias. Si no se abre tu correo, escribe a ${feedbackEmail()}.` : 'Gracias. Revisa el tema en el foro y publícalo.');
  });
  text.focus();
}
