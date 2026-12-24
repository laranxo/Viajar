// Mapa › «Sitios sin conexión»: guardar enteros los sitios, gasolineras y talleres de un país (js/sitefiles.js) para
// buscar en ellos sin cobertura aunque cambies de ruta. La lista se rellena tras pintar la pantalla.
import {html} from './html.js';
import {t} from './i18n.js';
import {hq} from './helpitems.js';
import {scn, DB} from './model.js';
import {cname} from './countries.js';
import {compute} from './calc.js';
import {actionBar, abc, options, zoneRow} from './components.js';
import {on, render} from './events.js';
import {$, fmt, fdate, list, toast, sure} from './util.js';
import {okBig} from './metered.js';
import {publishedCountries, savedCountries, saveCountries, dropCountry} from './sitefiles.js';

const mb = bytes => fmt(bytes / 1e6, bytes < 1e7 ? 1 : 0);
/** Bloque de la pantalla; las filas las pone fillOffSites. */
export const offSitesBlock = () => html`<h2>${t('off.title')} ${hq('mapa.fuera')}</h2>
  <div class="card"><p class="small">${t('off.note')}</p><div id="offsites"><p class="muted">${t('off.loading')}</p></div></div>`;

let pub = null, busy = '';
/** Lo publicado; se pide una vez por sesión, y otra si falló. */
const published = async () => pub ||= navigator.onLine ? await publishedCountries() : null;
/** Países de la ruta activa con archivos publicados que faltan en el móvil o tienen una copia más antigua. */
const routeTodo = (P, saved) => compute(scn()).crossed.filter(c => P?.sizes[c] && !(saved[c]?.date >= P.date));

/** Filas: países de tu ruta y guardados, con lo que ocupan y su fecha, y un desplegable con los demás. */
export async function fillOffSites() {
  if (!$('#offsites')) return;
  const [P, saved] = await Promise.all([published(), savedCountries()]), box = $('#offsites');
  if (!box) return; // cambió de pantalla mientras llegaba la lista
  const mine = compute(scn()).crossed, todo = routeTodo(P, saved), size = cs => mb(cs.reduce((n, c) => n + P.sizes[c], 0));
  const rows = [...new Set([...mine.filter(c => P?.sizes[c]), ...Object.keys(saved)])], rest = Object.keys(P?.sizes || {}).filter(c => DB.countries[c] && !rows.includes(c));
  const byName = cs => cs.map(c => [c, cname(c)]).sort((a, b) => abc(a[1], b[1])), off = busy ? 'disabled' : '';
  const get = (c, label) => html`<button class="sm pri" data-act="offGet" data-c="${c}" ${off}>${label}</button>`;
  const row = ([c, name]) => { const s = saved[c], fresh = P?.sizes[c] && !(s?.date >= P.date);
    return zoneRow({name, route: mine.includes(c), info: s ? t('off.saved', {mb: mb(s.bytes), date: fdate(s.date)}) : t('map.own.mb', {mb: size([c])}),
      btns: html`${!s ? get(c, t('map.zone.save')) : fresh ? get(c, t('map.own.update', {mb: size([c])})) : ''}${s ? html`<button class="sm danger" data-act="offDel" data-c="${c}" ${off}>${t('map.own.remove')}</button>` : ''}`}); };
  box.innerHTML = String(html`${P ? '' : html`<p class="muted">${t('off.none')}</p>`}
    ${todo.length || busy ? actionBar('', html`<button class="pri" data-act="offRoute" ${off}>${busy || t('off.route', {mb: size(todo)})}</button>`) : ''}
    <ul class="stops dl">${byName(rows).map(row)}</ul>
    ${rest.length ? html`<label for="offMore">${t('off.more')}</label><select id="offMore" data-ch="offMore" ${off}>${options([['', '—'], ...byName(rest).map(([c, n]) => [c, `${n} · ${size([c])} MB`])], '')}</select>` : ''}
    <p class="small muted">${t('off.src')}</p>`);
}

/** Guarda esos países diciendo por dónde va. */
async function get(countries) {
  if (busy || !countries.length) return;
  busy = t('site.preparing');
  await fillOffSites();
  try {
    const done = await saveCountries(countries, {ask: okBig, onStep: (i, n) => { busy = t('site.downloading', {i, n}); const b = $('[data-act=offRoute]'); if (b) b.textContent = busy; }});
    pub = null; // puede haber una lista más nueva que la de esta pantalla
    if (!done.stop) toast(t('off.done', {list: list(done.map(cname))}));
  } catch (e) { toast(navigator.onLine ? t('map.own.fail', {msg: e.message}) : t('map.zone.fail')); }
  busy = '';
  render();
}
on('click', 'offGet', el => get([el.dataset.c]));
on('change', 'offMore', el => el.value && get([el.value]));
on('click', 'offRoute', async () => get(routeTodo(await published(), await savedCountries())));
on('click', 'offDel', async el => { const c = el.dataset.c; if (!sure(cname(c))) return; await dropCountry(c); render(); });
