// Ajustes › Mis datos: copia de seguridad (descargar, compartir, copiar, restaurar con «Deshacer»), sincronizar con
// otro móvil, perfiles y «Este móvil» (si guarda los datos para siempre, el espacio y el registro de errores).
// Lo que guarda y sustituye está en js/restore.js, js/backup.js, js/sync.js y js/profiles.js.
import {html, tmd} from './html.js';
import {hq} from './helpitems.js';
import {feedbackBtn} from './feedback.js';
import {S, save, useState} from './model.js';
import {field, actionBar, moreMenu, withMenu, dangerItem} from './components.js';
import {on, commit, render} from './events.js';
import {today, toast, download, shareFile, fdate} from './util.js';
import {backupProblem, restoreBackup, undoRestore, dropPrev, syncOut, syncIn, storageInfo} from './restore.js';
import {errorLog, clearErrors} from './errors.js';
import {VERSION} from './install.js';
import {photoParts, photoItems} from './photos.js';
import {profiles, activeProfile, profName, switchTo, create, rename, removeActive, records} from './profiles.js';
import {t} from './i18n.js';
import {backupJson, backupBlob, backupName, lastBackupLine, markBackup, backupCounts} from './backup.js';
import {syncProblem, syncInfo} from './sync.js';
import {allZip, allName} from './exportall.js';
import {allowAdd} from './apoyoui.js';
import {exampleBtn} from './ejemploui.js';
import {fillOriginals} from './originalsui.js';

/** Con varios perfiles, avisa de que la copia lleva solo el de ahora; text: función que da el texto con {name, n}. */
export const profileNote = text => profiles().list.length > 1 ? html`<p class="warn info">${text({name: profName(activeProfile()), n: profiles().list.length})}</p>` : '';

/** Copia de seguridad: descargar, compartir, fotos, copiar y restaurar. */
export const backupBox = () => html`<h2 id="copia">${t('set.backup')} ${hq('ajustes.copia')}</h2>
  <p class="small">${lastBackupLine()}</p>
  <div class="card row"><button class="pri" data-act="backupDownload">💾 ${t('set.bkDown')}</button>
    <input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden>
    ${withMenu(html`<label class="btn" for="imp">📂 ${t('set.bkRestore')}</label>`, moreMenu([navigator.canShare ? html`<button class="sm" data-act="bkShare">📤 ${t('bk.share')}</button>` : '',
      html`<button class="sm" data-act="backupPhotos">💾 ${t('set.bkPhotos')}</button>`, html`<button class="sm" data-act="exportAll">💾 ${t('all.btn')}</button>`,
      html`<button class="sm" data-act="backupCopy">📋 ${t('set.bkCopy')}</button>`]))}
    ${S.live.restoredAt ? html`<button data-act="backupUndo">${t('sync.undo', {date: fdate(S.live.restoredAt)})}</button>` : ''}</div>
  <p class="small muted">${t('set.bkNote')}</p>
  ${profileNote(v => t('set.bkProfile', v))}`;

/** Este móvil: si guarda los datos para siempre, el espacio y los errores. */
export const deviceBox = () => html`<h2 id="movil">${t('set.device')} ${hq('ajustes.movil')}</h2>
  <div class="card"><p id="stInfo" class="small">${t('set.checking')}</p>${errorsBox()}</div>`;

on('click', 'backupCopy', async () => {
  try { await navigator.clipboard.writeText(backupJson()); } catch { return toast(t('set.bkCopyFail')); }
  toast(t('set.bkCopied')); return markBackup();
});
on('click', 'exportAll', async () => {
  toast(t('all.making'));
  download(allName(), await allZip(), 'application/zip'); toast(t('all.done')); return markBackup();
});
on('click', 'backupPhotos', async () => {
  download(backupName(true), backupBlob(await photoParts(photoItems(S))), 'application/json'); return markBackup();
});

on('change', 'backupRestore', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = ''; // permite elegir otra vez el mismo archivo
  let o;
  try { o = JSON.parse(await f.text()); } catch { return toast(t('set.bad.file', {why: t('set.bad.unreadable')})); }
  const why = backupProblem(o);
  if (why) return toast(t('set.bad.file', {why}));
  const photos = o.photos || {};
  delete o.photos;
  // qué trae antes de sustituir nada: una copia casi vacía no pisa tus datos sin que lo veas (A-09)
  const c = backupCounts(o), np = Object.keys(photos).length;
  if (!confirm(t('set.restoreAsk', {date: o.live?.backup?.date ? fdate(o.live.backup.date) : '?', ...c, ph: np, now: backupCounts(S).expenses}))) return;
  await restoreBackup(o, photos);
  toast(np ? t('set.restoredPh', {n: np}) : t('set.restored'));
  return commit();
});
on('click', 'backupUndo', async () => {
  const restored = JSON.parse(JSON.stringify(S)); // lo que está guardado ahora, por si no se puede guardar lo deshecho
  if (!await undoRestore()) { toast(t('set.undoNone')); return commit(); }
  // sin guardar lo deshecho, vuelve a lo guardado: la copia anterior y «Deshacer» siguen ahí para volver a intentarlo
  if (!await commit()) { useState(restored); return render(); }
  await dropPrev();
  toast(t('set.undone'));
});

/* ---------- Perfiles ---------- */
let profForm = ''; // '' | 'new' | 'rename': formulario de nombre abierto
/** Perfiles: cuál está en uso, cambiar a otro, crear, renombrar y borrar. */
export function profilesBox() {
  const R = profiles(), P = activeProfile();
  return html`<h2>${t('prof.title')} ${hq('ajustes.perfiles')}</h2>
  <div class="card">
    <div class="row">${field('prof', t('prof.active'), P.id, 'select', R.list.map(p => [p.id, profName(p)]), 'data-ch="profSel"')}</div>
    <div class="btns"><button class="pri sm" data-act="profForm" data-v="new">${t('prof.new')}</button><button class="sm" data-act="profForm" data-v="rename">✎ ${t('prof.rename')}</button>${dangerItem('profDel', t('prof.del'))}${exampleBtn()}</div>
    ${profForm ? html`<form class="btns" data-sub="profSave"><input id="prof_name" aria-label="${t('prof.name')}" placeholder="${t('prof.nameEg')}" value="${profForm === 'rename' ? P.name : ''}" required><button class="pri sm">${profForm === 'new' ? t('prof.create') : t('prof.save')}</button></form>` : ''}
    <div class="small muted note">${tmd('prof.note')}</div>
  </div>`;
}
/** Pone en uso el estado de otro perfil y avisa. */
async function useProfile(st, msg) {
  useState(st); profForm = '';
  await commit();
  toast(msg);
}
on('click', 'profForm', el => { profForm = profForm === el.dataset.v ? '' : el.dataset.v; render(); });
on('submit', 'profSave', async () => {
  const name = document.querySelector('#prof_name').value.trim();
  if (profForm === 'rename') { await rename(name); profForm = ''; return render(); }
  if (!allowAdd('perfiles', profiles().list.length)) return;
  if (!await save()) return; // sin guardar lo de ahora no se cambia de perfil
  return useProfile(await create(name, S), t('prof.created', {name: profName(activeProfile())}));
});
on('change', 'profSel', async el => {
  if (!await save()) return;
  return useProfile(await switchTo(el.value, S), t('prof.switched', {name: profName(activeProfile())}));
});
on('click', 'profDel', async () => {
  const v = {name: profName(activeProfile()), n: records(S)}, alone = profiles().list.length < 2;
  if (!confirm(alone ? t('prof.confirmWipe', v) : t('prof.confirmDel', v))) return;
  return useProfile(await removeActive(S), alone ? t('prof.wiped') : t('prof.deleted', v));
});

/* ---------- Sincronizar con otro móvil ---------- */
/** Sincronizar con otro móvil por archivo: tu nombre, mandar, recibir y con quién has sincronizado. */
export function syncBox() {
  const me = syncInfo(S), peers = Object.values(me.peers);
  return html`<h2>${t('sync.title')} ${hq('ajustes.sincronizar')}</h2>
  <div class="card">
    <div class="row"><div><label for="sync_name">${t('sync.name')}</label><input id="sync_name" value="${me.name || ''}" placeholder="${t('sync.nameEg')}" data-ch="syncName"></div></div>
    <div class="btns"><button class="pri sm" data-act="syncSend">📤 ${t('sync.send')}</button><label class="btn sm" for="sync_in">📂 ${t('sync.receive')}</label><input type="file" id="sync_in" data-ch="syncRecv" accept=".json,application/json" hidden></div>
    ${peers.length ? html`<ul class="dense small">${peers.map(p => html`<li>${t('sync.peer', {name: p.name || t('sync.anon'), date: fdate(p.inDate)})}</li>`)}</ul>` : ''}
    <div class="small muted note">${tmd('sync.note')}</div>
  </div>`;
}
on('change', 'syncName', el => { syncInfo(S).name = el.value.trim(); return save(); });
on('click', 'syncSend', async () => {
  const pkg = await syncOut();
  await save();
  await shareFile(`viajar-sync-${today()}.json`, JSON.stringify(pkg), t('sync.title'));
});
on('change', 'syncRecv', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = '';
  let o;
  try { o = JSON.parse(await f.text()); } catch { return toast(t('sync.bad', {why: t('sync.notSync')})); }
  const why = syncProblem(o, S);
  if (why) return toast(t('sync.bad', {why}));
  const {n, first} = await syncIn(o);
  if (!await commit()) return false; // sin sitio en el móvil: el aviso de que no se guardó ya lo dice
  const v = {name: o.name || t('sync.anon'), ...n};
  toast([first ? t('sync.doneFirst', v) : t('sync.done', v), n.kept ? t('sync.kept', v) : ''].filter(Boolean).join(' '));
  return true;
});

/** Registro de errores de este móvil (plegado), para diagnosticar fallos sin consola. */
function errorsBox() {
  const list = errorLog().reverse();
  if (!list.length) return html`<p class="small muted">${t('set.noErrors')}</p>`;
  const when = t => fdate(t, 'when');
  return html`<details><summary>${t('set.errors', {n: list.length})}</summary>
    ${actionBar('', html`${feedbackBtn(t('set.errReport'), 'fallo')}<button class="sm" data-act="errCopy">${t('set.copy')}</button><button class="sm" data-act="errClear">${t('u.delete')}</button>`)}
    <ul class="dense small">${list.map(e => html`<li><b>${when(e.t)}</b> · ${e.where} · ${e.msg}</li>`)}</ul></details>`;
}
on('click', 'errCopy', async () => {
  try { await navigator.clipboard.writeText(JSON.stringify({version: VERSION, ua: navigator.userAgent, errores: errorLog()}, null, 1)); toast(t('set.errCopied')); } catch { toast(t('set.copyFail')); }
});
on('click', 'errClear', () => { clearErrors(); render(); });

/** Rellena «Este móvil» (si guarda los datos para siempre) y Fotos del diario (asíncrono, tras pintar Ajustes). */
export async function fillDevice() {
  const [{kept}] = await Promise.all([storageInfo(), fillOriginals()]), el = document.getElementById('stInfo');
  if (el) el.textContent = kept ? t('set.kept') : t('set.notKept'); // el espacio, en Fotos del diario (js/originalsui.js)
}
