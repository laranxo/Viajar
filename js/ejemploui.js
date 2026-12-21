// Viaje de ejemplo en pantalla: el botón que lo abre (Ajustes › Perfiles, Ayuda › Tutoriales y el primer uso), la banda
// fija que dice que estás en él con «Volver a mi perfil» y «Empezar de nuevo», y sus manejadores. El ejemplo vive en
// un perfil aparte (js/profiles.js): tus datos no se tocan. Lo que trae, en js/ejemplo.js.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, save, useState} from './model.js';
import {on, commit} from './events.js';
import {toast, today} from './util.js';
import {fillExample, EXAMPLE_JOURNAL, EXAMPLE_V} from './ejemplo.js';
import {exampleProfile, inExample, markExample, returnProfile, switchTo, create, keepDevice, dropPhotos, profName, activeProfile} from './profiles.js';
import {photoItems} from './photos.js';
import {items} from './backup.js';
import {drawExamplePhotos} from './ejemplofotos.js';

/** Botón que abre el viaje de ejemplo (o vuelve a él si ya está creado). cls: clases del botón. */
export const exampleBtn = (cls = 'sm') => inExample() ? '' : html`<button class="${cls}" data-act="exOpen">🎓 ${exampleProfile() ? t('ej.go') : t('ej.open')}</button>`;

/** Banda de arriba mientras estás en el ejemplo: qué es y cómo salir. */
export const exampleBar = () => inExample() ? html`<div class="warn info ej-bar" role="status"><span>🎓 ${t('ej.bar')}</span>
  <span class="btns"><button class="sm pri" data-act="exLeave">${t('ej.leave')}</button><button class="sm" data-act="exReset">${t('ej.reset')}</button></span></div>` : '';

/**
 * Deja el perfil de ejemplo (el activo) como recién hecho con las fechas de hoy: sin el primer uso ni el aviso de los
 * datos (ya los viste en el tuyo) y sin recordatorio de copia por sus datos inventados (vuelve si apuntas muchos más).
 * Lo que probaste en él y sus fotos se van.
 */
async function refill() {
  const photos = photoItems(S).map(x => x.id);
  useState(keepDevice(S, {}));
  fillExample();
  Object.assign(S.settings, {welcomed: true, noticeOk: true});
  S.live.backup = {items: items(S)};
  await dropPhotos(photos);
  await drawExamplePhotos().catch(() => 0); // sin fotos (sin lienzo o sin sitio) el ejemplo vale igual
  await markExample({day: today(), v: EXAMPLE_V});
}
/** El ejemplo abierto está al día: rellenado hoy, con esta versión del contenido y sin vaciar (se cerró la app antes de guardarlo). */
const upToDate = P => P?.day === today() && P.v === EXAMPLE_V && S.journals.some(j => j.id === EXAMPLE_JOURNAL);
/** Al abrir la app ya en el ejemplo: si es de otro día o de una versión anterior, se rehace (siempre va por el día 9 y trae lo último). */
export async function freshenExample() {
  if (!inExample() || upToDate(exampleProfile())) return;
  await refill();
  await commit();
}

/** Pone en uso otro estado (o el ya puesto, sin st), lo guarda, abre el Panel y avisa (solo si se guardó). */
async function use(st, msg) {
  if (st) useState(st);
  if (!await commit()) return false;
  if (location.hash !== '#panel') location.hash = 'panel';
  toast(msg);
  return true;
}

/** Uno a la vez: dos toques seguidos cambiarían de perfil dos veces a medias y podrían mezclar los datos. */
let busy = false;
const once = fn => async () => { if (busy) return false; busy = true; try { return await fn(); } finally { busy = false; } };

/** Abre el viaje de ejemplo (lo crea o lo rehace si hace falta). Devuelve true si quedó abierto y guardado. */
async function openExample() {
  if (inExample()) return true;
  if (!await save()) return false; // sin guardar lo de ahora no se cambia de perfil
  const P = exampleProfile(), from = activeProfile().id;
  if (P) useState(await switchTo(P.id, S));
  else useState(await create(t('ej.profile'), S)); // markExample (abajo) lo marca como ejemplo
  await markExample({from}); // «Volver a mi perfil» lleva al perfil desde el que lo abriste
  const fresh = upToDate(P); // nuevo, vacío, de otro día o de una versión anterior: se rehace
  if (!fresh) await refill();
  return use(null, fresh ? t('ej.opened') : t('ej.created'));
}
/** Abre el ejemplo y luego hace `then` (p. ej. empezar un tutorial). Un toque a la vez. Da false si no se abrió (otra acción en curso o no se pudo guardar). */
export const withExample = then => once(async () => { const ok = await openExample(); if (ok) await then?.(); return ok; })();
on('click', 'exOpen', () => withExample());
on('click', 'exLeave', once(async () => {
  if (!await save()) return;
  const P = returnProfile();
  const st = P ? await switchTo(P.id, S) : await create('', S); // sin otro perfil (lo borraste): uno vacío
  return use(st, t('prof.switched', {name: profName(activeProfile())}));
}));
on('click', 'exReset', once(async () => {
  if (!inExample() || !confirm(t('ej.resetAsk'))) return;
  await refill();
  return use(null, t('ej.created'));
}));
