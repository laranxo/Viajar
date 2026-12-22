// Fotos del diario con buena calidad y sin perder nada (Manu 2026-12-21): la cabecera Exif pasa a la foto reducida,
// el original se guarda en la app o en una carpeta (File System Access, falso aquí) y el texto del espacio.
// Reducir la foto (lienzo) y la carpeta de verdad se prueban en tests/e2e (Chromium y WebKit).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {jpeg} from './jpegexif.mjs';
import {readExif, exifSegment, withExif} from '../js/exif.js';
import {getPhoto, putPhoto, origId, dayPhotoIds, photoItems, ORIG} from '../js/photos.js';
import {origName, origMode, setOrigMode, keepOriginal, storedOriginals, moveToFolder, spaceText, isFull, LOW_FREE} from '../js/originals.js';

/** JPEG del navegador (SOI + APP0 JFIF + imagen) sin Exif. */
const canvasJpeg = () => new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xDA, 0, 2, 0xFF, 0xD9]);

test('la foto reducida conserva la hora y el GPS de la original, en el sitio que pide Exif', () => {
  const orig = jpeg({gps: [[40, 25, 12], 'N', [3, 42, 0], 'W']}), seg = exifSegment(orig);
  assert.ok(seg && seg[0] === 0xFF && seg[1] === 0xE1);
  const out = withExif(canvasJpeg(), seg);
  assert.deepEqual([...out.subarray(0, 4)], [0xFF, 0xD8, 0xFF, 0xE1], 'Exif justo tras el inicio');
  assert.ok(!out.some((b, i) => b === 0xFF && out[i + 1] === 0xE0), 'sin la cabecera JFIF del navegador');
  assert.deepEqual([...out.subarray(-6)], [...canvasJpeg().subarray(-6)], 'la imagen entera, al final');
  assert.deepEqual(readExif(out.buffer), readExif(orig));
  assert.equal(readExif(out.buffer).lon, -3.7);
});

test('la orientación pasa a normal (la foto ya va girada); sin Exif o cortada, la foto queda igual', () => {
  // un JPEG con orientación 6 (girada): IFD0 con la etiqueta 0x0112
  const tiff = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0];
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff], f = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, 0, app1.length + 2, ...app1, 0xFF, 0xDA, 0, 2]);
  const seg = exifSegment(f.buffer);
  assert.equal(new DataView(seg.buffer).getUint16(10 + 8 + 2 + 8, true), 1, 'orientación 1');
  assert.equal(f[10 + 8 + 2 + 8 + 2], 6, 'la original no se toca');
  assert.equal(exifSegment(canvasJpeg().buffer), null, 'sin Exif');
  assert.equal(exifSegment(new Uint8Array(jpeg()).slice(0, 30).buffer), null, 'cortada');
  assert.equal(exifSegment(new Uint8Array([1, 2, 3]).buffer), null, 'no es JPEG');
  const c = canvasJpeg();
  assert.equal(withExif(c, null), c);
  assert.equal(withExif(new Uint8Array([1, 2]), seg).length, 2, 'lo que no es JPEG, igual');
});

test('nombre del original en la carpeta: el día delante y nada raro', () => {
  assert.equal(origName('2026-12-21', 'IMG_1234.JPG'), '2026-12-21_IMG_1234.JPG');
  assert.equal(origName('2026-12-21', '../../Año nuevo <1>.jpg'), '2026-12-21_Ano_nuevo_1_.jpg');
  assert.equal(origName('', ''), 'foto.jpg');
  assert.equal(origName('mal', 'a.heic'), 'a.heic');
});

test('el espacio: lo que ocupa, los originales dentro y lo que deja el navegador, que no es el libre del móvil', () => {
  const s = spaceText({usage: 1.5e9, quota: 3e9, free: 1.5e9}, 3);
  assert.equal(s.low, false);
  assert.match(s.text, /La app ocupa 1,5 GB/);
  assert.match(s.text, /Guarda 3 originales/);
  assert.match(s.text, /hasta 1,5 GB más/);
  assert.match(s.text, /ajustes del móvil \(Almacenamiento\)/);
  assert.equal(spaceText({usage: 5e6, quota: 5e6 + LOW_FREE - 1, free: LOW_FREE - 1}).low, true, 'poco sitio: en rojo');
  assert.doesNotMatch(spaceText({usage: 5e6, free: 9e9}).text, /originales/);
  assert.equal(spaceText(null), null);
  assert.ok(isFull({name: 'QuotaExceededError'}));
  assert.ok(!isFull(new Error('otra cosa')));
});

test('el original: no se guarda de serie; dentro de la app va con la foto en la copia y se borra con ella', async () => {
  const S = fresh();
  assert.equal(origMode(), '');
  const f = new File([new Uint8Array([0xFF, 0xD8, 1, 2, 3])], 'IMG_1.jpg', {type: 'image/jpeg'});
  assert.equal(await keepOriginal('dia_x', f, '2026-12-21'), '');
  assert.equal(await getPhoto(origId('dia_x')), null);
  setOrigMode('app');
  assert.equal(await keepOriginal('dia_x', f, '2026-12-21'), 'app');
  const o = await getPhoto(origId('dia_x'));
  assert.deepEqual([...new Uint8Array(await o.arrayBuffer())], [0xFF, 0xD8, 1, 2, 3], 'tal cual, byte a byte');
  S.days = [{id: 'd1', date: '2026-12-21', photos: ['dia_x']}];
  assert.deepEqual(dayPhotoIds(S.days), ['dia_x', 'dia_x' + ORIG]);
  assert.ok(photoItems(S).some(x => x.id === origId('dia_x')), 'va en la copia con fotos');
  assert.deepEqual(await storedOriginals(), ['img:dia_x~o']);
  setOrigMode('carpeta');
  assert.equal(origMode(), 'app', 'sin carpetas en este navegador, se guarda dentro');
  setOrigMode('raro');
  assert.equal(origMode(), '');
});

test('en una carpeta: sin permiso espera en la app; «Pasar a la carpeta» lo escribe sin pisar nada y lo borra de la app', async () => {
  fresh();
  const files = new Map([['dia_y.jpg', 'ya estaba']]); // sin IndexedDB el original pierde su nombre: va el id
  let granted = false;
  const dir = {name: 'Viaje', kind: 'directory',
    queryPermission: async () => granted ? 'granted' : 'prompt', requestPermission: async () => { granted = true; return 'granted'; },
    async getFileHandle(n, o = {}) {
      if (!files.has(n) && !o.create) throw Object.assign(new Error('no'), {name: 'NotFoundError'});
      return {createWritable: async () => { let buf; return {write: async b => { buf = new Uint8Array(await b.arrayBuffer()); }, close: async () => files.set(n, buf), abort: async () => {}}; }};
    }};
  globalThis.window = {showDirectoryPicker: async () => dir};
  try {
    setOrigMode('carpeta');
    assert.equal(origMode(), 'carpeta');
    const f = new File([new Uint8Array([7, 8, 9])], 'IMG_2.jpg', {type: 'image/jpeg'});
    assert.equal(await keepOriginal('dia_y', f, '2026-12-21'), 'pendiente', 'sin carpeta todavía: espera en la app');
    const before = (await storedOriginals()).length;
    assert.ok(before >= 1);
    assert.deepEqual(await moveToFolder(), {done: before, failed: 0});
    assert.deepEqual([...files.get('dia_y-2.jpg')], [7, 8, 9], 'con otro nombre: la que ya estaba no se pisa');
    assert.equal(files.get('dia_y.jpg'), 'ya estaba');
    assert.deepEqual(await storedOriginals(), [], 'ya no ocupa en la app');
    assert.equal(await getPhoto(origId('dia_y')), null);
  } finally { delete globalThis.window; setOrigMode(''); }
});
