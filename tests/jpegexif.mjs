// JPEG con cabecera Exif (hora y GPS) para las pruebas de js/exif.js y del e2e.
import assert from 'node:assert/strict';

/** JPEG mínimo con Exif (TIFF little endian): hora original y, si se da, GPS (grados, minutos, segundos). */
export function jpeg({date = '2026:12:18 10:30:15', gps = null, be = false, image = null} = {}) {
  const b = [], u8 = x => b.push(x & 255), u16 = x => be ? (u8(x >> 8), u8(x)) : (u8(x), u8(x >> 8)), u32 = x => be ? (u16(x >>> 16), u16(x)) : (u16(x), u16(x >>> 16));
  const at = () => b.length;
  // TIFF: cabecera, IFD0 (2 entradas), Exif IFD (1), GPS IFD (4), datos
  u16(be ? 0x4D4D : 0x4949); u16(42); u32(8);
  const ifd0 = 8, n0 = gps ? 2 : 1, exifAt = ifd0 + 2 + n0 * 12 + 4, gpsAt = exifAt + 2 + 12 + 4, dataAt = gpsAt + (gps ? 2 + 4 * 12 + 4 : 0);
  u16(n0); u16(0x8769); u16(4); u32(1); u32(exifAt);
  if (gps) { u16(0x8825); u16(4); u32(1); u32(gpsAt); }
  u32(0);
  u16(1); u16(0x9003); u16(2); u32(20); u32(dataAt); u32(0);
  if (gps) {
    const [lat, latRef, lon, lonRef] = gps;
    u16(4);
    u16(1); u16(2); u32(2); b.push(latRef.charCodeAt(0), 0, 0, 0);
    u16(2); u16(5); u32(3); u32(dataAt + 20);
    u16(3); u16(2); u32(2); b.push(lonRef.charCodeAt(0), 0, 0, 0);
    u16(4); u16(5); u32(3); u32(dataAt + 44);
    u32(0);
  }
  assert.equal(at(), dataAt);
  for (const c of date.padEnd(19)) b.push(c.charCodeAt(0)); b.push(0);
  if (gps) for (const dms of [gps[0], gps[2]]) for (const x of dms) { u32(Math.round(x * 100)); u32(100); }
  const tiffBytes = b.splice(0), app1 = [...'Exif'].map(c => c.charCodeAt(0)).concat([0, 0], tiffBytes);
  const seg = [0xFF, 0xE1, (app1.length + 2) >> 8, (app1.length + 2) & 255, ...app1];
  // con una imagen JPEG de verdad (image, sin su FFD8), la cabecera va delante; si no, un JPEG vacío para leerlo
  const all = image ? [0xFF, 0xD8, ...seg, ...image.subarray(2)] : [0xFF, 0xD8, ...seg, 0xFF, 0xDA, 0, 2, 0xFF, 0xD9];
  return new Uint8Array(all).buffer;
}

