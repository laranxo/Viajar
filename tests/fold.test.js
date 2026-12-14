import test from 'node:test';
import assert from 'node:assert/strict';
import {allAction} from '../js/fold.js';

test('botón de plegar o desplegar todos: sale con dos bloques o más; despliega si alguno está plegado', () => {
  assert.equal(allAction([]), null, 'sin bloques plegables: no sale');
  assert.equal(allAction([false]), null, 'un solo bloque: ya tiene su ▸');
  assert.equal(allAction([true, false, true]), 'open', 'alguno plegado: los despliega todos');
  assert.equal(allAction([false, false]), 'open');
  assert.equal(allAction([true, true]), 'close', 'todos abiertos: los pliega');
});
