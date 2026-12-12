// Diario de viaje: diarios separados, registro de cada día (km y pernocta), resumen, gráficos configurables y exportación.
import {html} from '../html.js';
import {S, journal, cname, save} from '../model.js';
import {kpi, options, countryOptions, chart} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, eur, fmt, today, uid, toast, download, here} from '../util.js';
import {GROUPS, METRICS, KINDS, SLEEP, INCOME_CATS, PAY, expenseCats, catName, chartData, summary, daysWithKm, newJournal, defaultCharts, entriesOf, daysOf, packJournal, mergeJournal, saveDay, bumpOdo, daily, averages} from '../journal.js';
import {realConsumption} from '../consumo.js';
import {xlsx} from '../xlsx.js';
import {toGpx} from '../gpx.js';
import {trackPoints, trackSegments, trackSummary, trackLines, pointText, TRACK_LAYER, mapFocus} from '../track.js';
import {traceTrack} from '../online.js';

const UNIT = {total: '€', perDay: '€/día', pct: '%'};
let newName = false, spot = null;

export function view() {
  const J = journal(), E = entriesOf(J.id), D = daysOf(J.id), M = summary(E, D), st = S.settings;
  const charts = st.charts ??= defaultCharts();
  const lastDay = daysWithKm(D).at(-1);
  const lastCountry = lastDay?.country || E.at(-1)?.country || 'MA';
  return html`<h1>Diario <span class="small muted">· ${J.name}</span></h1>
  <div class="card mgrid">
    <div><label for="j_sel">Diario</label><select id="j_sel" data-ch="jSel">${options(S.journals.map(j => [j.id, j.name]), J.id)}</select></div>
    <div><label for="j_sc">Comparar con escenario</label><select id="j_sc" data-ch="jScn">${options([['', '— el activo —'], ...S.scenarios.map(s => [s.id, s.name])], J.scenario || '')}</select></div>
    <div class="btns"><button class="sm" data-act="jNew">＋ Diario</button>${S.journals.length > 1 ? html`<button class="sm" data-act="jDel" aria-label="Borrar diario">✕</button>` : ''}</div>
  </div>
  ${newName ? html`<form class="card btns" data-sub="jAdd"><input id="j_name" placeholder="Nombre, p. ej. Norte de África 2027" required><button class="pri sm">Crear</button></form>` : ''}

  <h2>Registrar un día</h2>
  <form id="dayf" class="card" data-sub="dayAdd"><div class="row">
    <div><label for="d_date">Fecha</label><input type="date" id="d_date" value="${today()}" required></div>
    <div><label for="d_odo">Km del cuentakilómetros</label><input type="number" inputmode="numeric" id="d_odo" placeholder="${lastDay?.odo || ''}"></div>
    <div><label for="d_c">País</label><select id="d_c">${countryOptions(lastCountry)}</select></div>
    <div><label for="d_kind">Dormimos en</label><select id="d_kind">${options(Object.entries(SLEEP))}</select></div>
    <div><label for="d_name">Sitio</label><input id="d_name" placeholder="Nombre del camping o lugar"></div>
    <div><label>Ubicación</label><button type="button" class="sm" data-act="daySpot">📍 ${spot ? `${spot.lat}, ${spot.lon}` : 'Tomar del móvil'}</button></div>
    <div class="wide-field"><label for="d_n">Nota del día</label><input id="d_n"></div>
    <button class="pri">Guardar día</button>
  </div></form>

  <div class="kpis">
    ${kpi(eur(M.spent), `gastado en ${M.days} días`)}${kpi(eur(M.perDay), 'media por día')}
    ${M.earned ? kpi(eur(M.earned), 'ingresos') : ''}${M.earned ? kpi(eur(M.balance), 'balance') : ''}
    ${kpi(fmt(M.km) + ' km', `${fmt(M.kmPerDay)} km/día`)}${kpi(M.perKm != null ? eur(M.perKm, 2) : '—', 'gasto por km')}
    ${kpi(M.fuelPerKm != null ? eur(M.fuelPerKm, 3) : '—', 'gasóleo por km')}${M.cash ? kpi(eur(M.cash), 'en efectivo') : ''}
  </div>
  ${dayByDay(E, D)}
  ${Object.keys(M.nights).length ? html`<p class="small">Noches: ${Object.entries(M.nights).map(([k, n]) => `${SLEEP[k] || k} ${n}`).join(' · ')}</p>` : ''}

  <h2>Gráficos</h2>
  ${charts.map(c => chartCard(c, E, D))}
  <div class="btns"><button class="sm" data-act="chAdd">＋ Gráfico</button></div>

  ${M.byCountry.length ? html`<h2>Por país</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>País</th><th class="n">Días</th><th class="n">Gastado</th><th class="n">€/día</th><th class="n">km</th><th class="n">€/km</th><th class="n">Gasóleo/km</th><th class="n">l/100</th></tr></thead><tbody>
  ${M.byCountry.map(x => html`<tr><td>${cname(x.c)}</td><td class="n">${x.days}</td><td class="n">${eur(x.spent)}</td><td class="n">${x.perDay != null ? eur(x.perDay) : '—'}</td><td class="n">${fmt(x.km)}</td><td class="n">${x.perKm != null ? eur(x.perKm, 2) : '—'}</td><td class="n">${x.fuelPerKm != null ? eur(x.fuelPerKm, 3) : '—'}</td><td class="n">${x.l100 != null ? fmt(x.l100, 1) : '—'}</td></tr>`)}
  </tbody></table></div>` : ''}

  <h2>Días (${D.length})</h2>
  ${D.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th class="n">Km día</th><th class="n">Cuentakm</th><th>País</th><th>Noche</th><th>Nota</th></tr></thead><tbody>
  ${daysWithKm(D).reverse().map(d => html`<tr><td><span class="tt">${d.date}</span><button class="sm" data-act="dayDel" data-id="${d.id}" aria-label="Borrar día">✕</button></td><td class="n">${d.km != null ? fmt(d.km) : '—'}</td><td class="n">${d.odo ? fmt(d.odo) : '—'}</td><td>${cname(d.country)}</td>
    <td>${SLEEP[d.place?.kind] || ''}${d.place?.name ? ` · ${d.place.name}` : ''}${d.place?.lat != null ? html` <a href="geo:${d.place.lat},${d.place.lon}?q=${d.place.lat},${d.place.lon}">📍</a>` : ''}</td><td class="wide">${d.notes || ''}</td></tr>`)}
  </tbody></table></div>` : html`<p class="small muted">Cada día, guarda los km del cuentakilómetros y dónde dormís: salen los km por día y por país, y el gasto por km.</p>`}

  ${trackCard(E, D)}

  <h2>Exportar</h2>
  <div class="btns"><button class="sm" data-act="jXlsx">Excel (días, apuntes, países)</button><button class="sm" data-act="jGpx">GPX de la ruta recorrida</button></div>
  <h2>Compartir con otro móvil</h2>
  <div class="btns"><button class="sm" data-act="jShare">Enviar este diario</button><label class="btn sm" for="j_in">Recibir un diario</label><input type="file" id="j_in" data-ch="jMerge" accept=".json,application/json" hidden></div>
  <p class="small muted">Envía el archivo por WhatsApp, correo o Drive; en el otro móvil, «Recibir un diario». Se juntan los apuntes y días sin duplicar ni borrar nada, así que podéis apuntar los dos y pasároslo cuando queráis. Las fotos de los tickets no viajan.</p>`;
}

/** Ruta realmente recorrida: une las ubicaciones guardadas (pernoctas y apuntes con 📍) y la traza por carretera. */
function trackCard(E, D) {
  const pts = trackPoints(E, D);
  if (pts.length < 2) return html`<h2>Ruta recorrida</h2><p class="small muted">Guarda la ubicación (📍) al apuntar gastos o al guardar el día: con dos o más se traza la ruta que habéis hecho.</p>`;
  const T = trackSummary(pts, E, D, S.live.track);
  return html`<h2>Ruta recorrida</h2>
  <div class="kpis">
    ${kpi(fmt(T.km) + ' km', `${T.points} ubicaciones`)}${kpi(fmt(T.roadKm) + ' km', 'trazados por carretera')}
    ${kpi(T.odo ? fmt(T.odo) + ' km' : '—', 'según el cuentakilómetros')}
  </div>
  ${T.warnings.map(w => html`<div class="warn">Dato dudoso: ${w}</div>`)}
  <p class="small muted">Del ${T.from} al ${T.to}. Fuente: OSRM (router.project-osrm.org, perfil coche, gratuito)${T.consulted ? `, consultado el ${T.consulted}` : ''}; fiabilidad media: sigue la carretera más probable entre dos ubicaciones, no el GPS continuo. Los tramos sin trazar o en ferri van en línea recta (discontinua en el mapa).</p>
  <div class="btns"><button class="sm pri" data-act="jTrace">Trazar por carretera</button><a class="btn sm" href="#mapa" data-act="jTrackMap">Ver en el mapa</a></div>`;
}

/** Día a día: gasto, gasóleo, km y l/100 km de cada día, con las medias de todo el viaje y de la última semana. */
function dayByDay(E, D) {
  const rows = daily(E, D);
  if (!rows.length) return '';
  const A = averages(rows), W = averages(rows.slice(-7)), C = realConsumption(E);
  return html`<div class="kpis">
    ${kpi(eur(W.perDay), `por día, últimos ${W.days} días`)}${kpi(fmt(A.litersPerDay, 1) + ' l', 'gasóleo por día')}
    ${kpi(C.overall ? fmt(C.overall.l100, 1) : '—', C.overall ? 'l/100 km reales (lleno a lleno)' : 'l/100 km: faltan 2 llenos con km')}
    ${A.maxDay ? kpi(eur(A.maxDay.eur), `día más caro · ${A.maxDay.date}`) : ''}
  </div>
  <details class="card"><summary>Día a día (${rows.length})</summary>
  <div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th class="n">Gasto</th><th class="n">Gasóleo</th><th class="n">Km</th><th class="n">l/100 km</th></tr></thead><tbody>
  ${[...rows].reverse().map(r => html`<tr><td>${r.date}</td><td class="n">${eur(r.eur)}</td><td class="n">${r.liters ? fmt(r.liters, 1) + ' l' : '—'}</td><td class="n">${r.km != null ? fmt(r.km) : '—'}</td><td class="n">${r.l100 != null ? fmt(r.l100, 1) : '—'}</td></tr>`)}
  </tbody></table></div></details>`;
}

function chartCard(c, E, D) {
  const st = S.settings, cats = c.kind === 'ingreso' ? INCOME_CATS : c.kind === 'gasto' ? expenseCats(st) : {};
  return html`<div class="card">
  <div class="chart-cfg">
    <select data-ch="chCfg" data-id="${c.id}" data-k="kind" aria-label="Qué">${options(Object.entries(KINDS), c.kind)}</select>
    <select data-ch="chCfg" data-id="${c.id}" data-k="by" aria-label="Agrupar por">${options(Object.entries(GROUPS).map(([k, g]) => [k, 'Por ' + g.label.toLowerCase()]), c.by)}</select>
    <select data-ch="chCfg" data-id="${c.id}" data-k="metric" aria-label="Medida">${options(Object.entries(METRICS), c.metric)}</select>
    <button class="sm" data-act="chDel" data-id="${c.id}" aria-label="Quitar gráfico">✕</button>
  </div>
  ${c.kind !== 'balance' ? html`<select class="small" data-ch="chCfg" data-id="${c.id}" data-k="cat" aria-label="Partida">${options([['', 'Todas las partidas'], ...Object.entries(cats)], c.cat)}</select>` : ''}
  ${chart(chartData(E, D, c, st), GROUPS[c.by]?.time, UNIT[c.metric])}
  </div>`;
}

/* ---------- Diarios ---------- */
on('change', 'jSel', el => { S.journalId = el.value; spot = null; return commit(); });
on('change', 'jScn', el => { journal().scenario = el.value || null; return commit(); });
on('click', 'jNew', () => { newName = !newName; render(); });
on('submit', 'jAdd', () => {
  const j = newJournal($('#j_name').value.trim() || 'Viaje');
  S.journals.push(j); S.journalId = j.id; newName = false;
  return commit();
});
on('click', 'jDel', () => {
  const J = journal(), n = entriesOf(J.id).length + daysOf(J.id).length;
  if (!confirm(`¿Borrar el diario «${J.name}» con sus ${n} apuntes y días?`)) return;
  S.expenses = S.expenses.filter(e => e.journal !== J.id);
  S.days = S.days.filter(d => d.journal !== J.id);
  S.journals = S.journals.filter(j => j !== J); S.journalId = S.journals[0].id;
  return commit();
});

/* ---------- Días ---------- */
on('click', 'daySpot', async el => {
  el.textContent = '📍 Buscando…';
  spot = await here();
  if (!spot) toast('No se pudo leer la ubicación (permiso o GPS).');
  render();
});
on('submit', 'dayAdd', () => {
  const odo = +$('#d_odo').value || null, date = $('#d_date').value;
  saveDay(S.days, {journal: journal().id, date, odo, country: $('#d_c').value,
    place: {name: $('#d_name').value.trim(), kind: $('#d_kind').value, ...(spot || {})}, notes: $('#d_n').value.trim()});
  bumpOdo(odo, date); // el cuentakilómetros del día también alimenta el mantenimiento
  spot = null;
  toast('Día guardado');
  return commit();
});
on('click', 'dayDel', el => { if (!confirm('¿Borrar este día?')) return; S.days = S.days.filter(d => d.id !== el.dataset.id); return commit(); });

/* ---------- Gráficos ---------- */
const chartOf = id => S.settings.charts.find(c => c.id === id);
on('change', 'chCfg', el => {
  const c = chartOf(el.dataset.id); c[el.dataset.k] = el.value;
  if (el.dataset.k === 'kind') c.cat = '';
  return commit();
});
on('click', 'chAdd', () => { S.settings.charts.push({id: uid(), by: 'month', kind: 'gasto', metric: 'total', cat: ''}); return commit(); });
on('click', 'chDel', el => { S.settings.charts = S.settings.charts.filter(c => c.id !== el.dataset.id); return commit(); });

/* ---------- Exportar ---------- */
const fileName = (J, ext) => `diario_${J.name.replace(/[^\p{L}\p{N}]+/gu, '_')}_${today()}.${ext}`;
on('click', 'jXlsx', () => {
  const J = journal(), E = entriesOf(J.id), D = daysOf(J.id), M = summary(E, D), st = S.settings;
  const book = xlsx([
    {name: 'Días', rows: [['Fecha', 'Cuentakilómetros', 'Km del día', 'País', 'Pernocta', 'Sitio', 'Latitud', 'Longitud', 'Nota'],
      ...daysWithKm(D).map(d => [d.date, d.odo, d.km, cname(d.country), SLEEP[d.place?.kind] || '', d.place?.name || '', d.place?.lat, d.place?.lon, d.notes || ''])]},
    {name: 'Apuntes', rows: [['Fecha', 'Tipo', 'Partida', 'País', 'Ciudad', 'Importe', 'Moneda', 'Cambio (por 1 €)', 'Euros', 'Forma de pago', 'Litros', 'Cuentakilómetros', 'Observaciones'],
      ...[...E].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(e => [e.date, e.kind === 'ingreso' ? 'Ingreso' : 'Gasto', catName(e, st), cname(e.country), e.city || '', e.amount, e.cur, e.rate, e.eur, PAY[e.pay] || '', e.liters, e.odo, e.notes || ''])]},
    {name: 'Por país', rows: [['País', 'Días', 'Gastado (€)', '€/día', 'Km', '€/km', 'Gasóleo €/km', 'l/100 km'],
      ...M.byCountry.map(x => [cname(x.c), x.days, x.spent, x.perDay, x.km, x.perKm, x.fuelPerKm, x.l100])]}
  ]);
  download(fileName(J, 'xlsx'), book, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
});
on('click', 'jGpx', () => {
  const J = journal(), pts = trackPoints(entriesOf(J.id), daysOf(J.id));
  if (!pts.length) return toast('No hay ubicaciones guardadas: usa 📍 al apuntar un gasto o al guardar el día.');
  const lines = pts.length > 1 ? trackLines(trackSegments(pts, S.live.track)) : [];
  download(fileName(J, 'gpx'), toGpx(J.name, lines, pts.map(p => ({lat: p.lat, lon: p.lon, ...pointText(p, S.settings)}))), 'application/gpx+xml');
});
on('click', 'jTrace', async el => {
  if (!navigator.onLine) return toast('Trazar por carretera necesita conexión. Sin ella se ve en línea recta.');
  const J = journal();
  el.disabled = true;
  const r = await traceTrack(trackPoints(entriesOf(J.id), daysOf(J.id)), {retry: true, onProgress: (i, t) => toast(`Trazando tramo ${i} de ${t}`)});
  if (r.busy) { el.disabled = false; return toast('Ya se está trazando la ruta; espera a que termine.'); }
  toast(r.done + r.failed ? `Trazados ${r.done} tramos${r.failed ? `; ${r.failed} sin carretera (van en línea recta)` : ''}.` : 'La ruta ya estaba trazada.');
  return commit();
});
// el enlace lleva al mapa centrado en la ruta recorrida; antes se enciende la capa por si la habías apagado
on('click', 'jTrackMap', () => {
  mapFocus.track = true;
  const L = S.settings.mapLayers; if (L && !L.includes(TRACK_LAYER)) { L.push(TRACK_LAYER); save(); }
});


/* ---------- Compartir entre móviles ---------- */
on('click', 'jShare', async () => {
  const J = journal(), name = fileName(J, 'json'), text = JSON.stringify(packJournal(J.id));
  const file = new File([text], name, {type: 'application/json'});
  // en Android abre el menú de compartir (WhatsApp, correo…); si no se puede, se descarga
  if (navigator.canShare?.({files: [file]})) { try { await navigator.share({files: [file], title: J.name}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  download(name, text, 'application/json');
});
on('change', 'jMerge', async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const r = mergeJournal(JSON.parse(await f.text()));
    toast(`«${r.journal}»: ${r.entries} apuntes y ${r.days} días nuevos.`);
    return commit();
  } catch (e) { toast(e.message || 'Archivo no válido.'); }
});
