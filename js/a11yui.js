// Ajustes › Accesibilidad (js/a11y.js): tamaño de letra, contraste alto, menos movimiento, leer en voz alta y modo
// guantes, todo de este móvil; y la declaración de accesibilidad (qué cumple la app, qué falta y cómo avisar).
import {html, tmd} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {field} from './components.js';
import {feedbackBtn} from './feedback.js';
import {on, render} from './events.js';
import {SIZES, getSize, setSize, getOpt, setOpt, sysWants} from './a11y.js';
import {canSpeak} from './voice.js';
import {getGloves, setGloves} from './theme.js';
import {fmt} from './util.js';

/** Casilla de un ajuste de este móvil; si el sistema ya lo pide (sys), lo dice y sale marcada. */
const check = (k, on, label, what, sys = false) => html`<label class="btn"><input type="checkbox" data-ch="a11y" data-k="${k}" ${on || sys ? 'checked' : ''} ${sys ? 'disabled' : ''}> ${label}</label>
  <p class="small muted">${what}${sys ? html` <b>${t('a11y.bySystem')}</b>` : ''}</p>`;

/** Bloque Accesibilidad de Ajustes. */
export const a11yBox = () => html`<h2 id="accesibilidad">${t('a11y.title')} ${hq('ajustes.accesibilidad')}</h2>
  <div class="card a11y">
    ${field('size', t('a11y.size'), String(getSize()), 'select', SIZES.map(n => [String(n), n === 100 ? t('a11y.sizeNormal') : `${fmt(n)} %`]), 'data-ch="a11ySize"')}
    <p class="small muted">${t('a11y.sizeWhat')}</p>
    ${check('contrast', getOpt('contrast'), t('a11y.contrast'), t('a11y.contrastWhat'), sysWants('contrast'))}
    ${check('calm', getOpt('calm'), t('a11y.calm'), t('a11y.calmWhat'), sysWants('calm'))}
    ${canSpeak() ? check('read', getOpt('read'), `🔊 ${t('a11y.read')}`, t('a11y.readWhat')) : ''}
    ${check('gloves', getGloves(), `🧤 ${t('set.gloves')}`, t('set.glovesWhat'))}
    <div class="small note">${tmd('a11y.reader')}</div>
    <details id="a11yDecl"><summary>${t('a11y.decl')}</summary><div class="small note">${tmd('a11y.declBody')}</div>
      <div class="row">${feedbackBtn(t('a11y.report'), 'fallo', 'accesibilidad')}</div></details>
  </div>`;

on('change', 'a11ySize', el => { setSize(+el.value); render(); });
on('change', 'a11y', el => {
  if (el.dataset.k === 'gloves') setGloves(el.checked); else setOpt(el.dataset.k, el.checked);
  render();
});
