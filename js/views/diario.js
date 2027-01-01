// Diario de viaje: diarios separados, días registrados (se apuntan y corrigen en Hoy), resumen, gráficos configurables y exportación.
import {html, tmd} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans, titled} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, journal, jName, save, useJournal, assignJournal, ensureJournal, scn, tripKey, routeOf} from '../model.js';
import {cname, countriesAns} from '../countries.js';
import {field, kpi, options, chart, actionBar, paged, moreMenu, withMenu, dangerItem} from '../components.js';
import {openDay} from './hoy.js';
import {openForm} from '../formui.js';
import {on, commit} from '../events.js';
import {allowPro} from '../apoyoui.js';
import {dayPhotoIds} from '../photos.js';
import {dropPhotos} from '../profiles.js';
import {screenOn} from '../nav.js';
import {esc, fmt, fdate, today, uid, toast, download, geoUrl, shareFile, thin, sure, sum, days} from '../util.js';
import {eur} from '../money.js';
import {GROUPS, METRICS, KINDS, SLEEP, PAY, chartData, summary, daysWithKm, newJournal, defaultCharts, entriesOf, daysOf, packJournal, mergeJournal, daily, averages, fileName, nightLabel} from '../journal.js';
import {catsOf, catName} from '../cats.js';
import {realConsumption} from '../consumo.js';
import {xlsx} from '../xlsx.js';
import {parseTrack} from '../gpx.js';
import {OPEN_MAX} from '../openfile.js';
import {loadWorld, countryAt} from '../mapsvg.js';
import {trackPoints, trackSummary, traceDays, journalGpx, TRACK_LAYER, TRACE_MAX, mapFocus} from '../track.js';
import {dayOutings} from '../outingsui.js';
import {traceTrack} from '../online.js';
import {tripAsk, routeOptions, sayRoute} from '../tripui.js';
import {mineBtn, mineCard, closeMine, focusMine} from '../mineui.js';

const UNIT = {total: () => '€', perDay: () => t('j.unit.perDay'), pct: () => '%'};

/** Resumen de un diario en una línea: su ruta (si no es ya su nombre), días apuntados y lo gastado. */
function size(j) {
  const E = entriesOf(j.id), route = routeOf(j)?.name;
  return [route !== jName(j) && route, days(daysOf(j.id).length), eur(sum(E.filter(e => e.kind !== 'ingreso').map(e => e.eur)))].filter(Boolean).join(' · ');
}
/** Al salir de la pantalla se cierra «Mis diarios». */
export const leave = closeMine;

/** Pinta Diario: diario activo, cifras, gráficos, países, días, ruta recorrida, exportar y compartir. */
export function view() {
  const J = journal(), E = entriesOf(J.id), D = daysOf(J.id), M = summary(E, D), st = S.settings, pg = paged('days', daysWithKm(D).reverse());
  const charts = st.charts ??= defaultCharts();
  return html`<h1>${t('nav.tab.diario')} <span class="small muted">· ${jName(J)}</span></h1>
  ${mineCard('diarios', {cur: {name: jName(J), size: size(J)}, act: 'jUse', groups: [['', S.journals.filter(j => j !== J).map(j => ({id: j.id, name: jName(j), size: size(j)}))]]})}
  ${tripAsk()}
  <div class="card row">
    <div class="wide-field"><span class="lbl">${t('mine.cur')}</span><b class="inuse">${jName(J)}</b> <span class="small muted">${size(J)}</span></div>
    ${mineBtn('diarios')}
    ${withMenu(html`<button class="pri" data-act="jNew">＋ ${t('j.journal')}</button>`, moreMenu([S.journals.length > 1 ? dangerItem('jDel', t('j.del')) : '']))}
    <div class="wide-field"><label for="j_sc">${t('j.compare')}</label><select id="j_sc" data-ch="jScn">${routeOptions(J)}</select></div>
    ${hq('diario.diario', true)}
  </div>

  ${titled('diario.cifras', eur(M.spent))}
  <div class="kpis">
    ${kpi(eur(M.spent), t('j.k.spent', {n: M.days}))}${kpi(eur(M.perDay), t('hoy.avg.day'))}
    ${M.earned ? kpi(eur(M.earned), t('j.k.income')) : ''}${M.earned ? kpi(eur(M.balance), t('j.k.balance')) : ''}
    ${kpi(fmt(M.km) + ' km', t('j.k.kmDay', {n: fmt(M.kmPerDay)}))}${kpi(M.perKm != null ? eur(M.perKm, 2) : '—', t('j.k.perKm'))}
    ${kpi(M.fuelPerKm != null ? eur(M.fuelPerKm, 3) : '—', t('j.k.fuelKm'))}${M.cash ? kpi(eur(M.cash), t('j.k.cash')) : ''}
  </div>
  ${dayByDay(E, D)}
  ${Object.keys(M.nights).length ? html`<p class="small">${t('j.nights', {list: Object.entries(M.nights).map(([k, n]) => `${SLEEP[k] || k} ${n}`).join(' · ')})}</p>` : ''}

  <h2>${t('j.charts')} ${hq('diario.graficos')}</h2>
  ${charts.map(c => chartCard(c, E, D))}
  <div class="btns"><button class="sm" data-act="chAdd">＋ ${t('j.chart')}</button></div>

  ${M.byCountry.length ? html`<h2>${t('j.byCountry')} ${hq('diario.paises')}${ans(countriesAns(M.byCountry.map(x => x.c)))}</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.country')}</th><th class="n">${t('j.th.days')}</th><th class="n">${t('j.th.spent')}</th><th class="n">${t('j.th.perDay')}</th><th class="n">km</th><th class="n">${t('j.th.perKm')}</th><th class="n">${t('j.th.fuelKm')}</th><th class="n">l/100</th></tr></thead><tbody>
  ${M.byCountry.map(x => html`<tr><td>${cname(x.c)}</td><td class="n">${x.days}</td><td class="n">${eur(x.spent, 0, x.c)}</td><td class="n">${x.perDay != null ? eur(x.perDay, 0, x.c) : '—'}</td><td class="n">${fmt(x.km)}</td><td class="n">${x.perKm != null ? eur(x.perKm, 2, x.c) : '—'}</td><td class="n">${x.fuelPerKm != null ? eur(x.fuelPerKm, 3, x.c) : '—'}</td><td class="n">${x.l100 != null ? fmt(x.l100, 1) : '—'}</td></tr>`)}
  </tbody></table></div>` : missing('diario.paises', t('need.log'))}

  <h2>${t('j.days', {n: D.length})} ${hq('diario.dias')}</h2>
  <div class="btns"><a class="btn sm pri" href="#hoy" data-act="dayEdit" data-date="${today()}">＋ ${t('j.today')}</a>${screenOn('libro') ? html`<a class="btn sm" href="#libro">📕 ${t('nav.tab.libro')}</a>` : ''}</div>
  ${D.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th class="n">${t('j.th.kmDay')}</th><th class="n">${t('j.th.odo')}</th><th>${t('hoy.country')}</th><th>${t('track.night')}</th><th>${t('j.th.note')}</th></tr></thead><tbody>
  ${pg.rows.map(d => html`<tr data-row="dayEdit" data-date="${d.date}"><td><span class="tt">${fdate(d.date)}</span>${moreMenu([
    html`<a class="btn sm" href="#hoy" data-act="dayEdit" data-date="${d.date}">✎ ${t('j.fixDay', {date: fdate(d.date)})}</a>`,
    dangerItem('dayDel', t('j.delDay'), `data-id="${esc(d.id)}"`)])}</td><td class="n">${d.km != null ? fmt(d.km) : '—'}</td><td class="n">${d.odo ? fmt(d.odo) : '—'}</td><td>${cname(d.country)}</td>
    <td>${nightLabel(d.place)}${d.place?.lat != null ? html` <a href="${geoUrl(d.place)}">📍</a>` : ''}</td><td class="wide">${d.photos?.length ? html`<a href="#hoy" data-act="dayEdit" data-date="${d.date}" aria-label="${t('j.photos', {n: d.photos.length})}">📷${d.photos.length}</a> ` : ''}${dayOutings(d)}${d.notes || ''}</td></tr>`)}
  </tbody></table></div>${pg.more}` : html`<p class="small muted">${t('j.days.none')}</p>`}

  ${trackCard(E, D)}

  ${askForum('rutas', t('j.forum'))}
  <h2>${t('j.export')} ${hq('diario.exportar')}</h2>
  <div class="btns"><button class="sm" data-act="jXlsx">💾 ${t('j.xlsx')}</button><button class="sm" data-act="jGpx">💾 ${t('j.gpx')}</button></div>
  <h2>${t('j.share')} ${hq('diario.compartir')}</h2>
  <div class="btns"><button class="sm" data-act="jShare">📤 ${t('j.send')}</button><label class="btn sm" for="j_in">📂 ${t('j.receive')}</label><input type="file" id="j_in" data-ch="jMerge" accept=".json,application/json" hidden></div>
  <div class="small muted note">${tmd('j.share.note', {btn: t('j.receive')})}</div>`;
}

/** Ruta realmente recorrida: une las ubicaciones guardadas (pernoctas y apuntes con 📍) y la traza por carretera. */
function trackCard(E, D) {
  const pts = trackPoints(E, D), T = pts.length > 1 ? trackSummary(pts, E, D, S.live.track) : null, X = journal().trace;
  return html`<h2>${t('map.layer.real')} ${hq('diario.recorrida')}${ans(T && `${fmt(T.km)} km`)}</h2>
  ${actionBar('', T || X ? html`<a class="btn pri" href="#mapa" data-act="jTrackMap">🗺️ ${t('j.track.map')}</a>
    ${moreMenu([T ? html`<button class="sm" data-act="jTrace">↻ ${t('j.track.trace')}</button>` : '', html`<label class="btn sm" for="jTraceIn">${t('j.gpxin.import')}</label>`])}`
    : html`<label class="btn" for="jTraceIn">${t('j.gpxin.import')}</label>`)}
  <input type="file" id="jTraceIn" data-ch="jTraceImport" accept=".gpx,application/gpx+xml" hidden>
  ${T ? html`<div class="kpis">
    ${kpi(fmt(T.km) + ' km', t('j.track.points', {n: T.points}))}${kpi(fmt(T.roadKm) + ' km', t('j.track.road'))}
    ${kpi(T.odo ? fmt(T.odo) + ' km' : '—', t('j.track.odo'))}
  </div>
  ${T.warnings.map(w => html`<div class="warn">${t('doubt.why', {why: w.replace(/\.$/, '')})}</div>`)}
  <p class="small muted">${t('j.track.src', {from: fdate(T.from), to: fdate(T.to)})}${T.consulted ? t('j.track.consulted', {date: fdate(T.consulted)}) : ''}${t('j.track.how')}</p>`
    : html`<p class="small muted">${t('j.track.none')}</p>`}
  ${X ? traceView(X) : ''}`;
}

/** Traza importada de otra app (D-09): km en total, por día y por país. */
function traceView(X) {
  const byC = {};
  X.days.forEach(d => Object.entries(d.countries).forEach(([c, k]) => { byC[c] = (byC[c] || 0) + k; }));
  const cs = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${cname(c)} ${fmt(k)} km`).join(' · ');
  return html`<p><b>📂 ${t('j.gpxin.title', {name: X.name})}</b></p>
  <div class="kpis">${kpi(fmt(X.km) + ' km', t('j.gpxin.km'))}${kpi(fmt(X.days.filter(d => d.date).length), t('j.gpxin.days'))}${kpi(fmt(Object.keys(byC).length), t('j.gpxin.countries'))}</div>
  <p class="small">${cs(byC)}</p>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th class="n">km</th><th>${t('hoy.country')}</th></tr></thead><tbody>
  ${X.days.map(d => html`<tr><td data-l="${t('hoy.date')}">${d.date ? fdate(d.date) : t('j.gpxin.noTime')}</td><td class="n" data-l="km">${fmt(d.km)}</td><td data-l="${t('hoy.country')}">${cs(d.countries)}</td></tr>`)}
  </tbody></table></div>
  <p class="small muted">${t('j.gpxin.src', {date: fdate(X.imported), n: fmt(X.points)})} <button class="sm" data-act="jTraceDel">✕ ${t('j.gpxin.del')}</button></p>`;
}

/** Día a día: gasto, combustible, km y l/100 km de cada día, con las medias de todo el viaje y de la última semana. */
function dayByDay(E, D) {
  const rows = daily(E, D);
  if (!rows.length) return '';
  const A = averages(rows), W = averages(rows.slice(-7)), C = realConsumption(E, D);
  return html`<div class="kpis">
    ${kpi(eur(W.lifePerDay), t('j.k.last', {n: W.days}))}${kpi(fmt(A.litersPerDay, 1) + ' l', t('hoy.avg.fuel'))}
    ${kpi(C.overall ? fmt(C.overall.l100, 1) : '—', C.overall ? t('j.k.l100') : t('hoy.avg.l100none'))}
    ${A.maxDay ? kpi(eur(A.maxDay.eur), t('j.k.maxDay', {date: fdate(A.maxDay.date)})) : ''}
  </div>
  <details class="card"><summary>${t('j.daily', {n: rows.length})}</summary>
  <div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.date')}</th><th class="n">${t('j.th.spend')}</th><th class="n">${t('er.fuel')}</th><th class="n">km</th><th class="n">l/100 km</th></tr></thead><tbody>
  ${[...rows].reverse().map(r => html`<tr><td>${fdate(r.date)}</td><td class="n">${eur(r.eur)}</td><td class="n">${r.liters ? fmt(r.liters, 1) + ' l' : '—'}</td><td class="n">${r.km != null ? fmt(r.km) : '—'}</td><td class="n">${r.l100 != null ? fmt(r.l100, 1) : '—'}</td></tr>`)}
  </tbody></table></div></details>`;
}

function chartCard(c, E, D) {
  const st = S.settings, cats = c.kind === 'balance' ? {} : catsOf(st, c.kind);
  return html`<div class="card">
  <div class="chart-cfg">
    <select data-ch="chCfg" data-id="${c.id}" data-k="kind" aria-label="${t('j.cfg.what')}">${options(Object.entries(KINDS), c.kind)}</select>
    <select data-ch="chCfg" data-id="${c.id}" data-k="by" aria-label="${t('j.cfg.by')}">${options(Object.entries(GROUPS).map(([k, g]) => [k, g.label]), c.by)}</select>
    <select data-ch="chCfg" data-id="${c.id}" data-k="metric" aria-label="${t('j.cfg.metric')}">${options(Object.entries(METRICS), c.metric)}</select>
    <button class="sm" data-act="chDel" data-id="${c.id}" aria-label="${t('j.cfg.del')}">✕</button>
  </div>
  ${c.kind !== 'balance' ? html`<select class="small" data-ch="chCfg" data-id="${c.id}" data-k="cat" aria-label="${t('hoy.th.cat')}">${options([['', t('j.cfg.allCats')], ...Object.entries(cats)], c.cat)}</select>` : ''}
  ${chart(chartData(E, D, c, st), GROUPS[c.by]?.time, UNIT[c.metric]?.())}
  </div>`;
}

/* ---------- Diarios ---------- */
on('click', 'jUse', async el => {
  useJournal(el.dataset.id); closeMine();
  await commit();
  sayRoute(); focusMine();
});
on('change', 'jScn', el => { // otra ruta: se pasa a ella
  const J = journal();
  assignJournal(J, el.value);
  useJournal(J.id);
  return commit();
});
on('click', 'jNew', () => openForm({title: t('j.new'), help: 'diario.diario', body: html`
  <div class="row">${field('name', t('u.name'), '', 'long', [], `placeholder="${esc(t('j.nameEg'))}"`)}</div>`, save: f => {
  const j = newJournal(f.name.trim() || t('j.defaultName'), tripKey());
  S.journals.push(j); S.journalId = j.id;
}}));
on('click', 'jDel', () => {
  const J = journal(), n = entriesOf(J.id).length + daysOf(J.id).length;
  if (!confirm(t('j.confirmDel', {name: jName(J), n}))) return;
  S.expenses = S.expenses.filter(e => e.journal !== J.id);
  dropPhotos(dayPhotoIds(daysOf(J.id)));
  S.days = S.days.filter(d => d.journal !== J.id);
  S.journals = S.journals.filter(j => j !== J); S.journalId = ensureJournal(scn()).id;
  return commit();
});

/* ---------- Días ---------- */
// los días se apuntan y se corrigen en Hoy: tocar el día (o ⋯ › ✎) lo abre con la fecha de ese día
on('click', 'dayEdit', el => { openDay(el.dataset.date); if (el.tagName !== 'A') location.hash = '#hoy'; }); // la fila no es un enlace: lleva a Hoy
on('click', 'dayDel', el => {
  const d = S.days.find(x => x.id === el.dataset.id);
  if (!d || !confirm(d.photos?.length ? t('j.confirmDelDayPh', {n: d.photos.length}) : t('j.confirmDelDay'))) return;
  dropPhotos(dayPhotoIds([d]));
  S.days = S.days.filter(x => x !== d); // sus salidas se leen como pistas sueltas (outingDay)
  return commit();
});

/* ---------- Gráficos ---------- */
const chartOf = id => S.settings.charts.find(c => c.id === id);
on('change', 'chCfg', el => {
  const c = chartOf(el.dataset.id); c[el.dataset.k] = el.value;
  if (el.dataset.k === 'kind') c.cat = '';
  return commit();
});
on('click', 'chAdd', () => { S.settings.charts.push({id: uid(), by: 'month', kind: 'gasto', metric: 'total', cat: ''}); return commit(); });
on('click', 'chDel', el => { if (!sure()) return; S.settings.charts = S.settings.charts.filter(c => c.id !== el.dataset.id); return commit(); });

/* ---------- Exportar ---------- */
on('click', 'jXlsx', () => {
  if (!allowPro('excel')) return;
  const J = journal(), E = entriesOf(J.id), D = daysOf(J.id), M = summary(E, D), st = S.settings;
  const book = xlsx([
    {name: t('j.x.days'), rows: [[t('hoy.date'), t('hoy.odo'), t('j.th.kmDay'), t('hoy.country'), t('j.x.night'), t('hoy.site'), t('j.x.lat'), t('j.x.lon'), t('j.th.note')],
      ...daysWithKm(D).map(d => [d.date, d.odo, d.km, cname(d.country), SLEEP[d.place?.kind] || '', d.place?.name || '', d.place?.lat, d.place?.lon, d.notes || ''])]},
    {name: t('j.x.entries'), rows: [[t('hoy.date'), t('j.x.kind'), t('hoy.th.cat'), t('hoy.country'), t('j.x.city'), t('hoy.amount'), t('hoy.cur'), t('hoy.rate'), t('j.x.eur'), t('j.x.pay'), t('j.x.liters'), t('hoy.odo'), t('j.x.notes')],
      ...[...E].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(e => [e.date, e.kind === 'ingreso' ? t('j.x.income') : t('j.x.expense'), catName(e, st), cname(e.country), e.city || '', e.amount, e.cur, e.rate, e.eur, PAY[e.pay] || '', e.liters, e.odo, e.notes || ''])]},
    {name: t('j.byCountry'), rows: [[t('hoy.country'), t('j.th.days'), t('j.x.spent'), t('j.unit.perDay'), 'km', '€/km', t('j.x.fuelKm'), 'l/100 km'],
      ...M.byCountry.map(x => [cname(x.c), x.days, x.spent, x.perDay, x.km, x.perKm, x.fuelPerKm, x.l100])]}
  ]);
  download(fileName(J, 'xlsx'), book, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});
on('click', 'jGpx', () => {
  const J = journal(), gpx = journalGpx(jName(J), entriesOf(J.id), daysOf(J.id), S.settings, S.live.track);
  if (!gpx) return toast(t('j.gpx.none'));
  download(fileName(J, 'gpx'), gpx, 'application/gpx+xml');
});
on('click', 'jTrace', async el => {
  if (!navigator.onLine) return toast(t('j.trace.net'));
  const J = journal();
  el.disabled = true;
  const r = await traceTrack(trackPoints(entriesOf(J.id), daysOf(J.id)), {retry: true, onProgress: (i, n) => toast(t('j.trace.step', {i, n}))});
  if (r.busy) { el.disabled = false; return toast(t('j.trace.busy')); }
  toast(r.done + r.failed ? t('j.trace.done', {n: r.done}) + (r.failed ? t('j.trace.failed', {n: r.failed}) : '') + '.' : t('j.trace.already'));
  return commit();
});
on('change', 'jTraceImport', async el => {
  const f = el.files[0]; el.value = '';
  if (!f) return;
  if (f.size > OPEN_MAX) return toast(t('j.gpxin.big', {mb: fmt(OPEN_MAX / 1e6)}));
  const pts = parseTrack(await f.text());
  if (pts.length < 2) return toast(t('j.gpxin.empty'));
  await loadWorld();
  const {km, days} = traceDays(pts, countryAt);
  journal().trace = {name: f.name.slice(0, 80), imported: today(), points: pts.length, km, days, line: thin(pts.map(p => [p.lon, p.lat]), TRACE_MAX)};
  toast(t('j.gpxin.done', {km: fmt(km), n: days.filter(d => d.date).length}));
  return commit();
});
on('click', 'jTraceDel', () => { if (!confirm(t('j.gpxin.delAsk'))) return; delete journal().trace; return commit(); });
// el enlace lleva al mapa centrado en la ruta recorrida; antes se enciende la capa por si la habías apagado
on('click', 'jTrackMap', () => {
  mapFocus.track = true;
  const L = S.settings.mapLayers; if (L && !L.includes(TRACK_LAYER)) { L.push(TRACK_LAYER); save(); }
});


/* ---------- Compartir entre móviles ---------- */
on('click', 'jShare', async () => {
  const J = journal();
  await shareFile(fileName(J, 'json'), JSON.stringify(packJournal(J.id)), jName(J));
});
on('change', 'jMerge', async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const r = mergeJournal(JSON.parse(await f.text()));
    toast(t('j.merged', {name: r.journal, e: r.entries, d: r.days}));
    return commit();
  } catch (e) { toast(e.message || t('j.badFile')); }
});
