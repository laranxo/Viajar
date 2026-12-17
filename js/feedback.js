// «💡 Sugerir o avisar»: ideas, fallos, datos erróneos y traducciones, desde cualquier sitio de la app (botón con data-fb).
// Una hoja propia recoge el texto y lo envía como elija el usuario, sin servicios nuevos ni cuentas de pago:
// - Correo (DB.feedback.email): privado y sin cuenta; sin conexión se queda en la bandeja de salida del móvil.
// - Foro: tema nuevo ya relleno en la categoría de ideas (DB.forum.categories.ideas); público, con cuenta y conexión.
// Correo y categoría vienen de la base: se cambian publicando otra base, sin versión nueva de la app.
// No se manda nada que el usuario no vea: lo técnico (versión, pantalla, navegador y últimos errores) se enseña antes.
// Asunto y cuerpo van en español: los leen los administradores (i18n: no en esas líneas).
import {html} from './html.js';
import {DB} from './model.js';
import {VERSION, isInstalled} from './install.js';
import {errorLog} from './errors.js';
import {forumUrl} from './forum.js';
import {showPanel} from './panel.js';
import {toast, APP_NAME} from './util.js';
import {t, getLang, LANGS, findKeys} from './i18n.js';
import {isAuthor} from './apoyo.js';
import {issueUrl} from './admin.js';

/** Tipos de mensaje; su nombre en pantalla es fb.kind.<tipo>. */
export const KINDS = ['idea', 'fallo', 'dato', 'traduccion'];
const SUBJECT = {idea: 'Idea', fallo: 'Fallo', dato: 'Dato erróneo', traduccion: 'Traducción'}; // i18n: no (para los administradores)
const DRAFT = 'xo.sugerencia', FORUM_MAX = 1800; // la dirección del tema nuevo lleva el texto: que no pase de unos 2.000 caracteres

/** Correo de sugerencias de la base, o '' si no hay o no parece un correo. */
export const feedbackEmail = () => /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(DB?.feedback?.email || '') ? DB.feedback.email : '';
/** Slug de la categoría de ideas del foro, o '' si no hay foro. */
const ideasSlug = () => forumUrl() && DB?.forum?.categories?.ideas?.slug || '';

/**
 * Botón que abre la hoja. kind: idea | fallo | dato | traduccion. about: de qué va, que se añade al mensaje (p. ej. «Marruecos ·
 * Gasóleo: 0,93 €/l»). Sin correo ni foro en la base, nada.
 */
export function feedbackBtn(text = t('fb.button'), kind = 'idea', about = '', cls = 'sm') {
  if (!feedbackEmail() && !ideasSlug()) return '';
  return html`<button type="button" class="${cls}" data-fb="${kind}"${about ? html` data-about="${about}"` : ''}>${text}</button>`;
}

/** Línea «¿Falta algo o algo está mal?» con su botón, para el final de ayudas y guías (about: ver feedbackBtn). */
export const feedbackLine = (about = '') => {
  const b = feedbackBtn(undefined, 'idea', about);
  return b ? html`<p class="small fb-line">${t('fb.line')} ${b}</p>` : '';
};

/** Lo técnico que ayuda a entender el mensaje: versión, pantalla, navegador y, si algo falla, los últimos errores. */
export function techInfo(kind) {
  const screen = (globalThis.location?.hash || '').slice(1) || 'panel';
  const lines = [`${APP_NAME} ${VERSION} · ${isInstalled() ? 'app instalada' : 'navegador'} · pantalla ${screen}`, // i18n: no
    `Navegador: ${globalThis.navigator?.userAgent || '—'}`, // i18n: no
    `Idioma de la app ${getLang()} · del móvil ${globalThis.navigator?.language || '—'} · pantalla ${globalThis.innerWidth || '?'}×${globalThis.innerHeight || '?'}`]; // i18n: no
  const errs = kind === 'fallo' ? errorLog().slice(-5) : [];
  if (errs.length) lines.push('Últimos errores:', ...errs.map(e => `${e.t} ${e.where}: ${e.msg}`)); // i18n: no
  return lines.join('\n');
}

/** Etiqueta al principio del asunto, para reconocer los mensajes de la app en el correo. */
const TAG = `[${APP_NAME}] `;

/** Asunto y cuerpo del mensaje. */
export function compose({kind, about = '', text = '', tech = ''}) {
  const first = (text.trim().split('\n')[0] || about || '').slice(0, 70);
  const subject = `${TAG}${SUBJECT[kind] || SUBJECT.idea}${first ? ': ' + first : ''}`;
  const body = [about && `Sobre: ${about}`, text.trim(), tech && `---\n${tech}`].filter(Boolean).join('\n\n'); // i18n: no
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
  const title = (m.subject.startsWith(TAG) ? m.subject.slice(TAG.length) : m.subject).padEnd(15, '.');
  return `${forumUrl()}/new-topic?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&category=${encodeURIComponent(slug)}`;
}

const draft = {
  get: () => { try { return localStorage.getItem(DRAFT) || ''; } catch { return ''; } },
  set: v => { try { v ? localStorage.setItem(DRAFT, v) : localStorage.removeItem(DRAFT); } catch { /* sin almacenamiento */ } }
};

/** «Sobre» de una sugerencia de traducción: idioma, texto que se ve y, si se encuentra, su clave en locales/. */
export function aboutTranslation(seen, lang = getLang()) {
  const keys = seen.trim() ? findKeys(seen) : [];
  return [`Idioma ${lang} (${LANGS[lang] || lang})`, seen.trim() && `texto actual «${seen.trim()}»`, // i18n: no (para los administradores)
    keys.length && `clave ${keys.join(', ')}`].filter(Boolean).join(' · '); // i18n: no
}

/** Contenido de la hoja. */
export function feedbackContent(kind, about) {
  const mail = feedbackEmail(), forum = ideasSlug(), online = globalThis.navigator?.onLine !== false, tr = kind === 'traduccion';
  return html`<h2>${t('fb.title')}</h2>
  <p class="small muted">${t('fb.intro')}</p>
  <div class="seg fb-kinds" role="group" aria-label="${t('fb.kind')}">${KINDS.map(k => html`<button type="button" data-fbk="${k}" aria-pressed="${k === kind}">${t(`fb.kind.${k}`)}</button>`)}</div>
  ${about ? html`<p class="small"><b>${t('fb.about')}</b> <span id="fb_about">${about}</span></p>` : ''}
  <div id="fb_tr" ${tr ? '' : 'hidden'}><label for="fb_seen">${t('fb.seen')}</label>
    <input id="fb_seen" placeholder="${t('fb.seen.ph')}"></div>
  <label for="fb_text" id="fb_textl">${tr ? t('fb.better') : t('fb.text')}</label>
  <textarea id="fb_text" rows="5" placeholder="${tr ? t('fb.better.ph') : t('fb.text.ph')}">${draft.get()}</textarea>
  <label class="small"><input type="checkbox" id="fb_tech" checked> ${t('fb.tech')}</label>
  <details class="small"><summary>${t('fb.tech.see')}</summary><pre id="fb_techtxt" class="fb-tech">${techInfo(kind)}</pre></details>
  <div class="row">${mail ? html`<button class="sm pri" data-fbsend="mail">${t('fb.send.mail')}</button>` : ''}
    ${forum ? html`<button class="sm${mail ? '' : ' pri'}" data-fbsend="foro"${online ? '' : ' disabled'}>${t('fb.send.forum')}</button>` : ''}
    ${isAuthor() ? html`<button class="sm" data-fbsend="github">${t('fb.send.github')}</button>` : ''}
    <button class="sm" data-help="close">${t('u.cancel')}</button></div>
  <p class="small muted">${mail ? t('fb.mailNote') + ' ' : ''}${forum ? t('fb.forumNote') + ' ' : ''}${t('fb.privacy')}</p>`;
}

/** Abre la hoja. */
export function openFeedback(kind = 'idea', about = '') {
  if (!KINDS.includes(kind)) kind = 'idea';
  if (!feedbackEmail() && !ideasSlug() && !isAuthor()) return toast(t('fb.none'));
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
      const tr = kind === 'traduccion';
      q('#fb_tr').hidden = !tr;
      q('#fb_textl').textContent = tr ? t('fb.better') : t('fb.text');
      text.placeholder = tr ? t('fb.better.ph') : t('fb.text.ph');
      return;
    }
    const s = e.target.closest('[data-fbsend]');
    if (!s) return;
    const seen = kind === 'traduccion' ? q('#fb_seen').value : '';
    if (!text.value.trim() && !about && !seen.trim()) { toast(t('fb.empty')); text.focus(); return; }
    const full = kind === 'traduccion' ? [aboutTranslation(seen), about].filter(Boolean).join(' · ') : about;
    const m = compose({kind, about: full, text: text.value, tech: q('#fb_tech').checked ? techInfo(kind) : ''});
    if (s.dataset.fbsend === 'github') { // administrador: incidencia ya rellena para que Claude lo haga (js/admin.js)
      open(issueUrl({kind: kind === 'dato' ? 'dudoso' : 'otro', title: m.subject.replace(TAG, ''), body: m.body}), '_blank', 'noopener');
      draft.set(''); close(); return;
    }
    if (s.dataset.fbsend === 'mail') location.href = mailUrl(m);
    // como los enlaces del foro (forum.js): instalada, en la misma ventana (se abre encima de la app); si no, en otra pestaña
    else if (isInstalled()) location.href = forumTopicUrl(m);
    else open(forumTopicUrl(m), '_blank', 'noopener');
    draft.set('');
    close();
    toast(s.dataset.fbsend === 'mail' ? t('fb.thanks.mail', {email: feedbackEmail()}) : t('fb.thanks.forum'));
  });
  text.focus();
}
