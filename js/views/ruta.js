// Ruta: tramos del escenario, días por país y lugares nuevos.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, scn, cname, newScenario} from '../model.js';
import {compute} from '../calc.js';
import {legKm} from '../geo.js';
import {updateLegs} from '../online.js';
import {placeOptions, options, countryOptions} from '../components.js';
import {checkLatLon} from '../valid.js';
import {on, commit} from '../events.js';
import {$, toast, uid, fmt} from '../util.js';
import {stages} from '../stages.js';
import {askForum} from '../forum.js';
import {sitesOnRoute, savedSites} from '../sitesui.js';
import {SITE_CATS, siteName} from '../sites.js';
import {nightMix} from '../vehicles.js';

/** Km al día de las etapas: los tuyos o, si no, 5 horas a tu velocidad media. */
export const stageKm = () => +S.settings.stageKm || Math.round((+S.vehicle.speed || 70) * 5 / 10) * 10;
/** Dónde se busca dormir: camping o área si duermes en el vehículo, hotel si duermes fuera. */
const sleepCats = () => { const N = nightMix(S.vehicle); return [...(N.camping + N.libre > 0 ? ['pernocta'] : []), ...(N.hotel > 0 ? ['hotel'] : [])]; };

/** Etapas por días con dónde dormir y la luz del día. */
function stagesView(R) {
  const cats = sleepCats(), have = !!savedSites()?.items.length, kmDay = stageKm();
  const list = stages(R.legs, kmDay, S.settings.start, have ? sitesOnRoute(R.legs, cats, 10) : []);
  const day = d => d.toLocaleDateString('es-ES', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'});
  return html`<h2>Etapas por días ${hq('ruta.etapas')}</h2>
  <div class="row"><div><label for="stk">Máximo de km al día</label><input id="stk" type="number" inputmode="numeric" data-ch="stageKm" value="${S.settings.stageKm || ''}" placeholder="${kmDay}"></div></div>
  <p class="small muted">${list.length} etapas. Al final de cada una, ${cats.map(c => SITE_CATS[c].label.toLowerCase()).join(' u ')} a menos de 10 km de la ruta (hasta 40 km antes o 15 después) entre los sitios de OpenStreetMap descargados; el sol, en hora local y calculado (sin conexión). Un ferri de 8 h o más es una noche a bordo.${!have ? ' Aún no hay sitios descargados: hazlo en Mapa o En ruta para ver dónde dormir.' : ''}${cats.includes('hotel') && !(S.settings.siteCats || []).includes('hotel') ? ' Para ver hoteles, elige «Hotel o albergue» en los sitios y actualízalos.' : ''}</p>
  <details class="card" ${list.length <= 12 ? 'open' : ''}><summary>${list.length} días, del ${list.length ? day(list[0].date) : ''} al ${list.length ? day(list.at(-1).date) : ''}</summary>
  <ol class="dense">${list.map(s => html`<li><b>${day(s.date)}</b> · ${s.ferry ? 'noche en el ferri' : `${fmt(s.km)} km`} · ${s.from} → ${s.to}${s.ferries ? ' (con ferri)' : ''}
    ${s.sun?.rise ? html` <span class="small muted">☀ ${s.sun.rise}–${s.sun.set}</span>` : ''}
    ${s.ferry ? '' : s.sleep.length ? html`<br><span class="small">Dormir: ${s.sleep.map(x => `${SITE_CATS[x.p.cat].icon} ${siteName(x.p)} (${Math.abs(x.d) < 1 ? 'aquí' : x.d < 0 ? `${fmt(-x.d)} km antes` : `${fmt(x.d)} km después`}${x.off >= 1 ? `, desvío ${fmt(x.off)} km` : ''})`).join(' · ')}</span>`
      : have ? html`<br><span class="small bad">Sin sitio para dormir conocido cerca: busca en el mapa o acorta la etapa.</span>` : ''}</li>`)}</ol></details>`;
}

const NUM_FIELDS = ['km', 'toll', 'ferryEur'];

export function view() {
  const sc = scn(), R = compute(sc);
  const rows = sc.legs.map((l, i) => {
    const r = R.legs.find(x => x.i === i) || {}, k = legKm(l), ferry = l.terrain === 'ferry';
    return html`<tr data-i="${i}">
      <td>${i + 1}</td>
      <td><select data-f="a" data-ch="leg" aria-label="Desde">${placeOptions(l.a)}</select></td>
      <td><select data-f="b" data-ch="leg" aria-label="Hasta">${placeOptions(l.b)}</select></td>
      <td><select data-f="terrain" data-ch="leg" aria-label="Tipo">${options(Object.entries(TERRAINS), l.terrain)}</select></td>
      <td class="n">${ferry ? '—' : html`<input type="number" data-f="km" data-ch="leg" placeholder="${k.km}" value="${l.km ?? ''}" style="width:80px" aria-label="km"><br><span class="small muted">${k.src === 'osrm' ? 'real ' + k.date : k.src}</span>`}</td>
      <td class="n">${ferry
        ? html`<input type="number" data-f="ferryEur" data-ch="leg" placeholder="${r.ferryEur ? Math.round(r.ferryEur) : '?'}" value="${l.ferryEur ?? ''}" style="width:80px" aria-label="Ferri €">`
        : html`<input type="number" data-f="toll" data-ch="leg" placeholder="${r.toll ? Math.round(r.toll) : 0}" value="${l.toll ?? ''}" style="width:80px" aria-label="Peaje €">`}</td>
      <td><button class="sm" data-act="legUp" aria-label="Subir tramo">↑</button> <button class="sm" data-act="legDel" aria-label="Borrar tramo">✕</button></td>
    </tr>`;
  });
  return html`<h1>Ruta</h1>
  <div class="card row">
    <div><label for="nm">Nombre del escenario</label><input id="nm" data-ch="scnName" value="${sc.name}" style="width:min(420px,80vw)"></div>
    <div><label for="preset">Cargar ruta base</label><select id="preset" data-ch="preset"><option value="">—</option>${options(DB.routes.map(r => [r.id, r.name]))}</select></div>
    ${hq('ruta.nombre', true)}
  </div>
  <h2>Tramos ${hq('ruta.tramos')}</h2>
  <div class="scroll"><table class="legs stack"><thead><tr><th>#</th><th>Desde</th><th>Hasta</th><th>Tipo</th><th class="n">km</th><th class="n">Peaje € / Ferri €</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="row"><button data-act="legAdd">Añadir tramo</button><button class="pri" data-act="legsReal">Calcular km reales (con conexión)</button></div>
  <p class="small muted">Los km vacíos usan la ruta real si ya se calculó o una estimación en línea recta × 1,25. Escribe un valor para fijarlo a mano. OSRM usa perfil de coche: no tiene en cuenta altura ni peso (para eso, el planificador del Mapa con OpenRouteService camión).</p>
  ${stagesView(R)}
  <h2>Días por país ${hq('ruta.dias')}</h2>
  <div class="row">${R.visited.map(c => html`<div><label for="d_${c}">${cname(c)}</label><input type="number" id="d_${c}" data-c="${c}" data-ch="days" value="${sc.days[c] || 0}"></div>`)}</div>
  ${askForum('planificar', 'Pregunta a otros viajeros')}
  <h2>Lugar nuevo ${hq('ruta.lugar')}</h2>
  <div class="card row" id="newPlace">
    <div><label for="pn">Nombre</label><input id="pn"></div>
    <div><label for="pc">País</label><select id="pc">${countryOptions()}</select></div>
    <div><label for="pla">Latitud</label><input id="pla" type="number" step="0.0001"></div>
    <div><label for="plo">Longitud</label><input id="plo" type="number" step="0.0001"></div>
    <button data-act="placeAdd">Añadir lugar</button>
  </div>`;
}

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
on('change', 'days', el => { scn().days[el.dataset.c] = +el.value || 0; return commit(); });
on('click', 'legDel', el => { scn().legs.splice(legIndex(el), 1); return commit(); });
on('click', 'legUp', el => {
  const L = scn().legs, i = legIndex(el);
  if (i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
  return commit();
});
on('click', 'legAdd', () => {
  const L = scn().legs, last = L.at(-1);
  L.push({a: last?.b || 'ALG', b: last?.b || 'TNM', terrain: 'convencional', km: null, toll: null, ferryEur: null});
  return commit();
});
on('click', 'legsReal', async () => {
  if (!navigator.onLine) return toast('Sin conexión.');
  toast('Calculando…');
  const n = await updateLegs(scn(), (i, t) => toast(`Tramo ${i} de ${t}`));
  toast(`${n} tramos actualizados.`);
  return commit();
});
on('click', 'placeAdd', () => {
  const name = $('#pn').value.trim(), pos = checkLatLon($('#pla').value, $('#plo').value);
  if (!name) return toast('Falta el nombre.');
  if (!pos.ok) return toast(pos.msg + '.');
  S.customPlaces.push({id: 'U_' + uid(), name, country: $('#pc').value, lat: pos.lat, lon: pos.lon, type: 'usuario', region: ''});
  return commit();
});
