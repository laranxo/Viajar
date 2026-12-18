// Avisar a OpenStreetMap desde un sitio (js/osmnote.js, D-13): texto de la nota, cola sin conexión y envío.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {noteText, queueNote, flushNotes, noteUrl, NOTES_MAX} from '../js/osmnote.js';
import {mergeSync} from '../js/sync.js';

globalThis.location ??= {href: 'http://localhost/'}; // net() anota el servidor de los fallos con location
const site = {id: 'OSM_node_123', lat: 35.123456789, lon: -5.5, name: 'Área de Tánger'};
const withFetch = async (fn, ok = true, status = ok ? 200 : 503) => {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, o) => { calls.push({url, o}); await new Promise(r => setTimeout(r, 5)); return {ok, status, headers: new Headers(), json: async () => ({properties: {id: 777}})}; };
  try { await fn(); } finally { globalThis.fetch = real; }
  return calls;
};

test('la nota lleva el motivo en inglés, el sitio de OSM y lo que escribes', () => {
  const s = noteText('nosleep', site, '  cartel nuevo ');
  assert.equal(s, 'Overnight parking/camping not allowed: Área de Tánger\nhttps://www.openstreetmap.org/node/123\ncartel nuevo\n#XeitoOverland');
  assert.match(noteText('raro', {id: 'IO_1', name: 'X'}), /^Needs checking: X\n#XeitoOverland$/, 'sin objeto de OSM ni texto');
  assert.ok(noteText('other', site, 'x'.repeat(5000)).length <= 2000);
});

test('se manda solo el punto del sitio y el texto; sin red queda en cola y sale después', async () => {
  fresh();
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {value: {onLine: false}, configurable: true});
  try {
    const none = await withFetch(async () => assert.equal(await queueNote('closed', site, 'cerrado'), 0));
    assert.equal(none.length, 0, 'sin conexión no se intenta');
    assert.equal(S.osmNotes.length, 1);
    assert.deepEqual([S.osmNotes[0].lat, S.osmNotes[0].lon], [35.123457, -5.5]);
    globalThis.navigator.onLine = true;
    const calls = await withFetch(async () => assert.equal(await flushNotes(), 1));
    assert.equal(calls[0].url, 'https://api.openstreetmap.org/api/0.6/notes.json');
    assert.equal(calls[0].o.method, 'POST');
    assert.deepEqual([...calls[0].o.body.keys()], ['lat', 'lon', 'text'], 'nada más que el punto y el texto');
    assert.equal(S.osmNotes[0].sent, 777);
    assert.equal(noteUrl(S.osmNotes[0]), 'https://www.openstreetmap.org/note/777');
    assert.equal((await withFetch(flushNotes)).length, 0, 'una enviada no se repite');
    // si el servidor falla, sigue en cola
    await withFetch(async () => assert.equal(await queueNote('nowater', site), 0), false);
    assert.equal(S.osmNotes.filter(n => !n.sent).length, 1);
    for (let i = 0; i < NOTES_MAX + 5; i++) S.osmNotes.push({id: 'x' + i, sent: 1});
    await withFetch(async () => queueNote('other', site, 'y'), false);
    assert.equal(S.osmNotes.length, NOTES_MAX);
  } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
});

test('la cola de avisos no viaja al sincronizar (si no, el otro móvil los mandaría otra vez)', () => {
  fresh();
  S.osmNotes = [{id: 'a', lat: 1, lon: 1, text: 'x'}];
  const st = structuredClone(S), other = {...structuredClone(S), osmNotes: [{id: 'b', lat: 2, lon: 2, text: 'y'}]};
  const {state} = mergeSync(st, {from: 'otro', id: 'p1', data: other});
  assert.deepEqual(state.osmNotes.map(n => n.id), ['a']);
});

test('una nota rechazada (4xx) no bloquea las demás, dos envíos a la vez no la repiten y sin coordenadas no se pone en cola', async () => {
  fresh();
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {value: {onLine: true}, configurable: true});
  try {
    assert.equal(await queueNote('closed', {id: 'OSM_node_1', name: 'X'}), 0);
    assert.equal(S.osmNotes, undefined, 'sin lat/lon, nada');
    S.osmNotes = [{id: 'a', lat: 1, lon: 1, text: 'a'}, {id: 'b', lat: 2, lon: 2, text: 'b'}];
    await withFetch(async () => assert.equal(await flushNotes(), 0), false, 400);
    assert.deepEqual(S.osmNotes.map(n => n.failed), [400, 400], 'las dos se intentan');
    assert.equal((await withFetch(flushNotes)).length, 0, 'una fallida no se reintenta');
    S.osmNotes.push({id: 'c', lat: 3, lon: 3, text: 'c'});
    const calls = await withFetch(() => Promise.all([flushNotes(), flushNotes(), flushNotes()]));
    assert.equal(calls.length, 1, 'tres envíos a la vez: la nota sale una vez');
  } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
});
