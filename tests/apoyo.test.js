// Apoya Xeito Overland (js/apoyo.js): el código de apoyo se comprueba en el móvil con la firma del autor, sin conexión.
// La clave privada no está en el repositorio: estas pruebas firman con una clave de prueba generada aquí, y el código
// de tests/fixtures/codigo-apoyo.txt está firmado con la de verdad (nombre «Prueba», solo colores).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {signCode, verifyCode, readCode, expired, grants, has, canAdd, useCode, supporter, forget, leaveAdmin, adminView, setAdminView, codeLink, codeId, deviceId, isDevice, cleanDevice, problem, setRevoked, setProOn, PRO_ON, LIMITS, FEATURES, PUBLIC_KEY, DONATE} from '../js/apoyo.js';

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
  assert.deepEqual(await useCode(codeLink(FIXTURE, 'https://laranxo.github.io/Viajar/')), {kind: 'code', name: 'Prueba', pro: false});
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

test('código del móvil: 8 letras y cifras sin I, O, 0 ni 1, y siempre el mismo en este móvil', () => {
  const d = deviceId();
  assert.ok(isDevice(d), d);
  assert.equal(deviceId(), d);
  assert.equal(cleanDevice(' abcd 2345 '), 'ABCD-2345');
  for (const bad of ['', 'ABCD-234', 'ABCD-2341', 'OBCD-2345', 'ABCD23456']) assert.equal(cleanDevice(bad), '', bad);
});

test('Pro va ligado a un móvil: sin código de móvil no se firma ni se acepta, y en otro móvil no vale', async () => {
  await assert.rejects(signCode({name: 'Ana', perks: ['pro']}, priv));
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url') + '.x';
  assert.equal(readCode(enc({v: 1, n: 'Ana', p: ['pro'], i: '2026-12-17'})), null, 'Pro sin móvil');
  assert.equal(readCode(enc({v: 1, n: 'Ana', p: ['pro'], i: '2026-12-17', d: 'abcd'})), null, 'móvil mal escrito');
  const here = await signCode({name: 'Ana', perks: ['pro'], device: deviceId()}, priv), p = await verifyCode(here, pub);
  assert.equal(p.d, deviceId());
  assert.equal(problem(here, p), '');
  const other = deviceId() === 'ABCD-2345' ? 'WXYZ-6789' : 'ABCD-2345';
  const there = await signCode({name: 'Ana', perks: ['pro'], device: other}, priv);
  assert.equal(problem(there, await verifyCode(there, pub)), 'device');
});

test('cambio de móvil: el código anulado en data/pro.json deja de valer', async () => {
  const c = await signCode({name: 'Ana', perks: ['pro'], device: deviceId()}, priv), p = await verifyCode(c, pub);
  assert.equal(codeId(c).length, 16);
  setRevoked([codeId(c)]);
  assert.equal(problem(c, p), 'revoked');
  setRevoked([]);
  assert.equal(problem(c, p), '');
  const j = JSON.parse(readFileSync(new URL('../data/pro.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(j.anulados) && j.anulados.every(x => /^[\w-]{16}$/.test(x)), 'data/pro.json: lista de identificadores');
});

test('Pro apagada: todo abierto y sin límites; encendida, límites gratis y lo de Pro con código', () => {
  forget();
  assert.equal(PRO_ON, false, 'Pro sigue apagada hasta que Manu la active');
  for (const f of ['escenarios', 'vehiculos', 'perfiles', 'excel']) assert.equal(has(f), true, f);
  assert.equal(canAdd('escenarios', 50), true);
  setProOn(true);
  try {
    assert.equal(has('excel'), false);
    assert.equal(canAdd('escenarios', 1), true);
    assert.equal(canAdd('escenarios', LIMITS.escenarios), false);
    assert.equal(canAdd('vehiculos', 1), false);
    assert.equal(canAdd('perfiles', 1), false);
    assert.equal(has('presupuesto'), true, 'lo que no está en FEATURES sigue gratis');
  } finally { setProOn(false); }
});

test('sin la clave del autor no hay vista de administrador ni nada de más', () => {
  leaveAdmin(); forget();
  setAdminView('pro');
  assert.equal(adminView(), '', 'solo el administrador puede elegir cómo ver la app');
  assert.equal(has('colores'), false);
});
