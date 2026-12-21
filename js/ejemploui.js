// Viaje de ejemplo en pantalla: el botón que lo abre (Ajustes › Perfiles, Ayuda › Tutoriales y el primer uso), la banda
// fija que dice que estás en él con «Volver a mi perfil» y «Empezar de nuevo», y sus manejadores. El ejemplo vive en
// un perfil aparte (js/profiles.js): tus datos no se tocan. Lo que trae, en js/ejemplo.js.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, save, useState} from './model.js';
import {on, commit} from './events.js';
import {toast} from './util.js';
import {fillExample} from './ejemplo.js';
import {exampleProfile, inExample, createExample, returnProfile, switchTo, create, keepDevice, dropPhotos, profName, activeProfile} from './profiles.js';
import {photoItems} from './photos.js';
import {items} from './backup.js';

/** Botón que abre el viaje de ejemplo (o vuelve a él si ya está creado). cls: clases del botón. */
export const exampleBtn = (cls = 'sm') => inExample() ? '' : html`<button class="${cls}" data-act="exOpen">🎓 ${exampleProfile() ? t('ej.go') : t('ej.open')}</button>`;

/** Banda de arriba mientras estás en el ejemplo: qué es y cómo salir. */
export const exampleBar = () => inExample() ? html`<div class="warn info ej-bar" role="status"><span>🎓 ${t('ej.bar')}</span>
  <span class="btns"><button class="sm pri" data-act="exLeave">${t('ej.leave')}</button><button class="sm" data-act="exReset">${t('ej.reset')}</button></span></div>` : '';

/**
 * Rellena el perfil de ejemplo y lo deja listo para mirar: sin el primer uso ni el aviso de los datos (ya los viste en
 * el tuyo) y sin recordatorio de copia por sus datos inventados (vuelve si apuntas muchos más).
 */
function fill() {
  fillExample();
  Object.assign(S.settings, {welcomed: true, noticeOk: true});
  S.live.backup = {items: items(S)};
}

/** Pone en uso otro estado (o el ya puesto, sin st), lo guarda, abre el Panel y avisa. */
async function use(st, msg) {
  if (st) useState(st);
  await commit();
  if (location.hash !== '#panel') location.hash = 'panel';
  toast(msg);
}

on('click', 'exOpen', async () => {
  if (!await save()) return; // sin guardar lo de ahora no se cambia de perfil
  const P = exampleProfile();
  if (P) return use(await switchTo(P.id, S), t('ej.opened'));
  useState(await createExample(t('ej.profile'), S));
  fill();
  return use(null, t('ej.created'));
});
on('click', 'exLeave', async () => {
  if (!await save()) return;
  const P = returnProfile();
  const st = P ? await switchTo(P.id, S) : await create('', S); // sin otro perfil (lo borraste): uno vacío
  return use(st, t('prof.switched', {name: profName(activeProfile())}));
});
on('click', 'exReset', async () => {
  if (!inExample() || !confirm(t('ej.resetAsk'))) return;
  const photos = photoItems(S).map(x => x.id);
  useState(keepDevice(S, {}));
  fill();
  await dropPhotos(photos);
  return use(null, t('ej.created'));
});
