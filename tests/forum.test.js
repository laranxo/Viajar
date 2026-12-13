// Enlaces al foro (js/forum.js): categoría de cada pantalla y temas del tipo de vehículo activo (etiquetas «Cómo viajas»).
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {DB, S} from '../js/model.js';
import {VTYPES} from '../js/vehicles.js';
import {askForum, vehicleTags, tagsLabel, tagPath, newTopicPath} from '../js/forum.js';
import * as foro from '../js/views/foro.js';
import * as ruta from '../js/views/ruta.js';
import * as vehiculo from '../js/views/vehiculo.js';
import * as diario from '../js/views/diario.js';

const F = 'https://overlanders.discourse.group';

test('cada tipo de vehículo de la app tiene etiquetas válidas del foro', () => {
  fresh();
  assert.deepEqual(Object.keys(DB.forum.tags).sort(), Object.keys(VTYPES).sort());
  for (const tags of Object.values(DB.forum.tags)) for (const t of tags) assert.match(t, /^[a-z0-9-]+$/);
  assert.deepEqual(vehicleTags(), ['camiones', 'buses'], 'el Xeito es camión o bus');
  assert.deepEqual(vehicleTags({type: 'raro'}), []);
});

test('direcciones de una etiqueta, de varias y dentro de una categoría', () => {
  fresh();
  const c = DB.forum.categories.dormir;
  assert.equal(tagPath(['motos']), '/tag/motos');
  assert.equal(tagPath(['motos'], c), '/tags/c/donde-dormir-y-servicios/6/motos');
  assert.equal(decodeURIComponent(tagPath(['camiones', 'buses'], c)), '/search?q=#donde-dormir-y-servicios tags:camiones,buses order:latest');
  assert.equal(tagPath([]), '');
  assert.equal(tagsLabel(['camiones', 'buses']), 'camiones y buses');
  assert.equal(tagsLabel(['todoterrenos-4x4']), 'todoterrenos 4x4');
  assert.equal(newTopicPath(['motos']), '/new-topic?tags=motos');
  assert.equal(newTopicPath(['camiones', 'buses']), '/new-topic', 'con dos, elige quien escribe');
});

test('«Preguntar en el foro» lleva a la categoría y, al lado, a los temas de tu vehículo', () => {
  fresh();
  S.vehicle.type = 'moto';
  const h = String(askForum('dormir'));
  assert.ok(h.includes(`href="${F}/c/donde-dormir-y-servicios/6"`));
  assert.ok(h.includes('Preguntar en el foro: Dónde dormir y servicios'));
  assert.ok(h.includes(`href="${F}/tags/c/donde-dormir-y-servicios/6/motos"`));
  assert.ok(h.includes('🏍️ Solo motos'));
  assert.ok(String(askForum('planificar')).includes(`href="${F}/c/planificar-la-ruta"`), 'sin id, solo con el nombre corto');
  assert.equal(askForum('no-existe'), '');
});

test('las pantallas enlazan su categoría con el nombre de la base', () => {
  fresh();
  assert.ok(String(diario.view()).includes('Cuenta tu viaje en el foro: Diarios de viaje'));
  assert.ok(String(ruta.view()).includes('/c/planificar-la-ruta'));
  assert.ok(String(vehiculo.view()).includes('/c/compraventa-y-companeros'));
  const f = String(foro.view());
  assert.ok(f.includes('🚚 Temas de camiones y buses'));
  S.vehicle.type = 'furgoneta';
  assert.ok(String(foro.view()).includes(`href="${F}/new-topic?tags=campers"`));
  assert.ok(String(foro.view()).includes(`href="${F}/tag/campers"`));
});
