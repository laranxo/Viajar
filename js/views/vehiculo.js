// Vehículo: todos los datos editables y factores de consumo por terreno.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, TERRAINS, defaultVehicle} from '../model.js';
import {field, options} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {VEHICLE, FACTOR} from '../valid.js';
import {fmt, sum, uid, toast} from '../util.js';
import {genericMaint} from '../maint.js';
import {SITE_CATS} from '../sites.js';
import {askForum} from '../forum.js';
import {VTYPES, FUELS, NIGHTS, typePreset, vtype, routeProfile, tollClass, ferryClass, FERRY_CLASSES} from '../vehicles.js';

const TYPE_OPTS = Object.entries(VTYPES).map(([k, t]) => [k, `${t.icon} ${t.label}`]);
const AWD_OPTS = [['', 'Según el tipo'], ['1', 'Sí'], ['0', 'No']];
const GROUPS = [
  [['name', 'Nombre', 'text'], ['make', 'Marca y modelo', 'text'], ['year', 'Año'], ['engine', 'Motor', 'text'], ['power', 'Potencia (CV)']],
  [['length', 'Largo (m)'], ['width', 'Ancho (m)'], ['height', 'Alto (m)'], ['weight', 'Peso en orden de marcha (kg)'], ['mma', 'MMA (kg)'], ['axles', 'Ejes'], ['tyres', 'Neumáticos', 'text']],
  [['cons', 'Consumo de referencia (l/100 km)'], ['reserve', 'Reserva mínima (l)'], ['speed', 'Velocidad media (km/h)'], ['occupants', 'Ocupantes'], ['load', 'Factor por carga']],
  [['water', 'Depósito de agua (l)'], ['waterPP', 'Agua por persona y día (l)'], ['foodDays', 'Víveres para (días)']]
];

export function view() {
  const V = S.vehicle;
  return html`<h1>Vehículo</h1>
  <div class="card row">
    <div><label for="vehSel">Vehículo activo (${S.vehicles.length})</label><select id="vehSel" data-ch="vehSel">${options(S.vehicles.map(v => [v.id, v.name || 'Sin nombre']), S.vehicleId)}</select></div>
    <div><label for="vehNew">Nuevo</label><select id="vehNew" data-ch="vehNew">${options([['', '＋ Tipo…'], ...TYPE_OPTS], '')}</select></div>
    <button data-act="vehDup">Duplicar</button>${S.vehicles.length > 1 ? html`<button data-act="vehDel">Borrar</button>` : ''}
    ${hq('vehiculo.activo', true)}
  </div>
  <div class="card row">
    <div><label for="vehType">Tipo</label><select id="vehType" data-ch="vehType">${options(TYPE_OPTS, V.type)}</select></div>
    ${field('fuel', 'Combustible', V.fuel, 'select', Object.entries(FUELS), 'data-ch="vehicle"')}
    <div><label for="vehAwd">4x4 (${vtype(V).awd ? 'sí' : 'no'} según el tipo)</label><select id="vehAwd" data-ch="vehAwd">${options(AWD_OPTS, V.awd == null ? '' : V.awd ? '1' : '0')}</select></div>
    <div><label for="vehRent">De alquiler</label><select id="vehRent" data-ch="vehRent">${options([['0', 'No'], ['1', 'Sí']], V.rental ? '1' : '0')}</select></div>
    <button data-act="vehPreset">Valores típicos</button>
    ${hq('vehiculo.tipo', true)}
  </div>
  <p class="small muted">Ruta calculada como ${routeProfile(V) === 'hgv' ? 'camión (más de 3,5 t o 3 m de alto)' : 'turismo'}. Todos los cálculos usan el vehículo activo. ${hq('vehiculo.datos')}</p>
  ${GROUPS.map(g => html`<div class="card row">${g.map(([k, l, t = 'number']) => field(k, k === 'mma' && V.type === 'caravana' ? 'MMA del conjunto (kg)' : l, V[k], t, [], 'data-ch="vehicle"'))}${g === GROUPS[1] && V.type === 'caravana' ? field('trailer', 'MMA de la caravana (kg)', V.trailer, 'number', [], 'data-ch="vehicle"') : ''}${g === GROUPS[2] ? field('tanks', 'Depósitos (l, separados por +)', V.tanks.join(' + '), 'text', [], 'data-ch="tanks"') : ''}</div>`)}
  <h2>Noches y clases ${hq('vehiculo.noches')}</h2>
  <div class="card row">${Object.entries(NIGHTS).map(([k, l]) => field(k, l + ' (%)', V.nights[k], 'number', [], 'data-ch="nights"'))}
    <div><label for="vehToll">Peaje en Marruecos (ahora clase ${tollClass(V)})</label><select id="vehToll" data-ch="vehToll">${options([['', 'Según el tipo'], ['1', 'Clase 1'], ['2', 'Clase 2'], ['3', 'Clase 3']], V.tollClass ? String(V.tollClass) : '')}</select></div>
  </div>
  <p class="small muted">El presupuesto reparte las noches así: camping al precio del país, libre gratis y hotel por habitación doble. Ferris: se estima como ${FERRY_CLASSES[ferryClass(V)].label}.</p>
  <h2>Factor de consumo por terreno ${hq('vehiculo.factores')}</h2>
  <p class="small muted">Multiplica el consumo de referencia. Los valores iniciales son supuestos, no datos medidos: ajústalos con tus repostajes reales.</p>
  <div class="card row">${Object.keys(V.factors).map(k => field(k, TERRAINS[k], V.factors[k], 'number', [], 'data-ch="factor"'))}</div>
  <p class="small">Autonomía teórica con todos los depósitos: <b>${fmt((sum(V.tanks) - V.reserve) / V.cons * 100)} km</b> en carretera convencional.</p>
  ${askForum('compraventa', 'Vende o busca vehículo, equipo o compañeros de viaje')}`;
}

on('change', 'vehicle', el => {
  const k = el.dataset.k;
  if (el.type === 'number') return setNum(el, VEHICLE[k] || {}, v => { S.vehicle[k] = v; });
  S.vehicle[k] = el.value; return commit();
});
on('change', 'tanks', el => {
  const tanks = el.value.split('+').map(x => +x.trim().replace(',', '.')).filter(x => x > 0);
  if (!tanks.length) { toast('Depósitos: escribe al menos uno (p. ej. 300 + 100). Se mantiene el valor anterior.'); return render(); }
  S.vehicle.tanks = tanks; return commit();
});
on('change', 'nights', el => { S.vehicle.nights[el.dataset.k] = Math.max(0, +el.value || 0); return commit(); });
on('change', 'vehToll', el => { S.vehicle.tollClass = +el.value || null; return commit(); });
on('change', 'factor', el => setNum(el, FACTOR, v => { S.vehicle.factors[el.dataset.k] = v; }));

const addVehicle = v => { v.id = uid(); S.vehicles.push(v); S.vehicleId = v.id; return commit(); };
on('change', 'vehSel', el => { S.vehicleId = el.value; return commit(); });
on('click', 'vehDup', () => addVehicle({...structuredClone(S.vehicle), name: (S.vehicle.name || 'Vehículo') + ' (copia)'}));
on('change', 'vehNew', el => {
  const t = VTYPES[el.value];
  if (!t) return;
  S.settings.siteCats = [...t.sites]; // perfil de viajero: lo que se busca en la ruta
  toast(`Sitios en la ruta: ${t.sites.map(k => SITE_CATS[k].label.toLowerCase()).join(', ')} (cámbialos en Mapa o En ruta)`);
  return addVehicle({...defaultVehicle(), make: '', year: null, engine: '', power: null, tyres: '', weight: null, maint: genericMaint(el.value),
    ...typePreset(el.value), name: `${t.label} ${S.vehicles.length + 1}`});
});
on('change', 'vehType', el => { S.vehicle.type = el.value; return commit(); });
on('change', 'vehRent', el => { S.vehicle.rental = el.value === '1'; return commit(); });
on('change', 'vehAwd', el => { S.vehicle.awd = el.value === '' ? null : el.value === '1'; return commit(); });
on('click', 'vehPreset', () => {
  const t = vtype(S.vehicle);
  if (!confirm(`¿Poner los valores típicos de «${t.label}» (medidas, consumo, depósitos, velocidad, agua, combustible y reparto de noches)? Nombre, marca y mantenimiento no se tocan.`)) return;
  Object.assign(S.vehicle, typePreset(S.vehicle.type));
  toast('Valores típicos puestos: corrígelos con los tuyos');
  return commit();
});
on('click', 'vehDel', () => {
  if (S.vehicles.length < 2 || !confirm(`¿Borrar el vehículo «${S.vehicle.name}»?`)) return;
  S.vehicles = S.vehicles.filter(v => v.id !== S.vehicleId);
  S.vehicleId = S.vehicles[0].id;
  toast('Vehículo borrado');
  return commit();
});
