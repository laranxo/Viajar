// Reparto de los grupos de pruebas de pantalla (tests/e2epool.mjs) y forma de los grupos. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {SLOW, inOrder, pool} from './e2epool.mjs';

const DIR = new URL('./e2e/', import.meta.url);

test('pool: nunca más de los pedidos a la vez, todos una vez y los resultados en su orden', async () => {
  for (const jobs of [1, 3, 20]) {
    let now = 0, max = 0;
    const seen = [], items = [30, 5, 20, 1, 10];
    const out = await pool(items, jobs, async ms => { seen.push(ms); max = Math.max(max, ++now); await new Promise(r => setTimeout(r, ms)); now--; return ms * 2; });
    assert.deepEqual(out, items.map(x => x * 2));
    assert.deepEqual([...seen].sort(), [...items].sort());
    assert.equal(max, Math.min(jobs, items.length));
  }
  assert.deepEqual(await pool([], 3, async x => x), []);
});

test('inOrder: los lentos delante, el resto por orden alfabético y sin repetir', () => {
  assert.deepEqual(inOrder(['viaje', 'pro', 'ajustes', 'inicio', 'viaje']), ['inicio', 'pro', 'ajustes', 'viaje']);
});

test('cada archivo de tests/e2e es un grupo que se puede correr solo, y los lentos existen', () => {
  for (const g of SLOW) assert.ok(existsSync(new URL(`${g}.mjs`, DIR)), g);
  for (const f of readdirSync(DIR).filter(f => f !== 'comun.mjs')) assert.match(readFileSync(new URL(f, DIR), 'utf8'), /^export default async \(\) => \{/m, f);
});
