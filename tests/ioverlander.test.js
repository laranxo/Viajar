// Importar el CSV de iOverlander (js/ioverlander.js): solo en el móvil del usuario. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {parseCoord, readIo, mergeIo, isIo, ioId} from '../js/ioverlander.js';
import {siteLimits, siteUrl, siteIn, sitesByLeg, downloadCats, sitesQuery} from '../js/sites.js';
import {compute} from '../js/calc.js';
import {scn} from '../js/model.js';

// cabecera como la del CSV que descarga iOverlander por país (las columnas que no se usan se ignoran)
const CSV = `Location,Name,Category,Description,Latitude,Longitude,Altitude,Date verified,Open,Electricity,Wifi,Kitchen,Parking,Restaurant,Showers,Water,Toilets,Big Rig Friendly,Tent Friendly,Pet Friendly,Sanitation Dump Station
"Morocco",Playa tranquila,Wild Camping,"Sitio llano, ""sin"" ruido",31.512345,-9.765432,10,2024-03-15 10:00:00 UTC,Yes,No,No,No,Yes,No,No,Unknown,No,No,Yes,No,Yes
"Morocco",Camping Atlas,Established Campground,Duchas calientes,N 31° 37.5',W 8° 3.0',500,2019-11-02,Yes,Yes,Yes,No,Yes,Yes,Yes - Hot,Yes,Yes,Yes,Yes,Yes,Yes
"Morocco",Fuente,Water,,31.6,-8.1,,2025-01-01,Unknown,,,,,,,,,,,,
"Morocco",Cerrado,Established Campground,,31.7,-8.2,,2020-01-01,No,,,,,,,,,,,,
"Morocco",Aduana,Customs and Immigration,,35.9,-5.5,,,,,,,,,,,,,,,
"Morocco",Sin sitio,Water,,,,,,,,,,,,,,,,,,
"Morocco",Repetido,Water,,31.6,-8.1,,,,,,,,,,,,,,,`;

test('lee coordenadas decimales y en grados y minutos', () => {
  assert.equal(parseCoord('31.5'), 31.5);
  assert.equal(parseCoord('-8,25'), -8.25);
  assert.equal(parseCoord("N 31° 37.5'"), 31.625);
  assert.equal(parseCoord("W 8° 3.0'"), -8.05);
  assert.equal(parseCoord('8°30\'0"O'), -8.5);
  assert.equal(parseCoord('S 1°'), -1);
  assert.equal(parseCoord(''), null);
  assert.equal(parseCoord('cerca del pozo'), null);
});

test('convierte el CSV de iOverlander en sitios útiles, sin los cerrados ni los repetidos', () => {
  const {items, skipped, closed} = readIo(CSV);
  assert.equal(closed, 1);
  assert.equal(skipped, 1);
  assert.deepEqual(items.map(s => s.cat), ['pernocta', 'pernocta', 'agua', 'otros']);
  const [wild, camp, water, other] = items;
  assert.equal(wild.id, ioId(31.512345, -9.765432));
  assert.ok(isIo(wild));
  assert.equal(wild.desc, 'Sitio llano, "sin" ruido');
  assert.equal(wild.chk, '2024-03');
  assert.deepEqual(wild.svc, ['vaciado']);
  assert.equal(wild.bigrig, 'no');
  assert.deepEqual(camp.svc, ['agua', 'ducha', 'vaciado']);
  assert.equal(camp.lat, 31.625);
  assert.equal(camp.lon, -8.05);
  assert.equal(camp.chk, '2019-11');
  assert.equal(camp.bigrig, undefined);
  assert.ok(siteIn(camp, ['ducha']), 'un camping con duchas sale al buscar duchas');
  assert.deepEqual(Object.keys(water).sort(), ['cat', 'chk', 'id', 'kind', 'lat', 'lon', 'name', 'svc'], 'sin campos vacíos');
  assert.equal(other.kind, 'Customs and Immigration');
  assert.equal(siteUrl(wild), '', 'sin enlace a OpenStreetMap');
});

test('un CSV que no es de iOverlander no se importa', () => {
  assert.equal(readIo('Fecha;Importe\n2026-01-01;10').items, null);
});

test('«no apto para vehículos grandes» solo cuenta con más de 3,5 t o 7 m', () => {
  const s = {bigrig: 'no'};
  assert.equal(siteLimits(s, {mma: 10000, length: 7.5}).length, 1);
  assert.deepEqual(siteLimits(s, {mma: 3500, length: 6}), []);
  const tent = {maxh: 1, motorhome: 'no'};
  assert.deepEqual(siteLimits(tent, {type: 'pie', height: 1.8}), [], 'a pie se cabe en todas partes');
  assert.deepEqual(siteLimits(tent, {type: 'bici', height: 0.9}), [], 'sin autocaravanas no va con la bici');
  assert.equal(siteLimits(tent, {type: 'autocaravana', height: 3}).length, 2);
});

test('volver a importar un país pone al día sus sitios sin repetirlos', () => {
  const {items} = readIo(CSV);
  const a = mergeIo(null, {name: 'morocco.csv', date: '2026-12-16'}, items);
  assert.equal(a.added, 4);
  const b = mergeIo(a.next, {name: 'morocco.csv', date: '2026-12-17'}, [{...items[0], name: 'Playa nueva'}]);
  assert.equal(b.added, 0);
  assert.equal(b.next.items.length, 4);
  assert.equal(b.next.items[0].name, 'Playa nueva');
  assert.deepEqual(b.next.files, [{name: 'morocco.csv', date: '2026-12-17', n: 1}]);
});

test('los importados salen por la ruta y nunca se piden a OpenStreetMap', () => {
  fresh();
  const R = compute(scn()), L = R.legs.find(r => r.l.terrain !== 'ferry');
  const s = {id: ioId(L.A.lat, L.A.lon), cat: 'otros', svc: [], lat: L.A.lat, lon: L.A.lon, kind: 'Warning'};
  assert.ok(sitesByLeg(R.legs, [s], ['otros'], 5).flat().length > 0);
  assert.ok(!downloadCats(['otros']).includes('otros'));
  assert.doesNotMatch(sitesQuery([[1, 2, 3, 4]], ['otros']), /undefined/);
});
