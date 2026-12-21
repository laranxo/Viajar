// Editor del roadbook (fase 1 del editor de roadbooks, Manu 2026-12-21) en Mapa › 📋 Roadbook: hacer editables las
// casillas de la pista que sigues, cambiar cada viñeta (km, icono, texto, peligro y nota), añadir, duplicar y borrar,
// deshacer y rehacer, y pasar el roadbook en un archivo (con su pista) o en GPX. La lógica está en js/rbedit.js.
import {html, raw} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {on, commit, render} from './events.js';
import {fmt, fmtDec, fdate, today, toast, download, slug, sure, toNum, APP_NAME} from './util.js';
import {fuelPoints} from './geo.js';
import {prepare, snap, PT_KM} from './follow.js';
import {trackRows} from './roadbook.js';
import {followed, osmOf, rbStyle} from './roadbookui.js';
import {newLayer} from './markui.js';
import {toGpx, layerGpx} from './gpx.js';
import {RB_ICONS, DANGER_MAX, RB_MAX, rbFrom, rbRowsOf, rbStale, setRow, addAfter, delRow, dupRow, resnap, history, remember, undo, redo,
  dangerMark, capText, rbWaypoints, rbFile, readRbFile, rbMerge, pending, accept, acceptSure, discard, rbSig, cleanSyms, symAdd, symFields, addAt, rbFull}
  from './rbedit.js';
import {tulipOf, tulipSvg} from './tulip.js';
import {allowPro} from './apoyoui.js';
import {moreMenu, dangerItem} from './components.js';
import {RB_PROFILES, GAP_MIN, profileFor, suggest, confLevel, genText} from './rbgen.js';
import {rbCheck} from './rbcheck.js';
import {driveGroup} from './drive.js';
import {trackOsm} from './osmnet.js';

/** Id de la pista cuyas viñetas se están editando (null: solo se miran) y su deshacer/rehacer (de esta sesión). */
let editing = null, hist = history(), histOf = null;
/** Opciones del generador mientras su panel está abierto ({p: perfil, angle, minGap, maxGap, fuel, osm}), o null. */
let gen = null;
/** Descarga de OpenStreetMap en marcha: {i, n} (trozo por el que va), o null. */
let osmBusy = null;
/** Confianza desde la que «Aceptar las seguras» da por buena una propuesta (las que salen de datos: 1). */
const SURE = 0.9;
/** ¿Se están editando las viñetas de ly? (no si la pista cambió: antes hay que recolocarlas). */
export const rbEditing = ly => !!ly?.rb && editing === ly.id && !rbStale(ly);
const H = ly => { if (histOf !== ly.id) fresh(ly); return hist; };
/** Deshacer y rehacer vacíos para ly (al hacer su roadbook desde cero: lo de antes ya no vale). */
const fresh = ly => { hist = history(); histOf = ly.id; };

/**
 * GPX de una pista para «⬇ GPX»: con roadbook, sus viñetas como puntos (ya llevan los puntos de la pista que quedaron:
 * así no salen dos veces) y los puntos lejos de ella (a PT_KM o más, que nunca son viñetas); sin él, sus puntos (gpx.layerGpx).
 */
export function rbGpx(ly) {
  if (!ly?.rb) return layerGpx(ly);
  const T = prepare(ly), far = (ly.pts || []).filter(p => snap(T, p).off >= PT_KM).map(p => ({lat: p.lat, lon: p.lon, name: p.name || ly.name}));
  return toGpx(ly.name, ly.lines, [...rbWaypoints(rbRowsOf(ly.rb, T, rbStale(ly)), t('u.unnamed')), ...far]);
}

/** Aviso si la pista cambió desde que se hicieron sus viñetas, con «Recolocar». */
export const rbStaleNote = ly => rbStale(ly) ? html`<div class="warn rb-stale"><p>⚠ ${t('rb.stale')}</p>
  <button class="sm pri" data-act="rbFix">📌 ${t('rb.fix')}</button></div>` : '';

/**
 * Botones del roadbook (regla de los botones, docs/DISENO.md): «✎ Editar viñetas» como principal (hace editables las
 * automáticas si aún no hay), 🖨️ Imprimir a la vista (print: los de mapa.js) y el resto en «⋯»: rollo y PDF, crear viñetas
 * automáticas, guardar copia, abrir una guardada, GPX para otro GPS y, el último y en rojo, borrar mis viñetas.
 */
export function rbButtons(ly, print = {}) {
  const i = ly ? S.layers.indexOf(ly) : -1, ok = ly && !rbStale(ly), mine = !!ly?.rb;
  const main = ok && !rbEditing(ly) ? html`<button class="pri" data-act="${mine ? 'rbEdit' : 'rbMake'}">✎ ${t('rb.edit')}</button>` : '';
  return html`${main}${print.main || ''}${moreMenu([...(print.more || []),
    ok ? html`<button class="sm" data-act="rbGen" aria-expanded="${!!gen}">⚙️ ${t('rb.gen')}</button>` : '',
    mine ? html`<button class="sm" data-act="rbSave">💾 ${t('rb.file')}</button>` : '',
    html`<label class="btn sm" for="rbIn">📂 ${t('rb.open')}</label>`,
    mine ? html`<button class="sm" data-act="layerGpx" data-i="${i}">💾 ${t('rb.gpx')}</button>` : '',
    mine ? dangerItem('rbDrop', t('rb.drop')) : ''])}<input type="file" id="rbIn" data-ch="rbOpen" accept=".json,application/json" hidden>`;
}

/** Mis símbolos (biblioteca personal, Pro): viñetas tipo guardadas en Ajustes (viajan al sincronizar). */
const mySyms = () => cleanSyms(S.settings.rbSyms);
/** Elegir uno de mis símbolos para la viñeta id (pone su icono, texto y peligro). */
const symPick = (id, syms) => syms.length ? html`<select data-ch="rbSym" data-id="${id}" aria-label="${t('rb.sym.pick')}">
  <option value="">★ ${t('rb.sym.pick')}</option>${syms.map((x, i) => html`<option value="${i}">${x.icon} ${x.text}${x.danger ? ` ${dangerMark(x.danger)}` : ''}</option>`)}</select>` : '';
/**
 * Una viñeta en el editor: número, dibujo del cruce, km, CAP y parcial; icono, texto, peligro y nota; de mis símbolos
 * o guardarla como uno; añadir detrás, duplicar y borrar.
 */
const edRow = (r, i, syms) => html`<li class="rb-ed" data-id="${r.id}"><div class="rb-ed-h">${r.tulip ? raw(tulipSvg(r.tulip, 40)) : ''}<b>${t('rb.n', {n: i + 1})}</b>
    <label>km <input class="num" inputmode="decimal" data-ch="rbKm" data-id="${r.id}" value="${fmt(r.km, 2)}"></label>
    <span class="small muted">${r.cap != null ? `${t('rb.cap')} ${capText(r.cap)}` : ''}${i ? ` · +${fmt(r.d, 2)}` : ''}</span></div>
  <div class="rb-ed-f"><select data-ch="rbIcon" data-id="${r.id}" aria-label="${t('rb.icon')}">${RB_ICONS.map(x => html`<option${x === r.icon ? ' selected' : ''}>${x}</option>`)}</select>
    <input data-ch="rbText" data-id="${r.id}" value="${r.text}" maxlength="${RB_MAX.text}" placeholder="${t('rb.text')}" aria-label="${t('rb.text')}">
    <select data-ch="rbDanger" data-id="${r.id}" aria-label="${t('rb.danger')}">${Array.from({length: DANGER_MAX + 1}, (_, n) =>
      html`<option value="${n}"${n === (r.danger || 0) ? ' selected' : ''}>${n ? dangerMark(n) : t('rb.danger0')}</option>`)}</select></div>
  <input data-ch="rbNote" data-id="${r.id}" value="${r.note}" maxlength="${RB_MAX.note}" placeholder="${t('rb.note')}" aria-label="${t('rb.note')}">
  <span class="btns rb-sym">${symPick(r.id, syms)}<button class="sm" data-act="rbSymSave" data-id="${r.id}" ${r.text?.trim() ? '' : 'disabled'}>☆ ${t('rb.sym.save')}</button></span>
  ${r.auto ? html`<span class="btns rb-rev">${confBadge(r.auto)}
    <button class="sm pri" data-act="rbOk" data-id="${r.id}">✓ ${t('rb.ok')}</button><button class="sm" data-act="rbNo" data-id="${r.id}">✕ ${t('rb.no')}</button></span>` : ''}
  <span class="btns"><button class="sm" data-act="rbAdd" data-id="${r.id}">＋ ${t('rb.add')}</button><button class="sm" data-act="rbDup" data-id="${r.id}">⧉ ${t('rb.dup')}</button>
    <button class="sm danger" data-act="rbDel" data-id="${r.id}" data-n="${i + 1}" aria-label="${t('rb.del', {n: i + 1})}" title="${t('rb.del', {n: i + 1})}">✕</button></span></li>`;

/** Confianza de una propuesta: en palabras, en % y, si sale de OpenStreetMap, «OSM» (su fuente). */
const confBadge = a => html`<span class="rb-conf c-${confLevel(a.c)}">${t(`rb.conf.${confLevel(a.c)}`)} · ${Math.round(a.c * 100)} %${a.s === 'osm' ? ' · OSM' : ''}</span>`; // i18n: no
/** El editor de las viñetas de ly (T: su pista preparada): deshacer, rehacer y listo arriba; cada viñeta debajo. */
export function rbEditor(ly, T) {
  // el dibujo del cruce, como en la tabla y en Navegar: solo en estilo rally (moto y 4x4)
  const h = H(ly), o = osmOf(ly), foot = driveGroup(S.vehicle?.type) === 'foot', rally = rbStyle() === 'rally',
    rows = rbRowsOf(ly.rb, T).map(r => rally ? {...r, tulip: tulipOf(T, r.km, o, foot)} : r), n = pending(ly.rb), syms = mySyms();
  const pend = n ? html`<div class="row actbar rb-pend"><span>${t('rb.pending', {n})}</span><button class="sm pri" data-act="rbOkSure">✓ ${t('rb.okSure')}</button></div>` : '';
  return html`${pend}${checkCard(T, rows, o, ly.rb.no)}<div class="row actbar rb-ed-bar"><button class="sm" data-act="rbUndo" ${h.past.length ? '' : 'disabled'}>↶ ${t('rb.undo')}</button>
    <button class="sm" data-act="rbRedo" ${h.future.length ? '' : 'disabled'}>↷ ${t('rb.redo')}</button>${rows.length ? '' : html`<button class="sm" data-act="rbAdd">＋ ${t('rb.add')}</button>`}
    <button class="sm pri" data-act="rbDone">✓ ${t('rb.done')}</button></div>
    <ol class="rb-edit">${rows.map((r, i) => edRow(r, i, syms))}</ol>${symList(syms)}`;
}
/** Distancia máxima sin viñetas para el asistente: la del perfil de tu vehículo (como el generador). */
const gapFor = () => RB_PROFILES[profileFor(driveGroup(S.vehicle?.type))].maxGap || Infinity; // en carretera, sin «Sigue»
/** Qué dice cada aviso del asistente de revisión. */
const checkText = x => x.k === 'turn' ? `${x.icon} ${t(`rb.g.${x.kind}${x.side}`)} · ${t('rb.chk.turn')}`
  : x.k === 'gap' ? t('rb.chk.gap', {from: fmt(x.km, 1), to: fmt(x.to, 1), km: fmt(x.to - x.km, 1)}) : t(`rb.chk.${x.k}`);
/**
 * 🔎 Revisión antes de salir (rbcheck.js): cada cosa con sus km y «Ver» (va a la viñeta) o «＋ Añadir» (una viñeta
 * para el giro sin ella o a mitad de un tramo largo). Abierta si hay algo; si no, «todo en orden».
 */
function checkCard(T, rows, o, no) {
  const list = rbCheck(rows, T, {maxGap: gapFor(), osm: o, no});
  return html`<details class="card rb-check"${list.length ? ' open' : ''}><summary>🔎 ${list.length ? t('rb.chk.n', {n: list.length}) : t('rb.chk.ok')}</summary>
    ${list.length ? html`<ul>${list.map(x => html`<li><span><b>km ${fmt(x.km, 2)}</b> ${checkText(x)}</span>${x.id
      ? html`<button class="sm" data-act="rbGo" data-id="${x.id}">${t('rb.chk.see')}</button>`
      : html`<button class="sm" data-act="rbFill" data-km="${x.k === 'gap' ? (x.km + x.to) / 2 : x.km}" data-i="${x.k === 'gap' ? '⬆' : x.icon}"
        data-t="${x.k === 'gap' ? t('rb.g.go') : t(`rb.g.${x.kind}${x.side}`)}">＋ ${t('rb.chk.add')}</button>`}</li>`)}</ul>` : ''}</details>`; // i18n: no
}
/** Mis símbolos, con 🗑 para quitar cada uno (debajo del editor, plegado). */
const symList = syms => syms.length ? html`<details class="rb-syms"><summary>★ ${t('rb.sym.mine', {n: syms.length})}</summary>
  <ul>${syms.map((x, i) => html`<li>${x.icon} ${x.text}${x.danger ? html` <b class="rb-danger">${dangerMark(x.danger)}</b>` : ''}
    <button class="sm danger" data-act="rbSymDel" data-i="${i}" aria-label="${t('rb.sym.del', {name: x.text})}" title="${t('rb.sym.del', {name: x.text})}">✕</button></li>`)}</ul></details>` : '';

/** Panel del generador: perfil, ángulo mínimo, distancias mínima y máxima entre viñetas y gasolineras; luego «Generar». */
export function rbGenPanel(ly) {
  if (!gen || !ly || rbStale(ly)) return '';
  const v = k => gen[k] == null ? '' : fmtDec(gen[k]);
  const numIn = (k, unit) => html`<label>${t(`rb.gen.${k}`)} (${unit}) <input class="num" inputmode="decimal" data-ch="rbGenV" data-k="${k}" value="${v(k)}"></label>`; // i18n: no
  return html`<div class="card rb-gen"><h3>⚙️ ${t('rb.gen')}</h3>
    <label>${t('rb.gen.profile')} <select data-ch="rbGenP">${Object.keys(RB_PROFILES).map(p =>
      html`<option value="${p}"${p === gen.p ? ' selected' : ''}>${t(`rb.gen.p.${p}`)}</option>`)}</select></label>
    <div class="rb-gen-f">${numIn('angle', '°')}${numIn('minGap', 'km')}${numIn('maxGap', 'km')}
    <label><input type="checkbox" data-ch="rbGenV" data-k="fuel" ${gen.fuel ? 'checked' : ''}> ⛽ ${t('rb.gen.fuel')}</label></div>
    <p class="small muted">${t('rb.gen.note')}</p>${osmBlock(ly)}
    <div class="row"><button class="pri" data-act="rbGenGo">⚙️ ${t('rb.gen.go')}</button><button data-act="rbGen">${t('u.cancel')}</button></div></div>`;
}
/** Cruces de OpenStreetMap en el generador: usarlos (si están) y descargarlos (con conexión), con su fuente y fecha. */
function osmBlock(ly) {
  const o = osmOf(ly);
  return html`<div class="rb-osm">${o ? html`<label><input type="checkbox" data-ch="rbGenV" data-k="osm" ${gen.osm ? 'checked' : ''}>
    🗺 ${t('rb.osm.use', {date: fdate(o.date), n: o.items.length})}</label>` : ''}
    ${osmBusy ? html`<p class="small">⏳ ${t('rb.osm.busy', {i: osmBusy.i, n: osmBusy.n})}</p>`
      : html`<button class="sm" data-act="rbOsmGet">🗺 ${o ? t('rb.osm.again') : t('rb.osm.get')}</button>`}
    <p class="small muted">${t('rb.osm.note')}</p></div>`;
}
/** Texto de una viñeta propuesta: el nombre del punto o de la pista, o el giro y su lado, o «Sigue». */
const genWith = p => ({p, ...RB_PROFILES[p], osm: true});

/** Cambia el roadbook de la pista que sigues con fn(rb, T, el) y lo guarda, apuntándolo para deshacer. */
function change(el, fn) {
  const ly = followed(); if (!ly?.rb) return;
  const rb = fn(ly.rb, prepare(ly), el);
  if (!rb || rb === ly.rb) return;
  remember(H(ly), ly.rb); ly.rb = rb;
  return commit();
}
const field = k => el => change(el, (rb, T) => setRow(rb, T, el.dataset.id, {[k]: el.value}));
on('change', 'rbText', field('text'));
on('change', 'rbNote', field('note'));
on('change', 'rbIcon', field('icon'));
on('change', 'rbDanger', field('danger'));
on('change', 'rbKm', el => change(el, (rb, T) => { const v = toNum(el.value); return Number.isFinite(v) ? setRow(rb, T, el.dataset.id, {km: v}) : (render(), rb); }));
/** Añadir con el roadbook lleno no hace nada: se avisa (y se dice el tope). */
const room = rb => rbFull(rb) ? (toast(t('rb.full', {n: RB_MAX.rows})), false) : true;
on('click', 'rbAdd', el => change(el, (rb, T) => room(rb) ? addAfter(rb, T, el.dataset.id) : rb));
on('click', 'rbDup', el => change(el, rb => room(rb) ? dupRow(rb, el.dataset.id) : rb));
on('click', 'rbDel', el => change(el, rb => sure(t('rb.n', {n: el.dataset.n})) ? delRow(rb, el.dataset.id) : rb));
on('change', 'rbSym', el => { const x = mySyms()[+el.value]; if (x && allowPro('simbolos')) change(el, (rb, T) => setRow(rb, T, el.dataset.id, symFields(x))); else render(); });
on('click', 'rbSymSave', el => {
  const r = followed()?.rb?.rows.find(x => x.id === el.dataset.id), list = r && allowPro('simbolos') ? symAdd(S.settings.rbSyms, r) : null;
  if (!list) return;
  S.settings.rbSyms = list; toast(t('rb.sym.saved', {name: r.text.trim()}));
  return commit();
});
on('click', 'rbSymDel', el => {
  const syms = mySyms(), x = syms[+el.dataset.i];
  if (!x || !sure(`★ ${x.text}`)) return;
  S.settings.rbSyms = syms.filter((_, i) => i !== +el.dataset.i);
  return commit();
});
on('click', 'rbGo', el => { // a la viñeta: se ve y se puede escribir en ella
  const f = document.querySelector(`.rb-edit [data-ch=rbText][data-id="${CSS.escape(el.dataset.id)}"]`); // i18n: no (selector)
  f?.scrollIntoView({block: 'center'}); f?.focus({preventScroll: true});
});
on('click', 'rbFill', el => change(el, (rb, T) => { const km = +el.dataset.km; return Number.isFinite(km) && room(rb) ? addAt(rb, T, km, {icon: el.dataset.i, text: el.dataset.t}) : rb; }));
/** Deshacer o rehacer (f: undo o redo de rbedit.js). */
const hop = f => () => { const ly = followed(), rb = ly && f(H(ly), ly.rb); if (rb) { ly.rb = rb; return commit(); } };
on('click', 'rbUndo', hop(undo));
on('click', 'rbRedo', hop(redo));
on('click', 'rbDone', () => { editing = null; render(); });
on('click', 'rbOk', el => change(el, rb => accept(rb, el.dataset.id)));
on('click', 'rbNo', el => change(el, rb => discard(rb, el.dataset.id))); // descartar una propuesta (se deshace con ↶)
on('click', 'rbOkSure', el => change(el, rb => acceptSure(rb, SURE)));
on('click', 'rbGen', () => { gen = gen ? null : genWith(profileFor(driveGroup(S.vehicle?.type))); render(); });
on('change', 'rbGenP', el => { if (RB_PROFILES[el.value]) gen = genWith(el.value); render(); });
on('change', 'rbGenV', el => {
  const k = el.dataset.k; if (!gen || !(k in RB_PROFILES.rally || k === 'osm')) return;
  if (k === 'fuel' || k === 'osm') gen[k] = el.checked;
  else { const v = toNum(el.value); gen[k] = Number.isFinite(v) && v > 0 ? Math.min(k === 'angle' ? 179 : 1000, Math.max(GAP_MIN[k] || 1, v)) : k === 'maxGap' ? null : RB_PROFILES[gen.p][k]; }
  render();
});
on('click', 'rbGenGo', () => {
  const ly = followed(); if (!ly || !gen || rbStale(ly)) return;
  const T = prepare(ly, fuelPoints()), o = gen.osm ? osmOf(ly) : null;
  const rows = suggest(T, gen, o).map(x => ({km: x.km, icon: x.icon, text: genText(x, ly), auto: {k: x.kind, c: x.conf, ...(x.src ? {s: x.src} : {})}}));
  if (ly.rb) remember(H(ly), ly.rb); else fresh(ly);
  ly.rb = rbMerge(ly.rb, ly, T, rows, gen.minGap / 2);
  editing = ly.id; gen = null;
  toast(t('rb.gen.done', {n: pending(ly.rb)}));
  return commit();
});
on('click', 'rbEdit', () => { editing = followed()?.id ?? null; render(); });
on('click', 'rbMake', () => {
  const ly = followed(); if (!ly || ly.rb) return;
  const T = prepare(ly, fuelPoints());
  ly.rb = rbFrom(ly, T, trackRows(T)); editing = ly.id; fresh(ly);
  return commit();
});
on('click', 'rbFix', () => { const ly = followed(); if (!ly?.rb) return; remember(H(ly), ly.rb); ly.rb = resnap(ly.rb, prepare(ly), ly.lines); toast(t('rb.fixed')); return commit(); });
on('click', 'rbDrop', () => { const ly = followed(); if (!ly?.rb || !sure(t('rb.mine', {name: ly.name}))) return; delete ly.rb; editing = null; fresh(ly); return commit(); });
on('click', 'rbSave', () => { const ly = followed(); if (ly?.rb) download(`${slug(ly.name) || 'roadbook'}.roadbook.json`, rbFile(ly, APP_NAME), 'application/json'); });
on('change', 'rbOpen', async el => {
  const f = el.files[0]; if (!f) return;
  const x = readRbFile(await f.text(), ly => prepare(ly)); el.value = '';
  if (!x) return toast(t('rb.bad'));
  const ly = newLayer(x.name || f.name, x);
  S.layers.forEach(l => { delete l.follow; }); ly.follow = true; S.layers.push(ly);
  toast(t('rb.opened', {name: ly.name, n: x.rb.rows.length}));
  return commit();
});
on('click', 'rbOsmGet', async () => {
  const ly = followed(); if (!ly || osmBusy) return;
  const sig = rbSig(ly.lines);
  osmBusy = {i: 0, n: 1}; render();
  const {value, error} = await trackOsm(prepare(ly), (i, n) => { osmBusy = {i, n}; render(); });
  osmBusy = null;
  if (error) { toast(t('rb.osm.fail', {error})); return render(); }
  if (rbSig(ly.lines) !== sig) return render(); // la pista cambió mientras: no vale
  ly.rbOsm = {sig, date: today(), ...value};
  if (gen) gen.osm = true;
  toast(t('rb.osm.done', {n: value.items.length}));
  return commit();
});
