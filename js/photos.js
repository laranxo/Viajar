// Fotos de tickets: se reducen (máx. 1280 px, JPEG) y se guardan aparte del estado para no hacerlo pesado.
import * as store from './store.js';

const MAX_PX = 1280, QUALITY = 0.7;
const key = id => 'img:' + id;

/** Reduce una foto del móvil a JPEG de como mucho MAX_PX de lado. Devuelve un data URL. */
export async function compress(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_PX / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', QUALITY);
}
export const putPhoto = (id, dataUrl) => store.set(key(id), dataUrl);
export const getPhoto = id => store.get(key(id));
export const delPhoto = id => store.del(key(id));

/** Id de la foto de un documento de Papeles (los de los apuntes usan el id del apunte). */
export const docPhotoId = id => 'doc_' + id;
/** Apuntes y documentos de un estado que pueden tener foto, con el id de su foto. */
export const photoItems = st => [...(st.expenses || []), ...(st.docs || []).map(d => ({...d, id: docPhotoId(d.id)}))].filter(x => x.photo);

/** Todas las fotos de una lista de apuntes o documentos ({id, photo}), para la copia de seguridad: {id: dataUrl}. */
export async function photosOf(expenses) {
  const out = {};
  for (const e of expenses.filter(x => x.photo)) { const p = await getPhoto(e.id); if (p) out[e.id] = p; }
  return out;
}

/** Muestra una foto a pantalla completa; se cierra tocándola. */
export function showPhoto(dataUrl, caption = '') {
  const o = document.createElement('div');
  o.className = 'photo-view';
  const img = document.createElement('img'); img.src = dataUrl; img.alt = caption;
  const p = document.createElement('p'); p.textContent = caption + ' · toca para cerrar';
  o.append(img, p);
  o.addEventListener('click', () => o.remove());
  document.body.appendChild(o);
}
