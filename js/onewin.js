// Una sola ventana guarda a la vez. Con la app abierta en dos sitios (la app instalada y una pestaña del
// navegador, o dos pestañas), la última en guardar borraba lo apuntado en la otra. Ahora la ventana que se abre
// toma un candado del navegador (Web Locks, con steal) que tenía la anterior: a esa se le avisa (lost) y deja de
// guardar, con «Usar aquí» para volver a ella (se recarga con los datos al día y deja inactivas a las demás).
// Cada guardado va con otro candado: la ventana nueva espera a que termine uno de la anterior antes de leer.
// Sin Web Locks (navegadores antiguos), un aviso por BroadcastChannel; sin ninguno de los dos, no hace nada.

const locks = globalThis.navigator?.locks;
/**
 * Marca de este almacenamiento, en el nombre de los candados: solo compiten las ventanas que comparten los datos.
 * En iPhone la app instalada y Safari guardan cada una los suyos, pero Safari (WebKit) puede compartir los
 * candados entre ellas: sin la marca, abrir la web en Safari dejaría sin guardar a la app instalada.
 */
function storeTag() {
  try {
    let x = localStorage.getItem('xo.ventana');
    if (!x) localStorage.setItem('xo.ventana', x = Math.random().toString(36).slice(2, 10));
    return x;
  } catch { return ''; }
}
const TAG = storeTag();
const WINDOW = `xeito-overland-ventana-${TAG}`, SAVING = `xeito-overland-guardar-${TAG}`; // i18n: no (nombres de candado)
let lost = false;

/**
 * Hace de esta ventana la que guarda. Termina cuando las demás ya no pueden guardar (y la que estuviera guardando
 * ha acabado): llamarlo y esperarlo ANTES de leer los datos. Si después se abre otra, llama a onLost() una vez.
 */
export async function claimWindow(onLost) {
  const lose = () => { if (!lost) { lost = true; onLost(); } };
  if (locks) {
    let mine;
    const held = new Promise(r => { mine = r; });
    // se queda con el candado mientras la ventana viva; si otra lo roba, la promesa falla: esta ha perdido
    locks.request(WINDOW, {steal: true}, () => { mine(); return new Promise(() => {}); }).catch(lose);
    await held;
    await locks.request(SAVING, () => {}); // si la anterior estaba guardando, a que termine
    return;
  }
  if (typeof BroadcastChannel !== 'function') return;
  const ch = new BroadcastChannel(WINDOW), me = Math.random().toString(36).slice(2);
  ch.onmessage = e => { if (e.data?.hello && e.data.hello !== me) lose(); };
  ch.postMessage({hello: me});
}
/** true si la app se ha abierto en otra ventana después de esta: esta ya no guarda. */
export const lostWindow = () => lost;
/** Ejecuta un guardado con el candado de guardar (de uno en uno entre ventanas). */
export const savingLock = fn => locks ? locks.request(SAVING, fn) : fn();
