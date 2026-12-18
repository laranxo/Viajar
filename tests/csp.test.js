// La política de seguridad (CSP) de index.html deja ejecutar solo el código de la app: los scripts dentro de la
// página van por su huella sha256. Si se cambia uno sin poner su huella nueva, el navegador no lo ejecutaría.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1] || '';
const rule = name => csp.split(';').map(x => x.trim()).find(x => x.startsWith(name + ' ')) || '';

test('cada script de index.html lleva su huella en la CSP (y no sobra ninguna)', () => {
  const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  assert.ok(inline.length >= 2, 'tema y vigilante de arranque');
  const listed = rule('script-src').split(' ').filter(x => x.startsWith("'sha256-"));
  assert.deepEqual(listed.sort(), inline.sort(), 'pon en script-src las huellas de los scripts de index.html');
});

test('ni código en línea ni eval: lo que llegue de un archivo o de la red no se ejecuta', () => {
  const s = rule('script-src');
  assert.ok(s.startsWith("script-src 'self'"));
  assert.doesNotMatch(s, /unsafe-inline|unsafe-eval|https:|\*/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.equal(rule('connect-src'), "connect-src 'self' https: http://localhost:* http://127.0.0.1:*", 'conexiones solo https (y este ordenador)');
});
