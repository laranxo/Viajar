// Fotos de tickets y documentos: se reducen (máx. 1280 px, JPEG) y se guardan aparte del estado para no hacerlo pesado.
// En IndexedDB van en binario ({type, buf: ArrayBuffer}, un 25 % menos que en base64). No como Blob: WebKit no guarda
// Blob en IndexedDB en navegación privada ni en sus pruebas, y un ArrayBuffer vale igual en todos los motores.
// Las fotos antiguas, guardadas como texto base64 (data URL), se pasan a binario la primera vez que se leen.
// Fuera del almacén se usan como Blob. La copia de seguridad (JSON) las lleva en base64.
// Sin IndexedDB (respaldo en localStorage, que solo guarda texto) siguen en base64.
import * as store from './store.js';
import {t} from './i18n.js';
import {uid, download, shareFile, slug, toast} from './util.js';
import {markMedia} from './rec.js';
import {exifSegment, withExif} from './exif.js';

const MAX_PX = 1280, QUALITY = 0.7;
/**
 * Fotos del diario con buena calidad para el libro impreso (Manu 2026-12-21): 2560 px de lado y JPEG al 90 %
 * (≈ 0,8-1,5 MB cada una), con la cabecera Exif de la original (fecha, GPS y cámara).
 */
export const DAY_PX = 2560, DAY_QUALITY = 0.9;
/** Lo que se lee del principio de la foto para su Exif: la cabecera ocupa 64 KB como mucho. */
export const EXIF_HEAD = 128 * 1024;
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

/**
 * Reduce una foto del móvil a JPEG de como mucho max px de lado (tickets y documentos: MAX_PX al 70 %). Con exif,
 * le pone la cabecera Exif de la original (girada ya a derechas). Devuelve un Blob.
 */
export async function compress(file, {max = MAX_PX, quality = QUALITY, exif = false} = {}) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
  if (!b) throw new Error(t('photo.shrinkFail'));
  c.width = c.height = 0; // libera la memoria del lienzo (en el iPhone se agota con varias fotos grandes seguidas)
  const seg = exif && exifSegment(await file.slice(0, EXIF_HEAD).arrayBuffer());
  return seg ? new Blob([withExif(new Uint8Array(await b.arrayBuffer()), seg)], {type: 'image/jpeg'}) : b;
}
/** Foto del diario: DAY_PX, DAY_QUALITY y con su Exif. */
export const compressDay = file => compress(file, {max: DAY_PX, quality: DAY_QUALITY, exif: true});
/** Lo que se guarda: tipo y bytes; con named (el original de una foto del día), también el nombre del archivo. */
const binary = async (b, named) => ({type: b.type || 'image/jpeg', buf: await b.arrayBuffer(), ...named && b.name && {name: String(b.name)}});
/** Guarda una foto (Blob o data URL) con el formato que admite el almacén. */
export async function putPhoto(id, photo) {
  if (!(await store.native())) return store.set(key(id), isBlob(photo) ? await blobToDataUrl(photo) : photo);
  return store.set(key(id), await binary(isBlob(photo) ? photo : dataUrlToBlob(photo), id.endsWith(ORIG)));
}
/** Foto como Blob, o null. Una antigua en base64 se reescribe en binario (si falla, se devuelve igual). */
export async function getPhoto(id) {
  const p = await store.get(key(id));
  if (p?.buf instanceof ArrayBuffer) return typeof p.name === 'string' && typeof File !== 'undefined' ? new File([p.buf], p.name, {type: p.type}) : new Blob([p.buf], {type: p.type});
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
const idsIn = (list, k) => (list || []).flatMap(x => Array.isArray(x[k]) ? x[k].filter(i => typeof i === 'string') : []);
/**
 * Original de una foto del día guardado en la app (Ajustes › Fotos del diario): el id de la foto y ORIG. Empieza como
 * ella (DAY_PREFIX), así que se borra, se limpia y va en la copia con fotos igual que ella; si no hay, no ocupa nada.
 */
export const ORIG = '~o'; // i18n: no (sufijo de id)
/** Id del original de una foto del día. */
export const origId = id => id + ORIG;
/** Ids de las fotos de una lista de días del diario, con sus originales (los que no estén guardados se saltan). */
export const dayPhotoIds = days => idsIn(days, 'photos').flatMap(id => [id, origId(id)]);
/** Archivos de más de un documento de Papeles (D-03): reverso, otras páginas o el PDF tal cual, como mucho DOC_FILES. */
export const DOC_FILES = 6;
/** Tamaño máximo de un PDF (se guarda sin reducir). */
export const PDF_MAX = 15e6;
/** Id nuevo para un archivo de un documento; los PDF acaban en «.pdf» (así se sabe sin leerlos). */
export const docFileId = pdf => `docf_${uid()}${pdf ? '.pdf' : ''}`; // i18n: no (id)
/** ¿Es un PDF ese id de archivo de documento? */
export const isPdfId = id => id.endsWith('.pdf');
/** Ids de los archivos de más de una lista de documentos. */
const docFileIds = docs => idsIn(docs, 'files');
/** Apuntes, documentos, fotos de los días y fotos y notas de voz de los puntos marcados de un estado, con el id de su archivo (copias y perfiles). */
export const photoItems = st => [...(st.expenses || []), ...(st.docs || []).map(d => ({...d, id: docPhotoId(d.id)}))].filter(x => x.photo)
  .concat([...dayPhotoIds(st.days), ...docFileIds(st.docs), ...markMedia(st.layers)].map(id => ({id, photo: true})));

/** Tipos de imagen que se muestran o se meten en el libro: una copia manipulada podría traer otro tipo en su data URL. */
export const isImage = b => /^image\/(jpeg|png|webp)$/.test(b?.type || '');
let urls = [];
/**
 * Pone su foto en cada <img data-ph="id"> de root (miniaturas de Hoy, Libro del viaje, puntos del mapa) y su nota de voz
 * en cada <audio data-au="id">, solo si lo guardado es de ese tipo; libera las de la vez anterior.
 */
export async function fillPhotos(root = document) {
  urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  const put = (el, b) => { const u = URL.createObjectURL(b); urls.push(u); el.src = u; };
  await Promise.all([...root.querySelectorAll('img[data-ph],audio[data-au]')].map(async el => { // i18n: no (selector)
    const img = el.tagName === 'IMG', b = await getPhoto(img ? el.dataset.ph : el.dataset.au).catch(() => null);
    if (!el.isConnected) return;
    if (!img) return /^audio\//.test(b?.type || '') && put(el, b);
    if (!isImage(b)) return el.classList.add('ph-none');
    put(el, b);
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

/**
 * Abre un PDF guardado en el visor del móvil. Siempre como PDF: un archivo de una copia manipulada no se abre como
 * página. En el iPhone con la app instalada una pestaña nueva con el PDF sale en blanco: va a la hoja de compartir, que
 * lo enseña y deja abrirlo en Archivos o Libros.
 */
export function openPdf(blob, caption = '') {
  const pdf = new Blob([blob], {type: 'application/pdf'});
  if (navigator.standalone) return shareFile(`${slug(caption) || 'doc'}.pdf`, pdf, caption, pdf.type); // i18n: no (nombre de archivo)
  download('', pdf, pdf.type, true);
}
/**
 * Muestra fotos (Blobs) a pantalla completa, una debajo de otra (anverso y reverso para enseñarlas en un control), con
 * un botón por PDF; se cierra tocando fuera de los botones y libera la memoria de las imágenes.
 */
export function showPhotos(blobs, caption = '', pdfs = []) {
  const o = document.createElement('div'), srcs = blobs.filter(isImage).map(b => URL.createObjectURL(b));
  o.className = 'photo-view';
  const p = document.createElement('p'); p.textContent = t('photo.close', {caption});
  o.append(p, ...srcs.map(src => Object.assign(document.createElement('img'), {src, alt: caption})),
    ...pdfs.map((b, i) => Object.assign(document.createElement('button'), {className: 'pri', textContent: t('doc.file.open', {n: i + 1}), onclick: e => { e.stopPropagation(); openPdf(b, caption); }})));
  o.addEventListener('click', () => { o.remove(); srcs.forEach(u => URL.revokeObjectURL(u)); });
  document.body.appendChild(o);
}
/** Muestra una foto (Blob) a pantalla completa; se cierra tocándola. */
export const showPhoto = (blob, caption = '') => showPhotos([blob], caption);
/** Enseña una foto guardada, por su id; si no está en este móvil, lo dice. */
export async function seePhoto(id, caption = '') { const b = id && await getPhoto(id); if (b) showPhoto(b, caption); else toast(t('doc.photo.none')); }
