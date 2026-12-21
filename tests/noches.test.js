// Reparto de noches en Presupuesto › Parámetros (de cómo se viaja, no del vehículo) y datos del vehículo en bloques
// plegables con su título y su «?» (Manu, 2026-12-21). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, input, toasts} from './helpers.mjs';
import {S, setState} from '../js/model.js';
import {handler} from '../js/events.js';
import {VTYPES} from '../js/vehicles.js';
import {setProOn} from '../js/apoyo.js';
import * as presupuesto from '../js/views/presupuesto.js';
import * as vehiculo from '../js/views/vehiculo.js';

const click = (act, dataset = {}) => handler('click', act)({dataset});
const nightFields = h => [...String(h).matchAll(/data-k="(\w+)" [^>]*data-ch="nights"/g)].map(m => m[1]);

test('Presupuesto › Parámetros pide el reparto de noches; Vehículo ya no', () => {
  fresh();
  assert.deepEqual(nightFields(presupuesto.view()), ['camping', 'libre', 'hotel']);
  assert.match(String(presupuesto.view()), /Noches: camping al precio del país/);
  assert.deepEqual(nightFields(vehiculo.view()), []);
  assert.doesNotMatch(String(vehiculo.view()), /Noches y clases/);
});

test('cambiar el reparto: se guarda en los ajustes; un número que no vale avisa y deja el anterior', async () => {
  fresh();
  await handler('change', 'nights')(input('40', {k: 'hotel'}));
  assert.equal(S.settings.nights.hotel, 40);
  await handler('change', 'nights')(input('', {k: 'libre'}));
  assert.equal(S.settings.nights.libre, 0, 'vacío = 0');
  await handler('change', 'nights')(input('-5', {k: 'hotel', label: 'Hotel'}));
  assert.equal(S.settings.nights.hotel, 40);
  assert.match(toasts.at(-1), /Hotel/);
});

test('añadir o cambiar de vehículo no cambia las noches (solo las propone el primer uso)', async () => {
  fresh();
  S.settings.nights = {camping: 10, libre: 90, hotel: 0};
  const first = S.vehicleId;
  await click('vehNew', {k: 'moto'});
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

test('Vehículo: los datos en 4 bloques con título y «?», abiertos de serie; peaje y ferri en Medidas', () => {
  fresh();
  const h = String(vehiculo.view());
  const heads = [...h.matchAll(/<h2>([^<]+?) <button[^>]*data-hq="(vehiculo\.\w+)"/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(heads.slice(0, 4), [['Identificación', 'vehiculo.ident'], ['Medidas y peso', 'vehiculo.medidas'], ['Consumo y depósitos', 'vehiculo.consumo'], ['Agua y víveres', 'vehiculo.agua']]);
  const block = id => h.slice(h.indexOf(`data-hq="vehiculo.${id}"`), h.indexOf('<h2>', h.indexOf(`data-hq="vehiculo.${id}"`)));
  assert.match(block('ident'), /data-k="name"[^]*data-k="power"/);
  assert.match(block('medidas'), /data-k="axles"[^]*id="vehToll"[^]*Ferris: se estima como/);
  assert.match(block('consumo'), /data-k="cons"[^]*data-ch="tanks"/);
  assert.match(block('agua'), /data-k="water"[^]*data-k="foodDays"/);
  assert.doesNotMatch(h, /data-hq="vehiculo\.(datos|noches)"/);
});

test('sin sitio para otro vehículo (Pro encendida, gratis en el límite): no se añade ni cambian los sitios', async () => {
  fresh();
  await click('vehNew', {k: 'camion'}); // el primero propio (el de ejemplo no cuenta)
  const sites = ['agua'], n = S.vehicles.length;
  S.settings.siteCats = [...sites];
  setProOn(true);
  try { await click('vehNew', {k: 'coche'}); } finally { setProOn(false); }
  assert.equal(S.vehicles.length, n);
  assert.deepEqual(S.settings.siteCats, sites);
  assert.match(toasts.at(-1), /\d/, 'avisa del límite');
});

test('Vehículo a pie: solo el peso total con el equipaje en Medidas, sin peaje', async () => {
  fresh();
  await click('vehNew', {k: 'pie'});
  const h = String(vehiculo.view());
  assert.match(h, /<h2>Medidas y peso [^]*Peso total con equipaje/);
  assert.doesNotMatch(h, /data-k="length"|id="vehToll"|data-ch="tanks"/);
  assert.match(h, /<h2>Velocidad y ocupantes /);
});

test('Vehículo en bici: «Velocidad y ocupantes», sin peaje ni depósitos, y lo que no paga', async () => {
  fresh();
  await click('vehNew', {k: 'bici'});
  const h = String(vehiculo.view());
  assert.match(h, /<h2>Velocidad y ocupantes /);
  assert.match(h, /Sin motor no hay combustible, peajes, viñetas ni permiso de conducir\./);
  assert.match(h, /Ferris: se estima como/);
  assert.doesNotMatch(h, /id="vehToll"|data-ch="tanks"|data-k="cons"/);
});
