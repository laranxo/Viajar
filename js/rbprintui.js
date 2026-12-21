// Imprimir el roadbook (fase 6 del editor de roadbooks): pone el documento de js/rbprint.js en la página solo para
// imprimir (lo demás no sale en el papel), con el tamaño de hoja de su formato, y lo quita al acabar.
import {fdate, APP_NAME} from './util.js';
import {getPhoto} from './photos.js';
import {allowPro} from './apoyoui.js';
import {PRINTS, printDoc, pageCss, rowPhoto} from './rbprint.js';

/** Quita lo puesto para imprimir (al acabar o antes de otra impresión). */
function cleanup() {
  document.getElementById('rbPrint')?.remove();
  document.documentElement.classList.remove('rbp-on');
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
}
let urls = [];

/**
 * Imprime rows (roadbookui.rbRows, con posición) en el formato k (a4, roll o pdf) con el título title. ly: la pista
 * que sigues, o null (por la ruta). Los formatos Pro avisan si no se tienen. Devuelve false si no se imprimió.
 */
export async function rbPrint(k, rows, title, ly = null) {
  const P = PRINTS[k];
  if (!P || !rows.length || (P.feature && !allowPro(P.feature))) return false;
  cleanup();
  const pts = ly?.pts || [], photos = new Map();
  if (k === 'pdf') for (const r of rows) { // las fotos, de este móvil (las de otro no viajan al sincronizar)
    const id = rowPhoto(r, pts); if (!id || photos.has(id)) continue;
    const b = await getPhoto(id).catch(() => null); if (!b) continue;
    const u = URL.createObjectURL(b); urls.push(u); photos.set(id, u);
  }
  const box = document.createElement('div');
  box.id = 'rbPrint';
  const osm = ly?.rbOsm?.date && rows.some(r => r.auto?.s === 'osm' || r.tulip?.arms?.length) ? fdate(ly.rbOsm.date) : null;
  box.innerHTML = `<style>${pageCss(k)}</style>` + printDoc(k, {title, rows, photos, pts, osm,
    date: fdate(new Date()), app: APP_NAME});
  document.body.append(box);
  document.documentElement.classList.add('rbp-on');
  await Promise.all([...box.querySelectorAll('img')].map(i => i.decode?.().catch(() => {}))); // que salgan en el papel
  // al acabar (o, si el navegador no lo dice, al cambiar de pantalla) la página vuelve a imprimirse entera
  addEventListener('afterprint', cleanup, {once: true}); addEventListener('hashchange', cleanup, {once: true});
  print();
  return true;
}
