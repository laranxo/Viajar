// Ruta › Paradas (js/stopsui.js): añadir, dónde va, cambiar tramos, deshacer; lugares y «Ver en el mapa» (sin navegador).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario, toasts, els} from './helpers.mjs';
import {S, ensurePlace, place} from '../js/model.js';
import {handler, commitData} from '../js/events.js';
import {mapFocus} from '../js/track.js';
import {movePlace, cachedRoute} from '../js/geo.js';
import {stopsOf, clearHistory} from '../js/route.js';
import * as ruta from '../js/views/ruta.js';
import '../js/views/mapa.js';

const add = async q => { els.set('#sq', {value: q}); els.set('#sres', {innerHTML: ''}); await handler('submit', 'stopSearch')(); };

test('«Añadir parada» con coordenadas: al final, al principio o donde menos alarga', async () => {
  fresh(); clearHistory();
  const sc = scenario([['TNM', 'RAK']]);
  await handler('change', 'stopWhere')({value: 'start'});
  await add('40.5017, -4.0674');
  const p = S.customPlaces[0];
  assert.deepEqual(stopsOf(sc), [p.id, 'TNM', 'RAK'], 'el pueblo es la nueva salida');
  assert.match(toasts.at(-1), /parada 1/);
  await handler('change', 'stopWhere')({value: 'best'});
  els.set('#sq', {value: 'rabat'}); els.set('#sres', {innerHTML: ''});
  await handler('submit', 'stopSearch')();
  assert.match(els.get('#sres').innerHTML, /Rabat/, 'sin conexión busca en los lugares guardados');
  await handler('click', 'stopPick')({dataset: {i: '0'}});
  assert.deepEqual(stopsOf(sc), [p.id, 'TNM', 'RBA', 'RAK'], 'Rabat entre Tánger y Marrakech, sin duplicar el lugar');
  assert.equal(S.customPlaces.length, 1);
});

test('la lista de paradas: tramos plegados, cambiar un tramo, quitar, recortar, invertir y deshacer', async () => {
  fresh(); clearHistory();
  const sc = scenario([['ALG', 'TNM', 'ferry'], ['TNM', 'FEZ', 'autopista']]);
  const v = String(ruta.view());
  assert.match(v, /class="stoplist"/);
  assert.equal((v.match(/class="stop"/g) || []).length, 3);
  assert.equal((v.match(/class="leg"/g) || []).length, 2);
  const at = i => ({closest: s => s === '[data-s]' ? {dataset: {s: String(i)}} : {dataset: {i: String(i)}}});
  await handler('change', 'leg')({...at(1), dataset: {f: 'nights'}, value: '2'});
  assert.equal(sc.legs[1].nights, 2);
  await handler('click', 'routeReverse')();
  assert.deepEqual(stopsOf(sc), ['FEZ', 'TNM', 'ALG']);
  await handler('click', 'routeUndo')();
  assert.deepEqual(stopsOf(sc), ['ALG', 'TNM', 'FEZ']);
  await handler('click', 'routeUndo')();
  assert.equal(sc.legs[1].nights, undefined, 'deshacer también deshace el cambio del tramo');
  await handler('click', 'routeRedo')();
  await handler('click', 'stopTrimBefore')(at(1));
  assert.deepEqual(stopsOf(sc), ['TNM', 'FEZ']);
  await handler('click', 'stopDel')(at(0));
  assert.deepEqual([stopsOf(sc), sc.origin], [['FEZ'], 'FEZ'], 'queda la salida');
  await handler('click', 'routeRound')();
  assert.deepEqual(stopsOf(sc), ['FEZ'], 'con una parada no hay vuelta');
});

test('cambiar el motor o «evitar» olvida los trazados de la ruta para recalcularlos', async () => {
  fresh();
  const sc = scenario([['TNM', 'FEZ']]);
  S.live.osrm['TNM>FEZ'] = {km: 300};
  await handler('change', 'routeAvoid')({value: 'peajes'});
  assert.equal(sc.avoid, 'peajes');
  assert.equal(S.live.osrm['TNM>FEZ'], undefined);
});

test('una parada fuera de Europa empieza con una semana en su país', async () => {
  fresh();
  const sc = scenario([['ALG', 'TNM', 'ferry']], {});
  await add('31.63, -8.0');
  assert.equal(sc.days.MA, 7);
});

test('ensurePlace reutiliza el lugar que ya hay a menos de 1 km', () => {
  fresh();
  const a = ensurePlace({name: 'Pueblo', country: 'ES', lat: 40.5, lon: -4.07});
  const b = ensurePlace({name: 'Otro nombre', country: 'ES', lat: 40.505, lon: -4.072});
  assert.equal(a, b);
  assert.equal(S.customPlaces.length, 1);
});

test('«Ver en el mapa» deja el foco en el lugar', async () => {
  fresh();
  scenario([['ALG', 'TNM', 'ferry']]);
  assert.match(String(ruta.view()), /data-act="placeMap" data-id="ALG"/);
  await handler('click', 'placeMap')({dataset: {id: 'ALG'}});
  assert.equal(mapFocus.place, 'ALG');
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

test('un GPX importado pasa a paradas: sus puntos con nombre o el inicio y el final de la traza', async () => {
  fresh(); clearHistory();
  const sc = scenario([['ALG', 'TNM', 'ferry']]);
  const {layerStops} = await import('../js/stopsui.js');
  await layerStops({name: 'favoritos', pts: [{lat: 35.891, lon: -5.501, name: 'Puerto'}, {lat: 34.021, lon: -6.835, name: 'Rabat centro'}, {lat: 33.9, lon: -6.9, name: 'Mi camping'}, {lat: -34.6, lon: -58.38, name: 'Buenos Aires'}], lines: []});
  const ids = stopsOf(sc);
  assert.equal(ids.length, 4, 'el puerto ya era la llegada; Buenos Aires no está en la app');
  assert.equal(ids[1], 'TNM');
  assert.equal(place(ids[2]).name, 'Rabat', 'reutiliza el lugar de la base a menos de 1 km');
  assert.equal(place(ids[3]).name, 'Mi camping');
  await layerStops({name: 'traza', pts: [], lines: [[[-6.8, 34.0], [-7.5, 33.5]], [[-7.6, 33.6], [-8.0, 31.6]]]});
  assert.equal(stopsOf(sc).length, 6, 'inicio y final de la traza');
});

test('un punto sin nombre se llama por sus coordenadas, enteras aunque lleven coma decimal', async () => {
  fresh();
  scenario([['TNM', 'RAK']]);
  await add('34.5, -5.25');
  assert.equal(S.customPlaces[0].name, '34,5000 -5,2500');
});
