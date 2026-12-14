// Interfaz de «Apoya Viajar» (js/apoyo.js): línea ☕ al pie de cada pantalla, bloque de Ajustes con la donación y
// el código de apoyo, gamas de colores de Apariencia, «Gracias a» de Acerca de y el enlace #apoyo=código.
// Sin ventanas que salten solas: la donación solo se ofrece en esa línea discreta (se quita con ✕) y en Ajustes.
import {html} from './html.js';
import {hq} from './helpitems.js';
import {t} from './i18n.js';
import {on, render} from './events.js';
import {fdate, toast, shareText, list} from './util.js';
import {goTo} from './nav.js';
import {DONATE, SUPPORTERS, has, supporter, isAuthor, useCode, forget, makeCode, codeLink, footHidden, setFootHidden, offerSupport} from './apoyo.js';
import {COLORS, chosenColors, getColors, setColors, applyTheme} from './theme.js';

/** Último enlace creado en modo autor (para copiarlo otra vez). */
let made = '';

/** Línea ☕ al final de la pantalla: no sale en Ajustes (tiene su bloque), a quien ya apoya, ni si se quitó. */
export function supportFoot(screen) {
  if (screen === 'ajustes' || !offerSupport()) return '';
  return html`<p class="apoyo-pie small muted">☕ ${t('apoyo.foot')} <button class="sm" data-act="donate">${t('apoyo.footBtn')}</button><button class="sm x" data-act="apoyoPieNo" aria-label="${t('apoyo.footHide')}" title="${t('apoyo.footHide')}">✕</button></p>`;
}

/** Botones de gama de colores (Ajustes › Apariencia). Las de apoyo llevan ☕ si este móvil no tiene código. */
export function colorsSeg() {
  const cur = getColors(), unlocked = has('colores');
  return html`<div class="seg" role="group" aria-label="${t('theme.colors.title')}">${COLORS.map(c => html`<button data-act="colors" data-v="${c.id}" aria-pressed="${c.id === cur}"><span class="sw" style="--sw:light-dark(${c.claro},${c.oscuro})"></span>${c.label}${c.id === 'mar' || unlocked ? '' : ' ☕'}</button>`)}</div>
  ${!unlocked && chosenColors() !== 'mar' ? html`<p class="small muted">${t('apoyo.colorsKept')}</p>` : ''}`;
}

/** Bloque «☕ Apoya Viajar» de Ajustes. */
export function supportCard() {
  const p = supporter();
  return html`<h2 id="apoyo">☕ ${t('apoyo.title')} ${hq('ajustes.apoyo')}</h2>
  <div class="card"><p>${t('apoyo.intro')}</p>
    ${DONATE.url ? html`<div class="row"><button class="pri" data-act="donate">☕ ${t('apoyo.donate', {site: DONATE.name})}</button></div>` : html`<p class="small muted">${t('apoyo.soon')}</p>`}
    ${p ? html`<p>✓ ${t('apoyo.thanks', {name: p.n, date: fdate(p.i)})}${p.x ? ' ' + t('apoyo.until', {date: fdate(p.x)}) : ''}</p>` : ''}
    ${isAuthor() ? html`<p>✓ ${t('apoyo.author')}</p>` : ''}
    <div class="row"><div><label for="apoyo_code">${t('apoyo.code')}</label><input id="apoyo_code" type="text" data-ch="apoyoCode" autocomplete="off" spellcheck="false" placeholder="${t('apoyo.codePh')}"></div>
      ${p || isAuthor() ? html`<button class="sm" data-act="apoyoForget">${t('apoyo.forget')}</button>` : ''}</div>
    ${isAuthor() ? html`<form class="row" data-sub="apoyoMake"><div><label for="apoyo_name">${t('apoyo.makeName')}</label><input id="apoyo_name" type="text" maxlength="40" required></div><button>${t('apoyo.make')}</button></form>
      ${made ? html`<p class="small"><code>${made}</code></p>` : ''}` : ''}
    ${DONATE.url ? html`<label class="btn sm"><input type="checkbox" data-ch="apoyoPie" ${footHidden() ? '' : 'checked'}> ${t('apoyo.footShow')}</label>` : ''}
    <p class="small muted">${t('apoyo.note')}</p></div>`;
}

/** «Gracias a» de Acerca de: quienes apoyan y aceptaron salir. */
export const thanksLine = () => SUPPORTERS.length ? html`<p class="small">☕ ${t('apoyo.credits', {names: list(SUPPORTERS)})}</p>` : '';

/** Enlace #apoyo=código (el que manda el autor): aplica el código y lleva a Ajustes. true si había uno. */
export async function linkCode() {
  if (!location.hash.startsWith('#apoyo=')) return false;
  await applyCode(location.hash);
  location.hash = 'ajustes';
  return true;
}

async function applyCode(text) {
  const r = await useCode(text);
  if (r.error) return toast(t(`apoyo.err.${r.error}`));
  applyTheme();
  toast(r.kind === 'author' ? t('apoyo.authorOk') : t('apoyo.ok', {name: r.name}));
}

on('click', 'donate', () => {
  if (!navigator.onLine) return toast(t('apoyo.offline'));
  window.open(DONATE.url, '_blank', 'noopener');
});
on('click', 'apoyoPieNo', el => { setFootHidden(true); el.closest('p').remove(); toast(t('apoyo.footHidden')); });
on('change', 'apoyoPie', el => { setFootHidden(!el.checked); });
on('change', 'apoyoCode', async el => { if (el.value.trim()) { await applyCode(el.value); render(); } });
on('click', 'apoyoForget', () => { forget(); made = ''; applyTheme(); render(); });
on('click', 'colors', el => {
  if (setColors(el.dataset.v)) return render();
  toast(t('apoyo.locked'));
  goTo('ajustes', 'apoyo');
});
on('submit', 'apoyoMake', async el => {
  const name = el.querySelector('#apoyo_name').value.trim();
  if (!name) return;
  made = codeLink(await makeCode({name}));
  render();
  const r = await shareText(t('apoyo.message', {name, link: made}));
  if (r === 'copied') toast(t('apoyo.copied'));
});
