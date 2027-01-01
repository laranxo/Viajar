// Guardar y compartir (Ajustes, sin pestaña; Manu 2027-01-01): «¿Qué quieres hacer?» en vez de buscar el botón en cada pantalla.
// Son los mismos botones de Ajustes, Diario, Mapa y el Cuaderno, que siguen allí; «Abrir un archivo» reconoce cuál es
// (js/openfile.js) y dice qué va a cambiar antes de hacerlo.
import {html} from '../html.js';
import {t} from '../i18n.js';
import {titled} from '../helpitems.js';
import {S, journal, jName} from '../model.js';
import {moreMenu, withMenu} from '../components.js';
import {on, handler, render} from '../events.js';
import {fdate, toast} from '../util.js';
import {lastBackupLine} from '../backup.js';
import {inspect} from '../openfile.js';
import {prepare} from '../follow.js';
import {goTo} from '../nav.js';
import {hiddenBlocks, toggleBlock} from '../menu.js';
// los manejadores de los botones y de cada tipo de archivo son los de su pantalla
import {profileNote} from '../datosui.js';
import '../mapsui.js';
import '../trippackui.js';
import '../rbeditui.js';
import '../sitesui.js';
import './panel.js';
import './gastos.js';
import './diario.js';

/** El archivo elegido, mientras se decide: {f, kind, …} (js/openfile.js), o null. */
let found = null, looking = 0, busy = false; // busy: abriéndolo; hasta que acabe no se puede tocar nada

/** Con varios perfiles, la copia lleva solo el de ahora: se dice donde se guarda y donde se cambia de móvil. */
const oneProfile = () => profileNote(v => t('gs.prof', v));

/** Una opción: su botón y, debajo, para qué sirve. */
const way = (btn, why) => html`<div class="way">${btn}<small>${why}</small></div>`;

/** Qué hace cada tipo de archivo: [manejador de su pantalla, pantalla a la que lleva, bloque, texto del botón]. */
const OPENS = {
  copia: [['backupRestore', 'panel', '', 'gs.do.copia']],
  sync: [['syncRecv', 'panel', '', 'gs.do.sync']],
  diario: [['jMerge', 'diario', '', 'gs.do.diario']],
  viaje: [['packImport', 'ruta', '', 'gs.do.viaje']],
  roadbook: [['rbOpen', 'mapa', '', 'gs.do.mapa']],
  gpx: [['gpxImport', 'mapa', '', 'gs.do.mapa'], ['jTraceImport', 'diario', '', 'gs.do.traza']],
  sitios: [['ioImport', 'mapa', '', 'gs.do.sitios']],
  gastos: [['impFile', 'gastos', 'impBox', 'gs.do.gastos']]
}; // i18n: claves gs.do.*

/** Lo que va a cambiar si se abre, con lo que trae el archivo. */
function changes(x) {
  const v = {...x, name: x.name || t('u.unnamed'), date: x.date ? fdate(x.date) : '?', now: S.expenses.length, j: jName(journal())};
  return html`${t(`gs.w.${x.kind}`, v)}${x.kind === 'gpx' && x.track ? html`<br>${t('gs.w.traza', v)}` : ''}`; // i18n: claves gs.w.*
}

/** El archivo elegido: qué es, qué cambia y sus botones; si no se puede abrir, por qué. */
function foundCard() {
  const {f, kind, why, track} = found, opens = OPENS[kind];
  if (!opens || why) return html`<div class="warn" id="openFound" role="status"><b>${f.name}</b><br>${why || t(`gs.no.${kind}`)}
    <div class="btns"><button class="sm" data-act="openCancel">${t('u.close')}</button></div></div>`; // i18n: claves gs.no.*
  return html`<div class="card" id="openFound" role="status"><p><b>${t(`gs.k.${kind}`)}</b><br><span class="small muted">${f.name}</span></p>
    <p>${changes(found)}</p>
    <div class="btns">${opens.filter((_, i) => !i || track).map(([, , , label], i) =>
      html`<button class="${i ? '' : 'pri'}" data-act="openGo" data-i="${i}" ${busy ? 'disabled' : ''}>${t(label)}</button>`)}
      <button data-act="openCancel" ${busy ? 'disabled' : ''}>${t('u.cancel')}</button></div></div>`; // i18n: claves gs.k.*
}

/** Pinta Guardar y compartir: cuatro cosas que se pueden querer hacer, plegadas. */
export function view() {
  return html`<h1>${t('nav.tab.guardar')}</h1><p class="muted">${t('gs.ask')}</p>
  ${titled('guardar.copia', S.live.backup?.date ? fdate(S.live.backup.date, 'dm') : t('gs.never'))}
  <div class="card"><p class="small">${lastBackupLine()}</p>
    <div class="btns">${withMenu(html`<button class="pri" data-act="backupDownload">💾 ${t('set.bkDown')}</button>${navigator.canShare ? html`<button data-act="bkShare">📤 ${t('bk.share')}</button>` : ''}`,
      moreMenu([html`<button class="sm" data-act="exportAll">💾 ${t('all.btn')}</button>`, html`<button class="sm" data-act="backupCopy">📋 ${t('set.bkCopy')}</button>`]))}</div>
    <p class="small muted">${t('gs.copy.note')}</p>${oneProfile()}</div>
  ${titled('guardar.movil')}
  <div class="card">
    ${way(html`<button class="pri" data-act="backupPhotos">💾 ${t('set.bkPhotos')}</button>`, t('gs.move.all'))}${oneProfile()}
    ${way(html`<button data-act="syncSend">📤 ${t('sync.send')}</button>`, t('gs.move.sync'))}
    ${way(html`<button data-act="jShare">📤 ${t('j.send')}</button>`, t('gs.move.log', {j: jName(journal())}))}</div>
  ${titled('guardar.enviar')}
  <div class="card">
    ${way(html`<button class="pri" data-act="sharePlan">📤 ${t('share.btn')}</button>`, t('gs.send.plan'))}
    ${way(html`<button data-act="tripPack">💾 ${t('pack.save')}</button>`, t('gs.send.pack'))}
    ${way(html`<a class="btn" href="#cuaderno">📖 ${t('nav.tab.cuaderno')}</a>`, t('gs.send.pdf'))}
    ${way(withMenu(html`<button data-act="tripExport" data-k="gpx">💾 ${t('map.gpx.scenario')}</button>`,
      moreMenu([html`<button class="sm" data-act="tripExport" data-k="kml">💾 ${t('map.kml.scenario')}</button>`])), t('gs.send.gpx'))}</div>
  ${titled('guardar.abrir')}
  <div><div class="btns"><label class="btn pri" for="openIn">📂 ${t('gs.open.pick')}</label><input type="file" id="openIn" data-ch="openFile" ${busy ? 'disabled' : ''} hidden></div>
    <p class="small muted">${t('gs.open.note')}</p>
    ${found ? foundCard() : ''}</div>`;
}

/** Al salir de la pantalla se olvida el archivo elegido. */
export function leave() { found = null; looking++; }

on('change', 'openFile', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = '';
  const mine = ++looking;
  toast(t('gs.open.looking'));
  const x = await inspect(f, S, prepare).catch(() => ({kind: 'roto'})); // no se pudo leer
  if (mine !== looking) return; // eligió otro o se fue
  found = {...x, f};
  render();
  document.getElementById('openFound')?.scrollIntoView({block: 'nearest'});
});
on('click', 'openCancel', () => { found = null; render(); });
on('click', 'openGo', async el => {
  const x = found, [name, tab, id] = OPENS[x?.kind]?.[+el.dataset.i] || [];
  if (!name || busy) return;
  busy = true; render();
  let ok;
  try { ok = await handler('change', name)({files: [x.f], value: '', dataset: {}}); } finally { busy = false; }
  if (found !== x) return; // se fue a otra pantalla mientras tanto
  // undefined: no quiso sustituir o el archivo no vale, y sigue ahí; false: ya está en la app pero no cupo en el móvil, y otra vez lo repetiría
  if (ok !== undefined) found = null;
  if (!ok) return render();
  if (id === 'impBox' && hiddenBlocks().has('gastos.importar')) await toggleBlock('gastos.importar', true);
  if (id) goTo(tab, id); else location.hash = tab;
});
