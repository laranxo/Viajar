// Ajustes › Fotos del diario (Manu 2026-12-21): dónde van los originales, la carpeta elegida, los que esperan en la
// app y el espacio que ocupa. El botón «Pasar a la carpeta» sale también en Hoy, junto a las fotos del día.
// Lo que guarda y escribe está en js/originals.js.
import {html} from './html.js';
import {hq} from './helpitems.js';
import {field} from './components.js';
import {on, render} from './events.js';
import {t} from './i18n.js';
import {toast} from './util.js';
import {origMode, setOrigMode, folderOk, folder, chooseFolder, moveToFolder, storedOriginals, spaceText} from './originals.js';
import {storageSpace} from './restore.js';

/** «📁 Pasar n originales a la carpeta», o nada si no hay ninguno esperando o el navegador no tiene carpetas. */
export const moveBtn = n => n && folderOk() ? html`<button type="button" class="sm" data-act="origMove">📁 ${t('orig.move', {n})}</button>` : '';

/** El bloque de Ajustes (se completa en fillOriginals, tras pintar). */
export function photosBox() {
  const m = origMode(), ok = folderOk();
  const opts = [['', t('orig.m.no')], ['app', t('orig.m.app')], ...ok ? [['carpeta', t('orig.m.folder')]] : []];
  return html`<h2 id="fotos">${t('orig.title')} ${hq('ajustes.fotos')}</h2>
  <div class="card"><p class="small">${t('orig.quality')}</p>
    ${field('origMode', t('orig.where'), m, 'select', opts, 'data-ch="origMode"')}
    <p class="small muted">${t(`orig.note.${m || 'no'}`)}${ok ? '' : ' ' + t('orig.noFolder')}</p>
    ${m === 'carpeta' ? html`<p class="small" id="origDir">${t('set.checking')}</p>
      <div class="row"><button class="sm" data-act="origPick">📁 ${t('orig.pick')}</button><span id="origWait"></span></div>` : html`<div class="row" id="origWait"></div>`}
    <p id="stPhotos" class="small" aria-live="polite">${t('set.checking')}</p></div>`;
}
/** Rellena la carpeta elegida, los originales que esperan y el espacio (asíncrono). */
export async function fillOriginals() {
  const [dir, orig, sp] = await Promise.all([folder(), storedOriginals(), storageSpace()]);
  const d = document.getElementById('origDir'), w = document.getElementById('origWait'), s = document.getElementById('stPhotos');
  if (d) d.textContent = dir ? t('orig.dir', {name: dir.name}) : t('orig.noDir');
  if (w) w.innerHTML = moveBtn(orig.length);
  const info = spaceText(sp, orig.length);
  if (s) { s.textContent = info?.text || t('orig.unknown'); s.classList.toggle('bad', !!info?.low); }
}

on('change', 'origMode', el => { setOrigMode(el.value); render(); });
on('click', 'origPick', async () => {
  try { await chooseFolder(); toast(t('orig.picked')); } catch (e) { if (e?.name !== 'AbortError') toast(t('orig.denied')); } // i18n: no
  render();
});
/** Pasa a la carpeta (la elige si aún no hay) los originales que esperan en la app. */
on('click', 'origMove', async el => {
  el.disabled = true;
  try {
    const {done, failed} = await moveToFolder();
    toast(failed ? t('orig.moveSome', {n: done, bad: failed}) : t('orig.moved', {n: done}));
  } catch (e) { if (e?.name !== 'AbortError') toast(t('orig.denied')); } // i18n: no
  render();
});
