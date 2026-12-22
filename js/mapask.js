// «Te faltan 4 mapas de tu ruta»: la pregunta corta (una línea y dos botones) que sale una vez por viaje al empezar a
// navegar, si usas mapas guardados y falta alguno de las zonas por las que pasa la ruta (Manu 2026-12-22: antes era un
// aviso con todas las zonas y sus ciudades, que tapaba la pantalla). Las zonas, solo si tocas la línea. Si te quedas sin
// cobertura antes de que haya salido, lo dice, y al volver la conexión ofrece descargarlos.
import {html} from './html.js';
import {t} from './i18n.js';
import {scn} from './model.js';
import {compute} from './calc.js';
import {cachedRoute, legLine, lineInBox} from './geo.js';
import {localJson, localPutJson} from './local.js';
import {quickIndex, savedMaps, routeMapsTodo, downloadMap} from './basemap.js';
import {driving, onDriveStop} from './drive.js';
import {LAYERS_EVENT} from './markui.js';
import {render} from './events.js';
import {$, fmt, shortName, toast} from './util.js';

/** Lo que espera la pregunta sin que la toques (ms); con la lista abierta o descargando, no se va sola. */
const ASK_MS = 20000;
/** Margen en grados de un tramo sin km reales, como parte de su largo en línea recta. */
const DETOUR = 0.2;
const mb = bytes => fmt(bytes / 1e6);
const sumBytes = todo => todo.reduce((s, [, m]) => s + m.bytes, 0);

/**
 * Mapas detallados que faltan en el móvil para la ruta R (compute()): [[código, info]], solo las zonas que pisa (no todo
 * el país: de Algeciras a Tánger no hace falta Canarias). Sin ningún mapa guardado, navegas con conexión: [].
 */
export async function missingMaps(R) {
  if (!(await savedMaps()).length) return [];
  // de un ferri, solo sus puertos; sin km reales calculados, la recta con margen, porque la carretera da rodeos
  const lines = R.legs.flatMap(r => r.l.terrain === 'ferry' ? [[[r.A], 0], [[r.B], 0]]
    : [[legLine(r.l), cachedRoute(r.l)?.geom?.length ? 0 : Math.max(0.3, Math.hypot(r.A.lat - r.B.lat, r.A.lon - r.B.lon) * DETOUR)]]);
  return (await routeMapsTodo(R.crossed, [await quickIndex(), null]))
    .filter(([, , m]) => !m.bbox || lines.some(([l, pad]) => lineInBox(l, m.bbox.map((x, i) => i < 2 ? x - pad : x + pad)))).map(([, c, m]) => [c, m]);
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

/**
 * Zonas a las que ya dijiste que no (o dejaste pasar) en cada viaje, en este móvil: {id del viaje: [códigos]}. Van en
 * localStorage y no en la copia: otro móvil tiene otros mapas. Solo se vuelve a preguntar si la ruta necesita otras.
 */
const ASKED = 'xo.mapas'; // i18n: no (clave)
const asked = id => localJson(ASKED, {})[id] || [];
function setAsked(id, codes) {
  const {[id]: old = [], ...rest} = localJson(ASKED, {});
  localPutJson(ASKED, Object.fromEntries([...Object.entries(rest).slice(-49), [id, [...new Set([...old, ...codes])]]])); // los 50 últimos viajes
}

/** Pregunta si descargar los mapas que faltan para la ruta, si aún no se ha preguntado en este viaje. still: ¿sigue viniendo a cuento? (se mira tras leer lo guardado). */
export async function askMaps(still = () => true) {
  const sc = scn(), open = () => busy || !$('#ask')?.hidden;
  if (!sc || open()) return;
  const todo = await missingMaps(compute(sc)).catch(() => []), old = asked(sc.id);
  if (!still() || open() || scn()?.id !== sc.id || todo.every(([c]) => old.includes(c))) return;
  const off = !navigator.onLine;
  if (off && told.has(sc.id)) return;
  if (off) told.add(sc.id);
  const done = () => { if (!off) setAsked(sc.id, todo.map(([c]) => c)); hide(); }; // contestada: no se repite. Si te vas sin contestar, sí
  const names = html`<details><summary><span>🗺️ ${off ? t('map.ask.off', {n: todo.length}) : t('map.ask', {n: todo.length})}</span></summary>
    <ul>${todo.map(([, m]) => html`<li>${shortName(m.name)} <small>${t('map.own.mb', {mb: mb(m.bytes)})}</small></li>`)}</ul></details>`;
  show(names, off ? [['no', t('rb.ok')]] : [['get', t('map.ask.get', {mb: mb(sumBytes(todo))}), true], ['no', t('app.welcome.later')]]);
  const el = $('#ask');
  el.querySelector('details').ontoggle = () => clearTimeout(timer); // la estás leyendo: se queda
  el.onclick = e => {
    const k = e.target.closest('[data-ask]')?.dataset.ask;
    if (k === 'get') return getMaps(todo);
    if (k) busy ? hide() : done(); // «Ocultar» no es una respuesta: la descarga puede cortarse
  };
  clearTimeout(timer); timer = setTimeout(done, ASK_MS);
}

/** Descarga los mapas uno tras otro contando por dónde va; si falla o se corta, la próxima vez se vuelve a preguntar (y sigue por donde iba). */
async function getMaps(todo) {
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
    toast(t('map.own.fail', {msg: e.message}));
  } finally { busy = false; hide(); }
  // el mapa abierto pasa a leer lo guardado; en otra pantalla no se repinta (borraría lo que se esté escribiendo)
  if (location.hash === '#mapa') { globalThis.dispatchEvent(new Event(LAYERS_EVENT)); render(); }
}

/** Al arrancar la app, con los datos ya leídos: la pregunta se va al salir de Navegar o cambiar de pantalla, y sale también al perder la cobertura. */
export function initMapAsk() {
  const leave = () => { if (!busy) hide(); };
  onDriveStop(leave);
  addEventListener('hashchange', leave);
  addEventListener('offline', () => askMaps(() => !navigator.onLine));
  addEventListener('online', () => { if (told.delete(scn()?.id)) { leave(); askMaps(() => navigator.onLine); } }); // la pregunta normal, si está a la vista, se queda
}
/** Al entrar en Navegar (driveui.js), pasado un momento. */
export const askOnDrive = () => driving() && askMaps(driving);
