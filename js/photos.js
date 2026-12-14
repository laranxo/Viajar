// Fotos de tickets y documentos: se reducen (máx. 1280 px, JPEG) y se guardan aparte del estado para no hacerlo pesado.
// En IndexedDB van como Blob (el archivo tal cual, un 25 % menos que en base64); las fotos antiguas, guardadas como
// texto base64 (data URL), se pasan a Blob la primera vez que se leen. La copia de seguridad (JSON) las lleva en base64.
// Sin IndexedDB (respaldo en localStorage, que solo guarda texto) siguen en base64.
import * as store from './store.js';

const MAX_PX = 1280, QUALITY = 0.7;
const key = id => 'img:' + id;
const isBlob = x => typeof Blob !== 'undefined' && x instanceof Blob;

/** data URL («data:image/jpeg;base64,…») → Blob. */
export function dataUrlToBlob(url) {
  const [head, b64 = ''] = String(url).split(',', 2);
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], {type: /^data:([^;,]+)/.exec(head)?.[1] || 'image/jpeg'});
}
/** Blob → data URL, para la copia de seguridad. */
export async function blobToDataUrl(b) {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || 'image/jpeg'};base64,${btoa(bin)}`;
}

/** Reduce una foto del móvil a JPEG de como mucho MAX_PX de lado. Devuelve un Blob. */
export async function compress(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_PX / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
  if (!b) throw new Error('no se pudo reducir la foto');
  return b;
}
/** Guarda una foto (Blob o data URL) con el formato que admite el almacén. */
export async function putPhoto(id, photo) {
  const blobs = await store.native();
  return store.set(key(id), blobs ? (isBlob(photo) ? photo : dataUrlToBlob(photo)) : (isBlob(photo) ? await blobToDataUrl(photo) : photo));
}
/** Foto como Blob, o null. Una antigua en base64 se reescribe como Blob (si falla, se devuelve igual). */
export async function getPhoto(id) {
  const p = await store.get(key(id));
  if (p == null || isBlob(p)) return p ?? null;
  let b;
  try { b = dataUrlToBlob(p); } catch { return null; } // texto dañado: como si no hubiera foto

  if (await store.native()) await store.set(key(id), b).catch(() => { /* sin espacio: sigue en base64, se lee igual */ });
  return b;
}
export const delPhoto = id => store.del(key(id));

/** Id de la foto de un documento de Papeles (los de los apuntes usan el id del apunte). */
export const docPhotoId = id => 'doc_' + id;
/** Apuntes y documentos de un estado que pueden tener foto, con el id de su foto. */
export const photoItems = st => [...(st.expenses || []), ...(st.docs || []).map(d => ({...d, id: docPhotoId(d.id)}))].filter(x => x.photo);

/** Todas las fotos de una lista de apuntes o documentos ({id, photo}), para la copia de seguridad: {id: dataUrl}. */
export async function photosOf(expenses) {
  const out = {};
  for (const e of expenses.filter(x => x.photo)) { const p = await getPhoto(e.id); if (p) out[e.id] = await blobToDataUrl(p); }
  return out;
}

/** Muestra una foto (Blob) a pantalla completa; se cierra tocándola y libera la memoria de la imagen. */
export function showPhoto(blob, caption = '') {
  const o = document.createElement('div'), src = URL.createObjectURL(blob);
  o.className = 'photo-view';
  const img = document.createElement('img'); img.src = src; img.alt = caption;
  const p = document.createElement('p'); p.textContent = caption + ' · toca para cerrar';
  o.append(img, p);
  o.addEventListener('click', () => { o.remove(); URL.revokeObjectURL(src); });
  document.body.appendChild(o);
}
