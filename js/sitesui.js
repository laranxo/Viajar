// Piezas de pantalla de los sitios útiles (Mapa y En ruta): filtros, ficha de cada sitio y descarga.
import {html, th} from './html.js';
import {S, scn} from './model.js';
import {readIo, mergeIo, isIo} from './ioverlander.js';
import {SITE_CATS, OPT_CATS, SITE_KM_OPTIONS, SITE_CORRIDOR, SITES_SOURCE, siteLimits, siteName, sitesByLeg, sitesAhead, routeKey, sitesKey, siteUrl, siteAge} from './sites.js';
import {updateOsmSites, updateOsmFuel, sitesProgress} from './osmnet.js';
import {pointMenu, pointBtns, favId} from './pointui.js';
import {options, link, rel, dangerItem} from './components.js';
import {on, commit, render} from './events.js';
import {esc, fmt, fmtDec, toast, today, safeUrl, telOf, fdate, sure} from './util.js';
import {nearestCountry} from './geo.js';
import {t} from './i18n.js';
import {envelope} from './convoy.js';
import {livesIn} from './vehicles.js';
import {openNote, noteUrl} from './osmnote.js';
import {gaAtSite} from './groupui.js';
import {okBig} from './metered.js';

/** Sitios guardados ({key, date, items}) o null. */
export const savedSites = () => S.live.osmSites || null;
/** Sitios importados de iOverlander ({files, items}) o null: solo en este móvil. */
export const ioSites = () => S.ioSites?.items?.length ? S.ioSites : null;
/** Mis sitios (★): {id: {s: copia del sitio, note, date}}. La copia hace que sigan aunque cambie la descarga. */
export const favs = () => S.siteFavs || {};
/** Un punto cualquiera (lugar, gasolinera, donde tocaste) como sitio para guardarlo: sin más datos que su nombre. */
const pointSite = p => ({id: favId(p), cat: 'otros', svc: [], lat: +p.lat, lon: +p.lon, name: p.name || t('goal.kind.point')});
/** true si has marcado ese sitio como favorito. */
export const isFav = id => !!favs()[id];
let both = null;
/**
 * Todos los sitios: los de OpenStreetMap, los importados y los míos que ya no estén en ninguno de los dos
 * (la misma lista mientras no cambie nada).
 */
export function allSites() {
  const a = savedSites()?.items || [], b = ioSites()?.items || [], f = favs(), fk = Object.keys(f).join();
  if (both?.a !== a || both.b !== b || both.fk !== fk) {
    const have = new Set([...a, ...b].map(x => x.id)), extra = Object.values(f).map(x => x.s).filter(x => !have.has(x.id));
    both = {a, b, fk, out: b.length || extra.length ? a.concat(b, extra) : a};
  }
  return both.out;
}
/** Categorías de sitios elegidas en los filtros. */
export const siteCats = () => S.settings.siteCats || [];
/** Distancia máxima a la ruta elegida en los filtros (km), sin pasar del pasillo descargado. */
export const siteKm = () => Math.min(+S.settings.siteKm || 10, SITE_CORRIDOR);

let memo = null;
/** Sitios por tramo con los filtros elegidos. Se recuerda el último cálculo: cruzar miles de puntos con la ruta cuesta. */
export function sitesOnRoute(legs, cats = siteCats(), km = siteKm()) {
  const all = allSites(), closed = Object.keys(S.siteMarks || {}).join(), pub = !!S.settings.sitePub;
  const V = S.settings.siteFit ? envelope(S.vehicle) : null, fit = V ? [livesIn(V), V.height, V.length, V.mma].join('/') : '';
  const sig = legs.map(r => r.l.terrain).join() + routeKey(legs.map(r => r.l), S.live.osrm) + cats.join() + km + closed + pub + fit;
  if (memo?.all !== all || memo.sig !== sig) {
    memo = {all, sig, out: sitesByLeg(legs, all.filter(s => !S.siteMarks?.[s.id] && (!pub || pubOk(s)) && (!V || !siteLimits(s, V).length)), cats, km)};
  }
  return memo.out;
}

/** Con «Para dormir: solo públicos o gratis», los de pernocta que valen: gestionados por un organismo público o gratis. */
export const pubOk = s => s.cat !== 'pernocta' || !!s.pub || s.fee === 'no';
/**
 * Filtros: categorías (botones que se encienden) y distancia máxima a la ruta. A la vista, las de siempre y las
 * elegidas; las opcionales (opt) sin elegir, plegadas en «＋ N más» para que no sean catorce botones seguidos.
 */
export const siteFilters = () => {
  const picked = siteCats(), all = Object.entries(SITE_CATS).filter(([k, c]) => !c.local || ioSites()?.items.some(s => s.cat === k));
  const chip = ([k, c]) => html`<button class="chip" data-act="siteCat" data-k="${k}" aria-pressed="${picked.includes(k)}">${c.icon} ${c.label}</button>`;
  const more = all.filter(([k, c]) => c.opt && !picked.includes(k));
  return html`<div class="chips sm" role="group" aria-label="${t('site.what')}">${all.filter(x => !more.includes(x)).map(chip)}</div>
  ${more.length ? html`<details class="cats-more"><summary class="btn sm">＋ ${t('site.moreCats', {n: more.length})}</summary><div class="chips sm">${more.map(chip)}</div></details>` : ''}
  <div class="row tight"><div><label for="siteKm">${t('site.within')}</label><select id="siteKm" data-ch="siteKm">${options(SITE_KM_OPTIONS.map(k => [String(k), t('site.kmRoute', {km: fmt(k)})]), String(siteKm()))}</select></div>
  <div><label for="sitePub">${t('site.pubFilter')}</label><select id="sitePub" data-ch="sitePub">${options([['', t('site.pubAll')], ['1', t('site.pubOnly')]], S.settings.sitePub ? '1' : '')}</select></div>
  <div><label for="siteFit">${t('site.fitFilter')}</label><select id="siteFit" data-ch="siteFit">
    ${options([['', t('site.fitAll')], ['1', t('site.fitOnly')]], S.settings.siteFit ? '1' : '')}</select></div></div>`;
};

/** Descripción corta: icono, tipo, precio, servicios y avisos (texto plano, también sirve para el mapa); old: el aviso de dato viejo, aparte. */
export function siteFacts(s, V = envelope(S.vehicle)) { // con convoy, las medidas del más grande
  const lim = siteLimits(s, V), a = siteAge(s), when = age(s);
  return {lim, old: a?.old ? when : '', text: [isIo(s) ? t('io.kind', {k: s.kind}) : '', s.pub ? s.op ? t('site.pubOp', {op: s.op}) : t('site.pub') : '', fee(s),
    s.res === 'required' ? t('site.resReq') : s.res === 'recommended' ? t('site.resRec') : s.res === 'no' ? t('site.resNo') : '', s.svc?.length ? t('site.also', {list: s.svc.map(x => SITE_CATS[x].label.toLowerCase()).join(', ')}) : '',
    s.potable === 'no' ? t('site.notPotable') : '', s.open ? t('site.hours', {h: s.open}) : '', s.maxh && !lim.length ? t('site.maxhShort', {m: fmtDec(s.maxh)}) : '', a?.old ? '' : when].filter(Boolean).join(' · ')};
}
/**
 * Dónde reservar o ver sus normas: la web del sitio en OpenStreetMap o, en un camping público de EE. UU. sin web,
 * la búsqueda de Recreation.gov (la web oficial de reservas de los campings federales). [{url, label}]
 */
export function siteLinks(s) {
  const web = safeUrl(s.web);
  if (web) return [{url: web, label: s.res && s.res !== 'no' ? t('site.book') : t('site.web')}];
  if (s.pub && nearestCountry(s.lat, s.lon) === 'US') return [{url: `https://www.recreation.gov/search?q=${encodeURIComponent(siteName(s))}`, label: 'Recreation.gov'}]; // i18n: no (marca)
  return [];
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
  const c = SITE_CATS[s.cat], {lim, text, old} = siteFacts(s), note = favs()[s.id]?.note;
  return html`<li><span>${c.icon} <b>${siteName(s)}</b> <span class="small muted">· ${!ahead ? `km ${fmt(km)}` : km > 0.5 ? t('site.ahead', {km: fmt(km)}) : t('site.here')}${off >= 1 ? t('site.detour', {km: fmt(off)}) : ''}</span>
    ${text ? html`<br><span class="small">${text}</span>` : ''}
    ${note ? html`<br><span class="small">★ ${note}</span>` : ''}
    ${lim.length ? html`<br><span class="small bad">${t('site.noFit', {why: lim.join(', ')})}</span>` : ''}
    ${old ? html`<br><span class="small bad">${old}</span>` : ''}
    ${siteLinks(s).map(x => html`<br><span class="small">${link(x.url, x.label)}</span>`)}</span>
    ${siteMenu(s)}</li>`;
}
/** Un sitio como punto del mapa: con su nombre (o lo que es) y su identificador. */
const asPoint = s => ({id: s.id, lat: s.lat, lon: s.lon, name: siteName(s)});
/** Lo propio de un sitio en su ficha: verlo y avisar en OpenStreetMap (si es de allí) y marcarlo como cerrado. */
const siteExtra = s => [siteUrl(s) ? link(siteUrl(s), `🗺️ ${t('site.seeOsm')}`, 'btn sm') : '', // i18n: no (clase)
  siteUrl(s) ? html`<button class="sm" data-act="siteNote" data-id="${s.id}">⚑ ${t('osmn.title')}</button>` : '',
  isPoint(s) ? '' : dangerItem('siteClosed', t('site.markClosed'), `data-id="${esc(s.id)}"`)];
/** ¿Es un punto cualquiera guardado en «Mis sitios» (un lugar, una gasolinera…) y no un sitio descargado? */
const isPoint = s => s.id.startsWith('PT_');
/** El «⋯» de un sitio en una lista: lo mismo que en su ventana del mapa. */
const siteMenu = s => pointMenu(asPoint(s), {extra: siteExtra(s)});

/** Avisos a OpenStreetMap: los enviados, con enlace a su nota, y los que esperan conexión (D-13). */
function notesLine() {
  const N = S.osmNotes || [], wait = N.filter(n => !n.sent && !n.failed).length, sent = N.filter(n => n.sent);
  if (!N.length) return '';
  return html`<p class="small muted">⚑ ${t('osmn.list', {n: sent.length})}${sent.slice(-5).map(x => html` · ${link(noteUrl(x), fdate(x.date))}`)}${wait ? ` · ${t('osmn.wait', {n: wait})}` : ''}</p>`;
}

/** Ventana del mapa (HTML como texto para Leaflet). */
export function sitePopup(s) {
  const c = SITE_CATS[s.cat], {lim, text, old} = siteFacts(s);
  return `<b>${c.icon} ${esc(siteName(s))}</b>${text ? `<br>${esc(text)}` : ''}${lim.length ? `<br><b>${esc(t('site.noFit', {why: lim.join(', ')}))}</b>` : ''}` +
    (old ? `<br><b>${esc(old)}</b>` : '') +
    siteLinks(s).map(x => `<br><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join('') +
    `${s.phone ? `<br>☎ <a href="tel:${esc(telOf(s.phone))}">${esc(s.phone)}</a>` : ''}` +
    (favs()[s.id]?.note ? `<br>★ ${esc(favs()[s.id].note)}` : '') +
    gaAtSite(s) +
    (s.desc ? `<br><span class="small">${esc(s.desc)}</span>` : '') +
    (isPoint(s) ? '' : isIo(s) ? `<br><span class="small">${esc(t('io.source'))}</span>`
      : `<br><span class="small"><a href="${esc(siteUrl(s))}" target="_blank" rel="noopener">OpenStreetMap</a> (${esc(savedSites()?.data || savedSites()?.date || '')}, ${esc(t('u.reliability', {r: rel(SITES_SOURCE.reliability)}))})</span>`) + // i18n: no (marca)
    pointBtns(asPoint(s), {extra: siteExtra(s)});
}

/** Texto del botón: el progreso si hay una descarga en marcha (también la automática al abrir la app). */
const btnText = d => sitesProgress.now ? !sitesProgress.now.total ? t('site.preparing') : t('site.downloading', {i: sitesProgress.now.i, n: sitesProgress.now.total}) : d?.partial ? t('site.resume') : d ? t('site.update') : t('site.download');
// el progreso se pinta en el botón sin repintar la pantalla (no se pierde lo que estés escribiendo en otra)
sitesProgress.listeners.add(() => { const b = document.querySelector('[data-act=sitesGet]'); if (b) { b.textContent = btnText(savedSites()); b.disabled = true; } });

/** Estado de la descarga y botón para hacerla, seguirla o renovarla. */
export function sitesStatus() {
  const d = savedSites();
  return html`<p class="small muted">${d ? html`${th('site.saved', {n: fmt(d.items.length), src: link(d.url, d.source_name), km: SITE_CORRIDOR, date: d.date, r: rel(d.reliability)})}${d.data ? ` ${t('site.dataDate', {date: fdate(d.data)})}` : ''}${d.key !== routeSig() ? html` <b>${t('site.changed', {list: OPT_CATS.map(k => SITE_CATS[k].label.toLowerCase()).join(', ')})}</b>` : ''}`
    : t('site.none')}</p>
  ${d?.partial ? html`<div class="warn">${t('site.partial', {i: d.next, n: d.total, err: d.error ? ` (OpenStreetMap: ${d.error})` : ''})}</div>` : ''}
  <div class="btns"><button class="sm" data-act="sitesGet" ${sitesProgress.now ? 'disabled' : ''}>${btnText(d)}</button>${closedCount() ? html`<button class="sm" data-act="siteUnmark">${t('site.unmark', {n: closedCount()})}</button>` : ''}</div>
  ${notesLine()}
  ${ioStatus()}`;
}
/** Sitios de iOverlander: los importados (por archivo) y el botón para importar el CSV que descargas en su web. */
function ioStatus() {
  const io = ioSites();
  return html`<details class="filt" id="ioverlander"><summary class="small">${io ? t('io.have', {n: fmt(io.items.length), files: io.files.map(f => f.name).join(', ')}) : t('io.title')}</summary>
    <p class="small muted">${t('io.how')} ${link('https://app.ioverlander.com/countries/places_by_country', 'ioverlander.com')}</p>
    <div class="btns"><label class="btn sm" for="ioIn">📂 ${t('io.import')}</label><input type="file" id="ioIn" data-ch="ioImport" accept=".csv,text/csv" hidden>
      ${io ? html`<button class="sm" data-act="ioDel">${t('io.del')}</button>` : ''}</div></details>`;
}
/** Si cambian los tramos o su trazado, la descarga ya no es de esta ruta. */
const routeSig = () => sitesKey(scn()?.legs || [], S.live.osrm, siteCats());

/** Los mismos sitios que la lista (categorías y distancia elegidas) y todos los míos, una vez cada uno, para la capa del mapa. */
export const mapSites = legs => [...new Map([...sitesOnRoute(legs).flat().map(x => [x.p.id, x.p]), ...Object.entries(favs()).filter(([id]) => !S.siteMarks?.[id]).map(([id, f]) => [id, f.s])]).values()];

/** Km por delante en los que En ruta avisa de los míos: lo que se hace en uno o dos días por pista. */
export const FAV_AHEAD_KM = 150;
let favMemo = null;
/**
 * ★ Mis sitios por delante desde el tramo i y los km hechos en él (kmIn): los no cerrados a menos de SITE_CORRIDOR km
 * de la ruta, sean de la categoría que sean, en los próximos FAV_AHEAD_KM, con su nota. Se recuerda el cruce con la ruta.
 */
export function favsAhead(legs, i, kmIn) {
  const f = favs(), mine = Object.values(f).map(x => x.s).filter(s => !S.siteMarks?.[s.id]);
  const sig = legs.map(r => r.l.terrain).join() + routeKey(legs.map(r => r.l), S.live.osrm) + '#' + mine.map(s => s.id).join();
  if (favMemo?.sig !== sig) favMemo = {sig, byLeg: mine.length ? sitesByLeg(legs, mine, Object.keys(SITE_CATS), SITE_CORRIDOR) : []};
  // el que está en una parada sale al final de un tramo y al principio del siguiente: una vez, el primero
  const seen = new Set();
  return sitesAhead(favMemo.byLeg, legs, i, kmIn, 10, FAV_AHEAD_KM).filter(x => !seen.has(x.p.id) && seen.add(x.p.id))
    .slice(0, 5).map(x => ({...x, note: f[x.p.id]?.note}));
}
/** Aviso de En ruta con los míos que vienen: a cuántos km, el desvío, tu nota y su «⋯». Nada si no hay ninguno. */
export function favAlerts(legs, i, kmIn) {
  const A = favsAhead(legs, i, kmIn);
  return A.length ? html`<div class="warn info" id="favAhead"><b>★ ${t('fav.ahead', {km: FAV_AHEAD_KM})}</b><ul class="dense">${A.map(x => html`<li>${SITE_CATS[x.p.cat]?.icon || '📌'} <b>${siteName(x.p)}</b>
    · ${x.ahead > 0.5 ? t('site.ahead', {km: fmt(x.ahead)}) : t('site.here')}${x.off >= 1 ? t('site.detour', {km: fmt(x.off)}) : ''}${x.note ? html`: «${x.note}»` : ''}
    ${siteMenu(x.p)}</li>`)}</ul></div>` : '';
}

/** «Mis sitios»: los guardados con ★, estén o no en la ruta, con su nota. */
export function favList() {
  const list = Object.entries(favs());
  return html`<details class="filt" id="missitios"><summary class="small">★ ${t('fav.title', {n: list.length})}</summary>
    ${list.length ? html`<ul class="stops dl">${list.map(([id, {s, note}]) => html`<li><span>${SITE_CATS[s.cat]?.icon || '📌'} <b>${siteName(s)}</b>${S.siteMarks?.[id] ? html` <span class="small muted">· ${t('fav.closed')}</span>` : ''}
      <input class="sm" data-ch="siteFavNote" data-id="${id}" value="${note || ''}" placeholder="${t('fav.notePh')}" aria-label="${t('fav.note', {name: siteName(s)})}"></span>
      ${siteMenu(s)}</li>`)}</ul>` : html`<p class="small muted">${t('fav.none')}</p>`}</details>`;
}

on('change', 'ioImport', async el => {
  const f = el.files[0]; if (!f) return;
  const {items, skipped, closed} = readIo(await f.text());
  el.value = '';
  if (!items) return toast(t('io.bad'));
  if (!items.length) return toast(t('io.empty'));
  const {next, added} = mergeIo(S.ioSites, {name: f.name, date: today()}, items);
  S.ioSites = next;
  toast([t('io.done', {n: fmt(items.length), added: fmt(added)}), closed ? t('io.closed', {n: closed}) : '', skipped ? t('io.skipped', {n: skipped}) : ''].filter(Boolean).join(' '));
  return commit();
});
on('click', 'ioDel', () => { if (!confirm(t('io.delAsk'))) return; S.ioSites = null; return commit(); });
on('click', 'siteFav', (el, e) => {
  e?.preventDefault();
  const {id, lat, lon, n} = el.dataset, f = (S.siteFavs ||= {});
  if (f[id]) {
    if (f[id].note && !sure(`★ ${siteName(f[id].s)}`)) return; // con tu nota: se pregunta, como todo lo que borra algo tuyo
    delete f[id];
  } else {
    // un sitio descargado, con todo lo que se sabe de él; cualquier otro punto, con su nombre
    const s = allSites().find(x => x.id === id) || (lat != null ? {...pointSite({lat, lon, name: n}), id} : null);
    if (!s) return;
    f[id] = {s, note: '', date: today()}; toast(t('fav.saved'));
  }
  return commit();
});
// avisar a OpenStreetMap (D-13): nota anónima en el punto del sitio, en cola si no hay red
on('click', 'siteNote', (el, e) => { e?.preventDefault(); const s = allSites().find(x => x.id === el.dataset.id); if (s) openNote({...s, name: siteName(s)}); });
on('change', 'siteFavNote', el => { const f = favs()[el.dataset.id]; if (f) f.note = el.value.trim(); return commit(); });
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
on('change', 'sitePub', el => { S.settings.sitePub = el.value === '1'; return commit(); });
on('change', 'siteFit', el => { S.settings.siteFit = el.value === '1'; return commit(); });
on('click', 'sitesGet', async () => {
  const run = updateOsmSites(scn(), {force: true, ask: okBig});
  render(); // el botón pasa a «Descargando…»
  const {n, error, stop, offline} = await run;
  if (offline) toast(t('site.offline'));
  if (stop || offline) return render();
  await updateOsmFuel(scn()); // las gasolineras de zonas escasas, que sin conexión no se renuevan al abrir
  toast(error ? `OpenStreetMap: ${error}. ${n ? t('site.savedSome', {n: fmt(n)}) : t('site.keptOld')}` : t('site.found', {n: fmt(n)})); // i18n: no (marca)
  return commit();
});
