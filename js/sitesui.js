// Piezas de pantalla de los sitios útiles (Mapa y En ruta): filtros, ficha de cada sitio y descarga.
import {html, raw, th} from './html.js';
import {S, scn} from './model.js';
import {SITE_CATS, OPT_CATS, SITE_KM_OPTIONS, SITE_CORRIDOR, SITES_SOURCE, siteLimits, siteName, sitesByLeg, routeKey, sitesKey, siteUrl, siteAge} from './sites.js';
import {updateOsmSites, sitesProgress} from './online.js';
import {addButton} from './stopsui.js';
import {options, link} from './components.js';
import {on, commit, render} from './events.js';
import {esc, fmt, fmtDec, toast, today, geoUrl} from './util.js';
import {t} from './i18n.js';

/** Sitios guardados ({key, date, items}) o null. */
export const savedSites = () => S.live.osmSites || null;
export const siteCats = () => S.settings.siteCats || [];
export const siteKm = () => Math.min(+S.settings.siteKm || 10, SITE_CORRIDOR);

/** Sitios por tramo con los filtros elegidos. Se recuerda el último cálculo: cruzar miles de puntos con la ruta cuesta. */
let memo = null;
export function sitesOnRoute(legs, cats = siteCats(), km = siteKm()) {
  const all = savedSites()?.items || [], closed = Object.keys(S.siteMarks || {}).join();
  const sig = legs.map(r => r.l.terrain).join() + routeKey(legs.map(r => r.l), S.live.osrm) + cats.join() + km + closed;
  if (memo?.all !== all || memo.sig !== sig) memo = {all, sig, out: sitesByLeg(legs, all.filter(s => !S.siteMarks?.[s.id]), cats, km)};
  return memo.out;
}

/** Filtros: categorías (botones que se encienden) y distancia máxima a la ruta. */
export const siteFilters = () => html`<div class="chips sm" role="group" aria-label="${t('site.what')}">${Object.entries(SITE_CATS).map(([k, c]) =>
  html`<button class="chip" data-act="siteCat" data-k="${k}" aria-pressed="${siteCats().includes(k)}">${c.icon} ${c.label}</button>`)}</div>
  <div class="row tight"><div><label for="siteKm">${t('site.within')}</label><select id="siteKm" data-ch="siteKm">${options(SITE_KM_OPTIONS.map(k => [String(k), t('site.kmRoute', {km: fmt(k)})]), String(siteKm()))}</select></div></div>`;

/** Descripción corta: icono, tipo, precio, servicios y avisos (texto plano, también sirve para el mapa). */
export function siteFacts(s, V = S.vehicle) {
  const lim = siteLimits(s, V);
  return {lim, text: [fee(s), s.svc?.length ? t('site.also', {list: s.svc.map(x => SITE_CATS[x].label.toLowerCase()).join(', ')}) : '',
    s.potable === 'no' ? t('site.notPotable') : '', s.open ? t('site.hours', {h: s.open}) : '', s.maxh && !lim.length ? t('site.maxhShort', {m: fmtDec(s.maxh)}) : '', age(s)].filter(Boolean).join(' · ')};
}
/** Precio: gratis, de pago y cuánto (texto de OpenStreetMap). Las copias antiguas guardaban ya la frase. */
function fee(s) {
  if (s.fee === 'no') return t('site.free');
  if (s.fee === 'yes') return s.charge ? t('site.paidX', {x: s.charge}) : t('site.paid');
  return s.fee || '';
}
/** Antigüedad del dato en OpenStreetMap: «revisado 2024-05» o, si es viejo, el aviso. */
function age(s) {
  const a = siteAge(s);
  if (!a) return '';
  if (a.old) return a.checked ? t('site.oldChecked', {d: a.last}) : t('site.oldEdited', {d: a.last});
  return a.checked ? t('site.checked', {d: a.last}) : t('site.edited', {d: a.last});
}

/** Ficha en una lista: km desde el inicio del tramo o, con ahead, desde donde estás; y desvío desde la ruta. */
export function siteRow({p: s, off}, km, ahead = false) {
  const c = SITE_CATS[s.cat], {lim, text} = siteFacts(s);
  return html`<li><span>${c.icon} <b>${siteName(s)}</b> <span class="small muted">· ${!ahead ? `km ${fmt(km)}` : km > 0.5 ? t('site.ahead', {km: fmt(km)}) : t('site.here')}${off >= 1 ? t('site.detour', {km: fmt(off)}) : ''}</span>
    ${text ? html`<br><span class="small">${text}</span>` : ''}
    ${lim.length ? html`<br><span class="small bad">${t('site.noFit', {why: lim.join(', ')})}</span>` : ''}</span>
    <span class="btns"><a class="btn sm" href="${geoUrl(s)}" aria-label="${t('site.openApp')}">📍</a>${link(siteUrl(s), raw('<span class="small">OSM</span>'))}<button class="sm" data-act="siteClosed" data-id="${s.id}" aria-label="${t('site.markClosed')}">✕</button></span></li>`;
}

/** Ventana del mapa (HTML como texto para Leaflet). */
export function sitePopup(s) {
  const c = SITE_CATS[s.cat], {lim, text} = siteFacts(s);
  return `<b>${c.icon} ${esc(siteName(s))}</b>${text ? `<br>${esc(text)}` : ''}${lim.length ? `<br><b>${esc(t('site.noFit', {why: lim.join(', ')}))}</b>` : ''}` +
    `${s.phone ? `<br>☎ <a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}">${esc(s.phone)}</a>` : ''}` +
    `<br><a href="${geoUrl(s)}">${esc(t('map.openApp'))}</a> · <a href="#" data-act="siteClosed" data-id="${esc(s.id)}">${esc(t('site.markClosedShort'))}</a>` +
    `<br>${addButton({lat: s.lat, lon: s.lon, name: siteName(s), country: ''})}` +
    `<br><span class="small"><a href="${esc(siteUrl(s))}" target="_blank" rel="noopener">OpenStreetMap</a> (${esc(savedSites()?.date || '')}, ${esc(t('u.reliability', {r: SITES_SOURCE.reliability}))})</span>`; // i18n: no (marca)
}

/** Texto del botón: el progreso si hay una descarga en marcha (también la automática al abrir la app). */
const btnText = d => sitesProgress.now ? t('site.downloading', {i: sitesProgress.now.i, n: sitesProgress.now.total}) : d?.partial ? t('site.resume') : d ? t('site.update') : t('site.download');
// el progreso se pinta en el botón sin repintar la pantalla (no se pierde lo que estés escribiendo en otra)
sitesProgress.listeners.add(() => { const b = document.querySelector('[data-act=sitesGet]'); if (b) { b.textContent = btnText(savedSites()); b.disabled = true; } });

/** Estado de la descarga y botón para hacerla, seguirla o renovarla. */
export function sitesStatus() {
  const d = savedSites();
  return html`<p class="small muted">${d ? html`${th('site.saved', {n: fmt(d.items.length), src: link(d.url, d.source_name), km: SITE_CORRIDOR, date: d.date, r: d.reliability})}${d.key !== routeSig() ? html` <b>${t('site.changed', {list: OPT_CATS.map(k => SITE_CATS[k].label.toLowerCase()).join(', ')})}</b>` : ''}`
    : t('site.none')}</p>
  ${d?.partial ? html`<div class="warn">${t('site.partial', {i: d.next, n: d.total, err: d.error ? ` (OpenStreetMap: ${d.error})` : ''})}</div>` : ''}
  <div class="btns"><button class="sm" data-act="sitesGet" ${sitesProgress.now ? 'disabled' : ''}>${btnText(d)}</button>${closedCount() ? html`<button class="sm" data-act="siteUnmark">${t('site.unmark', {n: closedCount()})}</button>` : ''}</div>`;
}
/** Si cambian los tramos o su trazado, la descarga ya no es de esta ruta. */
const routeSig = () => sitesKey(scn()?.legs || [], S.live.osrm, siteCats());

/** Los mismos sitios que la lista (categorías y distancia elegidas), una vez cada uno, para la capa del mapa. */
export const mapSites = legs => [...new Map(sitesOnRoute(legs).flat().map(x => [x.p.id, x.p])).values()];

on('click', 'siteCat', el => {
  const k = el.dataset.k, cats = siteCats();
  S.settings.siteCats = cats.includes(k) ? cats.filter(x => x !== k) : cats.concat(k);
  return commit();
});
const closedCount = () => Object.keys(S.siteMarks || {}).length;
// «cerrado» o «no vuelvo»: solo en este móvil (va en la copia de seguridad); el sitio deja de salir en listas, mapa y etapas
on('click', 'siteClosed', (el, e) => { e?.preventDefault(); (S.siteMarks ||= {})[el.dataset.id] = today(); toast(t('site.marked')); return commit(); });
on('click', 'siteUnmark', () => { S.siteMarks = {}; return commit(); });
on('change', 'siteKm', el => { S.settings.siteKm = +el.value; return commit(); });
on('click', 'sitesGet', async () => {
  if (!navigator.onLine) return toast(t('site.offline'));
  const run = updateOsmSites(scn(), {force: true});
  render(); // el botón pasa a «Descargando…»
  const {n, error} = await run;
  toast(error ? `OpenStreetMap: ${error}. ${n ? t('site.savedSome', {n: fmt(n)}) : t('site.keptOld')}` : t('site.found', {n: fmt(n)})); // i18n: no (marca)
  return commit();
});
