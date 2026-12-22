// «Te faltan 4 mapas de tu ruta»: la pregunta corta (una línea y dos botones) que sale una vez por viaje al empezar a
// navegar, si usas mapas guardados y falta alguno de las zonas por las que pasa la ruta (Manu 2026-12-22: antes era un
// aviso con todas las zonas y sus ciudades, que tapaba la pantalla). Las zonas, solo si tocas la línea. Si te quedas sin
// cobertura antes de que haya salido, lo dice, y al volver la conexión ofrece descargarlos.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, save, scn} from './model.js';
import {compute} from './calc.js';
import {legLine, lineInBox} from './geo.js';
import {quickIndex, savedMaps, routeMapsTodo, downloadMap} from './basemap.js';
import {driving, onDriveStop} from './drive.js';
import {LAYERS_EVENT} from './markui.js';
import {render} from './events.js';
import {$, fmt, shortName, toast} from './util.js';

/** Lo que espera la pregunta sin que la toques (ms); con la lista abierta o descargando, no se va sola. */
const ASK_MS = 20000;
const mb = bytes => fmt(bytes / 1e6);
const sumBytes = todo => todo.reduce((s, [, m]) => s + m.bytes, 0);

/**
 * Mapas detallados que faltan en el móvil para la ruta R (compute()): [[código, info]], solo las zonas que pisa (no todo
 * el país: de Algeciras a Tánger no hace falta Canarias). Sin ningún mapa guardado, navegas con conexión: [].
 */
export async function missingMaps(R) {
  if (!(await savedMaps()).length) return [];
  const lines = R.legs.flatMap(r => r.l.terrain === 'ferry' ? [[r.A], [r.B]] : [legLine(r.l)]); // de un ferri, solo sus puertos
  return (await routeMapsTodo(R.crossed, [await quickIndex(), null]))
    .filter(([, , m]) => !m.bbox || lines.some(l => lineInBox(l, m.bbox))).map(([, c, m]) => [c, m]);
}

/** Descarga en marcha, temporizador de la pregunta y viajes a los que ya se dijo que faltan mapas estando sin conexión. */
let busy = false, timer = null;
const told = new Set();

/** Quita la pregunta (la descarga, si la hay, sigue). */
function hide() { clearTimeout(timer); const el = $('#ask'); if (el) el.hidden = true; }
/** Pinta la pregunta: contenido y botones ([acción, texto, principal]). */
function show(body, btns) {
  const el = $('#ask');
  el.innerHTML = String(html`${body}<div class="row">${btns.map(([k, text, pri]) => html`<button type="button" class="${pri ? 'pri' : ''}" data-ask="${k}">${text}</button>`)}</div>`);
  el.hidden = false;
}

/** Zonas ya preguntadas de un viaje: solo se vuelve a preguntar si la ruta pasa a necesitar otras. */
const asked = id => S.settings.mapsAsked?.[id] || [];
function setAsked(id, codes) {
  const old = Object.entries(S.settings.mapsAsked || {}).filter(([k]) => k !== id && S.scenarios.some(s => s.id === k)); // sin los viajes borrados
  S.settings.mapsAsked = Object.fromEntries([...old, [id, codes]]);
  return save();
}

/** Pregunta si descargar los mapas que faltan para la ruta, si aún no se ha preguntado en este viaje. still: ¿sigue viniendo a cuento? (se mira tras leer lo guardado). */
export async function askMaps(still = () => true) {
  const sc = scn(), open = () => busy || !$('#ask')?.hidden;
  if (!sc || open()) return;
  const todo = await missingMaps(compute(sc)).catch(() => []), old = asked(sc.id);
  if (!still() || open() || scn()?.id !== sc.id || todo.every(([c]) => old.includes(c))) return;
  const off = !navigator.onLine;
  if (off && told.has(sc.id)) return;
  if (off) told.add(sc.id); else setAsked(sc.id, [...new Set([...old, ...todo.map(([c]) => c)])]);
  const names = html`<details><summary><span>🗺️ ${off ? t('map.ask.off', {n: todo.length}) : t('map.ask', {n: todo.length})}</span></summary>
    <ul>${todo.map(([, m]) => html`<li>${shortName(m.name)} <small>${t('map.own.mb', {mb: mb(m.bytes)})}</small></li>`)}</ul></details>`;
  show(names, off ? [['no', t('rb.ok')]] : [['get', t('map.ask.get', {mb: mb(sumBytes(todo))}), true], ['no', t('app.welcome.later')]]);
  const el = $('#ask');
  el.querySelector('details').ontoggle = () => clearTimeout(timer); // la estás leyendo: se queda
  el.onclick = e => {
    const k = e.target.closest('[data-ask]')?.dataset.ask;
    if (k === 'get') return getMaps(sc.id, todo);
    if (k) hide();
  };
  clearTimeout(timer); timer = setTimeout(hide, ASK_MS);
}

/** Descarga los mapas uno tras otro contando por dónde va; si falla, la próxima vez se vuelve a preguntar. */
async function getMaps(id, todo) {
  clearTimeout(timer); busy = true;
  const total = sumBytes(todo);
  let done = 0;
  show(html`<p aria-live="off">⬇️ ${t('map.ask.doing')} <span id="askPct">0 %</span></p>`, [['no', t('map.trk.hide')]]);
  try {
    for (const [, m] of todo) {
      await downloadMap(m, p => { const el = $('#askPct'); if (el) el.textContent = `${Math.round((done + p * m.bytes) / total * 100)} %`; });
      done += m.bytes;
    }
    toast(t('map.ask.done', {n: todo.length}));
  } catch (e) {
    setAsked(id, asked(id).filter(c => !todo.some(([x]) => x === c)));
    toast(t('map.own.fail', {msg: e.message}));
  } finally { busy = false; hide(); }
  // el mapa abierto pasa a leer lo guardado; en otra pantalla no se repinta (borraría lo que se esté escribiendo)
  if (location.hash === '#mapa') { globalThis.dispatchEvent(new Event(LAYERS_EVENT)); render(); }
}

/** Al arrancar la app: la pregunta se va al salir de Navegar o cambiar de pantalla, y sale también al perder la cobertura. */
export function initMapAsk() {
  const leave = () => { if (!busy) hide(); };
  onDriveStop(leave);
  addEventListener('hashchange', leave);
  addEventListener('offline', () => askMaps(() => !navigator.onLine));
  addEventListener('online', () => { leave(); if (told.delete(scn()?.id)) askMaps(() => navigator.onLine); });
}
/** Al entrar en Navegar (driveui.js), pasado un momento. */
export const askOnDrive = () => driving() && askMaps(driving);
