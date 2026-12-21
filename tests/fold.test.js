import test from 'node:test';
import assert from 'node:assert/strict';
import {allAction, foldKey} from '../js/fold.js';

test('botón de plegar o desplegar todos: sale con dos bloques o más; despliega si alguno está plegado', () => {
  assert.equal(allAction([]), null, 'sin bloques plegables: no sale');
  assert.equal(allAction([false]), null, 'un solo bloque: ya tiene su ▸');
  assert.equal(allAction([true, false, true]), 'open', 'alguno plegado: los despliega todos');
  assert.equal(allAction([false, false]), 'open');
  assert.equal(allAction([true, true]), 'close', 'todos abiertos: los pliega');
});

test('clave de un bloque: su id; si se repite, el apartado de su título (no su puesto, que cambia con el país)', () => {
  assert.equal(foldKey('ajustes.copia', 0), 'ajustes.copia');
  assert.equal(foldKey('paises.datos', 0, 'economia'), 'paises.datos#economia', 'con apartado, también el primero');
  assert.equal(foldKey('paises.datos', 4, 'seguros'), 'paises.datos#seguros', 'el apartado manda sobre el puesto');
  assert.equal(foldKey('x.y', 2), 'x.y#2', 'sin apartado: el puesto');
});
