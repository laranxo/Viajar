// Ajustes: lo que configura la app y no es un dato de viaje, en 4 grupos con buscador: Apariencia y menú (js/menu.js),
// Mis datos (copias, sincronizar, perfiles, este móvil), Cálculos y conducción, y Conexión y privacidad (contador anónimo,
// js/stats.js); al final, instalar, apoyo y Acerca de.
import {html, th, tmd} from '../html.js';
import {hq, item} from '../helpitems.js';
import {feedbackBtn} from '../feedback.js';
import {S} from '../model.js';
import {currencies, NATIONALITIES, natsWithData} from '../countries.js';
import {updateFx} from '../online.js';
import {homeCur, rateSource, HOME_CURS} from '../money.js';
import {field, link, segField, isNum} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {SETTINGS} from '../valid.js';
import {toast, curName, regionName, list, APP_NAME} from '../util.js';
import {VERSION, isInstalled, isIOS, canInstall, promptInstall, checkUpdate, updateReady, pendingVersion, applyUpdate, offlineState} from '../install.js';
import {profiles} from '../profiles.js';
import {t, labels, translateDom, LANGS, chosenLang, chooseLang, systemLang} from '../i18n.js';
import {THEMES, getTheme, setTheme, getGloves, setGloves} from '../theme.js';
import {POWER_LEVELS, autoLevel, deviceInfo} from '../power.js';
import {catsSection} from '../catsui.js';
import {menuCard} from '../menu.js';
import {driveCard} from '../driveui.js';
import {openChangelog} from '../changelog.js';
import {colorsSeg, supportCard, thanksLine} from '../apoyoui.js';
import {adminCard} from '../adminui.js';
import {goTo} from '../nav.js';
import {reveal} from '../fold.js';
import {backupBox, syncBox, profilesBox, deviceBox, fillDevice} from '../datosui.js';
import {onlineBox, netBox, privacyBox} from '../netui.js';
/** Aviso de una vez del contador en el Panel (main.js lo pinta desde aquí). */
export {statsNote} from '../netui.js';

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

/** Tras pintar: el buscador y el estado del almacenamiento (asíncrono). */
export async function after() {
  const q = document.getElementById('set_q');
  if (q) { q.value = query; q.addEventListener('input', () => find(q.value)); if (query) find(query); }
  await fillDevice();
}

