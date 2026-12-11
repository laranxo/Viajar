// Vehículo: todos los datos editables y factores de consumo por terreno.
import {html} from '../html.js';
import {S, TERRAINS, defaultVehicle} from '../model.js';
import {field, options} from '../components.js';
import {on, commit} from '../events.js';
import {fmt, sum, uid, toast} from '../util.js';
import {emptyMaint} from '../maint.js';

const GROUPS = [
  [['name', 'Nombre', 'text'], ['make', 'Marca y modelo', 'text'], ['year', 'Año'], ['engine', 'Motor', 'text'], ['power', 'Potencia (CV)'], ['fuel', 'Combustible', 'text']],
  [['length', 'Largo (m)'], ['width', 'Ancho (m)'], ['height', 'Alto (m)'], ['weight', 'Peso en orden de marcha (kg)'], ['mma', 'MMA (kg)'], ['axles', 'Ejes'], ['tyres', 'Neumáticos', 'text']],
  [['cons', 'Consumo de referencia (l/100 km)'], ['reserve', 'Reserva mínima (l)'], ['speed', 'Velocidad media (km/h)'], ['occupants', 'Ocupantes'], ['load', 'Factor por carga']],
  [['water', 'Depósito de agua (l)'], ['waterPP', 'Agua por persona y día (l)'], ['foodDays', 'Víveres para (días)']]
];

export function view() {
  const V = S.vehicle;
  return html`<h1>Vehículo</h1>
  <div class="card row">
    <div><label for="vehSel">Vehículo activo (${S.vehicles.length})</label><select id="vehSel" data-ch="vehSel">${options(S.vehicles.map(v => [v.id, v.name || 'Sin nombre']), S.vehicleId)}</select></div>
    <button data-act="vehDup">Duplicar</button><button data-act="vehNew">Nuevo</button>${S.vehicles.length > 1 ? html`<button data-act="vehDel">Borrar</button>` : ''}
  </div>
  <p class="small muted">Todos los cálculos (combustible, autonomía, presupuesto) usan el vehículo activo. «Nuevo» parte de valores vacíos con los factores de terreno por defecto; «Duplicar» copia el activo para cambiar solo lo que difiera.</p>
  ${GROUPS.map(g => html`<div class="card row">${g.map(([k, l, t = 'number']) => field(k, l, V[k], t, [], 'data-ch="vehicle"'))}${g === GROUPS[2] ? field('tanks', 'Depósitos (l, separados por +)', V.tanks.join(' + '), 'text', [], 'data-ch="tanks"') : ''}</div>`)}
  <h2>Factor de consumo por terreno</h2>
  <p class="small muted">Multiplica el consumo de referencia. Los valores iniciales son supuestos, no datos medidos: ajústalos con tus repostajes reales.</p>
  <div class="card row">${Object.keys(V.factors).map(k => field(k, TERRAINS[k], V.factors[k], 'number', [], 'data-ch="factor"'))}</div>
  <p class="small">Autonomía teórica con todos los depósitos: <b>${fmt((sum(V.tanks) - V.reserve) / V.cons * 100)} km</b> en carretera convencional.</p>`;
}

on('change', 'vehicle', el => { S.vehicle[el.dataset.k] = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value; return commit(); });
on('change', 'tanks', el => { S.vehicle.tanks = el.value.split('+').map(x => +x.trim()).filter(x => x > 0); return commit(); });
on('change', 'factor', el => { S.vehicle.factors[el.dataset.k] = +el.value; return commit(); });

const addVehicle = v => { v.id = uid(); S.vehicles.push(v); S.vehicleId = v.id; return commit(); };
on('change', 'vehSel', el => { S.vehicleId = el.value; return commit(); });
on('click', 'vehDup', () => addVehicle({...structuredClone(S.vehicle), name: (S.vehicle.name || 'Vehículo') + ' (copia)'}));
on('click', 'vehNew', () => {
  const d = defaultVehicle();
  return addVehicle({...d, name: 'Vehículo ' + (S.vehicles.length + 1), make: '', year: null, engine: '', power: null, tyres: '', length: null, width: null, height: null, cons: 10, tanks: [60], reserve: 10, speed: 80, maint: emptyMaint()});
});
on('click', 'vehDel', () => {
  if (S.vehicles.length < 2 || !confirm(`¿Borrar el vehículo «${S.vehicle.name}»?`)) return;
  S.vehicles = S.vehicles.filter(v => v.id !== S.vehicleId);
  S.vehicleId = S.vehicles[0].id;
  toast('Vehículo borrado');
  return commit();
});
