// Instalación como app (PWA) y actualizaciones: registra el service worker cuanto antes, ofrece un botón
// «Instalar» cuando Chrome lo permite (evento beforeinstallprompt; en iPhone no existe, ver isIOS) y, cuando hay una versión nueva de la app,
// la deja descargada pero no la usa hasta que el usuario dice que sí (applyUpdate).

/** Versión de la app. Debe coincidir con package.json y con VERSION de sw.js (lo comprueba npm test). */
export const VERSION = '2.268.0';

let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());

/** true si la app se está ejecutando ya instalada (ventana propia, sin barra del navegador). */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; // i18n: no (consulta CSS)
/** true en iPhone o iPad (el iPad se presenta como Mac con pantalla táctil). Ahí no hay botón de instalar:
 *  se añade a la pantalla de inicio desde el menú Compartir (lo explica Ajustes › Instalar en el móvil). */
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // i18n: no
/** true si Chrome ha ofrecido la instalación y aún no se ha usado. */
export const canInstall = () => !!deferred;
/** Avisa a fn cada vez que cambia el estado de instalación. */
export const onInstallChange = fn => listeners.add(fn);

/** Muestra el diálogo nativo de instalación. Devuelve 'accepted', 'dismissed' o 'unavailable'. */
export async function promptInstall() {
  if (!deferred) return 'unavailable';
  const ev = deferred;
  deferred = null;
  ev.prompt();
  const {outcome} = await ev.userChoice;
  notify();
  return outcome;
}

/* ---------- Lista sin conexión ---------- */
let offline = null;
/** Lo que dijo el service worker de la copia sin conexión: {v, missing} (missing 0 = lista), o null si aún no se sabe. */
export const offlineState = () => offline;
/** Pregunta al service worker que funciona si tiene guardados todos los archivos de su versión (A-13). */
export async function checkOffline() {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return null;
  offline = await askSw(sw, 'offline', null);
  notify();
  return offline;
}

/* ---------- Actualizaciones ---------- */
let reg = null, waiting = null, newVersion = '', later = false, lastCheck = 0;
const CHECK_EVERY = 3600e3; // al volver a la app o recuperar la conexión, como mucho una vez por hora

/** true si hay una versión nueva descargada esperando a que el usuario acepte. */
export const updateReady = () => !!waiting;
/** true si hay que mostrar el aviso «¿Actualizar?» (hay versión nueva y no se ha pulsado «Más tarde»). */
export const askUpdate = () => !!waiting && !later;
/** «Más tarde»: oculta el aviso hasta la próxima vez que se abra la app o se busquen actualizaciones a mano. */
export const postponeUpdate = () => { later = true; notify(); };
/** Número de la versión nueva (vacío si no hay o no se pudo leer). */
export const pendingVersion = () => newVersion;

/** Pregunta su versión a un service worker (sw.js responde al mensaje 'version'). */
/** Pregunta msg a un service worker y devuelve su respuesta (o none si no contesta en 3 s). */
const askSw = (sw, msg, none) => new Promise(res => {
  const ch = new MessageChannel();
  ch.port1.onmessage = e => res(e.data || none);
  sw.postMessage(msg, [ch.port2]);
  setTimeout(() => res(none), 3000);
});
const askVersion = async sw => String(await askSw(sw, 'version', ''));

async function found(sw) {
  // Sin versión funcionando todavía es la primera instalación: no hay nada que preguntar.
  if (!navigator.serviceWorker.controller || waiting === sw) return;
  waiting = sw; newVersion = '';
  notify();
  newVersion = await askVersion(sw);
  notify();
}
/** Espera a que un service worker termine de instalarse (o falle). */
const installed = sw => sw.state === 'installing' ? new Promise(r => sw.addEventListener('statechange', function f() {
  if (sw.state !== 'installing') { sw.removeEventListener('statechange', f); r(); }
})) : Promise.resolve();

function watch(r) {
  reg = r;
  if (r.waiting) found(r.waiting);
  // sin versión funcionando al empezar la descarga es la primera instalación: no se pregunta aunque, al acabar, ya
  // haya tomado el control (WebKit avisa a veces de 'installed' tarde)
  r.addEventListener('updatefound', () => {
    const sw = r.installing, first = !navigator.serviceWorker.controller;
    if (sw && !first) installed(sw).then(() => sw.state === 'installed' && found(sw));
  });
}

/**
 * Busca una versión nueva («Buscar actualizaciones»). Devuelve 'ready' (descargada, falta aceptar),
 * 'current' (ya es la última), 'offline' (sin conexión o el servidor no responde) o 'unavailable'
 * (el navegador no admite service workers o aún no está registrado).
 */
export async function checkUpdate() {
  if (!reg) return 'unavailable';
  later = false; // búsqueda a mano: si hay versión nueva, se vuelve a preguntar
  if (waiting) { notify(); return 'ready'; }
  if (!navigator.onLine) return 'offline';
  lastCheck = Date.now();
  try { await reg.update(); } catch { return 'offline'; }
  const sw = reg.installing || reg.waiting;
  if (!sw) return 'current';
  await installed(sw);
  if (sw.state !== 'installed') return 'offline'; // la descarga de la versión nueva falló
  await found(sw);
  return waiting ? 'ready' : 'current';
}

/** El usuario acepta: la versión nueva toma el control y la página se recarga con ella. */
export function applyUpdate() {
  waiting?.postMessage('skipWaiting');
}

/** Comprobación discreta en segundo plano; si encuentra algo, avisa con onInstallChange. */
const quietCheck = () => { if (reg && navigator.onLine && Date.now() - lastCheck > CHECK_EVERY) { lastCheck = Date.now(); reg.update().catch(() => {}); } };

/** Prepara la instalación y las actualizaciones: atiende a Chrome para el botón «Instalar», registra el service worker y vigila si hay versión nueva. */
export function initInstall() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; notify(); });
  addEventListener('appinstalled', () => { deferred = null; notify(); });
  const secure = location.protocol === 'https:' || location.hostname === 'localhost';
  if (!('serviceWorker' in navigator) || !secure) return;
  // Cambio de versión aceptado (aquí o en otra ventana de la app): recargar para no mezclar archivos viejos y nuevos.
  // La primera instalación también cambia de controlador (de ninguno a sw.js) y esa no recarga.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); else checkOffline(); });
  navigator.serviceWorker.ready.then(() => checkOffline()).catch(() => {}); // «✓ Lista sin conexión» en Ajustes
  navigator.serviceWorker.register('sw.js', {scope: './'}).then(r => { lastCheck = Date.now(); watch(r); }).catch(() => {});
  addEventListener('online', quietCheck);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') quietCheck(); });
}
