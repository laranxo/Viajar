// Ruta › tramo al principio, buscador de «Lugar nuevo» y «Ver en el mapa» (pruebas sin navegador).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario, toasts, els} from './helpers.mjs';
import {S, ensurePlace} from '../js/model.js';
import {handler} from '../js/events.js';
import {mapFocus} from '../js/track.js';
import * as ruta from '../js/views/ruta.js';
import '../js/views/mapa.js';
import {movePlace, cachedRoute} from '../js/geo.js';
import {commitData} from '../js/events.js';
import {place} from '../js/model.js';

test('«Añadir tramo al principio» va del último lugar tuyo a la primera salida', async () => {
  fresh();
  scenario([['ALG', 'TNM'], ['TNM', 'ALG']]);
  await handler('click', 'legAddFirst')();
  assert.deepEqual([S.scenarios[0].legs[0].a, S.scenarios[0].legs[0].b], ['ALG', 'ALG'], 'sin lugares tuyos, hay que elegir la salida');
  const p = ensurePlace({name: 'Valdemorillo', country: 'ES', lat: 40.5, lon: -4.07});
  await handler('click', 'legAddFirst')();
  assert.deepEqual([S.scenarios[0].legs[0].a, S.scenarios[0].legs[0].b], [p.id, 'ALG']);
  assert.equal(S.scenarios[0].legs.length, 4);
  await handler('click', 'legAdd')();
  assert.deepEqual([S.scenarios[0].legs.at(-1).a, S.scenarios[0].legs.at(-1).b], ['ALG', 'ALG'], '«Añadir tramo» sigue añadiendo al final');
});

test('ensurePlace reutiliza el lugar que ya hay a menos de 1 km', () => {
  fresh();
  const a = ensurePlace({name: 'Pueblo', country: 'ES', lat: 40.5, lon: -4.07});
  const b = ensurePlace({name: 'Otro nombre', country: 'ES', lat: 40.505, lon: -4.072});
  assert.equal(a, b);
  assert.equal(S.customPlaces.length, 1);
});

test('el buscador de «Lugar nuevo» añade el resultado; sin conexión busca en los lugares guardados', async () => {
  fresh();
  ensurePlace({name: 'Valdemorillo', country: 'ES', lat: 40.5, lon: -4.07});
  S.customPlaces.length = 0; // la búsqueda sin conexión encuentra los de la base: Algeciras
  els.set('#pq', {value: 'algeci'}); els.set('#pres', {innerHTML: ''});
  await handler('submit', 'placeSearch')();
  assert.match(els.get('#pres').innerHTML, /Algeciras/);
  await handler('click', 'placeUse')({dataset: {i: '0'}});
  assert.equal(S.customPlaces.length, 0, 'ya existía: no se duplica');
  assert.match(toasts.at(-1), /Ya hay un lugar en esas coordenadas: Algeciras/);
});

test('«Tus lugares» enseña cada lugar con «Ver en el mapa», que deja el foco en él', async () => {
  fresh();
  assert.doesNotMatch(String(ruta.view()), /Tus lugares/, 'sin lugares, no sale');
  const p = ensurePlace({name: 'Valdemorillo', country: 'ES', lat: 40.5, lon: -4.07});
  const v = String(ruta.view());
  assert.match(v, /Tus lugares \(1\)/);
  assert.match(v, new RegExp(`data-act="placeMap" data-id="${p.id}"`));
  assert.match(v, /data-act="legAddFirst"/);
  await handler('click', 'placeMap')({dataset: {id: p.id}});
  assert.equal(mapFocus.place, p.id);
  mapFocus.place = null;
});

test('corregir unas coordenadas mueve el lugar y olvida las rutas calculadas de sus tramos', async () => {
  fresh();
  const sc = scenario([['ALG', 'TNM']]), l = sc.legs[0];
  S.live.osrm['ALG>TNM'] = {km: 999, date: '2026-12-01'};
  S.live.osrm['TNM>ALG2'] = {km: 5};
  movePlace('ALG', 36.2, -5.5);
  await commitData();
  assert.deepEqual([place('ALG').lat, place('ALG').lon], [36.2, -5.5], 'un lugar de la base se corrige con S.edit');
  assert.equal(cachedRoute(l), undefined);
  assert.ok(S.live.osrm['TNM>ALG2'], 'los de otros lugares siguen');
  const p = ensurePlace({name: 'Pueblo', country: 'ES', lat: 40.5, lon: -4.07});
  movePlace(p.id, 40.6, -4.1);
  assert.deepEqual([p.lat, p.lon], [40.6, -4.1]);
});
