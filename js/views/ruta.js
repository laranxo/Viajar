// Ruta: tramos del escenario, días por país y lugares nuevos.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, DB, TERRAINS, scn, cname, newScenario} from '../model.js';
import {compute} from '../calc.js';
import {legKm} from '../geo.js';
import {updateLegs} from '../online.js';
import {placeOptions, options, countryOptions} from '../components.js';
import {on, commit} from '../events.js';
import {$, toast, uid} from '../util.js';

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
  <h2>Días por país ${hq('ruta.dias')}</h2>
  <div class="row">${R.visited.map(c => html`<div><label for="d_${c}">${cname(c)}</label><input type="number" id="d_${c}" data-c="${c}" data-ch="days" value="${sc.days[c] || 0}"></div>`)}</div>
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
  const name = $('#pn').value.trim(), lat = +$('#pla').value, lon = +$('#plo').value;
  if (!name || !lat || !lon) return toast('Faltan nombre, latitud o longitud.');
  S.customPlaces.push({id: 'U_' + uid(), name, country: $('#pc').value, lat, lon, type: 'usuario', region: ''});
  return commit();
});
