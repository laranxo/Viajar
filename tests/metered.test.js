// Aviso antes de una descarga grande con datos móviles (js/metered.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {metered, okBig, BIG} from '../js/metered.js';
import {missingBytes} from '../js/ready.js';

test('datos móviles: solo si el navegador lo dice, o con el ahorro de datos', () => {
  assert.equal(metered(undefined), false); // iPhone
  assert.equal(metered({effectiveType: '4g'}), false, '4g es la velocidad, no por dónde va');
  assert.equal(metered({type: 'wifi', saveData: false}), false);
  assert.equal(metered({type: 'cellular'}), true);
  assert.equal(metered({type: 'wifi', saveData: true}), true);
});

test('pregunta solo por lo grande y con datos móviles, con los MB; decir que no la para', () => {
  const had = globalThis.confirm, asked = [];
  let yes = true;
  globalThis.confirm = m => { asked.push(m); return yes; };
  try {
    assert.equal(okBig(80e6, {type: 'wifi'}), true); assert.equal(okBig(BIG - 1, {type: 'cellular'}), true);
    assert.equal(asked.length, 0);
    assert.equal(okBig(80.4e6, {type: 'cellular'}), true); assert.match(asked[0], /80 MB/);
    yes = false; assert.equal(okBig(BIG, {type: 'cellular'}), false);
  } finally { globalThis.confirm = had; }
});

test('missingBytes: solo cuenta los mapas y relieves que faltan', () => {
  assert.equal(missingBytes([['maps', 'MA', {bytes: 5}, true], ['maps', 'ES', {bytes: 7}, false], ['relief', 'ES', {bytes: 2}, false]]), 9);
  assert.equal(missingBytes([]), 0);
});
