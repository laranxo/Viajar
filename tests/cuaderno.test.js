// Cuaderno de ruta (js/views/cuaderno.js): el escenario entero en un documento, con las medidas del vehículo del
// usuario, notas que se guardan, fronteras con fuente, papeles sin números y su lugar en el menú y la Ayuda completa.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario, els} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {handler} from '../js/events.js';
import {sectionOf, renderNav, SECTIONS} from '../js/nav.js';
import * as cuaderno from '../js/views/cuaderno.js';
import * as ayuda from '../js/views/ayuda.js';
import * as panel from '../js/views/panel.js';

test('lleva el viaje entero: fechas, vehículo del usuario, etapas, países, fronteras, avisos, dinero y fuentes', () => {
  fresh();
  S.settings.start = '2027-01-10';
  scenario([['ALG', 'TNM', 'ferry'], ['TNM', 'FEZ'], ['FEZ', 'TNM'], ['TNM', 'ALG', 'ferry']], {MA: 12});
  Object.assign(S.vehicle, {name: 'Mi furgo', length: 6.2, width: 2.1, height: 2.9, mma: 3500, occupants: 3, example: false});
  const v = String(cuaderno.view());
  assert.match(v, /<h1>📖 Prueba<\/h1>/);
  assert.match(v, /Del 10 ene 2027 al /);
  assert.match(v, /Mi furgo · largo 6,20 m · ancho 2,10 m · alto 2,90 m · MMA 3500 kg · 3 a bordo/, 'medidas del vehículo activo, nunca las del ejemplo');
  assert.doesNotMatch(v, /vehículo de ejemplo/);
  for (const h of ['El viaje', 'Notas', 'Etapas por días', 'Países y seguridad', 'Fronteras', 'Avisos y datos pendientes', 'Dónde se va el dinero', 'Papeles']) assert.match(v, new RegExp(`<h2( id="cdn-[a-z]+")?>${h} `), h);
  // índice (pantallas anchas): un botón por apartado que lleva a su id; sin ficha de ruta base, sin «Sobre la ruta»
  const idx = [...v.matchAll(/data-act="goTo" data-tab="cuaderno" data-id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(idx, ['map', 'cdn-notas', 'cdn-etapas', 'cdn-paises', 'cdn-fronteras', 'cdn-avisos', 'cdn-dinero', 'cdn-papeles', 'cdn-fuentes']);
  for (const id of idx) assert.match(v, new RegExp(`id="${id}"`), id);
  assert.match(v, /data-hq="cuaderno\.fuentes"/, 'fuentes con su «?»');
  assert.match(v, /<td>Marruecos<\/td>/);
  assert.match(v, /MAEC – Recomendaciones de viaje/, 'seguridad con su fuente');
  assert.match(v, /<h3>España → Marruecos <span class="small muted">· Algeciras → Tánger Med \(en ferri\)/);
  assert.match(v, /<b>Policía:<\/b>/);
  assert.match(v, /no se hacen responsables/, 'aviso de datos sin responsabilidad');
  assert.match(v, /data-act="cdnPrint"/);
  assert.match(v, /data-act="sharePlan"/);
});

test('con el vehículo de ejemplo lo avisa; sin fronteras ni papeles lo dice', () => {
  fresh();
  scenario([['TNM', 'FEZ']], {MA: 3});
  S.vehicle.example = true; S.docs = [];
  const v = String(cuaderno.view());
  assert.match(v, /vehículo de ejemplo: pon el tuyo en Vehículo/);
  assert.match(v, /Este viaje no cruza fronteras/);
  assert.match(v, /Aún no hay papeles/);
});

test('las notas se guardan en el escenario, escapadas, y salen en el texto para imprimir', async () => {
  fresh();
  scenario([['TNM', 'FEZ']], {MA: 3});
  const print = {textContent: ''};
  els.set('#cdnNotes', {value: '  Reserva camping <b>Fez</b>\nTel. 600  '}); els.set('.cdn-notes-print', print);
  await handler('change', 'cdnNotes')(els.get('#cdnNotes'));
  assert.equal(scn().notes, 'Reserva camping <b>Fez</b>\nTel. 600');
  assert.equal(print.textContent, 'Reserva camping <b>Fez</b>\nTel. 600', 'el texto para imprimir, al día sin repintar (textContent: sin HTML)');
  const v = String(cuaderno.view());
  assert.match(v, /<textarea id="cdnNotes"[^>]*>Reserva camping &lt;b&gt;Fez&lt;\/b&gt;\nTel\. 600<\/textarea>/);
  assert.match(v, /<p class="cdn-notes-print">Reserva camping &lt;b&gt;Fez/);
  assert.doesNotMatch(v, /<b>Fez<\/b>/, 'sin HTML del usuario');
});

test('los papeles salen con caducidad y estado, sin número de documento', () => {
  fresh();
  S.settings.start = '2027-01-10';
  scenario([['TNM', 'FEZ']], {MA: 30});
  S.docs = [{id: 'p', name: 'Pasaporte', who: 'Manu', expires: '2027-01-20', margin: 0, number: 'XYZ123456', notes: 'secreto', photo: true}];
  const v = String(cuaderno.view());
  assert.match(v, /<b>Pasaporte<\/b> \(Manu\): 20 ene 2027 · <span class="bad">Caduca antes de volver<\/span>/);
  assert.doesNotMatch(v, /XYZ123456|secreto/);
});

test('es de la sección Ruta sin pestaña propia: se abre desde el Panel y está en la Ayuda completa', () => {
  fresh();
  assert.deepEqual(SECTIONS.find(s => s.id === 'ruta').sub, ['cuaderno']);
  assert.equal(sectionOf('cuaderno').id, 'ruta');
  const nav = renderNav('cuaderno', {panel: 1, mapa: 1, ruta: 1, cuaderno: 1});
  assert.doesNotMatch(nav.tabs, /#cuaderno/, 'no ocupa sitio en la línea de pestañas');
  assert.match(nav.secs, /class="on" aria-current="true"><span aria-hidden="true">🗺️/, 'la sección Ruta queda marcada');
  assert.match(String(panel.view()), /<a class="btn sm" href="#cuaderno">📖 Cuaderno de ruta<\/a>/);
  const ay = String(ayuda.view());
  assert.match(ay, /data-to="ay-cuaderno">Cuaderno de ruta<\/a>/);
  assert.match(ay, /<section class="ay-screen" id="ay-cuaderno"><h2>Cuaderno de ruta <span class="small muted">· Ruta/);
});
