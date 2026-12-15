// Apoya Xeito Overland (js/apoyo.js): el código de apoyo se comprueba en el móvil con la firma del autor, sin conexión.
// La clave privada no está en el repositorio: estas pruebas firman con una clave de prueba generada aquí, y el código
// de tests/fixtures/codigo-apoyo.txt está firmado con la de verdad (nombre «Prueba», solo colores).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {signCode, verifyCode, readCode, expired, grants, has, useCode, supporter, forget, codeLink, FEATURES, PUBLIC_KEY, DONATE} from '../js/apoyo.js';

const FIXTURE = readFileSync(new URL('fixtures/codigo-apoyo.txt', import.meta.url), 'utf8').trim();
const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
const priv = await crypto.subtle.exportKey('jwk', pair.privateKey), pub = await crypto.subtle.exportKey('jwk', pair.publicKey);

test('un código firmado se comprueba con su clave pública y con otra no', async () => {
  const c = await signCode({name: 'Ana'}, priv);
  const p = await verifyCode(c, pub);
  assert.equal(p.n, 'Ana');
  assert.deepEqual(p.p, ['apoyo']);
  assert.match(p.i, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(p.x, undefined, 'el apoyo no caduca');
  assert.equal(await verifyCode(c), null, 'firmado con otra clave que la de la app');
});

test('un código cambiado a mano o mal copiado no vale', async () => {
  const c = await signCode({name: 'Ana'}, priv), [body, sig] = c.split('.');
  const other = Buffer.from(JSON.stringify({v: 1, n: 'Pepe', p: ['pro'], i: '2026-12-14'})).toString('base64url');
  assert.equal(await verifyCode(`${other}.${sig}`, pub), null, 'otro nombre o ventajas con la firma de Ana');
  assert.equal(await verifyCode(`${body}.${sig.slice(0, -4)}`, pub), null, 'firma cortada');
  for (const bad of ['', 'hola', 'a.b', `${body}`, '{"x":1}']) assert.equal(await verifyCode(bad, pub), null, bad);
});

test('readCode solo admite la forma conocida (versión, nombre corto, ventajas y fechas)', () => {
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url') + '.x';
  const ok = {v: 1, n: 'Ana', p: ['apoyo'], i: '2026-12-14'};
  assert.deepEqual(readCode(enc(ok)), ok);
  assert.equal(readCode(enc({...ok, v: 2})), null);
  assert.equal(readCode(enc({...ok, p: ['todo']})), null);
  assert.equal(readCode(enc({...ok, n: 'x'.repeat(41)})), null);
  assert.equal(readCode(enc({...ok, x: 'mañana'})), null);
});

test('ventajas: «pro» incluye lo de apoyo y lo caducado no da nada (con la fecha del móvil)', () => {
  const pro = {v: 1, n: 'Ana', p: ['pro'], i: '2026-01-01', x: '2027-01-01'};
  assert.deepEqual([...grants(pro)].sort(), ['apoyo', 'pro']);
  assert.equal(expired(pro, '2027-01-01'), false, 'vale todo el día de caducidad');
  assert.equal(expired(pro, '2027-01-02'), true);
  assert.deepEqual([...grants({...pro, x: '2020-01-01'})], []);
  assert.deepEqual([...grants(null)], []);
});

test('lo que no está en FEATURES es gratis; los colores piden código de apoyo', async () => {
  forget();
  assert.equal(has('presupuesto'), true);
  assert.equal(FEATURES.colores, 'apoyo');
  assert.equal(has('colores'), false);
  assert.deepEqual(await useCode('no es un código'), {error: 'bad'});
  assert.equal(supporter(), null);
});

test('el código de prueba firmado con la clave de la app vale, también pegado como enlace', async () => {
  assert.equal(PUBLIC_KEY.d, undefined, 'en el código solo va la clave pública');
  assert.deepEqual(await useCode(codeLink(FIXTURE, 'https://laranxo.github.io/Viajar/')), {kind: 'code', name: 'Prueba'});
  assert.equal(supporter().n, 'Prueba');
  assert.equal(has('colores'), true);
  forget();
  assert.equal(has('colores'), false);
});

test('la clave privada del autor no está en el repositorio', () => {
  const files = ['js/apoyo.js', 'js/apoyoui.js', 'tools/apoyo.mjs', 'tests/fixtures/codigo-apoyo.txt'];
  for (const f of files) assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /"d"\s*:|\bd:\s*'/, f);
  assert.ok(DONATE.url === '' || /^https:\/\//.test(DONATE.url), 'dirección de donaciones https o vacía');
});
