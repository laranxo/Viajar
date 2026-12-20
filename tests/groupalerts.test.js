// Avisos del grupo (js/groupalerts.js): crear, caducar, mandar por enlace y recibir sin aceptar nada raro. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, setState} from '../js/model.js';
import {GROUP_KINDS, GROUP_DAYS, SEND_MAX, KEEP_MAX, NOTE_MAX, newAlert, cleanAlert, alertId, isLive, liveAlerts, purge, mergeAlerts,
  encodeAlerts, decodeAlerts, findCode, CODE_MAX, alertsText, alertsNear, kindName, distText} from '../js/groupalerts.js';
import {has} from '../js/i18n.js';

const NOW = Date.UTC(2026, 11, 20, 18), DAY = 864e5;
const at = (kind, extra = {}) => newAlert({kind, lat: 31.6295, lon: -7.9811, ...extra}, NOW);

test('cada tipo tiene icono, días de serie válidos y su nombre en el idioma', () => {
  for (const [k, v] of Object.entries(GROUP_KINDS)) {
    assert.ok(v.icon && GROUP_DAYS.includes(v.days), k);
    assert.ok(has(`ga.k.${k}`), k);
  }
  assert.equal(kindName('nofuel'), '⛽ Sin combustible');
  assert.equal(kindName('nofuel', false), 'Sin combustible');
});

test('un aviso nuevo vale los días de su tipo o los elegidos; 0 = no caduca', () => {
  const a = at('nofuel');
  assert.equal(a.until, NOW + 2 * DAY);
  assert.equal(at('queue', {days: 7}).until, NOW + 7 * DAY);
  assert.equal(at('sleep').until, 0);
  assert.ok(isLive(at('sleep'), NOW + 900 * DAY));
  assert.ok(isLive(a, NOW + DAY) && !isLive(a, NOW + 3 * DAY));
  assert.match(a.id, /^ga_nofuel_[a-z0-9]+_m[a-z0-9]+_[a-z0-9]+$/); // solo letras y números (la longitud negativa, con «m»)
  assert.equal(a.id, alertId(a));
});

test('lo que no vale se descarta: tipo, punto, fechas, y la nota y el nombre se recortan y limpian', () => {
  assert.equal(cleanAlert({kind: 'x', lat: 1, lon: 1, at: NOW}, NOW), null);
  assert.equal(cleanAlert({kind: 'nofuel', lat: 91, lon: 1, at: NOW}, NOW), null);
  assert.equal(cleanAlert({kind: 'nofuel', lat: 'a', lon: 1, at: NOW}, NOW), null);
  assert.equal(cleanAlert({kind: 'nofuel', lat: 1, lon: 1, at: NOW + 2 * DAY}, NOW), null, 'del futuro');
  assert.equal(cleanAlert({kind: 'nofuel', lat: 1, lon: 1, at: Date.UTC(2020, 0, 1)}, NOW), null, 'muy viejo');
  assert.equal(cleanAlert({kind: 'nofuel', lat: 1, lon: 1, at: NOW, until: NOW - 1}, NOW), null, 'acaba antes de empezar');
  assert.equal(cleanAlert({kind: '__proto__', lat: 1, lon: 1, at: NOW}, NOW), null);
  const a = cleanAlert({kind: 'other', lat: 1.123456789, lon: 2, at: NOW, note: 'a\u0000b\n<b>x</b>' + 'y'.repeat(300), by: 'z'.repeat(99), extra: 1}, NOW);
  assert.equal(a.lat, 1.12346);
  assert.equal(a.note.length, NOTE_MAX);
  assert.ok(a.note.startsWith('a b <b>x</b>'), 'sin caracteres de control (el HTML se escapa al pintarlo)');
  assert.equal(a.by.length, 40);
  assert.equal('extra' in a, false);
});

test('el enlace lleva los avisos y se leen igual al otro lado, también con acentos y emojis', () => {
  const list = [at('nofuel', {note: 'Solo gasolina 🚫 diésel', by: 'Xeito'}), at('road', {lat: -33.4, lon: 151.2})];
  const code = encodeAlerts(list);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeAlerts(code, NOW), list);
  assert.equal(findCode(`hola\nhttps://x/Viajar/#avisos=${code}\nadiós`), code);
  assert.equal(findCode('nada aquí'), null);
});

test('con muchas notas largas en otro alfabeto, el código no pasa del máximo que se lee: sobran los últimos', () => {
  const list = Array.from({length: SEND_MAX}, (_, i) => at('nofuel', {lat: 31 + i / 100, note: 'АЗС «Лукойл» нет дизеля, очередь два часа, лимит двадцать литров на машину 🚫⛽'.repeat(2), by: 'Экипаж ' + 'я'.repeat(30)}));
  const code = encodeAlerts(list), got = decodeAlerts(findCode(`x #avisos=${code} y`), NOW);
  assert.ok(code.length <= CODE_MAX);
  assert.ok(got.length > 5 && got.length < SEND_MAX, `caben ${got.length}`);
  assert.deepEqual(got, list.slice(0, got.length));
});

test('un código roto, de otra versión o con basura no mete nada; los repetidos van una vez', () => {
  assert.deepEqual(decodeAlerts('%%%', NOW), []);
  assert.deepEqual(decodeAlerts(btoa('no es json'), NOW), []);
  const b64 = o => btoa(JSON.stringify(o)).replace(/=+$/, '');
  assert.deepEqual(decodeAlerts(b64({v: 2, a: []}), NOW), []);
  assert.deepEqual(decodeAlerts(b64({v: 1, a: 'x'}), NOW), []);
  const ok = ['water', 40, -3, NOW, 0, '', ''];
  const got = decodeAlerts(b64({v: 1, a: [ok, ok, 'x', null, ['bad', 0, 0, NOW], {kind: 'water'}]}), NOW);
  assert.equal(got.length, 1);
  const many = decodeAlerts(b64({v: 1, a: Array.from({length: 99}, (_, i) => ['water', 40, i, NOW, 0, '', ''])}), NOW);
  assert.equal(many.length, SEND_MAX);
});

test('juntar no repite, purgar quita los caducados hace más de 30 días y deja un máximo', () => {
  const a = at('nofuel'), b = at('cash');
  const r = mergeAlerts([a], [a, b]);
  assert.equal(r.added, 1);
  assert.deepEqual(r.list.map(x => x.id), [a.id, b.id]);
  const old = {...a, id: 'viejo', until: NOW - 31 * DAY}, recent = {...a, id: 'reciente', until: NOW - 5 * DAY};
  assert.deepEqual(purge([old, recent, b], NOW).map(x => x.id).sort(), ['reciente', b.id].sort());
  assert.equal(purge(Array.from({length: KEEP_MAX + 9}, (_, i) => ({...b, id: 'x' + i, at: NOW - i})), NOW).length, KEEP_MAX);
  assert.deepEqual(liveAlerts([recent, b], NOW).map(x => x.id), [b.id]);
});

test('cercanos: solo los vigentes a menos de los km, del más cercano al más lejano', () => {
  const p = {lat: 31.6295, lon: -7.9811};
  const near = at('nofuel'), far = at('road', {lat: 31.7, lon: -7.98}), gone = {...at('cash'), id: 'gone', until: NOW - 1};
  const r = alertsNear([far, gone, near], p, 10, NOW);
  assert.deepEqual(r.map(x => x.a.id), [near.id, far.id]);
  assert.ok(r[0].km < 0.01 && r[1].km > 7 && r[1].km < 9);
  assert.deepEqual(alertsNear([far], p, 2, NOW), []);
});

test('la distancia se dice en metros por debajo de 1 km y en km con un decimal por debajo de 10', () => {
  assert.equal(distText(0), '50 metros');
  assert.equal(distText(0.33), '350 metros');
  assert.equal(distText(2.46), '2,5 kilómetros');
  assert.equal(distText(12.4), '12 kilómetros');
  assert.equal(distText(16.09344, true), '10 millas');
  assert.equal(distText(0.5, true), '0,3 millas');
});

test('el mensaje se entiende sin la app y acaba con el enlace que los añade', () => {
  const a = at('nofuel', {note: 'Cola de 1 h', by: 'Ana'});
  const txt = alertsText([a], 'https://laranxo.github.io/Viajar/');
  assert.match(txt, /^📢 Avisos del grupo \(Xeito Overland\)\n/);
  assert.match(txt, /⛽ Sin combustible · .* · Ana\n«Cola de 1 h»\nhttps:\/\/www\.openstreetmap\.org\/\?mlat=31\.6295&mlon=-7\.9811/);
  assert.match(txt, /vale hasta el /);
  assert.deepEqual(decodeAlerts(findCode(txt), NOW), [a]);
});

test('el estado guardado se valida al abrir: lo roto se quita y lo caducado hace mucho, también', () => {
  fresh();
  const ok = newAlert({kind: 'water', lat: 40, lon: -3});
  setState({...structuredClone(S), groupAlerts: [ok, {kind: 'nope'}, null, 'x', {...ok, id: 'v', until: Date.now() - 60 * DAY, at: Date.now() - 61 * DAY}]});
  assert.deepEqual(S.groupAlerts.map(x => x.id), [ok.id]);
  setState({...structuredClone(S), groupAlerts: 'no'});
  assert.deepEqual(S.groupAlerts, []);
});
