// Recambios y talleres para cualquier marca (js/brands.js, js/workshops.js, Mantenimiento y Países). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, applyUserEdits, DB, S, datum} from '../js/model.js';
import {brandOf, brandRegex, hasBrand, otherBrandDatum, webSearchUrl} from '../js/brands.js';
import {typePreset} from '../js/vehicles.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));
const V = (type, make) => ({...typePreset(type), make});

test('la marca sale de «Marca y modelo», sea cual sea', () => {
  const b = (type, make) => { const x = brandOf(V(type, make), DB.brands); return x && [x.id, x.name, !!x.info]; };
  assert.deepEqual(b('camion', 'Iveco Eurocargo 95E21W 4x4'), ['iveco', 'Iveco', true]);
  assert.deepEqual(b('camion', 'MAN TGM 13.290 4x4'), ['man', 'MAN', true]);
  assert.deepEqual(b('camion', 'Unimog U4000'), ['mercedes', 'Mercedes-Benz', true]);
  assert.deepEqual(b('furgoneta', 'VW Crafter'), ['volkswagen', 'Volkswagen', true]);
  assert.deepEqual(b('autocaravana', 'Citroën Jumper'), ['stellantis', 'Citroën', true], 'grupo: se ve la marca que escribiste');
  assert.deepEqual(b('camion', 'Volvo FL'), ['volvo', 'Volvo Trucks', true]);
  assert.deepEqual(b('coche', 'Volvo XC90'), ['volvo', 'Volvo', false], 'Volvo Trucks solo para camiones');
  assert.deepEqual(b('coche', 'Renault Kangoo'), ['renault', 'Renault', false]);
  assert.deepEqual(b('coche', 'Toyota Land Cruiser'), ['toyota', 'Toyota', false], 'sin ficha: la primera palabra');
  assert.deepEqual(b('moto', 'KTM 890 Adventure'), ['ktm', 'KTM', false]);
  assert.equal(brandOf(V('coche', ''), DB.brands), null);
  assert.equal(brandOf(V('coche', '  '), DB.brands), null);
});

test('cada ficha de marca tiene fuente con URL y, si lo hay, buscador oficial', () => {
  assert.ok(DB.brands.length >= 9);
  for (const x of DB.brands) {
    assert.match(x.url, /^https:\/\//, x.id);
    assert.ok(x.source_name && x.consulted && x.reliability && x.notes, x.id);
    assert.ok(!x.locator || /^https:\/\//.test(x.locator), x.id);
    assert.ok(x.match.every(m => m === m.toLowerCase()), x.id);
  }
  assert.equal(DB.brands.find(x => x.id === 'iveco').phone, '00800 48326 000');
});

test('OpenStreetMap: la marca como palabra («MAN» sí, «Hermann» no)', () => {
  const man = brandOf(V('camion', 'MAN TGM'), DB.brands);
  assert.equal(brandRegex(man), '(^|[ -])(man)([ -]|$)');
  assert.ok(hasBrand({name: 'MAN Truck & Bus Service'}, man));
  assert.ok(hasBrand({brand: 'MAN'}, man));
  assert.ok(!hasBrand({name: 'Hermann Werkstatt'}, man));
  const cit = brandOf(V('furgoneta', 'Citroën Jumper'), DB.brands);
  assert.ok(hasBrand({name: 'Garage Citroën Durand'}, cit), 'sin tildes');
  assert.ok(hasBrand({operator: 'Fiat Professional'}, cit), 'todas las marcas del grupo');
  assert.equal(brandRegex(null), '');
  assert.equal(webSearchUrl('Toyota concesionario Marruecos'), 'https://duckduckgo.com/?q=Toyota%20concesionario%20Marruecos');
});

test('Países: el resumen Iveco solo sale si tu vehículo es Iveco', () => {
  const x = DB.data.find(d => d.id === 'MA.mantenimiento.iveco');
  assert.equal(otherBrandDatum(x, DB.brands, brandOf(V('camion', 'Iveco Daily'), DB.brands)), false);
  assert.equal(otherBrandDatum(x, DB.brands, brandOf(V('camion', 'MAN TGM'), DB.brands)), true);
  assert.equal(otherBrandDatum(x, DB.brands, null), true);
  assert.equal(otherBrandDatum(DB.data.find(d => d.id === 'MA.vida.camping_noche'), DB.brands, null), false);
});

test('Recambios y talleres: fichas, ficha de marca y botón según la marca del vehículo', async () => {
  await import('./helpers.mjs'); // window, matchMedia… falsos
  const W = await import('../js/workshops.js'), M = await import('../js/views/mantenimiento.js'), P = await import('../js/views/paises.js');
  setState(null); S.scenarios.push(newScenario(DB.routes[0])); S.active = S.scenarios[0].id;
  // el Xeito (Iveco): fichas Iveco, IANS, resumen del país y plan del manual
  let h = String(W.workshopsView());
  assert.match(h, /Tu marca: Iveco/);
  assert.match(h, /00800 48326 000/);
  assert.match(h, /href="https:\/\/dealerlocator\.iveco\.com"/);
  assert.match(h, /duckduckgo\.com\/\?q=Iveco/);
  assert.match(h, /Buscar Iveco y talleres de camión en OpenStreetMap/);
  assert.ok(W.workshopsOf('MA').some(w => w.brand === 'iveco'));
  assert.ok(datum('MA.mantenimiento.iveco'));
  S.vehicle.maint.tasks = [];
  assert.match(String(M.view()), /data-act="mLoad"/);
  // un Toyota: nada de Iveco; su búsqueda web y en OpenStreetMap por su nombre
  Object.assign(S.vehicle, {type: 'coche', make: 'Toyota Land Cruiser', mma: 3000});
  h = String(W.workshopsView());
  assert.doesNotMatch(h, /Iveco|IVECO|00800 48326/);
  assert.match(h, /Tu marca: Toyota/);
  assert.match(h, /Aún no tenemos el buscador ni la asistencia de Toyota/);
  assert.match(h, /Buscar Toyota y talleres de coche en OpenStreetMap/);
  assert.ok(!W.workshopsOf('MA').length);
  assert.doesNotMatch(String(M.view()), /data-act="mLoad"/, 'el plan del manual Iveco solo para un Iveco');
  assert.doesNotMatch(String(P.view()), /Recambios Iveco/);
  // tus talleres valen para cualquier marca; la búsqueda de OSM de otra marca no se mezcla
  S.customWorkshops.push({id: 'U_1', country: 'MA', name: 'Taller Ahmed', kind: 'taller', source: 'usuario', status: 'usuario'});
  S.live.osmShops = {MA: {date: '2026-12-18', kind: 'coche', brand: 'iveco', items: [{id: 'OSM_node_1', country: 'MA', name: 'X', kind: 'taller', source: 'osm'}]}};
  applyUserEdits(); // tus datos sobre la base
  assert.deepEqual(W.workshopsOf('MA').map(w => w.name), ['Taller Ahmed']);
  S.live.osmShops.MA.brand = 'toyota';
  assert.deepEqual(W.workshopsOf('MA').map(w => w.name), ['Taller Ahmed', 'X'], 'primero las tuyas, luego las de OSM');
  // sin marca: aviso para escribirla
  S.vehicle.make = '';
  h = String(W.workshopsView());
  assert.match(h, /Escribe la marca en «Marca y modelo»/);
  assert.match(h, /Buscar talleres de coche en OpenStreetMap/);
});

test('concesionarios de otras marcas donde escasean: solo los de tu marca', async () => {
  await import('./helpers.mjs');
  const W = await import('../js/workshops.js');
  setState(null); applyUserEdits();
  const at = (make, type, c) => { Object.assign(S.vehicle, {...typePreset(type), make}); return W.workshopsOf(c).map(w => w.name); };
  assert.deepEqual(brandOf(V('coche', 'Land Rover Defender 110'), DB.brands)?.id, 'land_rover');
  assert.deepEqual(brandOf(V('coche', 'Range Rover Sport'), DB.brands)?.id, 'land_rover');
  assert.equal(brandOf(V('coche', 'Toyota Land Cruiser'), DB.brands)?.id, 'toyota', '«Land Cruiser» es Toyota');
  assert.deepEqual(at('Toyota Land Cruiser', 'coche', 'TN'), ['BSB Toyota']);
  assert.deepEqual(at('Land Rover Defender', 'coche', 'TN'), ['Alpha International – Land Rover']);
  assert.deepEqual(at('Renault Master', 'furgoneta', 'TN'), ['ARTES – Renault']);
  assert.ok(at('MAN TGM', 'camion', 'EG').includes('Global Auto Group – MAN'));
  assert.ok(at('Mercedes-Benz Sprinter', 'furgoneta', 'MA').includes('Auto Nejma – Mercedes-Benz'));
  assert.ok(!at('Iveco Daily', 'camion', 'TN').some(n => /Toyota|Ford|Renault/.test(n)), 'nada de otras marcas a un Iveco');
  for (const w of DB.workshops.filter(x => x.id.startsWith('C_'))) {
    assert.ok(w.brand && w.kind === 'oficial' && /^https:\/\//.test(w.url) && w.consulted, w.id);
    if (w.reliability === 'baja') assert.ok(w.warning, `${w.id}: lo dudoso avisa`);
  }
});
