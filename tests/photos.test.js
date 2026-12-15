// Fotos: paso entre base64 (data URL) y Blob, y guardado sin IndexedDB (respaldo de localStorage, solo texto).
// Con IndexedDB (fotos en binario, las antiguas pasadas al leerlas) lo prueba tests/e2e.mjs en Chromium y WebKit.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers.mjs';
import * as store from '../js/store.js';
import {dataUrlToBlob, blobToDataUrl, putPhoto, getPhoto, delPhoto, photosOf} from '../js/photos.js';

const URL1 = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0, 1, 2, 250, 255]).toString('base64');

test('data URL ↔ Blob sin perder bytes ni tipo', async () => {
  const b = dataUrlToBlob(URL1);
  assert.equal(b.type, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(await b.arrayBuffer())], [0xff, 0xd8, 0, 1, 2, 250, 255]);
  assert.equal(await blobToDataUrl(b), URL1);
  const big = new Blob([new Uint8Array(100000).map((_, i) => i % 256)], {type: 'image/png'});
  assert.deepEqual(await (dataUrlToBlob(await blobToDataUrl(big))).arrayBuffer(), await big.arrayBuffer(), 'foto grande, en trozos');
});

test('sin IndexedDB la foto se guarda en base64 y se lee como Blob', async () => {
  assert.equal(await store.native(), false);
  await putPhoto('t1', dataUrlToBlob(URL1));
  assert.equal(await store.get('img:t1'), URL1, 'localStorage solo guarda texto');
  const p = await getPhoto('t1');
  assert.ok(p instanceof Blob);
  assert.equal(await blobToDataUrl(p), URL1);
  assert.deepEqual(await photosOf([{id: 't1', photo: true}, {id: 't2', photo: true}]), {t1: URL1}, 'la copia lleva base64 y salta las que faltan');
  await delPhoto('t1');
  assert.equal(await getPhoto('t1'), null);
});

test('una foto guardada dañada se trata como si no hubiera', async () => {
  await store.set('img:mala', 'data:image/jpeg;base64,%%%');
  assert.equal(await getPhoto('mala'), null);
  await store.del('img:mala');
});
