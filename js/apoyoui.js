// Interfaz de «Apoya Xeito Overland» (js/apoyo.js): línea ☕ al pie de cada pantalla, bloque de Ajustes con la donación y
// el código de apoyo, gamas de colores de Apariencia, «Gracias a» de Acerca de y el enlace #apoyo=código.
// Sin ventanas que salten solas: la donación solo se ofrece en esa línea discreta (fija por decisión de Manu) y en Ajustes.
import {html} from './html.js';
import {segField} from './components.js';
import {hq} from './helpitems.js';
import {t} from './i18n.js';
import {on, render} from './events.js';
import {fdate, toast, shareText, list} from './util.js';
import {DONATE, SUPPORTERS, LIMITS, canAdd, has, supporter, isAuthor, isPro, adminView, setAdminView, VIEWS, useCode, forget, leaveAdmin, makeCode, codeLink, codeId, readCode, cleanDevice, deviceId, offerSupport} from './apoyo.js';
import {COLORS, getColors, setColors, applyTheme} from './theme.js';

/** Ejemplo de código de móvil. */
const DEVICE_EG = 'ABCD-2345'; // i18n: no (ejemplo de código)
/** Último enlace creado en modo autor (para copiarlo otra vez) y, si sustituye a otro, el identificador que hay que anular. */
let made = '', revoke = '';

/** Línea ☕ al final de la pantalla: no sale en Ajustes (tiene su bloque) ni a quien ya apoya. */
export function supportFoot(screen) {
  if (screen === 'ajustes' || !offerSupport()) return '';
  return html`<p class="apoyo-pie small muted">☕ ${t('apoyo.foot')} <button class="sm" data-act="donate">${t('apoyo.footBtn')}</button></p>`;
}

/**
 * Botones de gama de colores (Ajustes › Apariencia). Solo salen con un código de apoyo: hasta tenerlo todo preparado
 * no se anuncian como recompensa (pedido por Manu el 2026-12-14). Sin código se ve Mar y se recuerda la elección.
 */
export function colorsSeg() {
  if (!has('colores')) return '';
  const cur = getColors();
  return segField(t('theme.colors.title'), COLORS.map(c => html`<button data-act="colors" data-v="${c.id}" aria-pressed="${c.id === cur}"><span class="sw" style="--sw:light-dark(${c.claro},${c.oscuro})"></span>${c.label}</button>`));
}

/** Bloque «☕ Apoya Xeito Overland» de Ajustes. */
export function supportCard() {
  const p = supporter();
  return html`<h2 id="apoyo">☕ ${t('apoyo.title')} ${hq('ajustes.apoyo')}</h2>
  <div class="card"><p>${t('apoyo.intro')}</p>
    ${DONATE.url ? html`<div class="row"><button class="pri" data-act="donate">☕ ${t('apoyo.donate', {site: DONATE.name})}</button></div>` : html`<p class="small muted">${t('apoyo.soon')}</p>`}
    ${p ? html`<p>✓ ${(isPro() ? t('apoyo.thanksPro', {name: p.n, date: fdate(p.i)}) : t('apoyo.thanks', {name: p.n, date: fdate(p.i)}))}${p.x ? ' ' + t('apoyo.until', {date: fdate(p.x)}) : ''}</p>` : ''}
    <div class="row"><div><label for="apoyo_code">${t('apoyo.code')}</label><input id="apoyo_code" type="text" data-ch="apoyoCode" autocomplete="off" spellcheck="false" placeholder="${t('apoyo.codePh')}"></div>
      ${p ? html`<button class="sm" data-act="apoyoForget">${t('apoyo.forget')}</button>` : ''}</div>
    <p class="small muted">${t('apoyo.note')}</p>
    <p class="small muted">${t('apoyo.device')} <code>${deviceId()}</code> <button class="sm" data-act="apoyoDevice">${t('apoyo.deviceCopy')}</button></p></div>`;
}

/**
 * Bloque «🔑 Administrador» de Ajustes (pedido por Manu el 2026-12-17): solo en el móvil con la clave del autor, que se
 * pega una vez en «Código de apoyo» y no sale de él. Probar la app como la verá un usuario gratis o Pro (con Pro
 * encendida), crear códigos de apoyo, regalar Pro a un móvil y anular el anterior al cambiar de móvil.
 */
export function adminCard() {
  if (!isAuthor()) return '';
  const view = adminView();
  return html`<h2 id="admin">🔑 ${t('admin.title')} ${hq('ajustes.admin')}</h2>
  <div class="card"><p>✓ ${t('admin.on')}</p>
    ${segField(t('admin.view'), VIEWS.map(v => html`<button data-act="adminView" data-v="${v}" aria-pressed="${v === view}">${t(`admin.view.${v || 'todo'}`)}</button>`))}
    <form data-sub="apoyoMake">
    <div class="row"><div><label for="apoyo_name">${t('apoyo.makeName')}</label><input id="apoyo_name" type="text" maxlength="40" required></div>
      <div><label for="apoyo_kind">${t('apoyo.kind')}</label><select id="apoyo_kind"><option value="apoyo">${t('apoyo.kindApoyo')}</option><option value="pro">${t('apoyo.kindPro')}</option></select></div></div>
    <div class="row"><div><label for="apoyo_dev">${t('apoyo.makeDevice')}</label><input id="apoyo_dev" type="text" autocomplete="off" spellcheck="false" placeholder="${DEVICE_EG}"></div>
      <div><label for="apoyo_until">${t('apoyo.makeUntil')}</label><input id="apoyo_until" type="date"></div></div>
    <div class="row"><div><label for="apoyo_old">${t('apoyo.makeOld')}</label><input id="apoyo_old" type="text" autocomplete="off" spellcheck="false" placeholder="${t('apoyo.codePh')}"></div>
      <button>${t('apoyo.make')}</button></div></form>
    ${made ? html`<p class="small"><code>${made}</code></p>` : ''}
    ${revoke ? html`<p class="small">${t('apoyo.revokeHint')} <code>${revoke}</code></p>` : ''}
    <div class="row"><button class="sm" data-act="adminLeave">${t('admin.leave')}</button></div></div>`;
}

/** Si se puede crear otro (escenario, vehículo, perfil) teniendo ya n; si no, avisa del límite de la versión gratis. */
export function allowAdd(feature, n) {
  if (canAdd(feature, n)) return true;
  toast(t(`pro.limit.${feature}`, {n: LIMITS[feature]}));
  return false;
}
/** Si se puede usar una función Pro; si no, avisa. */
export function allowPro(feature) {
  if (has(feature)) return true;
  toast(t(`pro.only.${feature}`));
  return false;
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
  toast(r.kind === 'author' ? t('apoyo.authorOk') : (r.pro ? t('apoyo.okPro', {name: r.name}) : t('apoyo.ok', {name: r.name})));
}

on('click', 'donate', () => {
  if (!navigator.onLine) return toast(t('apoyo.offline'));
  window.open(DONATE.url, '_blank', 'noopener');
});
on('change', 'apoyoCode', async el => { if (el.value.trim()) { await applyCode(el.value); render(); } });
on('click', 'apoyoForget', () => { forget(); applyTheme(); render(); });
on('click', 'adminLeave', () => { if (!confirm(t('admin.leaveConfirm'))) return; leaveAdmin(); made = revoke = ''; applyTheme(); render(); });
on('click', 'adminView', el => { setAdminView(el.dataset.v); applyTheme(); render(); });
on('click', 'apoyoDevice', async () => { if (await shareText(t('apoyo.deviceMsg', {code: deviceId()})) === 'copied') toast(t('apoyo.copied')); });
on('click', 'colors', el => { if (setColors(el.dataset.v)) render(); });
on('submit', 'apoyoMake', async el => {
  const val = id => el.querySelector(id).value.trim(), name = val('#apoyo_name'), pro = val('#apoyo_kind') === 'pro';
  if (!name) return;
  const raw = val('#apoyo_dev'), device = cleanDevice(raw), old = decodeURIComponent(val('#apoyo_old').replace(/^.*#apoyo=/, ''));
  if ((pro || raw) && !device) return toast(t('apoyo.err.deviceBad'));
  if (old && !readCode(old)) return toast(t('apoyo.err.bad'));
  made = codeLink(await makeCode({name, perks: [pro ? 'pro' : 'apoyo'], until: pro ? val('#apoyo_until') : '', device}));
  revoke = old ? codeId(old) : '';
  render();
  const r = await shareText((pro ? t('apoyo.messagePro', {name, link: made}) : t('apoyo.message', {name, link: made})));
  if (r === 'copied') toast(t('apoyo.copied'));
});
