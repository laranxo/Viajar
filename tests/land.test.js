// «¿Puedo dormir aquí?» (js/land.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {landQuery, padusUrl, parsePadus, parseLand, padusKind, osmKind, landVerdict, LAND_RULES, LAND_SRC} from '../js/land.js';

const locale = l => JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url)));

test('consultas: is_in de Overpass con las zonas que importan y PAD-US por punto (lon, lat)', () => {
  const q = landQuery({lat: 38.5, lon: -110.5});
  assert.match(q, /^\[out:json\]\[timeout:25\];is_in\(38\.5,-110\.5\)->\.a;/);
  for (const k of ['national_park', 'protected_area', 'aboriginal_lands', 'leisure=nature_reserve', 'landuse=military']) assert.ok(q.includes(k), k);
  assert.match(q, /out tags;$/);
  const u = padusUrl({lat: 38.5, lon: -110.5});
  assert.ok(u.startsWith(LAND_SRC.padus.api));
  assert.match(u, /geometry=-110\.5,38\.5&geometryType=esriGeometryPoint&inSR=4326/);
  assert.match(u, /outFields=Mang_Name,Mang_Type,Des_Tp,Unit_Nm,Pub_Access&returnGeometry=false&f=json$/);
});

test('PAD-US: cada gestor con su norma (BLM y Servicio Forestal en verde, parque ámbar, militar y cerrado en rojo)', () => {
  assert.equal(padusKind({Mang_Name: 'BLM', Mang_Type: 'FED', Pub_Access: 'OA'}), 'blm');
  assert.equal(padusKind({Mang_Name: 'USFS', Mang_Type: 'FED', Des_Tp: 'NF', Pub_Access: 'OA'}), 'usfs');
  assert.equal(padusKind({Mang_Name: 'NPS', Des_Tp: 'NP', Pub_Access: 'OA'}), 'nps');
  assert.equal(padusKind({Mang_Name: 'NPS', Des_Tp: 'WA', Pub_Access: 'RA'}), 'wild');
  assert.equal(padusKind({Mang_Name: 'DOD', Mang_Type: 'FED', Pub_Access: 'XA'}), 'mil');
  assert.equal(padusKind({Mang_Name: 'SPR', Mang_Type: 'STAT', Pub_Access: 'XA'}), 'closed');
  assert.equal(padusKind({Mang_Name: 'BIA', Mang_Type: 'TRIB', Pub_Access: 'RA'}), 'tribal');
  assert.equal(padusKind({Mang_Name: 'SPR', Mang_Type: 'STAT', Pub_Access: 'OA'}), 'ask');
  // respuesta real de PAD-US en Yellowstone (2026-12-17): zona virgen propuesta y parque; manda el parque/zona virgen
  const z = parsePadus({features: [
    {attributes: {Mang_Name: 'NPS', Des_Tp: 'WSA', Unit_Nm: 'Yellowstone Proposed or Recommended Wilderness Area', Pub_Access: 'RA'}},
    {attributes: {Mang_Name: 'NPS', Des_Tp: 'NP', Unit_Nm: 'Yellowstone National Park', Pub_Access: 'OA'}},
    {attributes: {Mang_Name: 'NPS', Des_Tp: 'NP', Unit_Nm: 'Yellowstone National Park', Pub_Access: 'OA'}}]});
  assert.deepEqual(z.map(x => [x.kind, x.mgr, x.src]), [['nps', 'NPS', 'padus'], ['nps', 'NPS', 'padus']]);
  assert.deepEqual(parsePadus({error: {code: 400}}), []);
  assert.deepEqual(parsePadus(null), []);
});

test('OpenStreetMap: parque nacional, espacio protegido, militar e indígena, con enlace al objeto', () => {
  assert.equal(osmKind({boundary: 'national_park'}), 'park');
  assert.equal(osmKind({boundary: 'protected_area', protect_class: '2'}), 'park');
  assert.equal(osmKind({boundary: 'protected_area', protect_class: '5'}), 'protected');
  assert.equal(osmKind({leisure: 'nature_reserve'}), 'protected');
  assert.equal(osmKind({landuse: 'military'}), 'mil');
  assert.equal(osmKind({boundary: 'aboriginal_lands'}), 'tribal');
  const z = parseLand({elements: [
    {type: 'area', id: 3600000000 + 345, tags: {boundary: 'protected_area', protect_class: '5', name: 'Parque Natural', protection_title: 'Parque natural', website: 'https://example.org'}},
    {type: 'area', id: 2400000000 + 77, tags: {landuse: 'military', name: 'Campo de tiro'}},
    {type: 'area', id: 5}]});
  assert.deepEqual(z.map(x => [x.kind, x.id, x.cls]), [['mil', 'way/77', ''], ['protected', 'relation/345', '5']]);
  assert.equal(z[1].title, 'Parque natural'); assert.equal(z[1].web, 'https://example.org');
  assert.deepEqual(parseLand({}), []);
});

test('veredicto: manda lo más restrictivo; sin zonas, «none»; con PAD-US sobran las zonas de OSM de clase 5 y 6', () => {
  assert.deepEqual(landVerdict(), {zones: [], kind: 'none', lvl: 1});
  const blm = parsePadus({features: [{attributes: {Mang_Name: 'BLM', Mang_Type: 'FED', Unit_Nm: 'Richfield Field Office', Pub_Access: 'OA'}}]});
  assert.equal(landVerdict([], blm).kind, 'blm');
  assert.equal(landVerdict([], blm).lvl, 0);
  const forest = parseLand({elements: [{type: 'area', id: 3600000001, tags: {boundary: 'protected_area', protect_class: '6', name: 'Roosevelt National Forest'}}]});
  const usfs = parsePadus({features: [{attributes: {Mang_Name: 'USFS', Unit_Nm: 'Roosevelt National Forest', Pub_Access: 'OA'}}]});
  assert.equal(landVerdict(forest, usfs).kind, 'usfs'); // el bosque nacional de OSM no lo tapa
  assert.equal(landVerdict(forest, []).kind, 'protected'); // fuera de EE. UU. (o sin PAD-US), cuenta
  const mil = parseLand({elements: [{type: 'area', id: 2400000002, tags: {landuse: 'military'}}]});
  const v = landVerdict(mil, blm);
  assert.equal(v.kind, 'mil'); assert.equal(v.lvl, 2); assert.equal(v.zones.length, 2);
});

test('cada tipo de terreno tiene nivel, fuente con URL y textos en los cuatro idiomas', () => {
  const L = ['es', 'en', 'fr', 'de'].map(locale);
  for (const [k, r] of Object.entries(LAND_RULES)) {
    assert.ok([0, 1, 2].includes(r.lvl), k);
    assert.match(LAND_SRC[r.src].url, /^https:\/\//, k);
    for (const l of L) { assert.ok(l[`land.kind.${k}`], `land.kind.${k}`); assert.ok(l[`land.rule.${k}`], `land.rule.${k}`); }
  }
});
