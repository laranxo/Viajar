// Ajustes: lo que configura la app y no es un dato de viaje, en 4 grupos con buscador: Apariencia y menú (js/menu.js),
// Mis datos (copias, sincronizar, perfiles, este móvil), Cálculos y conducción, y Conexión y privacidad (contador anónimo,
// js/stats.js); al final, instalar, apoyo y Acerca de.
import {html, th, tmd} from '../html.js';
import {hq, item} from '../helpitems.js';
import {feedbackBtn} from '../feedback.js';
import {S, save, useState, currencies, NATIONALITIES, natsWithData, optIn} from '../model.js';
import {probeAll, updateFx} from '../online.js';
import {homeCur, rateSource, HOME_CURS} from '../money.js';
import {SERVICES, netState} from '../netlog.js';
import {field, link, actionBar, segField, isNum} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {SETTINGS} from '../valid.js';
import {today, toast, download, shareFile, fdate, megas, curName, regionName, list, APP_NAME} from '../util.js';
import * as store from '../store.js';
import {errorLog, clearErrors} from '../errors.js';
import {STATE_VERSION, versionOf} from '../migrate.js';
import {VERSION, isInstalled, isIOS, canInstall, promptInstall, checkUpdate, updateReady, pendingVersion, applyUpdate, offlineState} from '../install.js';
import {photoParts, putPhoto, photoItems} from '../photos.js';
import {profiles, activeProfile, profName, switchTo, create, rename, removeActive, keepDevice, records, PREV} from '../profiles.js';
import {t, labels, translateDom, LANGS, chosenLang, chooseLang, systemLang} from '../i18n.js';
import {backupJson, backupBlob, backupName, lastBackupLine, markBackup, backupCounts} from '../backup.js';
import {pack, mergeSync, syncProblem, syncInfo, SENT} from '../sync.js';
import {THEMES, getTheme, setTheme, getGloves, setGloves} from '../theme.js';
import {MAPS_URL, RELIEF_URL} from '../basemap.js';
import {POWER_LEVELS, autoLevel, deviceInfo} from '../power.js';
import {catsSection} from '../catsui.js';
import {menuCard} from '../menu.js';
import {driveCard} from '../driveui.js';
import {openChangelog} from '../changelog.js';
import {colorsSeg, supportCard, thanksLine, allowAdd} from '../apoyoui.js';
import {adminCard} from '../adminui.js';
import {statsCode, statsOn, setStatsOn, privacySignal, counting, noteSeen, markNoteSeen, lastSent, sendStats} from '../stats.js';
import {goTo} from '../nav.js';
import {reveal} from '../fold.js';
import {usOn} from '../safetyui.js';

/** Licencia del código (LICENSE.md del repositorio). */
const LICENSE = {url: 'https://github.com/laranxo/viajar/blob/main/LICENSE.md', name: 'PolyForm Noncommercial 1.0.0'}; // i18n: no (nombre propio)

/** Pasaportes del selector: los habituales y cualquiera que ya tengas puesto. Con datos de visado, primero. */
const natOptions = cur => {
  const has = natsWithData(), list = [...new Set([...has, ...NATIONALITIES, cur].filter(Boolean))];
  return list.map(n => [n, has.includes(n) ? regionName(n) : t('set.noVisaData', {c: regionName(n)})]);
};
/** Monedas para «tu moneda»: las habituales con su nombre y las de los países de la base. */
const curOptions = () => [...new Set([...HOME_CURS, ...currencies()])].map(c => [c, `${c} · ${curName(c)}`]);
/** Valores que el cálculo usa cuando la base no tiene el dato del país (clave en S.settings → nombre). */
const DEFAULTS = labels('set.def', ['defFuelEur', 'defFood', 'defCamp', 'defHotel', 'defOther']); // i18n: claves set.def.*
/** Idiomas: «como el móvil» (con el que toca) y cada uno escrito en su idioma. */
const langOptions = () => [['', t('set.langAuto', {lang: LANGS[systemLang()]})], ...Object.entries(LANGS)];
/** Texto en negrita dentro de una frase traducida. */
const b = s => html`<b>${s}</b>`;
const SAFARI = 'Safari'; // i18n: no (nombre propio)

/** Bloque de Ajustes: envoltorio para el buscador, ocultar bloques y plegar (js/fold.js trata .blk como una tarjeta). */
const blk = x => x ? html`<div class="blk">${x}</div>` : '';
/** Apariencia: idioma, unidades, modo claro u oscuro, colores y modo guantes. */
const lookBox = (st = S.settings) => html`<h2>${t('set.look')} ${hq('ajustes.apariencia')}</h2>
  <div class="card look">
    <div class="row">${field('lang', t('set.lang'), chosenLang(), 'select', langOptions(), 'data-ch="lang"')}
      ${field('units', t('set.units'), st.units || 'metric', 'select', [['metric', t('set.unitsMetric')], ['imperial', t('set.unitsImperial')]], 'data-s="units" data-ch="setting"')}</div>
    ${segField(t('set.mode'), THEMES.map(x => html`<button data-act="theme" data-v="${x.id}" aria-pressed="${x.id === getTheme()}">${x.label}</button>`))}
    ${colorsSeg()}
    <label class="btn"><input type="checkbox" data-ch="gloves" ${getGloves() ? 'checked' : ''}> 🧤 ${t('set.gloves')}</label>
    <p class="small muted">${t('set.glovesWhat')}</p>
    ${field('power', t('set.power'), POWER_LEVELS.includes(st.power) ? st.power : '', 'select', powerOptions(), 'data-ch="power"')}
    <p class="small muted">${t('set.powerWhat')}</p>
  </div>`;
/** Potencia del mapa: automático (con el nivel que toca ahora) o uno fijo. */
const powerOptions = () => [['', t('set.powerAuto', {level: t(`power.${autoLevel(deviceInfo())}`)})], ...POWER_LEVELS.map(l => [l, t(`power.${l}`)])];

/** Copia de seguridad: descargar, compartir, fotos, copiar y restaurar. */
const backupBox = () => html`<h2 id="copia">${t('set.backup')} ${hq('ajustes.copia')}</h2>
  <p class="small">${lastBackupLine()}</p>
  <div class="card row"><button class="pri" data-act="backupDownload">${t('set.bkDown')}</button>${navigator.canShare ? html`<button data-act="bkShare">${t('bk.share')}</button>` : ''}<button data-act="backupPhotos">${t('set.bkPhotos')}</button><button data-act="backupCopy">${t('set.bkCopy')}</button>
    <label class="btn" for="imp">${t('set.bkRestore')}</label><input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden>
    ${S.live.restoredAt ? html`<button data-act="backupUndo">${t('sync.undo', {date: fdate(S.live.restoredAt)})}</button>` : ''}</div>
  <p class="small muted">${t('set.bkNote')}</p>
  ${profiles().list.length > 1 ? html`<p class="warn info">${t('set.bkProfile', {name: profName(activeProfile()), n: profiles().list.length})}</p>` : ''}`;

/** Este móvil: si guarda los datos para siempre, el espacio y los errores. */
const deviceBox = () => html`<h2 id="movil">${t('set.device')} ${hq('ajustes.movil')}</h2>
  <div class="card"><p id="stInfo" class="small">${t('set.checking')}</p>${errorsBox()}</div>`;

/** Cálculos: cambio oficial o paralelo, pasaporte, tu moneda y valores por defecto. */
const calcBox = (st = S.settings) => html`<h2>${t('set.calc')} ${hq('ajustes.calculos')}</h2>
  <div class="card row">
    ${field('fxMode', t('set.fx'), st.fxMode, 'select', [['oficial', t('set.fxOfficial')], ['paralelo', t('set.fxParallel')]], 'data-s="fxMode" data-ch="setting"')}
    ${field('nationality', t('set.passport'), st.nationality, 'select', natOptions(st.nationality), 'data-s="nationality" data-ch="setting"')}
    ${field('homeCur', t('set.homeCur'), homeCur(), 'select', curOptions(), 'data-ch="homeCur"')}
  </div>
  ${homeCur() === 'EUR' ? '' : rateSource(homeCur()) ? html`<p class="small muted">${rateSource(homeCur())}</p>` : html`<p class="warn">${t('set.noRate', {cur: homeCur()})}</p>`}
  ${natsWithData().includes(st.nationality) ? '' : html`<p class="warn">${t('set.noVisa', {c: regionName(st.nationality), list: list(natsWithData().map(regionName))})}</p>`}
  <p class="small muted">${t('set.defNote')}</p>
  <div class="card row">${Object.entries(DEFAULTS).map(([k, l]) => field(k, l, st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}</div>`;

/** Servicios en línea: clave ORS, mapas, relieve y alertas de EE. UU. */
const onlineBox = (st = S.settings) => html`<h2>${t('set.online')} ${hq('ajustes.servicios')}</h2>
  <div class="card row">${field('orsKey', t('set.ors'), st.orsKey, 'text', [], `data-ch="orsKey" placeholder="${t('set.orsPh')}"`)}
    ${field('mapsUrl', t('set.mapsUrl'), st.mapsUrl, 'url', [], `data-ch="mapsUrl" placeholder="${MAPS_URL}"`)}
    ${field('reliefUrl', t('set.reliefUrl'), st.reliefUrl, 'url', [], `data-ch="reliefUrl" placeholder="${RELIEF_URL}"`)}
    <label class="btn"><input type="checkbox" data-ch="setFlag" data-s="usAlerts" ${usOn() ? 'checked' : ''}> ${t('set.usAlerts')}</label></div>`;

/** Estado de cada conexión, plegado, con «Probar conexiones». */
const netBox = () => html`<details class="card" id="conexiones"><summary>${t('set.net')} <span class="nobr">${netSummary()} ${hq('ajustes.conexiones')}</span></summary>
    ${actionBar('', html`<button class="pri" data-act="probe">${t('set.probe')}</button>`)}${netTable()}</details>`;

/** Instalar la app: instalada, iPhone, Android o botón de instalar. */
const installBox = () => html`<h2 id="instalar">${t('set.install')} ${hq('ajustes.instalar')}</h2>
  <div class="card">${isInstalled() ? html`<p>${t('set.installed')}</p>`
    : isIOS() ? html`<p>${th('set.ios', {safari: b(SAFARI), share: b(t('set.iosShare')), more: b('⋯'), home: b(t('set.iosHome')), webapp: b(t('set.iosWebApp')), add: b(t('u.add'))})}</p>
      <div class="warn">${tmd('set.iosWarn')}</div>
      <p class="small muted">${t('set.iosNote')}</p>`
    : canInstall() ? html`<p>${t('set.canInstall')}</p><button class="pri" data-act="install">${t('set.installBtn')}</button>`
    : html`<p>${th('set.android', {app: b(t('set.andApp')), short: b(t('set.andShort')), inst: b(t('set.andInstall'))})}</p>
      <div class="small muted note">${tmd('set.andNote')}</div>`}</div>`;

/** Acerca de: versión, actualizar, novedades, aviso, licencia y sugerencias. */
const aboutBox = () => html`<h2 id="acerca">${t('set.about')} ${hq('ajustes.acerca')}</h2>
  <div class="card"><p>${APP_NAME} <b>${VERSION}</b>${updateReady() ? th('set.newVer', {v: html`<b>${pendingVersion() || t('set.ready')}</b>`}) : ''}.</p>${offlineLine()}
    <div class="row">${updateReady() ? html`<button class="pri" data-act="appUpdate">${t('set.appUpdate')}</button>` : ''}<button data-act="appCheck">${t('set.appCheck')}</button><button data-act="appNews">${t('news.title')}</button></div>
    <div class="small" id="aviso">${tmd('app.notice')}</div>
    <p class="small muted">${t('set.aboutNote')}</p>
    ${thanksLine()}
    <p class="small muted">${th('set.license', {lic: link(LICENSE.url, LICENSE.name)})}</p>
    <div class="row">${feedbackBtn(t('set.suggest'), 'idea', '', '')}</div></div>`;

/** Grupos de Ajustes (n.º 8 de «más intuitiva», Manu 2026-12-20): id, clave del título set.grp.<id> y sus bloques. */
const GROUPS = st => [
  ['look', [lookBox(st), menuCard()]],
  ['data', [backupBox(), syncBox(), profilesBox(), deviceBox()]],
  ['calc', [calcBox(st), catsSection(st), driveCard()]],
  ['net', [onlineBox(st), netBox(), privacyBox()]]
];

/** Pinta Ajustes en 4 grupos (Apariencia, Mis datos, Cálculos, Conexión y privacidad) con buscador; al final, instalar, apoyo y Acerca de. */
export function view() {
  const st = S.settings, groups = GROUPS(st);
  return html`<h1>${t('set.title')}</h1>
  <div class="card set-find"><input id="set_q" type="search" aria-label="${t('set.find')}" placeholder="🔍 ${t('set.findEg')}">${hq('ajustes.buscar', true)}
    <div class="row set-jump">${groups.map(([id]) => html`<button class="sm" data-act="setJump" data-g="${id}">${t(`set.grp.${id}`)}</button>`)}</div></div>
  <p id="set_none" class="muted" hidden>${t('ay.none')}</p>
  ${groups.map(([id, parts]) => html`<section class="set-grp" id="g-${id}"><p class="grp-t" role="heading" aria-level="2">${t(`set.grp.${id}`)}</p>
    ${parts.map(blk)}</section>`)}
  <section class="set-grp" id="g-app"><p class="grp-t" role="heading" aria-level="2">${t('set.grp.app')}</p>
  ${blk(installBox())}${blk(supportCard())}${blk(adminCard())}
  ${blk(aboutBox())}</section>`;
}
// i18n: claves set.grp.*

/** Texto de búsqueda de cada bloque pintado: se calcula una vez por pintado, no en cada tecla. */
const texts = new WeakMap();
/** Lo que busca el buscador en un bloque: lo que se ve (sin las opciones de las listas) y su «?» (qué es y cómo se usa). */
function findText(el) {
  if (texts.has(el)) return texts.get(el);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {acceptNode: n => n.parentElement.closest('select') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  let s = '';
  for (let n = w.nextNode(); n; n = w.nextNode()) s += n.data + ' ';
  const x = item(el.querySelector('[data-hq]')?.dataset.hq || '');
  texts.set(el, s = `${s} ${x ? `${x.what} ${x.use}` : ''}`.toLowerCase());
  return s;
}
/** Búsqueda en curso: se vuelve a aplicar al repintar Ajustes (al cambiar un ajuste no se pierde). */
let query = '';
/** Deja a la vista los bloques que contienen el texto (desplegados) y sus grupos; sin texto, todo. Sin repintar. */
function find(q) {
  query = q;
  const k = q.trim().toLowerCase(), main = document.getElementById('main');
  let any = false;
  for (const g of main.querySelectorAll('.set-grp')) {
    const parts = [...g.querySelectorAll(':scope > .blk')]; // i18n: no (selector)
    for (const b of parts) { b.hidden = !!k && !findText(b).includes(k); if (k && !b.hidden) reveal(b.lastElementChild); }
    g.hidden = parts.every(b => b.hidden);
    any ||= !g.hidden;
  }
  main.querySelector('.set-jump').hidden = !!k; // i18n: no (selector)
  document.getElementById('set_none').hidden = any;
}
/** Al salir de Ajustes se olvida la búsqueda: un enlace que lleve a un bloque (goTo) lo encuentra a la vista. */
export function leave() { query = ''; }
on('click', 'setJump', el => document.getElementById(`g-${el.dataset.g}`)?.scrollIntoView());

/** Ajustes sueltos (data-s = clave en S.settings). También los usan Calendario, Combustible y Presupuesto. */
on('change', 'setting', el => {
  const k = el.dataset.s;
  if (isNum(el)) return setNum(el, SETTINGS[k] || {}, v => { S.settings[k] = v; });
  S.settings[k] = el.value; return commit();
});
/** Tu moneda: con conexión trae su cambio en el momento (si no, al abrir la app con conexión). */
on('change', 'homeCur', async el => {
  S.settings.homeCur = el.value;
  if (navigator.onLine && el.value !== 'EUR' && !S.live.fx[el.value]) await updateFx();
  return commit();
});
on('change', 'orsKey', el => { S.settings.orsKey = el.value.trim(); return save(); });
on('change', 'mapsUrl', el => { S.settings.mapsUrl = el.value.trim(); return save(); });
on('change', 'reliefUrl', el => { S.settings.reliefUrl = el.value.trim(); return save(); });
on('change', 'lang', async el => { await chooseLang(el.value); translateDom(); render(); });
on('click', 'theme', el => { setTheme(el.dataset.v); render(); });
on('change', 'gloves', el => { setGloves(el.checked); render(); });
/** Potencia: uno fijo o automático; volver a automático lo vuelve a medir (olvida que fue a tirones). */
on('change', 'power', el => { if (el.value) S.settings.power = el.value; else delete S.settings.power; delete S.settings.powerSlow; return commit(); });
on('click', 'install', async () => { if (await promptInstall() === 'accepted') toast(t('set.installing')); });

/** «✓ Lista sin conexión (vX)» o cuántos archivos le faltan por guardar (A-13); nada mientras no se sabe. */
function offlineLine() {
  const o = offlineState();
  if (!o) return '';
  return o.missing ? html`<p class="warn">${t('set.offMissing', {n: o.missing, v: o.v})}</p>` : html`<p class="small"><span class="st st-confirmado">${t('set.offReady', {v: o.v})}</span></p>`;
}
on('click', 'appNews', () => openChangelog({upTo: VERSION}));

/** Resultado de «Buscar actualizaciones» que se avisa con un mensaje (con versión nueva sale el aviso «¿Actualizar?»). */
const CHECK_MSG = ['current', 'offline', 'unavailable']; // i18n: claves set.check.*
on('click', 'appCheck', async el => {
  el.disabled = true; el.textContent = t('set.searching');
  const r = await checkUpdate();
  if (CHECK_MSG.includes(r)) toast(t(`set.check.${r}`, {v: VERSION}));
  render(); // con versión nueva aparece el aviso «¿Actualizar?» y el botón «Actualizar la app»
});
on('click', 'appUpdate', el => { el.disabled = true; el.textContent = t('set.updating'); applyUpdate(); });

on('click', 'backupCopy', async () => {
  try { await navigator.clipboard.writeText(backupJson()); } catch { return toast(t('set.bkCopyFail')); }
  toast(t('set.bkCopied')); return markBackup();
});
on('click', 'backupPhotos', async () => {
  download(backupName(true), backupBlob(await photoParts(photoItems(S))), 'application/json'); return markBackup();
});

/** Motivo por el que un archivo no es una copia de la app, o '' si lo es. */
export function backupProblem(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return t('set.bad.notBackup');
  if (o.type === 'xeito-diario') return t('set.bad.journal');
  if (!Array.isArray(o.scenarios)) return t('set.bad.noScen');
  if (versionOf(o) > STATE_VERSION) return t('set.bad.newer');
  const notList = ['expenses', 'journals', 'days', 'vehicles', 'docs'].find(k => o[k] != null && !Array.isArray(o[k]));
  if (notList) return t('set.bad.notList', {k: notList});
  if (o.settings != null && (typeof o.settings !== 'object' || Array.isArray(o.settings))) return t('set.bad.settings');
  return '';
}
on('change', 'backupRestore', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = ''; // permite elegir otra vez el mismo archivo
  let o;
  try { o = JSON.parse(await f.text()); } catch { return toast(t('set.bad.file', {why: t('set.bad.unreadable')})); }
  const why = backupProblem(o);
  if (why) return toast(t('set.bad.file', {why}));
  const photos = o.photos || {};
  delete o.photos;
  // qué trae antes de sustituir nada: una copia casi vacía no pisa tus datos sin que lo veas (A-09)
  const c = backupCounts(o), np = Object.keys(photos).length;
  if (!confirm(t('set.restoreAsk', {date: o.live?.backup?.date ? fdate(o.live.backup.date, 'num') : '?', ...c, ph: np, now: backupCounts(S).expenses}))) return;
  // la sincronización es de este móvil: la de una copia de otro haría dos móviles iguales (A-10). Sin base de envíos
  // anteriores, el siguiente intercambio solo añade: lo que falta en la copia no se toma por borrado en el otro móvil
  o.sync = S.sync && {...S.sync, peers: Object.fromEntries(Object.entries(S.sync.peers || {}).map(([k, p]) => [k, {...p, lastIn: null}]))};
  await store.del(SENT);
  await store.set(PREV, {date: today(), state: S}); // si esto falla, no se restaura: no se pierde nada
  for (const [id, p] of Object.entries(photos)) await putPhoto(id, p);
  useState(keepDevice(S, o)); // la copia no lleva la clave ORS ni los mapas de este móvil: se conservan los de aquí
  S.live.restoredAt = today();
  const n = Object.keys(photos).length;
  toast(n ? t('set.restoredPh', {n}) : t('set.restored'));
  return commit();
});
on('click', 'backupUndo', async () => {
  const prev = await store.get(PREV);
  if (!prev?.state) { delete S.live.restoredAt; toast(t('set.undoNone')); return commit(); }
  useState(prev.state);
  delete S.live.restoredAt;
  await commit();
  await store.del(PREV);
  toast(t('set.undone'));
});

/* ---------- Privacidad ---------- */
/** Política de privacidad de GoatCounter, el contador de usuarios. */
const GC_PRIVACY = 'https://www.goatcounter.com/help/privacy';
/** Interruptor de privacidad de este móvil (apagado de serie). */
const optSwitch = k => html`<label class="btn"><input type="checkbox" data-ch="setFlag" data-s="${k}" ${optIn(k) ? 'checked' : ''}> ${t(`set.${k}`)}</label>`;
function privacyBox() {
  const code = statsCode(), dnt = privacySignal(), last = lastSent();
  return html`<h2 id="privacidad">${t('set.privacy')} ${hq('ajustes.privacidad')}</h2>
  <div class="card">
    ${tmd('set.privacyData')}
    <div class="small muted note">${tmd('set.privacyNet', {list: list(Object.values(SERVICES))})}</div>
    ${optSwitch('autoUpdate')}
    <div class="small muted note">${tmd('set.autoUpdateWhat')}</div>
    ${optSwitch('autoTrace')}
    <label class="btn"><input type="checkbox" data-ch="statsOn" ${statsOn() ? 'checked' : ''} ${dnt ? 'disabled' : ''}> ${t('set.stats')}</label>
    <p class="small">${t('set.statsWhat')} ${link(GC_PRIVACY, t('set.statsPolicy'))}</p>
    ${dnt ? html`<p class="small muted">${t('set.statsDnt')}</p>` : !code ? html`<p class="small muted">${t('set.statsIdle')}</p>`
      : counting() && last ? html`<p class="small muted">${t('set.statsLast', {date: fdate(last)})}</p>` : ''}
  </div>`;
}
on('change', 'setFlag', el => { S.settings[el.dataset.s] = el.checked; return commit(); });
on('change', 'statsOn', el => { setStatsOn(el.checked); markNoteSeen(); if (el.checked) sendStats(); render(); });

/** Línea de la primera vez en el Panel: la app cuenta de forma anónima. Solo si el contador está en marcha en este móvil
 *  (host: el de la página, como en sendStats). */
export function statsNote(name, host) {
  if (name !== 'panel' || noteSeen() || !counting(host)) return '';
  return html`<div class="card welcome"><p>📊 ${t('set.statsNote')}</p>
    <div class="row"><button class="pri sm" data-act="statsSeen">${t('app.notice.ok')}</button><button class="sm" data-act="statsMore">${t('set.privacy')}</button></div></div>`;
}
on('click', 'statsSeen', () => { markNoteSeen(); render(); });
on('click', 'statsMore', () => { markNoteSeen(); goTo('ajustes', 'privacidad'); });

/* ---------- Perfiles ---------- */
let profForm = ''; // '' | 'new' | 'rename': formulario de nombre abierto
function profilesBox() {
  const R = profiles(), P = activeProfile();
  return html`<h2>${t('prof.title')} ${hq('ajustes.perfiles')}</h2>
  <div class="card">
    <div class="row">${field('prof', t('prof.active'), P.id, 'select', R.list.map(p => [p.id, profName(p)]), 'data-ch="profSel"')}</div>
    <div class="btns"><button class="pri sm" data-act="profForm" data-v="new">${t('prof.new')}</button><button class="sm" data-act="profForm" data-v="rename">${t('prof.rename')}</button><button class="sm" data-act="profDel">${t('prof.del')}</button></div>
    ${profForm ? html`<form class="btns" data-sub="profSave"><input id="prof_name" aria-label="${t('prof.name')}" placeholder="${t('prof.nameEg')}" value="${profForm === 'rename' ? P.name : ''}" required><button class="pri sm">${profForm === 'new' ? t('prof.create') : t('prof.save')}</button></form>` : ''}
    <div class="small muted note">${tmd('prof.note')}</div>
  </div>`;
}
/** Pone en uso el estado de otro perfil y avisa. */
async function useProfile(st, msg) {
  useState(st); profForm = '';
  await commit();
  toast(msg);
}
on('click', 'profForm', el => { profForm = profForm === el.dataset.v ? '' : el.dataset.v; render(); });
on('submit', 'profSave', async () => {
  const name = document.querySelector('#prof_name').value.trim();
  if (profForm === 'rename') { await rename(name); profForm = ''; return render(); }
  if (!allowAdd('perfiles', profiles().list.length)) return;
  if (!await save()) return; // sin guardar lo de ahora no se cambia de perfil
  return useProfile(await create(name, S), t('prof.created', {name: profName(activeProfile())}));
});
on('change', 'profSel', async el => {
  if (!await save()) return;
  return useProfile(await switchTo(el.value, S), t('prof.switched', {name: profName(activeProfile())}));
});
on('click', 'profDel', async () => {
  const v = {name: profName(activeProfile()), n: records(S)}, alone = profiles().list.length < 2;
  if (!confirm(alone ? t('prof.confirmWipe', v) : t('prof.confirmDel', v))) return;
  return useProfile(await removeActive(S), alone ? t('prof.wiped') : t('prof.deleted', v));
});

/* ---------- Sincronizar con otro móvil ---------- */
function syncBox() {
  const me = syncInfo(S), peers = Object.values(me.peers);
  return html`<h2>${t('sync.title')} ${hq('ajustes.sincronizar')}</h2>
  <div class="card">
    <div class="row"><div><label for="sync_name">${t('sync.name')}</label><input id="sync_name" value="${me.name || ''}" placeholder="${t('sync.nameEg')}" data-ch="syncName"></div></div>
    <div class="btns"><button class="pri sm" data-act="syncSend">📤 ${t('sync.send')}</button><label class="btn sm" for="sync_in">📥 ${t('sync.receive')}</label><input type="file" id="sync_in" data-ch="syncRecv" accept=".json,application/json" hidden></div>
    ${peers.length ? html`<ul class="dense small">${peers.map(p => html`<li>${t('sync.peer', {name: p.name || t('sync.anon'), date: fdate(p.inDate)})}</li>`)}</ul>` : ''}
    <div class="small muted note">${tmd('sync.note')}</div>
  </div>`;
}
on('change', 'syncName', el => { syncInfo(S).name = el.value.trim(); return save(); });
on('click', 'syncSend', async () => {
  const {pkg, sent} = pack(S, await store.get(SENT) || {});
  await store.set(SENT, sent); // sin guardar el envío no hay base para el siguiente: mejor no mandarlo
  await save();
  await shareFile(`viajar-sync-${today()}.json`, JSON.stringify(pkg), t('sync.title'));
});
on('change', 'syncRecv', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = '';
  let o;
  try { o = JSON.parse(await f.text()); } catch { return toast(t('sync.bad', {why: t('sync.notSync')})); }
  const why = syncProblem(o, S);
  if (why) return toast(t('sync.bad', {why}));
  const {state, n, first} = mergeSync(S, o, await store.get(SENT) || {});
  await store.set(PREV, {date: today(), state: S}); // «Deshacer» lo deja como estaba
  useState(state);
  S.live.restoredAt = today();
  await commit();
  const v = {name: o.name || t('sync.anon'), ...n};
  toast([first ? t('sync.doneFirst', v) : t('sync.done', v), n.kept ? t('sync.kept', v) : ''].filter(Boolean).join(' '));
});

/** Registro de errores de este móvil (plegado), para diagnosticar fallos sin consola. */
function errorsBox() {
  const list = errorLog().reverse();
  if (!list.length) return html`<p class="small muted">${t('set.noErrors')}</p>`;
  const when = t => fdate(t, 'when');
  return html`<details><summary>${t('set.errors', {n: list.length})}</summary>
    ${actionBar('', html`${feedbackBtn(t('set.errReport'), 'fallo')}<button class="sm" data-act="errCopy">${t('set.copy')}</button><button class="sm" data-act="errClear">${t('u.delete')}</button>`)}
    <ul class="dense small">${list.map(e => html`<li><b>${when(e.t)}</b> · ${e.where} · ${e.msg}</li>`)}</ul></details>`;
}
on('click', 'errCopy', async () => {
  try { await navigator.clipboard.writeText(JSON.stringify({version: VERSION, ua: navigator.userAgent, errores: errorLog()}, null, 1)); toast(t('set.errCopied')); } catch { toast(t('set.copyFail')); }
});
on('click', 'errClear', () => { clearErrors(); render(); });

/** Rellena el estado del almacenamiento (asíncrono, tras pintar). */
export async function after() {
  const q = document.getElementById('set_q');
  if (q) { q.value = query; q.addEventListener('input', () => find(q.value)); if (query) find(query); }
  const [kept, sp] = await Promise.all([store.persist(), store.space()]), el = document.getElementById('stInfo');
  if (!el) return;
  el.textContent = (kept ? t('set.kept') : t('set.notKept')) + (sp ? ' ' + t('set.space', {used: megas(sp.usage), free: megas(sp.free)}) : '');
}

/**
 * Resumen para la cabecera plegada: cuántos servicios funcionan, cuántos van en ámbar (no afecta o límite) y cuántos fallan,
 * con puntos de color pequeños y sin el total (va en su title) para que quepa en la misma línea que el título en el móvil.
 */
function netSummary() {
  const keys = Object.keys(SERVICES), n = s => keys.filter(k => netState(S.live.net, k).state === s).length;
  const counts = {ok: n('ok'), warn: n('warn'), fail: n('fail')}, total = keys.length;
  if (!counts.ok && !counts.warn && !counts.fail) return html`<span class="netsum">${t('set.netUntested')}</span>`;
  return html`<span class="netsum" title="${t('set.netOf', {total})}">${Object.entries(counts).filter(([s, c]) => s === 'ok' || c).map(([s, c]) => html`<span><span class="dot ${s}"></span>${c}</span>`)}</span>`;
}

/**
 * Último acierto y último fallo de cada servicio en línea, para saber qué funciona en este móvil.
 * En el móvil cada servicio ocupa su título y una sola línea: punto de color y estado, y las dos fechas, en números, con etiqueta corta.
 */
function netTable() {
  const N = S.live.net || {}, when = t => t ? fdate(t, 'whenNum') : '—', okL = t('set.nt.okShort'), failL = t('set.nt.failShort');
  return html`<div class="scroll"><table class="stack net"><thead><tr><th>${t('set.nt.service')}</th><th>${t('set.nt.state')}</th><th>${t('set.nt.okAt')}</th><th>${t('set.nt.failAt')}</th><th>${t('set.nt.why')}</th></tr></thead><tbody>
  ${Object.entries(SERVICES).map(([k, name]) => { const o = N[k], {state, why} = netState(N, k);
    return html`<tr><td>${name}</td><td class="nst"><span class="dot ${state}"></span>${{none: t('set.ns.none'), ok: t('set.ns.ok'), warn: t('set.ns.warn'), fail: t('set.ns.fail')}[state]}</td><td data-l="${okL}">${when(o?.okAt)}</td><td data-l="${failL}">${when(o?.failAt)}</td><td class="wide small">${why}</td></tr>`; })}
  </tbody></table></div>`;
}

on('click', 'probe', async el => {
  if (!navigator.onLine) return toast(t('set.probeOffline'));
  el.textContent = t('set.probing'); el.disabled = true;
  const n = await probeAll();
  toast(t('set.probed', {n, total: Object.keys(SERVICES).length}));
  render();
});
