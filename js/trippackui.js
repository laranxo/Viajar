// «📦 Paquete del viaje» en Mapa › GPX y KML (la lógica, en js/trippack.js): guardar el escenario activo con las pistas
// que se ven en un archivo para repetirlo o pasarlo, y abrir uno como escenario nuevo (no toca los que hay).
import {html} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, place, ensurePlace, newScenario, nextStart, useRoute} from './model.js';
import {allowAdd} from './apoyoui.js';
import {on, commit} from './events.js';
import {toast, download, slug, APP_NAME} from './util.js';
import {packTrip, readTrip, keepStops} from './trippack.js';
import {prepare} from './follow.js';
import {newLayer} from './markui.js';
import {loadWorld} from './mapsvg.js';
import {offlineCountry} from './stopsui.js';

/** Opciones del paquete para un menú «⋯»: guardar el del escenario activo y abrir uno (con el campo packInput fuera del menú). */
export const packItems = () => [html`<button class="sm" data-act="tripPack">💾 ${t('pack.save')}</button>`, html`<label class="btn sm" for="packIn">📂 ${t('pack.open')}</label>`];
/** Campo de archivo oculto de «📂 Abrir paquete». */
export const packInput = html`<input type="file" id="packIn" data-ch="packImport" accept=".json,application/json" hidden>`;

on('click', 'tripPack', () => {
  const sc = scn(), o = packTrip(sc, place, S.layers.filter(l => !l.hide), APP_NAME);
  download(`${slug(sc.name).slice(0, 60) || 'viaje'}.xeito-viaje.json`, JSON.stringify(o), 'application/json'); // i18n: no (nombre de archivo)
  toast(t('pack.saved', {stops: o.stops.length, layers: o.layers.length}));
});

on('change', 'packImport', async el => {
  const f = el.files[0]; if (!f) return;
  const p = readTrip(await f.text(), prepare); el.value = '';
  if (!p) return toast(t('pack.bad'));
  if (!allowAdd('escenarios', S.scenarios.length)) return;
  // cada parada con un país de la app: el suyo o, si no lo es (un archivo raro), el del mapa del mundo; sin ninguno, fuera
  if (p.stops.some(x => !DB.countries[x.country])) await loadWorld();
  const cc = p.stops.map(x => DB.countries[x.country] ? x.country : offlineCountry(x.lat, x.lon) || '');
  const lost = p.stops.filter((x, i) => !DB.countries[cc[i]]);
  const {stops, legs} = keepStops(p.stops.map((x, i) => ({...x, country: cc[i]})), p.legs, x => !!DB.countries[x.country]);
  if (!stops.length) return toast(t('pack.bad'));
  const ids = stops.map(x => ensurePlace({...x, name: x.name || t('u.unnamed')}).id); // un lugar que ya tienes a menos de 1 km se reutiliza
  const sc = newScenario(null);
  Object.assign(sc, {name: p.name || sc.name, start: nextStart(), days: p.days,
    ...DB.routes.some(r => r.id === p.base) ? {base: p.base} : {}, ...p.engine ? {engine: p.engine} : {}, ...p.avoid ? {avoid: p.avoid} : {},
    legs: ids.slice(1).map((b, i) => ({a: ids[i], b, km: null, toll: null, ferryEur: null, ...legs[i]})), origin: ids.length === 1 ? ids[0] : null});
  S.scenarios.push(sc); useRoute(sc.id);
  for (const ly of p.layers) S.layers.push(newLayer(ly.name, ly));
  toast([t('pack.done', {name: sc.name, stops: ids.length, layers: p.layers.length}),
    lost.length ? t('pack.lost', {list: lost.map(x => x.name || `${x.lat}, ${x.lon}`).join(', ')}) : ''].filter(Boolean).join(' ')); // i18n: no (separador)
  return commit();
});
