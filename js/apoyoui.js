// Interfaz de «Apoya Xeito Overland» (js/apoyo.js): línea ☕ al pie de cada pantalla, bloque de Ajustes con la donación y
// el código de apoyo, gamas de colores de Apariencia, «Gracias a» de Acerca de, el enlace #apoyo=código, los límites de
// la versión gratis y el aviso para todos del Panel. El bloque del administrador está en js/adminui.js.
// Sin ventanas que salten solas: la donación solo se ofrece en esa línea discreta (fija por decisión de Manu) y en Ajustes.
import {html} from './html.js';
import {segField} from './components.js';
import {hq} from './helpitems.js';
import {t} from './i18n.js';
import {on, render} from './events.js';
import {fdate, toast, shareText, list} from './util.js';
import {DONATE, SUPPORTERS, LIMITS, canAdd, has, supporter, isPro, notice, useCode, forget, deviceId, offerSupport} from './apoyo.js';
import {COLORS, getColors, setColors, applyTheme} from './theme.js';
import {act} from './stats.js';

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

/** Aviso para todos que publica el administrador en data/pro.json, arriba del Panel. */
export function noticeBox() {
  const a = notice();
  return a ? html`<div class="warn${a.grave ? ' bad' : ' info'} aviso-todos" role="status">📢 ${a.texto}</div>` : '';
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

/** Aplica un código o la clave del administrador pegados, y avisa. */
async function applyCode(text) {
  const r = await useCode(text);
  if (r.error) return toast(t(`apoyo.err.${r.error}`));
  applyTheme();
  if (r.pro) act('pro-activado');
  toast(r.kind === 'author' ? t('apoyo.authorOk') : (r.pro ? t('apoyo.okPro', {name: r.name}) : t('apoyo.ok', {name: r.name})));
}

on('click', 'donate', () => {
  if (!navigator.onLine) return toast(t('apoyo.offline'));
  window.open(DONATE.url, '_blank', 'noopener');
});
on('change', 'apoyoCode', async el => { if (el.value.trim()) { await applyCode(el.value); render(); } });
on('click', 'apoyoForget', () => { forget(); applyTheme(); render(); });
on('click', 'apoyoDevice', async () => { if (await shareText(t('apoyo.deviceMsg', {code: deviceId()})) === 'copied') toast(t('apoyo.copied')); });
on('click', 'colors', el => { if (setColors(el.dataset.v)) render(); });
