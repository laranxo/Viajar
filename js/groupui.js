// Pantallas de los avisos del grupo (js/groupalerts.js): crear uno en un punto (donde estás, un sitio, una gasolinera
// o donde toques el mapa), la lista con enviar, pegar los recibidos y quitar, el dato de Navegar con los cercanos y
// el aviso (vibración, texto y voz) al acercarte a uno. Sin servidor: todo se manda y se recibe por mensaje.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {moreMenu, withMenu, dangerItem} from './components.js';
import {S, save} from './model.js';
import {on, commit, render} from './events.js';
import {showPanel} from './panel.js';
import {esc, fmt, fdate, days, here, toast, shareText, sure} from './util.js';
import {pointMenu, pointBtns} from './pointui.js';
import {fix, fresh, driving} from './drive.js';
import {speak, canSpeak} from './voice.js';
import {imperial, localizeHtml} from './units.js';
import {GROUP_KINDS, GROUP_DAYS, NOTE_MAX, AT_SITE_KM, LINK_KEY, newAlert, liveAlerts, isLive, purge, mergeAlerts,
  findCode, decodeAlerts, alertsText, alertsNear, kindName, untilText, distText} from './groupalerts.js';

/** Km a los que Navegar avisa de un aviso del grupo que tienes cerca (una vez cada uno). */
export const GA_NEAR_KM = 2;
/** Km alrededor en los que el dato de Navegar lista los avisos (los 3 más cercanos). */
export const GA_LIST_KM = 50;

/** Los avisos guardados (lista vacía si aún no hay). */
const all = () => (S.groupAlerts ||= []);
/** Quién avisa: el nombre de tu vehículo (el Xeito de ejemplo no cuenta). */
const byName = () => S.vehicle?.example ? '' : S.vehicle?.name || '';
/** La dirección de la app para el enlace (la misma que la abierta). */
const appUrl = () => location.origin + location.pathname;
/** ¿Hay voz en los avisos? (Ajustes del móvil). */
export const voiceOn = () => !!S.settings.voice && canSpeak();

/** Manda unos avisos con la hoja de compartir (o los copia) y lo dice. */
async function send(list) {
  if (!list.length) return toast(t('ga.none'));
  const r = await shareText(alertsText(list, appUrl()), t('ga.title'));
  if (r === 'copied') toast(t('ga.copied'));
  else if (r === 'fail') toast(t('ga.fail'));
}

/* ---------- Crear un aviso ---------- */
/**
 * Ventana para crear un aviso en un punto p ({lat, lon, name}): tipo, nota y cuánto vale; «Guardar» o «Guardar y
 * enviar». El tipo propone sus días hasta que eliges otros.
 */
export function openAlertForm(p) {
  const kinds = Object.keys(GROUP_KINDS), kDays = k => GROUP_KINDS[k].days;
  const dayOpt = d => html`<option value="${d}" ${d === kDays(kinds[0]) ? 'selected' : ''}>${d ? days(d) : t('ga.forever')}</option>`;
  const close = showPanel(String(html`<h2>📢 ${t('ga.new')}</h2>
    <p class="small"><b>${p.name || `${fmt(p.lat, 5)}, ${fmt(p.lon, 5)}`}</b></p>
    <div class="seg many ga-kinds" role="group" aria-label="${t('ga.kind')}">${kinds.map((k, i) => html`<button class="sm" data-gk="${k}" aria-pressed="${String(!i)}">${kindName(k)}</button>`)}</div>
    <label for="ga_note">${t('ga.note')}</label><textarea id="ga_note" rows="2" maxlength="${NOTE_MAX}" placeholder="${t('ga.note.ph')}"></textarea>
    <div class="ga-valid"><label for="ga_days">${t('ga.valid')}</label><select id="ga_days">${GROUP_DAYS.map(dayOpt)}</select></div>
    <p class="small muted">${t('ga.privacy')}</p>
    <div class="row acts"><button class="sm pri" data-gsave="send">📤 ${t('ga.saveSend')}</button><button class="sm" data-gsave="1">${t('ga.save')}</button>
      <button class="sm" data-help="close">${t('u.cancel')}</button></div>`));
  const box = document.getElementById('helpPanel'), sel = box.querySelector('#ga_days');
  let kind = kinds[0], touched = false;
  sel.addEventListener('change', () => { touched = true; });
  box.addEventListener('click', async e => {
    const k = e.target.closest('[data-gk]');
    if (k) {
      kind = k.dataset.gk;
      box.querySelectorAll('[data-gk]').forEach(b => b.setAttribute('aria-pressed', String(b === k)));
      if (!touched) sel.value = String(kDays(kind));
      return;
    }
    const s = e.target.closest('[data-gsave]'); if (!s) return;
    const note = [p.name, box.querySelector('#ga_note').value.trim()].filter(Boolean).join(' · ');
    const a = newAlert({kind, lat: p.lat, lon: p.lon, note, by: byName(), days: +sel.value});
    if (!a) return toast(t('ga.bad'));
    S.groupAlerts = mergeAlerts(all(), [a]).list;
    if (driving()) told.add(a.id); // el que acabas de poner en Navegar no te lo avisa al momento
    close();
    if (s.dataset.gsave === 'send') await send([a]); else toast(t('ga.saved'));
    return commit();
  });
}

/** Crea un aviso donde estás (el GPS de Navegar si es reciente; si no, se pide uno). */
async function alertHere() {
  const f = fresh() ? fix : await here();
  if (!f) return toast(t('ga.noGps'));
  openAlertForm({lat: +(+f.lat).toFixed(5), lon: +(+f.lon).toFixed(5), name: ''});
}

/* ---------- Recibir ---------- */
/** Junta los avisos de un texto (mensaje o enlace) con los de aquí y lo dice. Devuelve cuántos eran nuevos (−1: no había avisos). */
export function receive(text) {
  const code = findCode(text), got = code ? decodeAlerts(code) : [];
  if (!got.length) { toast(t('ga.got.none')); return -1; }
  const {list, added} = mergeAlerts(all(), got);
  S.groupAlerts = purge(list);
  toast(added ? t('ga.got', {n: added}) : t('ga.got.old'));
  return added;
}

/**
 * Enlace #avisos=… (abierto desde el mensaje): los añade, guarda y cambia la dirección por #mapa sin dejar el enlace en
 * el historial (con «atrás» no se vuelven a añadir). Quien llama pinta después.
 */
export async function linkAlerts() {
  if (!location.hash.startsWith(`#${LINK_KEY}=`)) return;
  if (receive(location.hash) >= 0) await save();
  history.replaceState(null, '', '#mapa');
}

/** Ventana para pegar el mensaje recibido (en iPhone el enlace se abre en Safari, no en la app instalada). */
function openPaste() {
  const close = showPanel(String(html`<h2>📋 ${t('ga.paste')}</h2>
    <p class="small">${t('ga.paste.how')}</p>
    <textarea id="ga_in" rows="5"></textarea>
    <div class="row"><button class="sm pri" data-gin="1">${t('ga.paste.add')}</button>
      ${navigator.clipboard?.readText ? html`<button class="sm" data-gclip="1">📋 ${t('ga.paste.clip')}</button>` : ''}
      <button class="sm" data-help="close">${t('u.cancel')}</button></div>`));
  const box = document.getElementById('helpPanel'), ta = box.querySelector('#ga_in');
  box.addEventListener('click', async e => {
    if (e.target.closest('[data-gclip]')) { try { ta.value = await navigator.clipboard.readText(); } catch { toast(t('ga.paste.noClip')); } return; }
    if (!e.target.closest('[data-gin]')) return;
    if (receive(ta.value) < 0) return;
    close();
    return commit();
  });
}

/* ---------- Lista ---------- */
/** Un aviso como punto del mapa, con el nombre de lo que pasa. */
const asPoint = a => ({lat: a.lat, lon: a.lon, name: kindName(a.kind)});
/** Lo propio de un aviso en su ficha: enviarlo (si sigue vigente) y borrarlo. */
const alertOpts = (a, live = true) => ({group: false, extra: [live ? html`<button class="sm" data-act="gaSendOne" data-id="${a.id}">📤 ${t('ga.sendOne')}</button>` : '',
  dangerItem('gaDel', t('ga.del'), `data-id="${esc(a.id)}"`)]});
/** Una línea de aviso: tipo, nota, quién y cuándo, hasta cuándo, y sus botones. */
const row = (a, now) => html`<li class="${isLive(a, now) ? '' : 'off'}"><span><b>${kindName(a.kind)}</b>${a.note ? html` · ${a.note}` : ''}
  <span class="small muted">· ${a.by || t('ga.by.none')} · ${fdate(a.at, 'when')} · ${isLive(a, now) ? untilText(a) : t('ga.expired')}</span></span>
  <span class="btns">${pointMenu(asPoint(a), alertOpts(a, isLive(a, now)))}</span></li>`;

/** Bloque «Avisos del grupo» (Mapa › Sitios): avisar donde estás, enviar, pegar los recibidos y la lista. */
export function groupCard(now = Date.now()) {
  const live = liveAlerts(all(), now), old = all().length - live.length;
  return html`<h2>📢 ${t('ga.title')} ${hq('mapa.grupo')}</h2>
  <div class="card">
    <div class="row"><button class="pri" data-act="gaHere">📢 ${t('ga.here')}</button>
      ${withMenu(html`<button data-act="gaSend" ${live.length ? '' : 'disabled'}>📤 ${t('ga.send', {n: live.length})}</button>`,
        moreMenu([html`<button class="sm" data-act="gaPaste">📋 ${t('ga.paste')}</button>`]))}</div>
    ${live.length ? html`<ul class="stops dl ga-list">${live.map(a => row(a, now))}</ul>` : html`<p class="small muted">${t('ga.empty')}</p>`}
    ${old ? html`<p class="small muted">${t('ga.old', {n: old})} <button class="sm" data-act="gaClean">${t('ga.clean')}</button></p>` : ''}
  </div>`;
}

/* ---------- En el mapa y en las fichas ---------- */
/** Los avisos vigentes de un sitio o gasolinera (a menos de AT_SITE_KM), para su ficha: HTML como texto o ''. */
export const gaAtSite = p => alertsNear(all(), p, AT_SITE_KM).map(({a}) =>
  `<br><b class="ga-pop">${esc(kindName(a.kind))}</b> <span class="small">${esc([a.by, fdate(a.at, 'when')].filter(Boolean).join(' · '))}</span>`).join('');
/** Ficha de un aviso en el mapa (HTML como texto para Leaflet). */
export const gaPopup = a => `<b>${esc(kindName(a.kind))}</b>${a.note ? `<br>${esc(a.note)}` : ''}<br><span class="small">${esc([a.by, fdate(a.at, 'when'), untilText(a)].filter(Boolean).join(' · '))}</span>`
  + pointBtns(asPoint(a), alertOpts(a));
/** Los avisos vigentes para pintarlos en el mapa. */
export const mapAlerts = () => liveAlerts(all());

/* ---------- Navegar ---------- */
/** Los avisos cercanos de Navegar (dentro de GA_LIST_KM, los 3 primeros) con su distancia. */
const nearList = () => fresh() ? alertsNear(all(), fix, GA_LIST_KM).slice(0, 3) : [];
const nearBody = () => {
  const L = nearList();
  return L.length ? html`<ul class="ga-near">${L.map(({a, km}) => html`<li><b>${fmt(km, km < 10 ? 1 : 0)} km</b> ${kindName(a.kind)}${a.note ? html` · ${a.note}` : ''}</li>`)}</ul>`
    : html`<p class="small muted">${fresh() ? t('ga.near.none', {km: GA_LIST_KM}) : t('drv.gps.wait')}</p>`;
};
/** Dato «Avisos del grupo» de Navegar: «📢 Avisar» y los avisos más cercanos. */
export const groupItem = () => html`<div class="drive-ga"><button class="drive-wide" data-act="gaHere">📢 ${t('ga.here')}</button>
  <div id="drv-ga">${nearBody()}</div></div>`;

/** Avisos ya anunciados en esta salida a Navegar (se olvidan al salir). */
const told = new Set();
/** Olvida los anunciados (al salir de Navegar). */
export const forgetNear = () => told.clear();
/**
 * Con cada lectura del GPS en Navegar: repinta la lista de cercanos y, al acercarte a menos de GA_NEAR_KM de uno, lo
 * avisa una vez (texto, vibración y, si está puesta, voz).
 */
export function groupNear(f) {
  const el = document.getElementById('drv-ga');
  if (el) el.innerHTML = localizeHtml(String(nearBody()), S.settings); // millas si se eligen, como el resto de Navegar
  if (!f) return;
  const hit = alertsNear(all(), f, GA_NEAR_KM).filter(x => !told.has(x.a.id));
  if (!hit.length) return;
  hit.forEach(x => told.add(x.a.id));
  const msg = hit.map(({a, km}) => t('ga.near', {kind: kindName(a.kind, false), d: distText(km, imperial(S.settings)), note: a.note ? ` (${a.note})` : ''})).join('. ');
  toast('📢 ' + msg);
  navigator.vibrate?.([200, 100, 200]);
  if (voiceOn()) speak(msg);
}

/* ---------- Manejadores ---------- */
on('click', 'gaHere', alertHere);
on('click', 'gaAt', (el, e) => { e?.preventDefault(); openAlertForm({lat: +el.dataset.lat, lon: +el.dataset.lon, name: el.dataset.n || ''}); });
on('click', 'gaSend', () => send(liveAlerts(all())));
on('click', 'gaSendOne', (el, e) => { e?.preventDefault(); const a = all().find(x => x.id === el.dataset.id); if (a) return send([a]); });
on('click', 'gaPaste', openPaste);
on('click', 'gaDel', (el, e) => { e?.preventDefault(); const a = all().find(x => x.id === el.dataset.id); if (!a || !sure([kindName(a.kind), a.note].filter(Boolean).join(' · '))) return; S.groupAlerts = all().filter(a => a.id !== el.dataset.id); return commit(); });
on('click', 'gaClean', () => { if (!confirm(t('ga.cleanAsk'))) return; S.groupAlerts = liveAlerts(all()); return commit(); });
