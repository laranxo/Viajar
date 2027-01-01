// La ventana de crear y editar (js/formui.js) en las pruebas sin navegador: abrirla con su botón, ver sus campos tal como
// salen y guardarla con algunos cambiados, por el mismo camino que al pulsar «Guardar».
import {handler} from '../js/events.js';
import {formOpen, saveForm} from '../js/formui.js';

const text = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attr = (tag, k) => text(tag.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1] ?? '');
/** Los campos de la ventana abierta: [{dataset: {k}, value, type}]. */
export function fields() {
  return [...String(formOpen().body).matchAll(/<(input|select|textarea)\b([^>]*)>([^]*?)(?=<\/select>|<\/textarea>|<\/div>|<\/label>|$)/g)].filter(m => /data-k="/.test(m[2])).map(([, tag, a, rest]) => {
    const opts = [...rest.matchAll(/<option([^>]*)>/g)].map(o => o[1]), on = opts.find(o => /\sselected/.test(o)) ?? opts[0] ?? '';
    const f = {type: tag === 'input' ? attr(a, 'type') : tag, checked: /\schecked/.test(a), dataset: {k: attr(a, 'data-k'), ...(/data-num/.test(a) ? {num: ''} : {})},
      value: tag === 'select' ? attr(on, 'value') : tag === 'textarea' ? text(rest) : attr(a, 'value')};
    return {...f, defaultValue: f.value, defaultChecked: f.checked};
  });
}
/** Abre la ventana con un botón. */
export const open = (act, dataset = {}) => handler('click', act)({dataset});
/** Guarda la ventana con esos campos cambiados ({clave: valor}); los demás, como salían. */
export function save(changes = {}) {
  const all = fields();
  for (const [k, v] of Object.entries(changes)) { const f = all.find(x => x.dataset.k === k); if (!f) throw new Error(`no hay campo «${k}»`); if (typeof v === 'boolean') f.checked = v; else f.value = v; }
  return saveForm({querySelectorAll: s => s === '[data-k]' ? all : []});
}
