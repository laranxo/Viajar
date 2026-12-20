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
  const head = o.querySelector('h2, h3'); // i18n: no (selector) — el lector anuncia la ventana con su título
  if (head) { head.id ||= 'helpPanelT'; o.setAttribute('aria-labelledby', head.id); }
  const close = () => { if (current !== close) return; current = null; o.remove(); removeEventListener('keydown', esc); back?.focus?.(); };
  // Esc cierra; el tabulador no sale de la ventana (al pasar del último botón vuelve al primero, y al revés: WCAG 2.4.3)
  const esc = e => {
    if (e.key === 'Escape') return close(); // i18n: no (tecla)
    if (e.key !== 'Tab') return; // i18n: no (tecla)
    const all = [...o.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex="0"]')].filter(x => x.offsetParent); // i18n: no (selector)
    const [first, last] = [all[0], all.at(-1)];
    if (!o.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first || document.activeElement === o.firstChild : document.activeElement === last)) {
      e.preventDefault(); (e.shiftKey ? last : first)?.focus();
    }
  };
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
