// Navegar › roadbook (js/roadbookui.js rbItem): sin saber dónde estás, «—» y no «0,00 km» (Manu 2026-12-22)
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {rbItem} from '../js/roadbookui.js';

const rows = [{km: 0, d: 0, icon: '🏁', name: 'Salida'}, {km: 4.4, d: 4.4, icon: '↖', name: 'Cruce'}, {km: 6.7, d: 2.3, icon: '📍', name: 'Pozo'}];
const text = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

for (const [type, style] of [['todoterreno', 'rally'], ['camion', 'carretera'], ['bici', 'tiempo']]) {
  test(`roadbook en Navegar (${style}): sin posición, «—»; en la pista, lo que falta`, () => {
    fresh(); S.vehicle.type = type;
    const lejos = text(rbItem(rows, null, null, 1, true)), cerca = text(rbItem(rows, 3.9, null, 1, true));
    assert.match(lejos, /— km/, 'sin posición, un guion'); assert.doesNotMatch(lejos, /asilla 0,0/);
    assert.match(cerca, /0,5/, 'en la pista, a cuántos km');
  });
}

test('◀ ▶ a mano van a los lados de «Siguiente casilla» en rally, y no salen sin control a mano', () => {
  fresh(); S.vehicle.type = 'todoterreno';
  const h = String(rbItem(rows, 3.9, null, 1, true));
  assert.match(h, /class="rb-to"><button[^>]*rbHand[^>]*data-d="-1"[\s\S]*data-d="1"[^>]*>▶<\/button><\/div>/);
  assert.doesNotMatch(String(rbItem(rows, 3.9, null, 1, false)), /rbHand/);
});
