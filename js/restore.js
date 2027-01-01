// Sustituir los datos de este móvil con «Deshacer»: restaurar una copia de seguridad y recibir o mandar una
// sincronización. Antes de sustituir nada se guarda el estado de ahora (PREV), así que un error al guardar deja los
// datos como estaban. Sin DOM: Ajustes lee el archivo, pregunta y avisa.
import * as store from './store.js';
import {S, useState} from './model.js';
import {keepDevice, PREV} from './profiles.js';
import {pack, mergeSync, SENT} from './sync.js';
import {nameRoute} from './route.js';
import {putPhoto} from './photos.js';
import {today} from './util.js';
import {t} from './i18n.js';
import {STATE_VERSION, versionOf} from './migrate.js';

/** Guarda el estado de ahora para «Deshacer» (rechaza si no puede: entonces no se sustituye nada). */
const keepPrev = () => store.set(PREV, {date: today(), state: S});

/**
 * Sustituye los datos por los de la copia o (sin sus fotos, que van en photos {id: data URL}) y guarda las fotos.
 * Conserva lo de este móvil (clave ORS, mapas, su sincronización) y deja marcado S.live.restoredAt para «Deshacer».
 */
export async function restoreBackup(o, photos = {}) {
  // la sincronización es de este móvil: la de una copia de otro haría dos móviles iguales (A-10). Sin base de envíos
  // anteriores, el siguiente intercambio solo añade: lo que falta en la copia no se toma por borrado en el otro móvil
  o.sync = S.sync && {...S.sync, peers: Object.fromEntries(Object.entries(S.sync.peers || {}).map(([k, p]) => [k, {...p, lastIn: null}]))};
  await store.del(SENT);
  await keepPrev(); // si esto falla, no se restaura: no se pierde nada
  for (const [id, p] of Object.entries(photos)) await putPhoto(id, p);
  useState(keepDevice(S, o)); // la copia no lleva la clave ORS ni los mapas de este móvil: se conservan los de aquí
  S.live.restoredAt = today();
}

/** Vuelve a los datos de antes de restaurar o sincronizar. false si no hay nada que deshacer. */
export async function undoRestore() {
  const prev = await store.get(PREV);
  if (prev?.state) useState(prev.state);
  delete S.live.restoredAt;
  return !!prev?.state;
}
/** Borra el estado guardado para «Deshacer» (después de guardar lo deshecho). */
export const dropPrev = () => store.del(PREV);

/** Paquete para mandar a otro móvil; apunta lo enviado, que es la base del siguiente intercambio. */
export async function syncOut() {
  const {pkg, sent} = pack(S, await store.get(SENT) || {});
  await store.set(SENT, sent); // sin guardar el envío no hay base para el siguiente: mejor no mandarlo
  return pkg;
}

/** Junta el paquete o de otro móvil con los datos de este (con «Deshacer»). Devuelve {n, first} de mergeSync. */
export async function syncIn(o) {
  const {state, n, first} = mergeSync(S, o, await store.get(SENT) || {});
  await keepPrev(); // «Deshacer» lo deja como estaba
  useState(state);
  S.scenarios.forEach(nameRoute); // los nombres que salen solos, con las paradas ya juntadas
  S.live.restoredAt = today();
  return {n, first};
}

/** Si el navegador promete no borrar los datos y el espacio usado y libre (null si no lo dice). */
export const storageInfo = () => Promise.all([store.persist(), store.space()]).then(([kept, space]) => ({kept, space}));
/** Espacio usado y cuota del navegador, o null. */
export const storageSpace = () => store.space();

/** Motivo por el que un archivo no es una copia de la app, o '' si lo es. */
export function backupProblem(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return t('set.bad.notBackup');
  if (o.type === 'xeito-diario') return t('set.bad.journal');
  if (o.type === 'xeito-viaje') return t('set.bad.trip'); // i18n: no (formato, js/trippack.js)
  if (!Array.isArray(o.scenarios)) return t('set.bad.noScen');
  if (versionOf(o) > STATE_VERSION) return t('set.bad.newer');
  const notList = ['expenses', 'journals', 'days', 'vehicles', 'docs'].find(k => o[k] != null && !Array.isArray(o[k]));
  if (notList) return t('set.bad.notList', {k: notList});
  if (o.settings != null && (typeof o.settings !== 'object' || Array.isArray(o.settings))) return t('set.bad.settings');
  return '';
}
