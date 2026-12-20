// Ventana sobre la pantalla (#helpPanel): la usan la ayuda (help.js) y la hoja de sugerencias (feedback.js).
// Se cierra tocando fuera, con un botón data-help, con la ✕ fija arriba a la derecha (se ve aunque se baje en una
// ayuda larga) o con Esc; abrir otra cierra la anterior.

import {S} from './model.js';
import {t} from './i18n.js';
import {localizeHtml} from './units.js';

let current = null;

/** Muestra content (HTML) y devuelve la función que la cierra. onTour(nombre) arranca un tutorial (data-help="tour"). */
export function showPanel(content, onTour) {
  current?.();
  const o = document.createElement('div'), back = document.activeElement;
  o.id = 'helpPanel';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-modal', 'true');
  const x = t('u.close');
  o.innerHTML = `<div class="help-box" tabindex="-1"><button class="panel-x" data-help="close" aria-label="${x}" title="${x}">✕</button>${localizeHtml(content, S?.settings)}</div>`;
  const close = () => { if (current !== close) return; current = null; o.remove(); removeEventListener('keydown', esc); back?.focus?.(); };
  const esc = e => { if (e.key === 'Escape') close(); }; // i18n: no (tecla)
  o.addEventListener('click', e => {
    const b = e.target.closest('[data-help]');
    if (e.target === o || b) close();
    if (b?.dataset.help === 'tour') onTour(b.dataset.t);
  });
  addEventListener('keydown', esc);
  document.body.appendChild(o);
  current = close;
  o.firstChild.focus();
  return close;
}
