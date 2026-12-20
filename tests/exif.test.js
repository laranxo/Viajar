// Fotos del diario en el mapa (js/exif.js): hora y GPS de un JPEG y lugar por la hora en lo grabado.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readExif, placeByTime, PHOTO_MATCH_MIN} from '../js/exif.js';
import {jpeg} from './jpegexif.mjs';

test('lee la hora en que se hizo la foto y su GPS (norte y oeste)', () => {
  const x = readExif(jpeg({gps: [[40, 25, 12], 'N', [3, 42, 0], 'W']}));
  assert.equal(x.time, new Date(2026, 11, 18, 10, 30, 15).getTime());
  assert.equal(x.lat, +(40 + 25 / 60 + 12 / 3600).toFixed(5));
  assert.equal(x.lon, -3.7);
});

test('también en big endian, y sin GPS da solo la hora', () => {
  const x = readExif(jpeg({be: true}));
  assert.equal(x.time, new Date(2026, 11, 18, 10, 30, 15).getTime());
  assert.equal(x.lat, null);
});

test('lo que no es un JPEG o está roto no falla', () => {
  assert.deepEqual(readExif(new Uint8Array([1, 2, 3]).buffer), {time: null, lat: null, lon: null});
  const ok = new Uint8Array(jpeg({gps: [[40, 0, 0], 'N', [3, 0, 0], 'W']}));
  assert.deepEqual(readExif(ok.slice(0, 40).buffer).lat, null, 'cortado');
  assert.deepEqual(readExif(new ArrayBuffer(0)), {time: null, lat: null, lon: null});
});

test('sin GPS en la foto, el lugar sale de lo grabado a esa hora (10 min de margen)', () => {
  const t0 = Date.UTC(2026, 11, 18, 9, 0) / 1000;
  const layers = [{lines: [[[-3.7, 40.4, t0], [-3.6, 40.5, t0 + 600]]], pts: []}, {lines: [], pts: [{lat: 41, lon: -4, at: (t0 + 3600) * 1000}]}, {lines: [[[1, 2]]], pts: []}];
  assert.deepEqual(placeByTime(t0 * 1000 + 500e3, layers), {lat: 40.5, lon: -3.6}, 'el punto más cercano en hora');
  assert.deepEqual(placeByTime((t0 + 3500) * 1000, layers), {lat: 41, lon: -4}, 'también un punto marcado');
  assert.equal(placeByTime((t0 + 600 + PHOTO_MATCH_MIN * 60 + 60) * 1000, [layers[0]]), null, 'lejos en hora: sin lugar');
  assert.equal(placeByTime(null, layers), null);
});
