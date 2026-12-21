// Imprimir el roadbook (fase 6 del editor de roadbooks): pone el documento de js/rbprint.js en la página solo para
// imprimir (lo demás no sale en el papel), con el tamaño de hoja de su formato, y lo quita al acabar.
import {fdate, APP_NAME} from './util.js';
import {getPhoto} from './photos.js';
import {allowPro} from './apoyoui.js';
import {PRINTS, printDoc, pageCss, rowPhoto} from './rbprint.js';

/** Direcciones de las fotos del papel de ahora (se sueltan al quitarlo) y número de la última impresión pedida. */
let urls = [], turn = 0;
/** Quita lo puesto para imprimir (todo: también lo de una impresión anterior). */
function cleanup() {
  document.querySelectorAll('#rbPrint').forEach(b => b.remove());
  document.documentElement.classList.remove('rbp-on');
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
}
/**
 * En el ordenador, print() espera a que se cierre el diálogo; en el móvil vuelve enseguida (y avisa del final antes de
 * tiempo), así que el papel se quita al volver a tocar la app o al cambiar de pantalla, nunca antes de imprimir.
 */
function cleanupLater(t0) {
  if (Date.now() - t0 > 1000) return cleanup();
  const done = () => { removeEventListener('pointerdown', done, true); removeEventListener('hashchange', done); cleanup(); };
  addEventListener('pointerdown', done, true); addEventListener('hashchange', done);
}
/** Pone el documento y abre el diálogo de imprimir. */
function paper(k, doc) {
  const box = document.createElement('div');
  box.id = 'rbPrint';
  box.innerHTML = `<style>${pageCss(k)}</style>${doc}`;
  document.body.append(box);
  document.documentElement.classList.add('rbp-on');
  const t0 = Date.now(); print(); cleanupLater(t0);
}

/**
 * Imprime rows (roadbookui.rbRows, con posición y label) en el formato k (a4, roll o pdf) con el título title. ly: la
 * pista que sigues, o null (por la ruta). Los formatos Pro avisan si no se tienen. Devuelve false si no se imprimió.
 * A4 y rollo se abren en el mismo toque; el PDF antes lee sus fotos (de este móvil: las de otro no viajan).
 */
export async function rbPrint(k, rows, title, ly = null) {
  const P = PRINTS[k];
  if (!P || !rows.length || (P.feature && !allowPro(P.feature))) return false;
  cleanup();
  const me = ++turn, pts = ly?.pts || [], photos = new Map(), mine = [];
  const osm = ly?.rbOsm?.date && rows.some(r => r.auto?.s === 'osm' || r.tulip?.arms?.length) ? fdate(ly.rbOsm.date) : null;
  const doc = () => printDoc(k, {title, rows, photos, pts, osm, date: fdate(new Date()), app: APP_NAME});
  if (k !== 'pdf') { paper(k, doc()); return true; }
  const ids = [...new Set(rows.map(r => rowPhoto(r, pts)).filter(Boolean))]; // leídas a la vez
  (await Promise.all(ids.map(id => getPhoto(id).catch(() => null)))).forEach((b, i) => {
    if (b) { const u = URL.createObjectURL(b); mine.push(u); photos.set(ids[i], u); }
  });
  // otra impresión pedida mientras se leían las fotos: esta ya no sale
  if (me !== turn) { mine.forEach(u => URL.revokeObjectURL(u)); return false; }
  cleanup(); urls = mine;
  await Promise.all([...photos.values()].map(u => { const i = new Image(); i.src = u; return i.decode?.().catch(() => {}); })); // que salgan en el papel
  if (me !== turn) return false;
  paper(k, doc());
  return true;
}
