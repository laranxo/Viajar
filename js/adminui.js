// Bloque «🔑 Administrador» de Ajustes (pedido por Manu el 2026-12-17): solo en el móvil con la clave del autor, que se
// pega una vez en «Código de apoyo» y no sale de él. Usuarios, ver la app como gratis o Pro, códigos regalados,
// Pro y aviso para todos (data/pro.json), peticiones de contenido a GitHub y lo técnico. La lógica está en js/admin.js.
import {html} from './html.js';
import {segField} from './components.js';
import {hq} from './helpitems.js';
import {t} from './i18n.js';
import {on, render} from './events.js';
import {fdate, toast, shareText, sure} from './util.js';
import {DB} from './model.js';
import {goTo} from './nav.js';
import {updateAll} from './online.js';
import {mapIndex, isoDay} from './basemap.js';
import {forumUrl} from './forum.js';
import {statsCode} from './stats.js';
import {applyTheme} from './theme.js';
import {isAuthor, adminView, setAdminView, VIEWS, leaveAdmin, makeCode, codeLink, codeId, readCode, cleanDevice, loadRemote} from './apoyo.js';
import {gifts, addGift, removeGift, configDraft, configText, configChanged, editConfigUrl, issuesUrl, issueUrl, ISSUE_KINDS, statsPanelUrl, userCounts} from './admin.js';

/** Ejemplo de código de móvil. */
const DEVICE_EG = 'ABCD-2345'; // i18n: no (ejemplo de código)
/** Cambios sin publicar en data/pro.json, usuarios leídos y fecha de los mapas publicados (solo en esta sesión). */
let changes = {}, counts = null, maps = '';

const draft = () => configDraft(changes);
const kindLabel = g => g.p.includes('pro') ? t('apoyo.kindPro') : t('apoyo.kindApoyo');
const count = n => n == null ? '—' : String(n);

/** Usuarios por periodo (GoatCounter). */
function usersPart() {
  const code = statsCode();
  if (!code) return html`<p class="small muted">${t('admin.stats.none')}</p>`;
  return html`<div class="row">${counts ? html`<span>${t('admin.stats.line', {dia: count(counts.dia), semana: count(counts.semana), mes: count(counts.mes)})}</span>` : ''}
      <button class="sm" data-act="adminCounts">${t('admin.stats.load')}</button>
      <a class="btn sm" href="${statsPanelUrl(code)}" target="_blank" rel="noopener">${t('admin.stats.panel')}</a></div>
    ${counts && Object.values(counts).includes(null) ? html`<p class="small muted">${t('admin.stats.off')}</p>` : ''}`;
}

/** Crear y regalar códigos, y la lista de los creados en este móvil. */
function codesPart() {
  const list = gifts(), out = new Set(draft().anulados);
  return html`<form data-sub="apoyoMake">
    <div class="row"><div><label for="apoyo_name">${t('apoyo.makeName')}</label><input id="apoyo_name" type="text" maxlength="40" required></div>
      <div><label for="apoyo_kind">${t('apoyo.kind')}</label><select id="apoyo_kind"><option value="apoyo">${t('apoyo.kindApoyo')}</option><option value="pro">${t('apoyo.kindPro')}</option></select></div></div>
    <div class="row"><div><label for="apoyo_dev">${t('apoyo.makeDevice')}</label><input id="apoyo_dev" type="text" autocomplete="off" spellcheck="false" placeholder="${DEVICE_EG}"></div>
      <div><label for="apoyo_until">${t('apoyo.makeUntil')}</label><input id="apoyo_until" type="date"></div></div>
    <div class="row"><div><label for="apoyo_old">${t('apoyo.makeOld')}</label><input id="apoyo_old" type="text" autocomplete="off" spellcheck="false" placeholder="${t('apoyo.codePh')}"></div>
      <button>${t('apoyo.make')}</button></div></form>
    ${list.length ? html`<ul class="dense small admin-gifts">${list.map(g => html`<li><b>${g.n}</b> · ${kindLabel(g)}${g.d ? ' · ' + g.d : ''}${g.x ? ' · ' + t('apoyo.until', {date: fdate(g.x)}) : ''} · ${fdate(g.i)}
      ${out.has(g.id) ? html` · <span class="bad">${t('admin.gift.revoked')}</span>` : ''}
      <button class="sm" data-act="adminGiftCopy" data-id="${g.id}">${t('apoyo.deviceCopy')}</button>
      ${out.has(g.id) ? '' : html`<button class="sm" data-act="adminGiftRevoke" data-id="${g.id}">${t('admin.gift.revoke')}</button>`}
      <button class="sm" data-act="adminGiftDel" data-id="${g.id}" aria-label="${t('u.delete')}" title="${t('u.delete')}">✕</button></li>`)}</ul>`
    : html`<p class="small muted">${t('admin.gift.none')}</p>`}`;
}

/** Pro para todos, aviso del Panel y anulados: se preparan aquí y se publican en data/pro.json. */
function configPart() {
  const d = draft(), a = d.aviso;
  return html`${segField(t('admin.pro'), [false, true].map(v => html`<button data-act="adminPro" data-v="${v}" aria-pressed="${d.pro === v}">${v ? t('admin.pro.on') : t('admin.pro.off')}</button>`))}
    <form data-sub="adminNotice"><label for="admin_aviso">${t('admin.notice')}</label>
      <textarea id="admin_aviso" rows="2" maxlength="300" placeholder="${t('admin.notice.ph')}">${a?.texto || ''}</textarea>
      <div class="row"><div><label for="admin_hasta">${t('admin.notice.until')}</label><input id="admin_hasta" type="date" value="${a?.hasta || ''}"></div>
        <label class="small"><input type="checkbox" id="admin_grave" ${a?.grave ? 'checked' : ''}> ${t('admin.notice.grave')}</label>
        <button class="sm">${t('admin.notice.set')}</button>${a ? html`<button type="button" class="sm" data-act="adminNoticeOff">${t('admin.notice.off')}</button>` : ''}</div></form>
    <p class="small muted">${t('admin.revoked', {n: d.anulados.length})}</p>
    ${configChanged(d) ? html`<div class="warn info"><p>${t('admin.pending')}</p><div class="row"><button class="pri sm" data-act="adminPublish">${t('admin.publish')}</button><button class="sm" data-act="adminDiscard">${t('admin.discard')}</button></div></div>`
      : html`<p class="small muted">${t('admin.published')}</p>`}`;
}

/** Peticiones de contenido a GitHub y dónde leer lo que mandan los usuarios. */
function contentPart() {
  const forum = forumUrl();
  return html`<form data-sub="adminIssue"><div class="row"><div><label for="admin_ikind">${t('admin.issue.kind')}</label>
      <select id="admin_ikind">${Object.keys(ISSUE_KINDS).map(k => html`<option value="${k}">${t(`admin.issue.${k}`)}</option>`)}</select></div>
      <div><label for="admin_ititle">${t('admin.issue.title')}</label><input id="admin_ititle" type="text" maxlength="100"></div></div>
    <label for="admin_ibody">${t('admin.issue.body')}</label><textarea id="admin_ibody" rows="3"></textarea>
    <div class="row"><button class="sm">${t('admin.issue.open')}</button></div></form>
    <div class="row"><a class="btn sm" href="${issuesUrl()}" target="_blank" rel="noopener">${t('admin.issues')}</a>
      ${forum ? html`<a class="btn sm" href="${forum}/latest" target="_blank" rel="noopener">${t('admin.forum')}</a>` : ''}</div>`;
}

/** Fechas de los datos y los mapas, conexiones, actualizar todo y registro de errores. */
function techPart() {
  return html`<p class="small">${t('admin.tech.data', {v: DB?.meta?.version || '—'})}${maps ? ' · ' + t('admin.tech.maps', {date: maps}) : ''}</p>
    <div class="row"><button class="sm" data-act="adminUpdate">${t('admin.tech.update')}</button>
      <button class="sm" data-act="adminGo" data-v="conexiones">${t('admin.tech.net')}</button>
      <button class="sm" data-act="adminGo" data-v="movil">${t('admin.tech.errors')}</button></div>`;
}

/** Bloque entero (vacío si este móvil no es del administrador). */
export function adminCard() {
  if (!isAuthor()) return '';
  const view = adminView();
  return html`<h2 id="admin">🔑 ${t('admin.title')} ${hq('ajustes.admin')}</h2>
  <div class="card"><p>✓ ${t('admin.on')}</p>
    ${segField(t('admin.view'), VIEWS.map(v => html`<button data-act="adminView" data-v="${v}" aria-pressed="${v === view}">${t(`admin.view.${v || 'todo'}`)}</button>`))}
    <h3>${t('admin.h.users')}</h3>${usersPart()}
    <h3>${t('admin.h.codes')}</h3>${codesPart()}
    <h3>${t('admin.h.config')}</h3>${configPart()}
    <h3>${t('admin.h.content')}</h3>${contentPart()}
    <h3>${t('admin.h.tech')}</h3>${techPart()}
    <div class="row"><button class="sm" data-act="adminLeave">${t('admin.leave')}</button></div></div>`;
}

/** Copia el texto o, si el móvil no deja, lo comparte; avisa de lo que pasó. */
const copy = async text => { if (await shareText(text) === 'copied') toast(t('apoyo.copied')); };
const gift = id => gifts().find(g => g.id === id);
const revoke = id => { changes = {...changes, anular: [...changes.anular || [], id]}; };

on('click', 'adminView', el => { setAdminView(el.dataset.v); applyTheme(); render(); });
on('click', 'adminLeave', () => { if (!confirm(t('admin.leaveConfirm'))) return; leaveAdmin(); changes = {}; applyTheme(); render(); });
on('click', 'adminCounts', async () => {
  if (!navigator.onLine) return toast(t('apoyo.offline'));
  counts = await userCounts(statsCode());
  render();
});
on('submit', 'apoyoMake', async el => {
  const val = id => el.querySelector(id).value.trim(), name = val('#apoyo_name'), pro = val('#apoyo_kind') === 'pro';
  if (!name) return;
  const raw = val('#apoyo_dev'), device = cleanDevice(raw), old = decodeURIComponent(val('#apoyo_old').replace(/^.*#apoyo=/, ''));
  if ((pro || raw) && !device) return toast(t('apoyo.err.deviceBad'));
  if (old && !readCode(old)) return toast(t('apoyo.err.bad'));
  const code = await makeCode({name, perks: [pro ? 'pro' : 'apoyo'], until: pro ? val('#apoyo_until') : '', device}), link = codeLink(code, location.origin + location.pathname);
  addGift({id: codeId(code), link, ...readCode(code)});
  if (old) revoke(codeId(old)); // cambio de móvil: el anterior queda para anular al publicar
  render();
  await copy(pro ? t('apoyo.messagePro', {name, link}) : t('apoyo.message', {name, link}));
});
on('click', 'adminGiftCopy', el => copy(gift(el.dataset.id)?.link || ''));
on('click', 'adminGiftRevoke', el => { revoke(el.dataset.id); render(); });
on('click', 'adminGiftDel', el => { if (!sure()) return; removeGift(el.dataset.id); render(); });
on('click', 'adminPro', el => { changes = {...changes, pro: el.dataset.v === 'true'}; render(); });
on('submit', 'adminNotice', el => {
  const texto = el.querySelector('#admin_aviso').value.trim();
  changes = {...changes, aviso: texto ? {texto, hasta: el.querySelector('#admin_hasta').value, grave: el.querySelector('#admin_grave').checked} : null};
  render();
});
on('click', 'adminNoticeOff', () => { changes = {...changes, aviso: null}; render(); });
on('click', 'adminDiscard', () => { changes = {}; render(); });
on('click', 'adminPublish', async () => {
  // GitHub no deja escribir sin cuenta: se copia el archivo entero y se abre su editor para pegarlo y guardar
  try { await navigator.clipboard.writeText(configText(draft())); toast(t('admin.copiedFile')); } catch { return copy(configText(draft())); }
  window.open(editConfigUrl(), '_blank', 'noopener');
});
on('submit', 'adminIssue', el => {
  const kind = el.querySelector('#admin_ikind').value, title = el.querySelector('#admin_ititle').value.trim(), body = el.querySelector('#admin_ibody').value.trim();
  if (!title && !body) return toast(t('admin.issue.empty'));
  window.open(issueUrl({kind, title, body}), '_blank', 'noopener');
});
on('click', 'adminUpdate', async () => {
  if (!navigator.onLine) return toast(t('apoyo.offline'));
  await loadRemote();
  const idx = await mapIndex();
  maps = idx?.build ? fdate(isoDay(idx.build)) : '—'; // la copia más antigua que queda, como en el Mapa
  await updateAll(true, render);
});
on('click', 'adminGo', el => goTo('ajustes', el.dataset.v));
