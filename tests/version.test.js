// La versión de la app está en tres sitios que deben coincidir: package.json, js/install.js (la que ve el usuario)
// y sw.js (la que el service worker anuncia en el aviso «Hay una versión nueva»). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pick = (f, re) => { const m = re.exec(read(f)); assert.ok(m, `sin versión en ${f}`); return m[1]; };

test('package.json, install.js y sw.js tienen la misma versión', () => {
  const pkg = JSON.parse(read('package.json')).version;
  assert.equal(pick('js/install.js', /export const VERSION = '([^']+)'/), pkg);
  assert.equal(pick('sw.js', /const VERSION = '([^']+)'/), pkg);
});

test('el service worker no se activa solo: espera a que el usuario acepte', () => {
  const sw = read('sw.js');
  assert.equal((sw.match(/skipWaiting\(\)/g) || []).length, 1, 'un único skipWaiting()');
  assert.match(sw, /e\.data === 'skipWaiting'\) self\.skipWaiting\(\)/, 'y solo al recibir el mensaje');
});

test('todos los módulos de js/ están en la lista CORE de sw.js (para funcionar sin conexión)', () => {
  const sw = read('sw.js');
  const files = ['js/', 'js/views/'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js')).map(f => d + f));
  assert.deepEqual(files.filter(f => !sw.includes(`'${f}'`)), []);
});

test('todo lo que carga index.html está en CORE de sw.js (iconos, estilos y scripts sin conexión)', () => {
  const sw = read('sw.js');
  const refs = [...read('index.html').matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m => m[1]);
  assert.ok(refs.includes('apple-touch-icon.png'));
  assert.deepEqual(refs.filter(f => !sw.includes(`'${f}'`)), []);
});
