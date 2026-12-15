// Ruta: tramos del escenario, días por país y lugares nuevos.
import {html, th, raw} from '../html.js';
import {t, has} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, scn, cname, newScenario, ensurePlace} from '../model.js';
import {compute} from '../calc.js';
import {legKm, cachedRoute} from '../geo.js';
import {updateLegs, findPlaces} from '../online.js';
import {placeOptions, options, countryOptions, kpi, link, actionBar} from '../components.js';
import {checkLatLon} from '../valid.js';
import {on, commit} from '../events.js';
import {$, toast, fmt, fdate, list, days} from '../util.js';
import {stages} from '../stages.js';
import {askForum} from '../forum.js';
import {sitesOnRoute, savedSites} from '../sitesui.js';
import {SITE_CATS, siteName} from '../sites.js';
import {nightMix} from '../vehicles.js';
import {profileSvg} from '../mapsvg.js';
import {RELIEF_SRC, vehicleMass, climbSpeed, pct} from '../relief.js';
import {dayClimate, RISK_ICON, RISK_NAME} from '../climate.js';

/** Km al día de las etapas: los tuyos o, si no, 5 horas a tu velocidad media. */
export const stageKm = () => +S.settings.stageKm || Math.round((+S.vehicle.speed || 70) * 5 / 10) * 10;
/** Dónde se busca dormir: camping o área si duermes en el vehículo, hotel si duermes fuera. */
const sleepCats = () => { const N = nightMix(S.vehicle); return [...(N.camping + N.libre > 0 ? ['pernocta'] : []), ...(N.hotel > 0 ? ['hotel'] : [])]; };

/** Dónde queda un sitio para dormir respecto al final de la etapa: «aquí», «3 km antes, desvío 2 km»… */
function sleepWhere(x) {
  const at = Math.abs(x.d) < 1 ? t('ruta.here') : x.d < 0 ? t('ruta.before', {km: fmt(-x.d)}) : t('ruta.after', {km: fmt(x.d)});
  return x.off >= 1 ? t('ruta.detour', {at, km: fmt(x.off)}) : at;
}

/** De dónde salen las alturas de un tramo: las teselas de AWS y/o Copernicus DEM vía Open-Meteo (antes, OpenTopoData). */
const reliefSource = st => String(st.src || 'open-meteo').split('+').map((k, i) => html`${i ? ' + ' : ''}${RELIEF_SRC.via[k] ? link(RELIEF_SRC.via[k][1], RELIEF_SRC.via[k][0]) : k}`);

/** Valores de una subida o bajada para su texto. */
const segVals = x => ({km: fmt(x.km), m: fmt(x.dh), pct: fmt(x.grade * 100, 1), top: fmt(x.top), from: fmt(x.from), to: fmt(x.to)});

/** Relieve: desnivel, techo, litros y horas de más por las cuestas, y el perfil de cada tramo. */
function reliefView(R) {
  const T = R.relief, V = S.vehicle;
  const failed = scn().legs.map(l => cachedRoute(l)?.relief).filter(x => x?.failed);
  const head = html`<h2>${t('relief.title')} ${hq('ruta.relieve')}</h2>${failed.length ? html`<p class="small warn">${t('relief.failed', {n: failed.length, date: fdate(failed[0].failed), why: failed[0].why || '?'})}</p>` : ''}`;
  if (!T.n) return html`${head}<p class="small muted">${t('relief.none')}</p>`;
  const M = vehicleMass(V), v6 = climbSpeed(V, .06), v10 = climbSpeed(V, .10);
  const legs = R.legs.filter(r => r.relief);
  return html`${head}
  <div class="kpis">
    ${kpi(`↗ ${fmt(T.up)} m`, t('relief.up', {down: fmt(T.down)}))}
    ${kpi(`${fmt(T.top)} m`, t('relief.top', {leg: `${T.topLeg.A.name} → ${T.topLeg.B.name}`}))}
    ${kpi(`+${fmt(T.liters)} l`, t('relief.liters'))}
    ${kpi(T.hours != null ? `+${fmt(T.hours, 1)} h` : '—', T.hours != null ? t('relief.hours') : t('relief.noPower'))}
  </div>
  <p class="small muted">${t('relief.mass', {kg: fmt(M.kg), src: t(`relief.mass.${M.src}`)})}${v6 != null ? ' ' + t('relief.speeds', {v6: fmt(v6), v10: fmt(v10)}) : ''}${T.n < T.of ? ' ' + t('relief.partial', {n: T.n, of: T.of}) : ''}</p>
  ${legs.map(r => { const st = r.relief, c = r.climb; return html`<details class="card"><summary>${r.i + 1}. ${r.A.name} → ${r.B.name} · ↗ ${fmt(st.up)} m · ↘ ${fmt(st.down)} m · ${t('relief.leg', {top: fmt(st.top), max: pct(st.maxUp?.grade || 0)})}${c.liters >= 0.5 ? ` · +${fmt(c.liters)} l` : ''}${c.hours >= 0.05 ? ` · +${fmt(c.hours, 1)} h` : ''}</summary>
    ${raw(profileSvg(st, t('relief.profile', {from: r.A.name, to: r.B.name})))}
    ${st.climbs.length || st.descents.length ? html`<ul class="dense small">${st.climbs.map(x => html`<li>${t('relief.climb', segVals(x))}</li>`)}${st.descents.map(x => html`<li>${t('relief.descent', segVals(x))}</li>`)}</ul>` : ''}
    <p class="small muted">${st.src === 'terrain' ? th('relief.srcAlt', {via: reliefSource(st), date: st.date || '?', est: t('st.estimado')})
      : th('relief.src', {dem: link(RELIEF_SRC.url, RELIEF_SRC.name), lic: RELIEF_SRC.license, via: reliefSource(st), date: st.date || '?', est: t('st.estimado')})}</p></details>`; })}`;
}

/** Clima normal del final de la etapa en su fecha: máxima y mínima del mes de la estación más cercana y sus riesgos. */
function stageClimate(s) {
  const c = dayClimate(s.at, s.date);
  if (!c) return '';
  const risks = c.risks.map(([k, l]) => html`<span class="${l > 1 ? 'bad' : ''}" title="${RISK_NAME[k]}">${RISK_ICON[k]}</span>`);
  return html` <span class="small">🌡 ${fmt(c.tmax)}/${fmt(c.tmin)} °C${risks.length ? html` ${risks}` : ''} <span class="muted">(${link(c.s.url, c.s.name)})</span></span>`;
}

/** Días de cada país según las etapas (donde acaba cada día; un día de descanso cuenta en su lugar). */
export const stageDays = stg => stg.reduce((a, s) => { const c = s.at?.country; if (c) a[c] = (a[c] || 0) + 1; return a; }, {});

/** Aviso si las etapas (con sus noches) y los días por país no cuadran, con el botón para pasar los de las etapas. */
function daysCheck(R, stg) {
  if (!stg.length) return '';
  const total = Object.values(R.days).reduce((a, b) => a + b, 0);
  if (total === stg.length) return '';
  return html`<div class="warn info">${t('ruta.daysMismatch', {stages: days(stg.length), country: days(total)})}
    <div class="btns"><button class="sm" data-act="daysFromStages">${t('ruta.daysFromStages')}</button></div></div>`;
}

/** Etapas por días con dónde dormir y la luz del día. */
function stagesView(R) {
  const cats = sleepCats(), have = !!savedSites()?.items.length, kmDay = stageKm();
  const stg = stages(R.legs, kmDay, S.settings.start, have ? sitesOnRoute(R.legs, cats, 10) : []);
  const day = d => fdate(d, 'weekday', 'UTC');
  const where = list(cats.map(c => SITE_CATS[c].label.toLowerCase()), 'disjunction');
  return html`<h2>${t('ruta.stages')} ${hq('ruta.etapas')}</h2>
  <div class="row"><div><label for="stStart">${t('cal.start')}</label><input type="date" id="stStart" data-s="start" data-ch="setting" value="${S.settings.start}"></div>
    <div><label for="stk">${t('ruta.kmDay')}</label><input id="stk" type="number" inputmode="numeric" data-ch="stageKm" value="${S.settings.stageKm || ''}" placeholder="${kmDay}"></div></div>
  ${daysCheck(R, stg)}
  <p class="small muted">${t('ruta.stages.note', {n: stg.length, where})}${!have ? ' ' + t('ruta.stages.noSites') : ''}${cats.includes('hotel') && !(S.settings.siteCats || []).includes('hotel') ? ' ' + t('ruta.stages.hotels') : ''}</p>
  <details class="card" ${stg.length <= 12 ? 'open' : ''}><summary>${stg.length ? t('ruta.stages.span', {n: stg.length, from: day(stg[0].date), to: day(stg.at(-1).date)}) : t('ruta.stages.none')}</summary>
  <ol class="dense">${stg.map(s => html`<li><b>${day(s.date)}</b> · ${s.rest ? t('ruta.restDay', {at: s.to}) : html`${s.ferry ? t('ruta.ferryNight') : `${fmt(s.km)} km`} · ${s.from} → ${s.to}${s.ferries ? ' ' + t('ruta.withFerry') : ''}`}
    ${s.sun?.rise ? html` <span class="small muted">☀ ${s.sun.rise}–${s.sun.set}</span>` : ''}${stageClimate(s)}
    ${s.ferry ? '' : s.sleep.length ? html`<br><span class="small">${t('ruta.sleep', {list: s.sleep.map(x => `${SITE_CATS[x.p.cat].icon} ${siteName(x.p)} (${sleepWhere(x)})`).join(' · ')})}</span>`
      : have ? html`<br><span class="small bad">${t('ruta.noSleep')}</span>` : ''}</li>`)}</ol></details>`;
}

const NUM_FIELDS = ['km', 'toll', 'ferryEur', 'nights'];

/** Encima de la tabla: cuántos tramos tienen ya km reales por carretera y el botón que los calcula. */
function realBar(sc) {
  const src = sc.legs.filter(l => l.terrain !== 'ferry').map(l => legKm(l).src);
  const n = src.length, real = src.filter(x => x === 'osrm').length, est = src.filter(x => x === 'estimado').length;
  return actionBar(t('ruta.realCount', {real, n}) + (est ? ' · ' + t('ruta.estCount', {n: est}) : ''),
    html`<button class="pri" data-act="legsReal">${t('ruta.real')}</button>`);
}

export function view() {
  const sc = scn(), R = compute(sc);
  const rows = sc.legs.map((l, i) => {
    const r = R.legs.find(x => x.i === i) || {}, k = legKm(l), ferry = l.terrain === 'ferry';
    return html`<tr data-i="${i}">
      <td>${i + 1}</td>
      <td><select data-f="a" data-ch="leg" aria-label="${t('ruta.from')}">${placeOptions(l.a)}</select></td>
      <td><select data-f="b" data-ch="leg" aria-label="${t('ruta.to')}">${placeOptions(l.b)}</select></td>
      <td><select data-f="terrain" data-ch="leg" aria-label="${t('ruta.type')}">${options(Object.entries(TERRAINS), l.terrain)}</select></td>
      <td class="n">${ferry ? '—' : html`<input type="number" data-f="km" data-ch="leg" placeholder="${k.km}" value="${l.km ?? ''}" style="width:80px" aria-label="km"><br><span class="small muted">${k.src === 'osrm' ? t('ruta.kmReal', {date: k.date}) : has(`st.${k.src}`) ? t(`st.${k.src}`) : k.src}</span>`}</td>
      <td class="n">${ferry
        ? html`<input type="number" data-f="ferryEur" data-ch="leg" placeholder="${r.ferryEur ? Math.round(r.ferryEur) : '?'}" value="${l.ferryEur ?? ''}" style="width:80px" aria-label="${t('ruta.ferryEur')}">`
        : html`<input type="number" data-f="toll" data-ch="leg" placeholder="${r.toll ? Math.round(r.toll) : 0}" value="${l.toll ?? ''}" style="width:80px" aria-label="${t('ruta.tollEur')}">`}</td>
      <td class="n"><input type="number" min="0" inputmode="numeric" data-f="nights" data-ch="leg" placeholder="0" value="${l.nights ?? ''}" style="width:60px" aria-label="${t('ruta.nights')}"></td>
      <td><button class="sm" data-act="legUp" aria-label="${t('ruta.up')}">↑</button> <button class="sm" data-act="legDel" aria-label="${t('ruta.del')}">✕</button></td>
    </tr>`;
  });
  return html`<h1>${t('nav.tab.ruta')}</h1>
  <div class="card row">
    <div><label for="nm">${t('ruta.name')}</label><input id="nm" data-ch="scnName" value="${sc.name}" style="width:min(420px,80vw)"></div>
    <div><label for="preset">${t('ruta.preset')}</label><select id="preset" data-ch="preset"><option value="">—</option>${options(DB.routes.map(r => [r.id, r.name]))}</select></div>
    ${hq('ruta.nombre', true)}
  </div>
  <h2>${t('ruta.legs')} ${hq('ruta.tramos')}</h2>
  ${realBar(sc)}
  <div class="scroll"><table class="legs stack"><thead><tr><th>#</th><th>${t('ruta.from')}</th><th>${t('ruta.to')}</th><th>${t('ruta.type')}</th><th class="n">km</th><th class="n">${t('ruta.tollFerry')}</th><th class="n">${t('ruta.nights')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="row"><button data-act="legAddFirst">${t('ruta.addFirst')}</button><button data-act="legAdd">${t('ruta.add')}</button></div>
  ${reliefView(R)}
  ${stagesView(R)}
  <h2>${t('ruta.days')} ${hq('ruta.dias')}</h2>
  <div class="row">${R.visited.map(c => html`<div><label for="d_${c}">${cname(c)}</label><input type="number" id="d_${c}" data-c="${c}" data-ch="days" value="${sc.days[c] || 0}"></div>`)}</div>
  ${askForum('planificar', t('ruta.ask'))}
  <h2>${t('ruta.place')} ${hq('ruta.lugar')}</h2>
  <div class="card">
    <form class="srch" data-sub="placeSearch"><input id="pq" placeholder="${t('ruta.place.ph')}" aria-label="${t('map.search.label')}"><button class="pri">${t('map.search')}</button></form>
    <ul class="res" id="pres"></ul>
  </div>
  <div class="card row" id="newPlace">
    <div><label for="pn">${t('u.name')}</label><input id="pn"></div>
    <div><label for="pc">${t('cal.country')}</label><select id="pc">${countryOptions()}</select></div>
    <div><label for="pla">${t('u.lat')}</label><input id="pla" type="number" step="0.0001"></div>
    <div><label for="plo">${t('u.lon')}</label><input id="plo" type="number" step="0.0001"></div>
    <button data-act="placeAdd">${t('ruta.placeAdd')}</button>
  </div>
  ${myPlaces()}`;
}

/** Tus lugares, con «Ver en el mapa» para comprobar que están donde deben. Se editan en Países › Lugares. */
const myPlaces = () => S.customPlaces.length ? html`<details class="card" ${S.customPlaces.length <= 8 ? 'open' : ''}><summary>${t('ruta.mine', {n: S.customPlaces.length})}</summary>
  <ul class="res">${S.customPlaces.map(p => html`<li><span>${p.name} <span class="small muted">(${cname(p.country)}) · ${fmt(p.lat, 4)}, ${fmt(p.lon, 4)}</span></span>
    <a class="btn sm" href="#mapa" data-act="placeMap" data-id="${p.id}">${t('ruta.seeMap')}</a></li>`)}</ul>
  <p class="small muted">${t('ruta.mine.edit')}</p></details>` : '';

let found = [];

const legIndex = el => +el.closest('tr[data-i]').dataset.i;

on('change', 'stageKm', el => { S.settings.stageKm = +el.value || null; return commit(); });
on('change', 'scnName', el => { scn().name = el.value; return commit(); });
on('change', 'preset', el => {
  const r = DB.routes.find(x => x.id === el.value); if (!r) return;
  Object.assign(scn(), {legs: newScenario(r).legs, days: {...r.days}, name: r.name});
  return commit();
});
on('change', 'leg', el => {
  const l = scn().legs[legIndex(el)], f = el.dataset.f;
  l[f] = NUM_FIELDS.includes(f) ? (el.value === '' ? null : +el.value) : el.value;
  if (f === 'a' || f === 'b') l.km = null;
  return commit();
});
on('click', 'daysFromStages', () => {
  const R = compute(scn()), stg = stages(R.legs, stageKm(), S.settings.start), D = stageDays(stg);
  scn().days = Object.fromEntries([...new Set([...Object.keys(scn().days), ...Object.keys(D)])].map(c => [c, D[c] || 0]));
  return commit();
});
on('change', 'days', el => { scn().days[el.dataset.c] = +el.value || 0; return commit(); });
on('click', 'legDel', el => { scn().legs.splice(legIndex(el), 1); return commit(); });
on('click', 'legUp', el => {
  const L = scn().legs, i = legIndex(el);
  if (i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
  return commit();
});
const newLeg = (a, b) => ({a, b, terrain: 'convencional', km: null, toll: null, ferryEur: null});
on('click', 'legAdd', () => {
  const L = scn().legs, end = L.at(-1)?.b || 'ALG';
  L.push(newLeg(end, end));
  return commit();
});
// tramo de acercamiento: llega a la primera salida y sale del último lugar que añadiste (si no, hay que elegirla)
on('click', 'legAddFirst', () => {
  const L = scn().legs, start = L[0]?.a || 'ALG', mine = S.customPlaces.at(-1)?.id;
  L.unshift(newLeg(mine || start, start));
  return commit();
});
on('click', 'legsReal', async () => {
  if (!navigator.onLine) return toast(t('u.offline'));
  toast(t('u.computing'));
  // el botón reintenta también los tramos cuyas alturas fallaron hoy
  const n = await updateLegs(scn(), (i, total) => toast(t('ruta.legOf', {i, total})), {retry: true, onWait: s => toast(t('ruta.reliefWait', {s}))});
  toast(t('ruta.updated', {n}));
  return commit();
});
/** Guarda un lugar (o reutiliza el que ya hay en esas coordenadas) y lo dice. */
function addPlace(o) {
  const n = S.customPlaces.length, p = ensurePlace(o);
  toast(S.customPlaces.length > n ? t('ruta.placeAdded', {name: p.name}) : t('ruta.placeExists', {name: p.name}));
  return commit();
}
on('click', 'placeAdd', () => {
  const name = $('#pn').value.trim(), pos = checkLatLon($('#pla').value, $('#plo').value);
  if (!name) return toast(t('u.noName'));
  if (!pos.ok) return toast(pos.msg + '.');
  return addPlace({name, country: $('#pc').value, lat: pos.lat, lon: pos.lon});
});
on('submit', 'placeSearch', async () => {
  const q = $('#pq').value.trim(), ul = $('#pres'); if (!q) return;
  ul.innerHTML = String(html`<li class="muted">${t('map.searching')}</li>`);
  const r = await findPlaces(q);
  if (r.offline && navigator.onLine) toast(t('map.searchOffline'));
  found = r.results;
  ul.innerHTML = String(found.length ? html`${found.map((x, i) => html`<li><span>${x.name}</span><button class="sm pri" data-act="placeUse" data-i="${i}">${t('ruta.placeAdd')}</button></li>`)}` : html`<li class="muted">${t('map.noResults')}</li>`);
});
on('click', 'placeUse', el => {
  const x = found[+el.dataset.i]; if (!x) return;
  if (!DB.countries[x.country]) return toast(t('ruta.place.noCountry', {name: x.short, c: cname(x.country)}));
  found = [];
  return addPlace({name: x.short, country: x.country, lat: +x.lat.toFixed(5), lon: +x.lon.toFixed(5)});
});
