// Reparto de noches en Presupuesto › Parámetros (de cómo se viaja, no del vehículo) y datos del vehículo en bloques
// plegables con su título y su «?» (Manu, 2026-12-21). Ejecutar: npm test
import {open, save} from './ventana.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, input, toasts} from './helpers.mjs';
import {S, setState, scn} from '../js/model.js';
import {handler} from '../js/events.js';
import {VTYPES} from '../js/vehicles.js';
import {setProOn} from '../js/apoyo.js';
import * as presupuesto from '../js/views/presupuesto.js';
import * as vehiculo from '../js/views/vehiculo.js';

const click = (act, dataset = {}) => handler('click', act)({dataset});
const newVeh = type => { open('vehAdd'); return save({type}); };
const nightFields = h => [...String(h).matchAll(/data-k="(\w+)" [^>]*data-ch="nights"/g)].map(m => m[1]);

test('Presupuesto › Parámetros pide el reparto de noches; Vehículo ya no', () => {
  fresh();
  assert.deepEqual(nightFields(presupuesto.view()), ['camping', 'libre', 'hotel']);
  assert.match(String(presupuesto.view()), /Noches: camping al precio del país/);
  assert.deepEqual(nightFields(vehiculo.view()), []);
  assert.doesNotMatch(String(vehiculo.view()), /Noches y clases/);
});

test('cambiar el reparto: se guarda en la ruta en uso, no en las demás; un número que no vale avisa y deja el anterior', async () => {
  fresh();
  const general = structuredClone(S.settings.nights);
  await handler('change', 'nights')(input('40', {k: 'hotel'}));
  assert.equal(scn().nights.hotel, 40);
  await handler('change', 'nights')(input('', {k: 'libre'}));
  assert.equal(scn().nights.libre, 0, 'vacío = 0');
  await handler('change', 'nights')(input('-5', {k: 'hotel', label: 'Hotel'}));
  assert.equal(scn().nights.hotel, 40);
  assert.match(toasts.at(-1), /Hotel/);
  assert.deepEqual(S.settings.nights, general, 'las demás rutas, como estaban');
});

test('añadir o cambiar de vehículo no cambia las noches (solo las propone el primer uso)', async () => {
  fresh();
  S.settings.nights = {camping: 10, libre: 90, hotel: 0};
  const first = S.vehicleId;
  await newVeh('moto');
  assert.equal(S.vehicle.type, 'moto');
  assert.deepEqual(S.settings.siteCats, VTYPES.moto.sites, 'los sitios, como antes, sí');
  assert.deepEqual(S.settings.nights, {camping: 10, libre: 90, hotel: 0}, 'la moto de un amigo para el convoy no cambia cómo duermes');
  assert.ok(!('nights' in S.vehicle), 'el vehículo nuevo no lleva noches');
  await handler('change', 'vehSel')({value: first, dataset: {}});
  assert.equal(S.vehicleId, first);
  assert.deepEqual(S.settings.nights, {camping: 10, libre: 90, hotel: 0});
  const conf = globalThis.confirm; globalThis.confirm = () => true;
  await click('vehPreset');
  globalThis.confirm = conf;
  assert.deepEqual(S.settings.nights, {camping: 10, libre: 90, hotel: 0}, '«Valores típicos» no toca cómo duermes');
});

test('reparto guardado roto o raro: vuelve al de serie sin perder lo que vale', () => {
  setState({v: 8, settings: {nights: 'mal'}});
  assert.deepEqual(S.settings.nights, {camping: 100, libre: 0, hotel: 0});
  setState({v: 8, settings: {nights: {camping: -3, libre: 'x', hotel: 250}}});
  assert.deepEqual(S.settings.nights, {camping: 0, libre: 0, hotel: 250}, 'los que no valen a 0; los que valen se quedan');
  setState({v: 7, vehicleId: 'v1', vehicles: [{id: 'v1', type: 'coche', nights: {camping: 0, libre: 20, hotel: 80}}]});
  assert.deepEqual(S.settings.nights, {camping: 0, libre: 20, hotel: 80}, 'un estado de antes se migra al abrir');
  assert.ok(!('nights' in S.vehicle));
  setState(null);
});

test('Vehículo: lo imprescindible arriba (8 datos) y el resto en bloques dentro de «Más datos»; lo típico, marcado', async () => {
  fresh();
  let h = String(vehiculo.view());
  const heads = [...h.matchAll(/<h[23]>([^<]+?) <button[^>]*data-hq="(vehiculo\.\w+)"/g)].map(m => m[2]);
  assert.deepEqual(heads, ['basico', 'mas', 'ident', 'tipo', 'medidas', 'consumo', 'agua', 'factores', 'convoy'].map(x => `vehiculo.${x}`));
  const block = id => h.slice(h.indexOf(`data-hq="vehiculo.${id}"`)).split(/<h[23]>/)[0];
  const ks = b => [...b.matchAll(/ id="(veh\w+)"|data-k="(\w+)"/g)].map(m => m[1] || m[2]);
  assert.deepEqual(ks(block('basico')), ['vehType', 'fuel', 'length', 'width', 'height', 'mma', 'cons', 'tanks']);
  assert.match(block('basico'), /Ferris: se estima como/);
  assert.match(block('ident'), /data-k="name"[^]*data-k="power"/);
  assert.match(block('medidas'), /data-k="axles"[^]*id="vehToll"/);
  assert.match(block('consumo'), /data-k="reserve"[^]*data-k="load"/);
  assert.match(block('agua'), /data-k="water"[^]*data-k="foodDays"/);
  assert.doesNotMatch(h, /class="typ"/, 'los datos del vehículo de ejemplo son los suyos');
  // uno nuevo: los 6 números de arriba, típicos; al cambiar uno, deja de estarlo
  await newVeh('furgoneta'); h = String(vehiculo.view());
  assert.equal(block('basico').match(/class="typ"/g).length, 6); assert.match(h, /6 datos son estimados/);
  await handler('change', 'vehicle')({dataset: {k: 'cons', num: ''}, value: '9,5', labels: []}); h = String(vehiculo.view());
  assert.equal(block('basico').match(/class="typ"/g).length, 5);
  // al cambiar de tipo, lo estimado pasa al tipo nuevo y lo tuyo se queda
  await handler('change', 'vehType')({value: 'coche', dataset: {}});
  assert.deepEqual([S.vehicle.length, S.vehicle.tanks, S.vehicle.cons], [4.5, [50], 9.5]);
  await handler('change', 'vehType')({value: 'bici', dataset: {}}); await handler('change', 'vehType')({value: 'furgoneta', dataset: {}});
  assert.deepEqual([S.vehicle.length, S.vehicle.tanks, S.vehicle.water, S.vehicle.cons], [6, [75], 80, 9.5]);
  await click('vehOwn'); assert.doesNotMatch(String(vehiculo.view()), /class="typ"/, 'confirmados');
  // el de ejemplo: «Es el mío» no marca nada; «Valores típicos», sí
  setState(null); await click('vehMine'); assert.doesNotMatch(String(vehiculo.view()), /class="typ"/);
  const conf = globalThis.confirm; globalThis.confirm = () => true; await click('vehPreset'); globalThis.confirm = conf;
  assert.match(String(vehiculo.view()), /class="typ"/);
  S.vehicle.type = 'nave'; assert.match(String(vehiculo.view()), /id="vehType"/, 'un tipo de una versión más nueva no rompe la pantalla');
  // a pie: tipo y peso arriba, y ningún bloque desaparece
  await newVeh('pie'); h = String(vehiculo.view());
  assert.deepEqual(ks(block('basico')), ['vehType', 'mma']);
  assert.match(block('medidas'), /class="small muted miss"/);
  setState(null);
});

test('sin sitio para otro vehículo (Pro encendida, gratis en el límite): no se añade ni cambian los sitios', async () => {
  fresh();
  await newVeh('camion'); // el primero propio (el de ejemplo no cuenta)
  const sites = ['agua'], n = S.vehicles.length;
  S.settings.siteCats = [...sites];
  setProOn(true);
  try { await newVeh('coche'); } finally { setProOn(false); }
  assert.equal(S.vehicles.length, n);
  assert.deepEqual(S.settings.siteCats, sites);
  assert.match(toasts.at(-1), /\d/, 'avisa del límite');
});

test('Vehículo a pie: solo el peso total con el equipaje en lo imprescindible, sin peaje', async () => {
  fresh();
  await newVeh('pie');
  const h = String(vehiculo.view());
  assert.match(h, /data-hq="vehiculo.basico"[^]*Peso total con equipaje/);
  assert.doesNotMatch(h, /data-k="length"|id="vehToll"|data-ch="tanks"/);
  assert.match(h, /<h3>Velocidad y ocupantes /);
});

test('Vehículo en bici: «Velocidad y ocupantes», sin peaje ni depósitos, y lo que no paga', async () => {
  fresh();
  await newVeh('bici');
  const h = String(vehiculo.view());
  assert.match(h, /<h3>Velocidad y ocupantes /);
  assert.match(h, /Sin motor no hay combustible, peajes, viñetas ni permiso de conducir\./);
  assert.match(h, /Ferris: se estima como/);
  assert.doesNotMatch(h, /id="vehToll"|data-ch="tanks"|data-k="cons"/);
});
