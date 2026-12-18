// Libro del viaje (js/book.js): el diario activo día a día con sus fotos, mapa del recorrido, km, gasto y países, para
// leerlo, imprimirlo o guardarlo en PDF, o descargarlo en un archivo HTML con las fotos dentro. Es de Pro y, mientras
// Pro esté apagada, solo lo abre el administrador (js/apoyo.js PREVIEW). Se abre desde Diario.
import {html, raw} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {journal} from '../model.js';
import {bookData, bookBody, bookMap, bookFile, bookName} from '../book.js';
import {fillPhotos} from '../photos.js';
import {allowPro} from '../apoyoui.js';
import {screenOn} from '../nav.js';
import {openForPrint} from '../fold.js';
import {on} from '../events.js';
import {$, toast, download} from '../util.js';

/** Solo sale en el menú y la Ayuda a quien puede usarlo. */
export const enabled = () => screenOn('libro');

let B = null; // el libro que se pintó, para dibujar su mapa en after() sin recalcularlo

/** Pinta el Libro del viaje del diario activo (o, sin acceso, de quién es). */
export function view() {
  const back = html`<a class="btn sm" href="#diario">${t('lb.back')}</a>`;
  if (!enabled()) return html`<h1>📕 ${t('nav.tab.libro')}</h1><p>${t('pro.only.libro')}</p><div class="btns">${back}</div>`;
  return html`<div class="lb">
  <div class="btns lb-tools"><button class="sm pri" data-act="lbPrint">🖨️ ${t('cdn.print')}</button><button class="sm" data-act="lbFile">⬇️ ${t('lb.file')}</button>${hq('libro.archivo')}${back}</div>
  ${bookBody(B = bookData(journal()), raw('<div id="lbMap" class="blk lb-map-box"></div>'), hq)}
  </div>`;
}

/** Dibuja el mapa y pone las fotos. */
export async function after() {
  if (!enabled() || !B) return;
  const box = $('#lbMap');
  await Promise.all([bookMap(B).then(svg => { if (box) box.innerHTML = svg; }), fillPhotos($('#main'))]); // SVG hecho aquí, con los nombres escapados
}

on('click', 'lbPrint', () => { openForPrint(); print(); });
on('click', 'lbFile', async el => {
  if (!allowPro('libro')) return;
  el.disabled = true;
  try { const J = journal(); download(bookName(J), await bookFile(J)); toast(t('lb.fileOk')); }
  catch { toast(t('lb.fileFail')); }
  finally { el.disabled = false; }
});
