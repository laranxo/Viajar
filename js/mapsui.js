// Mapa › «Mapas y pistas»: mapas sin conexión (detallado con su relieve y zonas ligeras) para descargar o quitar,
// exportar la ruta en GPX o KML e importar pistas, con sus botones (ver, seguir, dar la vuelta, a paradas, quitar).
// La pantalla (views/mapa.js) los pinta debajo del mapa y en la pestaña de la hoja; las listas se rellenan tras pintar.
import {fitLine} from './fitui.js';
import {packItems, packInput} from './trippackui.js';
import {html, tmd} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {S, scn} from './model.js';
import {cname} from './countries.js';
import {compute} from './calc.js';
import {parseGeo, flipLines} from './gpx.js';
import {rbGpx} from './rbeditui.js';
import {linesKm, markMedia} from './rec.js';
import {newLayer} from './markui.js';
import {dropPhotos} from './profiles.js';
import {tripFile} from './tripexport.js';
import {actionBar, foldGroups, abc, moreMenu, dangerItem} from './components.js';
import {on, commit, render} from './events.js';
import {layerStops} from './stopsui.js';
import {mapIndex, mapIndexes, isoDay, sumBytes, mapsState, downloadMap, removeMap, routeMapsTodo} from './basemap.js';
import {zoneIndex, savedZones, saveZone, removeZone, routeZones} from './offline.js';
import {$, fmt, fdate, list, toast, download, shortName, slug, sure, today, isDay} from './util.js';
import {OWN_BASE, RELIEF_LAYER, baseName, layerName, COLORS} from './mapdefs.js';
import {act} from './stats.js';
import {okBig} from './metered.js';
import {routeZoneTest} from './routezones.js';
import {askOuting, outingAsk, outingTag} from './outingsui.js';

/** Mapas sin conexión (detallado y ligero) y pistas (GPX y KML): en la página, debajo del mapa, y en la pestaña «Mapas y pistas». */
export const mapsBlocks = () => html`<h2>${t('map.own')} ${hq('mapa.propio')}</h2>
  <div class="card">
    <div class="small">${tmd('map.own.note', {layer: baseName(OWN_BASE), relief: layerName(RELIEF_LAYER)})}</div>
    ${actionBar('', html`<button class="pri" data-act="mapsRoute" hidden></button>`)}
    <div id="ownmaps"><p class="muted">${t('map.own.loading')}</p></div>
  </div>
  <h2>${t('map.zones')} ${hq('mapa.zonas')}</h2>
  <div class="card">
    <p class="small">${t('map.zones.note', {layer: layerName('zones')})}</p>
    ${actionBar('', html`<button class="pri" data-act="zonesRoute">${t('map.zones.route')}</button>`)}
    <ul class="stops dl" id="zones"><li class="muted">${t('map.zones.loading')}</li></ul>
    <div class="small muted note">${tmd('map.zones.osmand')}</div>
  </div>
  <h2>${t('map.gpx')} ${hq('mapa.gpx')}</h2>
  <div class="card">
    <div class="row"><label class="btn" for="gpxIn">📂 ${t('map.gpx.import')}</label><input type="file" id="gpxIn" data-ch="gpxImport" accept=".gpx,.kml,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden>
      <button data-act="tripExport" data-k="gpx">💾 ${t('map.gpx.scenario')}</button>
      ${moreMenu([html`<button class="sm" data-act="tripExport" data-k="kml">💾 ${t('map.kml.scenario')}</button>`, ...packItems()])}${packInput}</div>
    <div class="small muted note">${tmd('map.gpx.note')}</div>
    ${S.layers.length ? html`<h3>${t('map.imported')}</h3>${outingAsk()}<ul class="stops dl tracks">${S.layers.map(trackRow)}</ul>` : ''}
  </div>`;

/** Una pista importada: su color, nombre y tamaño, y 👁 verla o no, ⇄ darle la vuelta, ✔ comprobada por mí, → Paradas y ✕ quitarla. */
const trackRow = (l, i) => html`<li class="trk${l.hide ? ' off' : ''}"><span class="lg" style="background:${l.color || COLORS.user}"></span>
  <b>${l.name}</b> <span class="small muted">${l.recOn ? '⏺ ' + t('rec.on') + ' · ' : ''}${l.lines.length ? fmt(linesKm(l.lines), 1) + ' km · ' : ''}
    ${t('map.imported.size', {pts: l.pts.length, lines: l.lines.length})}${l.rte?.length ? ' · ' + t('map.trk.rte', {n: l.rte.length}) : ''}${l.hide ? ' · ' + t('map.trk.hidden') : ''}${
  isDay(l.checked) ? ' · ✔ ' + t('map.trk.checkedOn', {date: fdate(l.checked)}) : ''}</span>
  ${outingTag(l, i)}${fitLine(l, i)}
  <span class="btns"><button class="sm" data-act="layerFollow" data-i="${i}" aria-pressed="${!!l.follow}" ${l.lines.length && !l.recOn ? '' : 'disabled'}>🧭 ${l.follow ? t('map.trk.following') : t('map.trk.follow')}</button>
  <button class="sm" data-act="layerHide" data-i="${i}" aria-pressed="${!l.hide}">${l.hide ? '🚫 ' + t('map.trk.show') : '👁 ' + t('map.trk.hide')}</button>
  ${moreMenu([html`<button class="sm" data-act="layerCheck" data-i="${i}" aria-pressed="${String(isDay(l.checked))}" ${l.recOn ? 'disabled' : ''}>✔ ${t('map.trk.check')}</button>`,
    html`<button class="sm" data-act="layerFlip" data-i="${i}" ${l.recOn ? 'disabled' : ''}>⇄ ${t('map.trk.flipLong')}</button>`,
    html`<button class="sm" data-act="layerStops" data-i="${i}">${t('map.gpx.toStops')}</button>`,
    html`<button class="sm" data-act="layerGpx" data-i="${i}">💾 ${t('map.trk.gpx')}</button>`,
    dangerItem('layerDel', t('map.layerDel'), `data-i="${i}"`)], {label: t('map.trk.more', {name: l.name})})}</span></li>`;

/** Botón para descargar o quitar el mapa (set 'maps') o el relieve ('relief') de una zona. */
const setButton = (set, c, on, label) => html`<button class="sm ${on ? 'danger' : 'pri'}" data-act="${on ? 'mapDel' : 'mapGet'}" data-set="${set}" data-c="${c}">${label}</button>`;

/** Fila de una zona (mapa detallado o ligero): nombre y tamaño a la izquierda, botones apilados a la derecha y, si hay, lo que abarca debajo, a todo el ancho. */
const zoneRow = ({name, route, info, btns, where}) => html`<li class="mz"><b>${name}${route ? html` <span class="st">${t('map.inRoute')}</span>` : ''}</b>
    <span class="small muted">${info}</span><span class="btns">${btns}</span>${where ? html`<span class="small muted mzw">${where}</span>` : ''}</li>`;

/** «Actualizar (N MB)»: el archivo publicado cambió desde que lo descargaste (B-16). */
const updButton = (set, c, info) => html`<button class="sm pri" data-act="mapGet" data-set="${set}" data-c="${c}">${set === 'relief' ? t('map.relief.update', {mb: fmt(info.bytes / 1e6, 1)}) : t('map.own.update', {mb: fmt(info.bytes / 1e6)})}</button>`;
const SETS = ['maps', 'relief'];
/** Estado en el móvil del mapa detallado y del relieve frente a sus índices: {maps, relief} (basemap.mapsState). */
const bothStates = async indexes => { const [maps, relief] = await Promise.all(SETS.map((s, i) => mapsState(indexes[i], s))); return {maps, relief}; };
/** Mapas y relieve guardados (o a medias) que ya no están en el índice publicado: [[set, código]]. */
const orphanList = st => SETS.flatMap(s => st[s].orphans.map(c => [s, c]));
/** Fila de una zona del mapa detallado, con su relieve. off: es de un país de tu ruta, pero no pasas por ella. */
function mapRow(c, m, rel, {maps, relief}, off) {
  const got = maps.saved.includes(c), part = maps.partial.includes(c), shaded = relief.saved.includes(c);
  return zoneRow({name: shortName(m.name), where: m.name.match(/\((.*)\)/)?.[1],
    info: html`${t('map.own.size', {mb: fmt(m.bytes / 1e6), z: m.maxzoom})}${off ? ' · ' + t('map.offRoute') : ''}<span id="mp_${c}"></span>`,
    btns: html`${maps.stale.includes(c) ? updButton('maps', c, m) : ''}${relief.stale.includes(c) ? updButton('relief', c, rel.countries[c]) : ''}${setButton('maps', c, got, got ? t('map.own.remove') : part ? t('map.own.resume') : t('map.own.get'))}${part ? html`<button class="sm" data-act="mapDel" data-set="maps" data-c="${c}">${t('map.own.discard')}</button>` : ''}${rel?.countries[c] ? setButton('relief', c, shaded,
      shaded ? t('map.relief.remove') : t('map.relief.get', {mb: fmt(rel.countries[c].bytes / 1e6, 1)})) : ''}`});
}

/** Lo que falta por descargar de tu ruta en el mapa detallado (mapa y relieve de cada zona). */
const routeMaps = async (indexes, R = compute(scn())) => { const on = routeZoneTest(R); return (await routeMapsTodo(R.crossed, indexes)).filter(([, , info]) => on(info)); };

/** Lista de mapas propios agrupada por país (plegable), con su relieve, y su estado (se rellena tras dibujar). */
export async function fillMaps() {
  const box = $('#ownmaps');
  if (!box) return;
  const indexes = await mapIndexes(), [idx, rel] = indexes;
  if (!idx) { box.innerHTML = String(html`<p class="muted">${navigator.onLine ? t('map.own.none') : t('map.own.noneOffline')}</p>`); return; }
  const R = compute(scn()), visited = R.crossed, on = routeZoneTest(R), [st, todo] = await Promise.all([bothStates(indexes), routeMaps(indexes, R)]), mine = st.maps.saved;
  // guardados que ya no se publican (p. ej. un país que ahora va en zonas): se avisa y se borran solo si lo pides (B-16)
  const orphans = orphanList(st).map(([, c]) => c);
  const mb = zs => fmt(sumBytes(zs.map(([, m]) => m)) / 1e6);
  box.innerHTML = String(html`${foldGroups('mapa.propio', Object.entries(idx.countries).sort((a, b) => abc(a[1].name, b[1].name)), ([c, m]) => m.country || c, {
    open: k => visited.includes(k), // sin tocar, abiertos los de tu ruta
    info: (k, zs) => { const got = zs.filter(([c]) => mine.includes(c)).length;
      return html`${visited.includes(k) ? html`<span class="st">${t('map.inRoute')}</span> ` : ''}<span class="small muted">${[zs.length > 1 ? t('map.own.zones', {n: zs.length}) : '', t('map.own.mb', {mb: mb(zs)}), got ? t('map.own.got', {n: got}) : ''].filter(Boolean).join(' · ')}</span>`; },
    body: (zs, k) => html`<ul class="stops dl">${zs.map(([c, m]) => mapRow(c, m, rel, st, visited.includes(k) && !on(m)))}</ul>`})}
    ${orphans.length ? html`<div class="warn small">${t('map.own.orphans', {n: orphans.length, list: [...new Set(orphans)].join(', ')})} <button class="sm" data-act="mapsOrphans">${t('map.own.orphansDel')}</button></div>` : ''}
    <p class="small muted">${t('map.own.copy', {date: fdate(isoDay(idx.build))})} · ${idx.source} · ${idx.license}</p>
    ${rel ? html`<p class="small muted">${t('map.relief.copy', {date: fdate(rel.generated)})} · ${rel.license}</p>` : ''}`);
  const btn = $('[data-act=mapsRoute]');
  if (btn) { btn.hidden = false; btn.disabled = !todo.length; btn.textContent = todo.length ? t('map.own.route', {mb: fmt(sumBytes(todo.map(([, , m]) => m)) / 1e6)}) : t('map.own.routeDone'); }
}

/** Sección de zonas sin conexión (se rellena tras dibujar). */
export async function fillZones() {
  const box = $('#zones');
  if (!box) return;
  const index = await zoneIndex(), R = compute(scn()), mine = routeZones(index, R.crossed).map(z => z.zone);
  box.innerHTML = String(html`${index.map(z => ({z, name: cname(z.zone)})).sort((a, b) => abc(a.name, b.name)).map(({z, name}) => { const on = savedZones().includes(z.zone);
    return zoneRow({name, route: mine.includes(z.zone), info: t('map.zone.size', {kb: fmt(z.bytes / 1024), roads: z.roads, towns: z.towns}), where: z.license,
      btns: html`<button class="sm ${on ? '' : 'pri'}" data-act="${on ? 'zoneDel' : 'zoneSave'}" data-z="${z.zone}">${on ? t('map.zone.remove') : t('map.zone.save')}</button>`}); })}`);
}

on('click', 'tripExport', async el => { const f = await tripFile(scn(), el.dataset.k); download(f.name, f.text, f.mime); });
on('change', 'gpxImport', async el => {
  const f = el.files[0]; if (!f) return;
  const {pts, lines, times, rte} = parseGeo(await f.text());
  if (!pts.length && !lines.length) return toast(t('map.gpx.empty'));
  const ly = newLayer(f.name, {pts, lines, ...(times ? {times} : {}), ...(rte ? {rte} : {})}); S.layers.push(ly); askOuting(ly); act('gpx-importado');
  toast(t('map.gpx.done', {pts: pts.length, lines: lines.length}));
  return commit();
});
on('click', 'layerDel', async el => { if (!S.layers[+el.dataset.i] || !sure(S.layers[+el.dataset.i].name)) return;
  const [ly] = S.layers.splice(+el.dataset.i, 1); await dropPhotos(markMedia([ly])); return commit(); });
on('click', 'layerGpx', el => { const ly = S.layers[+el.dataset.i]; if (!ly) return;
  download(`${slug(ly.name) || 'pista'}.gpx`, rbGpx(ly), 'application/gpx+xml'); });
on('click', 'layerHide', el => { const ly = S.layers[+el.dataset.i]; if (!ly) return; ly.hide = !ly.hide; return commit(); });
// «comprobada por mí»: la recorriste y sabes cómo está (hoy); otra vez, se quita
on('click', 'layerCheck', el => {
  const ly = S.layers[+el.dataset.i]; if (!ly || ly.recOn) return;
  if (isDay(ly.checked)) delete ly.checked; else { ly.checked = today(); toast(t('map.trk.checked')); }
  return commit();
});
// grabando no se le da la vuelta: lo siguiente se uniría al principio
on('click', 'layerFlip', el => { const ly = S.layers[+el.dataset.i]; if (!ly || ly.recOn) return; ly.lines = flipLines(ly.lines); ly.pts = [...ly.pts].reverse(); if (ly.rte) ly.rte = [...ly.rte].reverse(); toast(t('map.trk.flipped')); return commit(); });
on('click', 'layerFollow', el => { // una sola a la vez: la que sigues en Navegar (y se ve, aunque estuviera oculta)
  const ly = S.layers[+el.dataset.i]; if (!ly || ly.recOn) return;
  const go = !ly.follow; S.layers.forEach(l => { delete l.follow; }); if (go) { ly.follow = true; ly.hide = false; toast(t('map.trk.followOn')); }
  return commit();
});
on('click', 'layerStops', el => { const ly = S.layers[+el.dataset.i]; return ly && layerStops(ly); });

const zoneByCode = async c => (await zoneIndex()).find(z => z.zone === c);
on('click', 'zoneSave', async el => { const z = await zoneByCode(el.dataset.z); try { await saveZone(z); toast(t('map.zone.saved', {name: z.name})); } catch { toast(t('map.zone.fail')); } render(); });
on('click', 'zoneDel', async el => { if (!sure()) return; await removeZone(await zoneByCode(el.dataset.z)); render(); });
on('click', 'zonesRoute', async () => {
  const zs = routeZones(await zoneIndex(), compute(scn()).crossed).filter(z => !savedZones().includes(z.zone));
  try { for (const z of zs) await saveZone(z); toast(zs.length ? t('map.zone.savedAll', {list: list(zs.map(z => z.name))}) : t('map.zone.already')); } catch { toast(t('map.zone.fail')); }
  render();
});

/* ---------- Mapa propio y relieve ---------- */
on('click', 'mapsRoute', async el => {
  const todo = await routeMaps();
  if (!okBig(sumBytes(todo.map(([, , info]) => info)))) return;
  el.disabled = true;
  try {
    for (const [set, c, info] of todo) {
      const out = $('#mp_' + c);
      await downloadMap(info, p => { if (out) out.textContent = ` · ${set === 'relief' ? '⛰ ' : ''}${Math.round(p * 100)} %`; }, set);
    }
    toast(t('map.own.savedAll', {list: list([...new Set(todo.map(([, , i]) => shortName(i.name)))])}));
  } catch (e) { toast(t('map.own.fail', {msg: e.message})); }
  render();
});
on('click', 'mapsOrphans', async () => {
  const list = orphanList(await bothStates(await mapIndexes()));
  if (!list.length || !confirm(t('map.own.orphansAsk', {list: [...new Set(list.map(([, c]) => c))].join(', ')}))) return;
  for (const [set, c] of list) await removeMap({file: c + '.pmtiles'}, set);
  render();
});
const mapInfo = async (c, set) => (await mapIndex(set))?.countries[c];
on('click', 'mapGet', async el => {
  const {c, set} = el.dataset, info = await mapInfo(c, set), out = $('#mp_' + c);
  if (!info) return toast(t('map.none'));
  if (!okBig(info.bytes)) return;
  el.disabled = true;
  try {
    await downloadMap(info, p => { if (out) out.textContent = ` · ${Math.round(p * 100)} %`; }, set);
    toast(set === 'relief' ? t('map.relief.saved', {name: info.name}) : t('map.own.saved', {name: info.name}));
  } catch (e) { toast(t('map.own.fail', {msg: e.message})); }
  render();
});
on('click', 'mapDel', async el => { const {c, set} = el.dataset, info = await mapInfo(c, set); if (info && sure(info.name)) await removeMap(info, set); render(); });
