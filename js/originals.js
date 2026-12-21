// Originales de las fotos del diario y espacio de la app (Manu 2026-12-21: «buena resolución y sin perder nada», y
// «avisa del espacio ocupado y el libre del dispositivo»). La app guarda siempre la foto de buena calidad
// (photos.compressDay); además, según este ajuste del móvil (localStorage, no va en la copia), el archivo tal cual:
//   ''        no se guarda (de serie);
//   'app'     dentro de la app (id de la foto + ORIG): va en la copia con fotos; ocupa 3-8 MB cada uno;
//   'carpeta' en una carpeta del móvil que eliges (File System Access: Chrome y Edge en Android y en el ordenador; el
//             iPhone y Firefox no lo tienen). Si el navegador no deja escribir sin tocar un botón (permiso caducado),
//             se guarda en la app y pasa a la carpeta con «Pasar a la carpeta», que lo borra de la app ya escrito.
// El libre real del móvil no lo da ningún navegador: storage.estimate() dice lo que ocupa la app y una cuota que no
// es el libre (Chrome 144: lo usado + 10 GB como mucho). Por eso el aviso fiable es el fallo al guardar.
import * as store from './store.js';
import {localGet, localPut} from './local.js';
import {putPhoto, getPhoto, delPhoto, photoKey, DAY_PREFIX, ORIG, origId} from './photos.js';
import {t} from './i18n.js';
import {megas} from './util.js';

const MODE = 'xo.originales', DIR = 'orig:carpeta'; // i18n: no (claves)
/** Dónde se guardan los originales: no, en la app o en una carpeta. */
export const ORIG_MODES = ['', 'app', 'carpeta']; // i18n: no (valores)
/** Por debajo de esto libre para la app (según el navegador) se avisa al añadir fotos. */
export const LOW_FREE = 500e6;

/** ¿Deja este navegador escribir en una carpeta del móvil? */
export const folderOk = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
/** Ajuste de este móvil; 'carpeta' en un navegador sin carpetas cuenta como 'app' (no se pierde ninguno). */
export function origMode() {
  const m = localGet(MODE);
  if (!ORIG_MODES.includes(m)) return '';
  return m === 'carpeta' && !folderOk() ? 'app' : m;
}
/** Cambia el ajuste (un valor desconocido lo apaga). */
export const setOrigMode = m => localPut(MODE, ORIG_MODES.includes(m) ? m : '');

/** Carpeta elegida (FileSystemDirectoryHandle) o null. */
export async function folder() {
  const h = await store.get(DIR).catch(() => null);
  return typeof h?.getFileHandle === 'function' ? h : null; // sin IndexedDB no se puede guardar: como si no hubiera
}
/** Abre el selector de carpetas (necesita un toque) y la recuerda. Rechaza si se cancela. */
export async function chooseFolder() {
  const h = await window.showDirectoryPicker({id: 'xo-fotos', mode: 'readwrite', startIn: 'pictures'}); // i18n: no (id)
  await store.set(DIR, h);
  return h;
}
/** ¿Se puede escribir en la carpeta? Con ask (solo tras un toque) lo pide si hace falta. */
async function writable(dir, ask) {
  const o = {mode: 'readwrite'}; // i18n: no
  try { return (await dir.queryPermission(o)) === 'granted' || !!ask && (await dir.requestPermission(o)) === 'granted'; } catch { return false; }
}

/** Nombre del original en la carpeta: el día y el nombre que traía, solo con letras, números, «-», «_» y «.». */
export function origName(date, name) {
  const base = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').replace(/^[._]+/, '').slice(-80) || 'foto.jpg'; // i18n: no
  return /^\d{4}-\d\d-\d\d$/.test(date || '') ? `${date}_${base}` : base;
}
/** Extensión por el tipo, solo de imágenes conocidas: una copia manipulada no deja un «.exe» en tu carpeta. */
const extOf = type => '.' + (/^image\/(png|heic|heif|webp|gif|avif)$/.exec(type || '')?.[1] || 'jpg'); // i18n: no

/** Nombre que no exista ya en la carpeta: name, name-2, name-3… (así no se pisa una foto con el mismo nombre). */
async function freeName(dir, name) {
  const dot = name.lastIndexOf('.'), [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let i = 1; i < 1000; i++) {
    const n = i === 1 ? name : `${stem}-${i}${ext}`;
    try { await dir.getFileHandle(n); } catch (e) { if (e?.name === 'NotFoundError') return n; throw e; } // i18n: no (nombre del error)
  }
  throw new Error(t('orig.noName'));
}
/** Escribe el archivo en la carpeta con un nombre libre. Rechaza si no puede (lo escrito a medias se descarta). */
async function writeTo(dir, file) {
  const fh = await dir.getFileHandle(await freeName(dir, file.name), {create: true}), w = await fh.createWritable();
  try { await w.write(file); await w.close(); } catch (e) { await w.abort?.().catch(() => {}); throw e; }
}

/**
 * Guarda el original de la foto del día id (file, tal cual) según el ajuste. date: el día del diario (va en el
 * nombre). Devuelve '' (no se guarda), 'app', 'carpeta' o 'pendiente' (en la app hasta pasarlo a la carpeta).
 * Rechaza si no cabe en la app.
 */
export async function keepOriginal(id, file, date) {
  const m = origMode();
  if (!m) return '';
  const f = new File([file], origName(date, file.name), {type: file.type || 'application/octet-stream'}); // i18n: no (tipo)
  if (m === 'carpeta') {
    const dir = await folder();
    if (dir && await writable(dir, false)) {
      try { await writeTo(dir, f); return 'carpeta'; } catch { /* sin permiso o sin sitio: se queda en la app */ }
    }
  }
  await putPhoto(origId(id), f);
  return m === 'carpeta' ? 'pendiente' : 'app';
}

/** Claves de los originales guardados dentro de la app (de todos los perfiles de este móvil). */
export const storedOriginals = () => store.keys(photoKey(DAY_PREFIX)).then(k => k.filter(x => x.endsWith(ORIG))).catch(() => []);

/**
 * Pasa a la carpeta (la elige si aún no hay) los originales guardados en la app y borra de la app los que ya están
 * escritos. Necesita un toque. {done, failed}; rechaza si se cancela el selector o se niega el permiso.
 */
export async function moveToFolder() {
  const dir = await folder() || await chooseFolder();
  if (!await writable(dir, true)) throw new Error(t('orig.denied'));
  let done = 0, failed = 0;
  for (const k of await storedOriginals()) {
    const id = k.slice(photoKey('').length), b = await getPhoto(id).catch(() => null);
    if (!b) continue;
    try {
      // sin nombre (copia restaurada): el id de la foto; el nombre se vuelve a limpiar, como el de keepOriginal
      await writeTo(dir, new File([b], origName('', b.name || id.replace(ORIG, '') + extOf(b.type)), {type: b.type}));
      await delPhoto(id); done++;
    } catch { failed++; }
  }
  return {done, failed};
}

/**
 * Texto del espacio: lo que ocupa la app, los originales que guarda dentro y lo que el navegador le deja, que no es
 * el libre del móvil (eso solo lo dicen los ajustes del móvil). sp: store.space(). {text, low} o null.
 */
export function spaceText(sp, originals = 0) {
  if (!sp || !Number.isFinite(sp.usage)) return null;
  const low = Number.isFinite(sp.free) && sp.free < LOW_FREE;
  return {low, text: [t('orig.used', {used: megas(sp.usage)}), originals ? t('orig.inApp', {n: originals}) : '',
    Number.isFinite(sp.free) ? t('orig.free', {free: megas(Math.max(0, sp.free))}) : '', t('orig.realFree')].filter(Boolean).join(' ')};
}
/** ¿Es un error de «no cabe»? (cuota llena o disco lleno). */
export const isFull = e => e?.name === 'QuotaExceededError' || /quota|space|disk/i.test(e?.message || ''); // i18n: no
