// Instalación como app (PWA): registra el service worker cuanto antes y ofrece un botón «Instalar»
// cuando Chrome lo permite (evento beforeinstallprompt), sin depender del menú del navegador.

let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());

/** true si la app se está ejecutando ya instalada (ventana propia, sin barra del navegador). */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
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

export function initInstall() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; notify(); });
  addEventListener('appinstalled', () => { deferred = null; notify(); });
  const secure = location.protocol === 'https:' || location.hostname === 'localhost';
  if ('serviceWorker' in navigator && secure) navigator.serviceWorker.register('sw.js', {scope: './'}).catch(() => {});
}
