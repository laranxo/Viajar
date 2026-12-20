// Novedades: lee CHANGELOG.md (la lista de cambios de cada versión, que se escribe a mano en cada PR) y la enseña
// en una ventana. Ajustes › Acerca de abre la de esta versión; el aviso de versión nueva, lo que trae la que espera.
import {html} from './html.js';
import {t} from './i18n.js';
import {fdate, toast} from './util.js';
import {showPanel} from './panel.js';
import {DONATE, offerSupport} from './apoyo.js';

const HEAD = /^## (\d+\.\d+\.\d+) · (\d{4}-\d{2}-\d{2})\s*$/;

/** Compara versiones x.y.z como números (2.100.0 va después de 2.99.0). */
export const cmpVersion = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/** Texto de CHANGELOG.md → [{v, date, items}], en el orden del archivo. Quita las referencias «(PR 12)» del final. */
export function parseChangelog(text) {
  const out = [];
  for (const line of String(text).split('\n')) {
    const h = HEAD.exec(line);
    if (h) out.push({v: h[1], date: h[2], items: []});
    else if (out.length && line.startsWith('- ')) out.at(-1).items.push(line.slice(2).replace(/\s*\((PR \d+(, )?)+\)\s*$/, '').trim());
  }
  return out;
}

/** Cambios posteriores a la versión since (la que estás usando). */
export const newerThan = (list, since) => list.filter(e => cmpVersion(e.v, since) > 0);

/**
 * CHANGELOG.md más reciente que haya: el de la versión nueva que espera a ser aceptada está en su propia caché
 * (sw.js la llena al descargarla), y la página solo ve la de la versión en uso. Se miran todas y gana la de versión
 * más alta; si no hay ninguna (sin service worker), se pide a la web.
 */
export async function loadChangelog() {
  let best = [];
  try {
    for (const name of (await caches.keys()).filter(k => k.startsWith('xeito-overland-'))) {
      const r = await (await caches.open(name)).match('CHANGELOG.md', {ignoreSearch: true});
      const list = r ? parseChangelog(await r.text()) : [];
      if (list.length && (!best.length || cmpVersion(list[0].v, best[0].v) > 0)) best = list;
    }
  } catch { /* sin Cache API (pruebas, navegador antiguo): a la web */ }
  if (best.length) return best;
  try { const r = await fetch('CHANGELOG.md'); return r.ok ? parseChangelog(await r.text()) : []; } catch { return []; }
}

/** Contenido de la ventana: cada versión con su fecha y sus cambios. */
export const changelogContent = (list, title) => html`<h2>${title}</h2>
  <div class="news">${list.map(e => html`<h3>${e.v} <span class="small muted">· ${fdate(e.date)}</span></h3><ul>${e.items.map(i => html`<li>${i}</li>`)}</ul>`)}</div>
  ${supportLink()}
  <div class="row"><button class="sm" data-help="close">${t('u.close')}</button></div>`;

/**
 * Abre las novedades. {upTo}: las de la versión en uso y anteriores (Acerca de; si hay una nueva descargada, sus
 * cambios no salen hasta instalarla). {since}: solo lo que trae una versión nueva frente a la que estás usando.
 */
export async function openChangelog({since = '', upTo = ''} = {}) {
  const all = await loadChangelog(), list = since ? newerThan(all, since) : upTo ? all.filter(e => cmpVersion(e.v, upTo) <= 0) : all;
  if (!list.length) return toast(t('news.none'));
  showPanel(String(changelogContent(list, since ? t('news.titleNew') : t('news.title'))));
}

/** Línea ☕ para ventanas (Novedades), fuera de #main (la de las pantallas es supportFoot de js/apoyoui.js): enlace directo. */
export function supportLink() {
  if (!offerSupport()) return '';
  return html`<p class="apoyo-pie small muted">☕ ${t('apoyo.foot')} <a href="${DONATE.url}" target="_blank" rel="noopener">${t('apoyo.footBtn')}</a></p>`;
}
