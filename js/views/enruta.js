// En ruta: la pantalla del día. Dónde estás, siguiente parada, gasóleo, frontera y mantenimiento.
import {html} from '../html.js';
import {S, TERRAINS, scn, cname} from '../model.js';
import {compute} from '../calc.js';
import {checklist} from '../formalities.js';
import {tripDue} from '../maint.js';
import {stationFor, MONTHS} from '../climate.js';
import {kpi, options} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, sum} from '../util.js';
import {tripNow} from '../trip.js';

/** Posición guardada por escenario: tramo en el que estás y litros en el depósito. */
const pos = () => { const id = scn().id; S.trip ??= {}; return (S.trip[id] ??= {i: 0, fuel: null}); };

export function view() {
  const R = compute(scn()), V = S.vehicle, P = pos();
  if (!R.legs.length) return html`<h1>En ruta</h1><p class="muted">Este escenario no tiene tramos.</p>`;
  const i = Math.min(P.i, R.legs.length - 1), usable = R.cap - (+V.reserve || 0);
  const fuel = P.fuel ?? (i ? R.legs[i - 1].fuelEnd : R.fuel0);
  const due = V.maint?.tasks?.length && V.maint.odo != null ? tripDue(V.maint, R.legs, S.settings.start, R.cal.at(-1)?.to) : [];
  const T = tripNow(R, i, fuel, usable, checklist(R.legs), due), L = T.leg;
  const st = stationFor(L.A), month = new Date().getMonth();
  const FS = {ok: ['ok', 'Llegas con margen'], justo: ['warn', 'Llegas justo: llena aquí'], no: ['bad', 'No llegas: llena aquí o lleva bidones']};
  return html`<h1>En ruta</h1>
  <div class="card mgrid">
    <div><label for="tr_l">Litros ahora</label><input id="tr_l" type="number" inputmode="numeric" data-ch="tripFuel" value="${P.fuel ?? ''}" placeholder="${fmt(fuel)}"></div>
    <div><label for="tr_i">Estoy en</label><select id="tr_i" data-ch="tripLeg">${options(R.legs.map((r, k) => [String(k), `${k + 1}. ${r.A.name}`]), String(i))}</select></div>
    <div class="btns"><button class="sm" data-act="tripMove" data-d="-1" ${i ? '' : 'disabled'}>◀ Anterior</button><button class="sm pri" data-act="tripMove" data-d="1" ${i < R.legs.length - 1 ? '' : 'disabled'}>Llegué ▶</button></div>
  </div>
  <div class="kpis">
    ${kpi(fmt(T.km) + ' km', `hechos · quedan ${fmt(T.left)} km`)}
    ${kpi(T.range != null ? fmt(T.range) + ' km' : '—', `autonomía con ${fmt(fuel)} l`)}
  </div>
  <h2>Siguiente: ${L.B.name} <span class="small muted">· ${cname(L.B.country)}</span></h2>
  <p>${L.l.terrain === 'ferry' ? html`⛴ Ferri${L.ferryEur ? ` · ${fmt(L.ferryEur)} €` : ''}` : html`${fmt(L.km)} km · ${TERRAINS[L.l.terrain]} · ${fmt(L.liters)} l${L.toll ? ` · peaje ${fmt(L.toll, 2)} €` : ''}`}</p>
  <h2>Gasóleo</h2>
  ${T.fuelNext ? html`<div class="warn ${FS[T.fuelState]?.[0] === 'bad' ? 'bad' : FS[T.fuelState]?.[0] === 'ok' ? 'info' : ''}"><b>${FS[T.fuelState]?.[1] || ''}</b>. Próxima gasolinera segura: <b>${T.fuelNext.name}</b> a ${fmt(T.toFuel)} km (${fmt(T.need)} l).</div>` : html`<p class="muted">No hay más gasolineras seguras registradas en la ruta.</p>`}
  <h2>Próxima frontera</h2>
  ${T.nextBorder ? html`<p>${T.nextBorder.via === 'ferri' ? '⛴' : '🛂'} ${cname(T.nextBorder.from)} → ${cname(T.nextBorder.to)} · ${T.nextBorder.A.name} → ${T.nextBorder.B.name} · a ${fmt(sum(R.legs.slice(i, T.nextBorder.i).filter(r => r.l.terrain !== 'ferry').map(r => r.km)))} km · trámites ${T.nextBorder.done}/${T.nextBorder.steps.length} <a href="#fronteras">ver</a></p>` : html`<p class="muted">No quedan fronteras.</p>`}
  <h2>Mantenimiento</h2>
  ${!V.maint?.tasks?.length || V.maint.odo == null ? html`<p class="muted">Apunta los km y el último cambio de cada tarea en <a href="#mantenimiento">Mantenimiento</a>.</p>`
    : T.maint.length || T.overdue.length ? html`<ul class="dense">${T.overdue.map(x => html`<li class="bad">Pasado: ${x.t.name.split(':')[0]}</li>`)}${T.maint.map(x => html`<li>${x.inKm <= 0 ? 'Ahora' : `En ${fmt(x.inKm)} km`}: ${x.t.name.split(':')[0]}</li>`)}</ul>` : html`<p class="muted">Nada pendiente en lo que queda de viaje.</p>`}
  ${st ? html`<h2>Clima en ${st.name} (${MONTHS[month]})</h2><p>Máx. media ${fmt(st.tmax[month], 1)} °C · mín. media ${fmt(st.tmin[month], 1)} °C</p>` : ''}`;
}

on('change', 'tripLeg', el => { const P = pos(); P.i = +el.value; P.fuel = null; return commit(); });
on('change', 'tripFuel', el => { pos().fuel = el.value === '' ? null : +el.value; return commit(); });
on('click', 'tripMove', el => { const P = pos(); P.i = Math.max(0, P.i + +el.dataset.d); P.fuel = null; return commit(); });
