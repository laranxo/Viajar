// Fotos de tickets y documentos: se reducen (máx. 1280 px, JPEG) y se guardan aparte del estado para no hacerlo pesado.
// En IndexedDB van en binario ({type, buf: ArrayBuffer}, un 25 % menos que en base64). No como Blob: WebKit no guarda
// Blob en IndexedDB en navegación privada ni en sus pruebas, y un ArrayBuffer vale igual en todos los motores.
// Las fotos antiguas, guardadas como texto base64 (data URL), se pasan a binario la primera vez que se leen.
// Fuera del almacén se usan como Blob. La copia de seguridad (JSON) las lleva en base64.
// Sin IndexedDB (respaldo en localStorage, que solo guarda texto) siguen en base64.
import * as store from './store.js';
import {t} from './i18n.js';
import {uid} from './util.js';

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
  if (!b) throw new Error(t('photo.shrinkFail'));
  return b;
}
const binary = async b => ({type: b.type || 'image/jpeg', buf: await b.arrayBuffer()});
/** Guarda una foto (Blob o data URL) con el formato que admite el almacén. */
export async function putPhoto(id, photo) {
  if (!(await store.native())) return store.set(key(id), isBlob(photo) ? await blobToDataUrl(photo) : photo);
  return store.set(key(id), await binary(isBlob(photo) ? photo : dataUrlToBlob(photo)));
}
/** Foto como Blob, o null. Una antigua en base64 se reescribe en binario (si falla, se devuelve igual). */
export async function getPhoto(id) {
  const p = await store.get(key(id));
  if (p?.buf instanceof ArrayBuffer) return new Blob([p.buf], {type: p.type});
  if (typeof p !== 'string') return null; // nada guardado o formato desconocido: no hay foto
  let b;
  try { b = dataUrlToBlob(p); } catch { return null; } // texto dañado: igual
  if (await store.native()) await store.set(key(id), await binary(b)).catch(() => { /* sin espacio: sigue en base64, se lee igual */ });
  return b;
}
/** Borra la foto guardada con ese id. */
export const delPhoto = id => store.del(key(id));

/** Id de la foto de un documento de Papeles (los de los apuntes usan el id del apunte). */
export const docPhotoId = id => 'doc_' + id;
/** Fotos por día del diario (D-06): de 1 a 6, reducidas como las de los tickets. Las de más de 2 son de Pro (LIMITS). */
export const DAY_MAX = 6;
/** Principio del id de las fotos de los días (los ids de apuntes y documentos no empiezan así). */
export const DAY_PREFIX = 'dia_'; // i18n: no (prefijo de id)
/** Id nuevo para una foto del día: va en la lista photos del día. */
export const dayPhotoId = () => DAY_PREFIX + uid();
/** Clave del almacén de una foto (img:<id>) y su id al revés. */
export const photoKey = key;
/** Ids de las fotos de una lista de días del diario. */
export const dayPhotoIds = days => (days || []).flatMap(d => Array.isArray(d.photos) ? d.photos.filter(x => typeof x === 'string') : []);
/** Apuntes, documentos y fotos de los días de un estado que tienen foto, con el id de su foto (copias y perfiles). */
export const photoItems = st => [...(st.expenses || []), ...(st.docs || []).map(d => ({...d, id: docPhotoId(d.id)}))].filter(x => x.photo)
  .concat(dayPhotoIds(st.days).map(id => ({id, photo: true})));

/** Tipos de imagen que se muestran o se meten en el libro: una copia manipulada podría traer otro tipo en su data URL. */
export const isImage = b => /^image\/(jpeg|png|webp)$/.test(b?.type || '');
let urls = [];
/** Pone su foto en cada <img data-ph="id"> de root (miniaturas de Hoy, Libro del viaje) y libera las de la vez anterior. */
export async function fillPhotos(root = document) {
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  await Promise.all([...root.querySelectorAll('img[data-ph]')].map(async img => { // i18n: no (selector)
    const b = await getPhoto(img.dataset.ph).catch(() => null);
    if (!isImage(b) || !img.isConnected) return img.classList.add('ph-none');
    const u = URL.createObjectURL(b); urls.push(u); img.src = u;
  }));
}

/**
 * Las fotos para la copia, cada una en su propio trozo de archivo («"id":"data:…"», Blob): la copia se arma por
 * partes y el móvil no tiene que juntar cientos de MB de texto en memoria (A-08). Se saltan las que faltan.
 */
export async function photoParts(expenses) {
  const out = [];
  for (const e of expenses.filter(x => x.photo)) {
    const p = await getPhoto(e.id);
    if (p) out.push(new Blob([`${JSON.stringify(e.id)}:${JSON.stringify(await blobToDataUrl(p))}`]));
  }
  return out;
}
/** Todas las fotos de una lista de apuntes o documentos ({id, photo}) como {id: dataUrl} (para leerlas o probar). */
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
  const p = document.createElement('p'); p.textContent = t('photo.close', {caption});
  o.append(img, p);
  o.addEventListener('click', () => { o.remove(); URL.revokeObjectURL(src); });
  document.body.appendChild(o);
}
