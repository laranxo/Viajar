// Potencia del mapa (js/power.js): nivel automático, tirones al pintar y sitios a la vez.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {autoLevel, median, slowFrames, fewer, powerLevel, powerOpts, POWER, POWER_LEVELS, LOW_BATTERY, SLOW_FRAME_MS} from '../js/power.js';

test('autoLevel: Ligero con poca memoria, pocos núcleos, ahorro de datos, batería baja o tirones', () => {
  assert.equal(autoLevel({mem: 2, cores: 8}), 'lite');
  assert.equal(autoLevel({mem: 4, cores: 2}), 'lite');
  assert.equal(autoLevel({saveData: true}), 'lite');
  assert.equal(autoLevel({battery: {level: LOW_BATTERY - 0.01, charging: false}}), 'lite');
  assert.equal(autoLevel({slow: true, cores: 16, mem: 16, battery: {level: 1, charging: true}}), 'lite');
});
test('autoLevel: batería baja pero cargando no cuenta; lo que no se sabe tampoco (Safari: 4 núcleos y sin memoria)', () => {
  assert.equal(autoLevel({battery: {level: 0.05, charging: true}}), 'normal');
  assert.equal(autoLevel({cores: 4, mem: null}), 'normal');
  assert.equal(autoLevel(), 'normal');
});
test('autoLevel: Completo solo con 8 núcleos, 8 GB y enchufado', () => {
  assert.equal(autoLevel({cores: 8, mem: 8, battery: {level: 0.5, charging: true}}), 'full');
  assert.equal(autoLevel({cores: 8, mem: 8, battery: {level: 0.9, charging: false}}), 'normal');
  assert.equal(autoLevel({cores: 8, mem: 8}), 'normal'); // sin datos de batería (Safari, Firefox)
  assert.equal(autoLevel({cores: 8, mem: 4, battery: {level: 1, charging: true}}), 'normal');
});
test('median y slowFrames: la mediana pasa de 50 ms con 10 fotogramas o más', () => {
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(slowFrames(Array(9).fill(200)), false, 'pocos fotogramas: no se decide');
  assert.equal(slowFrames([...Array(10).fill(16), 500, 600]), false, 'un salto suelto no cuenta');
  assert.equal(slowFrames(Array(12).fill(SLOW_FRAME_MS + 1)), true);
});
test('fewer: todos los ★ y el resto hasta el máximo, en su orden', () => {
  const l = [1, 2, 3, 4, 5, 6].map(id => ({id, fav: id === 5 || id === 6}));
  assert.deepEqual(fewer(l, x => x.fav, 3).map(x => x.id), [5, 6, 1]);
  assert.deepEqual(fewer(l, x => x.fav, 1).map(x => x.id), [5, 6], 'los ★ siempre, aunque pasen del máximo');
  assert.equal(fewer(l, x => x.fav, 10), l);
  assert.equal(fewer(l, x => x.fav, Infinity), l);
});
test('powerLevel y powerOpts: lo forzado en Ajustes manda; si no, el automático', () => {
  for (const l of POWER_LEVELS) { assert.equal(powerLevel({power: l}), l); assert.equal(powerOpts({power: l}), POWER[l]); }
  assert.equal(powerLevel({power: 'turbo', powerSlow: true}), 'lite', 'un valor raro cuenta como automático');
  assert.equal(POWER.lite.relief, false); assert.equal(POWER.lite.anim, false); assert.equal(POWER.lite.gapMs, 3000);
  assert.ok(POWER.full.smooth < POWER.normal.smooth && POWER.normal.smooth < POWER.lite.smooth);
});
