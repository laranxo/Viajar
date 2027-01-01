// Mapa › «Pistas de esquí»: elegir qué se ve (alpino, remontes, fondo, travesía), guardar estaciones una a una (js/pistes.js)
// y dibujarlas en su capa. La lista se rellena tras pintar la pantalla.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S, scn, save} from './model.js';
import {cname} from './countries.js';
import {compute} from './calc.js';
import {zoneRow} from './components.js';
import {on, render, commit} from './events.js';
import {$, esc, fmt, fdate, toast, sure} from './util.js';
import {SKI_LAYER, LAYERS, DEFAULT_LAYERS, layerName} from './mapdefs.js';
import {KINDS, DEFAULT_KINDS, PISTE_COLORS, stationIndex, nearStations, findStations, savedStations, saveStation, dropStation} from './pistes.js';

const ICON = {alpine: '⛷', lift: '🚡', nordic: '🎿', tour: '🥾'};
/** Lo que se dibuja de cada tipo: la alpina, del color de su señal. */
const STYLE = {alpine: {weight: 4}, lift: {color: '#37474f', weight: 2.5, dashArray: '8 4'}, nordic: {color: '#00838f', weight: 3, dashArray: '10 5'}, tour: {color: '#7b1fa2', weight: 3, dashArray: '2 6'}};
/** Tipos que se ven. */
export const skiKinds = () => Array.isArray(S.settings.skiKinds) ? KINDS.filter(k => S.settings.skiKinds.includes(k)) : DEFAULT_KINDS;

const kb = bytes => fmt(Math.max(1, Math.round(bytes / 1000)));
/** Bloque de la pantalla; la lista la pone fillPistes. */
export const pistesBlock = () => html`<h2>${t('ski.title')} ${hq('mapa.esqui')}</h2>
  <div class="card"><div class="chips" role="group" aria-label="${t('ski.show')}">${KINDS.map(k => html`<button class="chip" data-act="skiKind" data-k="${k}" aria-pressed="${String(skiKinds().includes(k))}">${ICON[k]} ${t(`ski.kind.${k}`)}</button>`)}</div>
  <p class="small">${['g', 'b', 'r', 'k', 'o'].map(c => html`<span class="lg" style="background:${PISTE_COLORS[c]}"></span>${t(`ski.color.${c}`)} `)}</p>
  <label for="skiFind">${t('ski.find')}</label><input id="skiFind" type="search" autocomplete="off" data-in="skiFind" value="${query}">
  <div id="skilist" aria-live="polite"><p class="muted">${t('ski.loading')}</p></div>
  <p class="small muted">${t('ski.src')}</p></div>`;

let index = null, asking = null, query = '', busy = '', near = null;
/** La lista publicada, o null si no se puede pedir; una vez por sesión, y otra si falló. */
const published = async () => {
  if (index || !navigator.onLine) return index;
  asking ||= stationIndex().then(x => { index = x; }, () => {}).finally(() => { asking = null; });
  await asking;
  return index;
};
/** Filas: las de la búsqueda o, sin buscar, las guardadas y las cercanas a las paradas de la ruta. */
export async function fillPistes() {
  if (!$('#skilist')) return;
  const [I, saved] = await Promise.all([published(), savedStations()]), box = $('#skilist');
  if (!box) return; // cambió de pantalla mientras llegaba la lista
  const list = I?.list || [], mine = Object.values(saved), found = query.trim();
  if (!found || !near) { const stops = compute(scn()).legs.flatMap(r => [r.A, r.B]); near = stops.length ? nearStations(list, stops) : []; } // al buscar, las mismas en cada tecla
  const rows = found ? findStations(I ? list : mine, query) : [...mine, ...near.filter(s => !saved[s.id])];
  const row = s => { const old = saved[s.id], x = old || s, newer = old && I && I.date > old.date && list.some(y => y.id === s.id), off = busy ? 'disabled' : '';
    const size = t('ski.kb', {kb: kb(s.bytes)});
    return zoneRow({name: s.name, route: near.some(n => n.id === s.id), info: [found ? s.also : '', s.c ? cname(s.c) : '', old ? t('ski.saved', {kb: kb(old.bytes), date: fdate(old.date)}) : size, x.kinds.map(k => ICON[k]).join(' ')].filter(Boolean).join(' · '),
      btns: html`${!old || newer ? html`<button class="sm pri" data-act="skiGet" data-k="${s.id}" ${off}>${busy === s.id ? t('ski.getting') : old ? t('ski.update') : t('map.zone.save')}</button>` : ''}${
        old ? html`<button class="sm" data-act="skiSee" data-kinds="${x.kinds.join()}" data-lat="${x.lat}" data-lon="${x.lon}">👁 ${t('ski.see')}</button><button class="sm danger" data-act="skiDel" data-k="${s.id}" ${off}>${t('map.own.remove')}</button>` : ''}`}); };
  box.innerHTML = String(html`${I ? '' : html`<p class="muted">${navigator.onLine ? t('ski.fail') : t('ski.none')}</p>`}
    ${rows.length ? html`<ul class="stops dl">${rows.map(row)}</ul>` : I ? html`<p class="muted">${found ? t('ski.noFound') : t('ski.noNear')}</p>` : ''}`);
}

/** Dibuja las estaciones (loadStations) en la capa group, con lo elegido; remontes encima. */
export function drawPistes(L, group, stations) {
  const shown = skiKinds();
  let credit = {attribution: 'OpenSkiMap.org, © OpenStreetMap (ODbL), Skimap.org'}; // i18n: no (atribución); basta con que la lleve la primera línea
  for (const kind of ['tour', 'nordic', 'alpine', 'lift'].filter(k => shown.includes(k))) for (const s of stations) for (const x of s.items) {
    if (x.kind !== kind) continue;
    const st = {...STYLE[kind], ...kind === 'alpine' ? {color: PISTE_COLORS[x.color]} : {}, ...credit};
    credit = {};
    const what = kind === 'lift' ? (x.lift ? t(`ski.lift.${x.lift}`) : t('ski.kind.lift')) : `${t(`ski.kind.${kind}`)} · ${x.color ? t(`ski.color.${x.color}`) : t('ski.color.none')}`;
    // una pista pintada como zona en OpenStreetMap: su borde, con el interior suave
    group.addLayer((x.area ? L.polygon(x.line, {...st, weight: 2, fillOpacity: .2}) : L.polyline(x.line, st))
      .bindPopup(`<b>${esc(x.name || t('ski.noName'))}</b><br>${esc(what)}<br><span class="small muted">${esc(s.name)} · ${esc(t('ski.open'))}</span>`));
  }
}

/**
 * Que se vea una estación con esos tipos: enciende la capa, si estaba apagada, y lo suyo, si no hay nada elegido de lo que
 * tiene (una estación solo de travesía). Devuelve true si ha cambiado algo; falta guardar.
 */
export function showStation(kinds) {
  const now = S.settings.mapLayers || DEFAULT_LAYERS, off = !now.includes(SKI_LAYER) && (S.settings.mapLayersAll || []).includes(SKI_LAYER), picked = skiKinds();
  if (off) S.settings.mapLayers = LAYERS.filter(n => n === SKI_LAYER || now.includes(n));
  const none = !kinds.some(k => picked.includes(k));
  if (none) S.settings.skiKinds = KINDS.filter(k => kinds.includes(k) || picked.includes(k));
  return off || none;
}
on('input', 'skiFind', el => { query = el.value; return fillPistes(); });
on('click', 'skiKind', el => {
  const k = el.dataset.k, now = skiKinds();
  S.settings.skiKinds = KINDS.filter(x => x === k ? !now.includes(x) : now.includes(x));
  return commit();
});
on('click', 'skiGet', async el => {
  const s = index?.list.find(x => x.id === el.dataset.k);
  if (busy || !s) return;
  busy = s.id;
  await fillPistes();
  try {
    await saveStation(s);
    if (showStation(s.kinds)) await save();
    toast(t('ski.done', {name: s.name, layer: layerName(SKI_LAYER)}));
  } catch (e) { toast(navigator.onLine ? t('map.own.fail', {msg: e.message}) : t('map.zone.fail')); }
  busy = '';
  if (location.hash === '#mapa') render(); // en otra pantalla borraría lo que estés escribiendo
});
on('click', 'skiDel', async el => {
  const id = el.dataset.k, s = (await savedStations())[id];
  if (!s || !sure(s.name)) return;
  await dropStation(id);
  render();
});
