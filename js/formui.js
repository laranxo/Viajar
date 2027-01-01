// La ventana de crear y de editar: la misma para un gasto, un arreglo, una tarea, un documento, un taller, un ferri, un
// dato de país… (Manu 2027-01-01, «que se manejen igual en todos los sitios donde aparezcan»). Título, campos, «Guardar» y
// «Cancelar»: hasta «Guardar» no se crea ni se cambia nada. Va en #formWin (index.html), fuera de #main: repintar la
// pantalla de debajo no borra lo que estás escribiendo, y la ayuda «?» se abre encima sin cerrarla.
import {html} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {hq} from './helpitems.js';
import {localizeHtml} from './units.js';
import {readFields} from './components.js';
import {on, commit} from './events.js';
import {$, toast, sureReset} from './util.js';

let W = null;
const box = () => $('#formWin'); // i18n: no (selector)

/**
 * Abre la ventana. o:
 * - title: qué se crea o se edita; help: id del «?»; body: los campos (field() con data-k).
 * - save(campos, form): guarda en el estado. Devuelve false para seguir en la ventana (falta algo; ya lo ha dicho ella),
 *   o el aviso que se enseña en vez de «Guardado».
 * - reset(): «Volver al original», que pregunta antes; solo si hay algo que deshacer.
 * - done: cómo se guarda y repinta (commit; commitData si cambia la base).
 */
export function openForm(o) {
  W = {...o, back: globalThis.document?.activeElement};
  const el = box();
  if (!el) return;
  el.innerHTML = localizeHtml(html`<form class="help-box" data-sub="winSave" novalidate tabindex="-1">
    <button type="button" class="panel-x" data-act="winCancel" aria-label="${t('u.close')}" title="${t('u.close')}">✕</button>
    <h3 id="formWinT">${o.title} ${o.help ? hq(o.help) : ''}</h3>
    ${o.body}
    <div class="btns win-btns"><button class="pri">${t('u.save')}</button><button type="button" data-act="winCancel">${t('u.cancel')}</button>${
      o.reset ? html`<button type="button" data-act="winReset">↺ ${t('ws.reset')}</button>` : ''}</div></form>`, S?.settings);
  el.hidden = false;
  el.firstElementChild.focus();
}
/** La ventana abierta ({title, body, save…}), o null. */
export const formOpen = () => W;

/** Cierra la ventana sin guardar. */
export function closeForm() {
  const w = W, el = box(); W = null;
  if (!w || !el) return;
  el.hidden = true; el.innerHTML = '';
  refocus(w.back);
}
/** El foco vuelve al botón que abrió la ventana, aunque la pantalla se haya repintado. */
function refocus(b) {
  const {act, id} = b?.dataset || {};
  const again = () => act && $(`[data-act="${act}"]${id ? `[data-id="${CSS.escape(id)}"]` : ''}`); // i18n: no (selector)
  (b?.isConnected ? b : again())?.focus?.({preventScroll: true});
}

/** Guarda lo escrito y cierra; el segundo toque no lo apunta dos veces (el cambio del día puede tardar unos segundos). */
export async function saveForm(form) {
  const w = W; if (!w || w.busy) return;
  const pri = form?.querySelector('.win-btns .pri'); // i18n: no (selector)
  w.busy = true; if (pri) pri.disabled = true;
  let r;
  try { r = await w.save(form ? readFields(form) : {}, form); } finally { w.busy = false; if (pri) pri.disabled = false; }
  if (r === false) return;
  toast(typeof r === 'string' ? r : t('ws.saved'));
  const ok = await (w.done || commit)();
  if (W === w) closeForm(); // después de repintar: el foco vuelve al botón nuevo
  return ok;
}
on('submit', 'winSave', saveForm);
on('click', 'winCancel', closeForm);
on('click', 'winReset', async () => {
  const w = W; if (!w || !sureReset()) return;
  w.reset(); await (w.done || commit)();
  if (W === w) closeForm();
});

/** Esc cierra y el tabulador no sale de la ventana (WCAG 2.4.3); con la ayuda abierta encima, manda ella. */
export function initForm() {
  addEventListener('keydown', e => {
    const el = box();
    if (!W || !el || $('#helpPanel')) return; // i18n: no (selector)
    if (e.key === 'Escape') return closeForm(); // i18n: no (tecla)
    if (e.key !== 'Tab') return; // i18n: no (tecla)
    const all = [...el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,summary')].filter(x => x.offsetParent); // i18n: no (selector)
    const last = e.shiftKey ? all[0] : all.at(-1), at = document.activeElement;
    if (!el.contains(at) || at === last || e.shiftKey && at === el.firstElementChild) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
  });
  addEventListener('hashchange', closeForm); // «atrás» o un enlace: otra pantalla
}
