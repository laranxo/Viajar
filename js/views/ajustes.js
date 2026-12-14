// Ajustes: lo que configura la app y no es un dato de viaje. Apariencia, menú a medida (js/menu.js), valores por defecto,
// servicios en línea, copias de seguridad, instalación y versión.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {feedbackBtn} from '../feedback.js';
import {S, save, useState, currencies, NATIONALITIES, natsWithData} from '../model.js';
import {probeAll, updateFx} from '../online.js';
import {homeCur, rateSource, HOME_CURS} from '../money.js';
import {SERVICES} from '../netlog.js';
import {field} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {SETTINGS} from '../valid.js';
import {today, toast, download, shareFile, fmt, fdate, curName} from '../util.js';
import * as store from '../store.js';
import {errorLog, clearErrors} from '../errors.js';
import {STATE_VERSION, versionOf} from '../migrate.js';
import {VERSION, isInstalled, isIOS, canInstall, promptInstall, checkUpdate, updateReady, pendingVersion, applyUpdate} from '../install.js';
import {photosOf, putPhoto, photoItems} from '../photos.js';
import {profiles, activeProfile, profName, switchTo, create, rename, removeActive, keepDevice, records, PREV} from '../profiles.js';
import {t} from '../i18n.js';
import {pack, mergeSync, syncProblem, syncInfo, SENT} from '../sync.js';
import {THEMES, getTheme, setTheme} from '../theme.js';
import {MAPS_URL, RELIEF_URL} from '../basemap.js';
import {catsSection} from '../catsui.js';
import {menuCard} from '../menu.js';
import {openChangelog} from '../changelog.js';

/** Valores que el cálculo usa cuando la base no tiene el dato del país (clave en S.settings, etiqueta). */
/** Pasaportes del selector: los habituales y cualquiera que ya tengas puesto. Con datos de visado, primero. */
const natOptions = cur => {
  const has = natsWithData(), list = [...new Set([...has, ...Object.keys(NATIONALITIES), cur].filter(Boolean))];
  return list.map(n => [n, `${NATIONALITIES[n] || n}${has.includes(n) ? '' : ' (sin datos de visado)'}`]);
};
/** Monedas para «tu moneda»: las habituales con su nombre y las de los países de la base. */
const curOptions = () => [...new Set([...HOME_CURS, ...currencies()])].map(c => [c, `${c} · ${curName(c)}`]);
const DEFAULTS = [['defFuelEur', 'Combustible (€/l)'], ['defFood', 'Comida por persona y día (€)'], ['defCamp', 'Camping por noche (€)'], ['defHotel', 'Hotel, habitación doble por noche (€)'], ['defOther', 'Otros por persona y día (€)']];

export function view() {
  const st = S.settings;
  return html`<h1>Ajustes</h1>
  <h2>Apariencia ${hq('ajustes.apariencia')}</h2>
  <div class="seg" role="group" aria-label="Modo claro u oscuro">${THEMES.map(t => html`<button data-act="theme" data-v="${t.id}" aria-pressed="${t.id === getTheme()}">${t.label}</button>`)}</div>
  ${menuCard()}
  <h2>Cálculos ${hq('ajustes.calculos')}</h2>
  <div class="card row">
    ${field('fxMode', 'Tipo de cambio', st.fxMode, 'select', [['oficial', 'Oficial'], ['paralelo', 'Paralelo (Argelia, Libia)']], 'data-s="fxMode" data-ch="setting"')}
    ${field('nationality', 'Pasaporte (decide visados)', st.nationality, 'select', natOptions(st.nationality), 'data-s="nationality" data-ch="setting"')}
    ${field('homeCur', 'Tu moneda (entre paréntesis en las cifras)', homeCur(), 'select', curOptions(), 'data-ch="homeCur"')}
  </div>
  ${homeCur() === 'EUR' ? '' : rateSource(homeCur()) ? html`<p class="small muted">${rateSource(homeCur())}</p>` : html`<p class="warn">Sin tipo de cambio para ${homeCur()} todavía: las cifras salen sin paréntesis hasta que abras la app con conexión.</p>`}
  ${natsWithData().includes(st.nationality) ? '' : html`<p class="warn">No hay datos de visado para pasaporte ${NATIONALITIES[st.nationality] || st.nationality} (solo ${natsWithData().map(n => NATIONALITIES[n] || n).join(', ')}): los visados salen como pendientes en el Presupuesto. Corrígelos con tus datos en Países.</p>`}
  <p class="small muted">Si falta el dato de un país, se usan estos valores y la app lo avisa en el Presupuesto.</p>
  <div class="card row">${DEFAULTS.map(([k, l]) => field(k, l, st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}</div>
  ${catsSection(st)}
  <h2>Servicios en línea ${hq('ajustes.servicios')}</h2>
  <div class="card row">${field('orsKey', 'Clave gratuita de OpenRouteService (rutas en Mapa según tu vehículo)', st.orsKey, 'text', [], 'data-ch="orsKey" placeholder="pega aquí tu clave"')}
    ${field('mapsUrl', 'Dirección de los mapas propios (vacío: la de la app)', st.mapsUrl, 'url', [], `data-ch="mapsUrl" placeholder="${MAPS_URL}"`)}
    ${field('reliefUrl', 'Dirección del relieve sin conexión (vacío: la de la app)', st.reliefUrl, 'url', [], `data-ch="reliefUrl" placeholder="${RELIEF_URL}"`)}</div>
  <details class="card"><summary>Estado de las conexiones · ${netSummary()} ${hq('ajustes.conexiones')}</summary>${netTable()}
    <div class="btns"><button class="sm" data-act="probe">Probar conexiones ahora</button></div></details>
  ${profilesBox()}
  ${syncBox()}
  <h2>Copia de seguridad ${hq('ajustes.copia')}</h2>
  <div class="card row"><button class="pri" data-act="backupDownload">Descargar copia</button><button data-act="backupPhotos">Descargar copia con fotos</button><button data-act="backupCopy">Copiar al portapapeles</button>
    <label class="btn" for="imp">Restaurar copia</label><input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden>
    ${S.live.restoredAt ? html`<button data-act="backupUndo">${t('sync.undo', {date: fdate(S.live.restoredAt)})}</button>` : ''}</div>
  <p class="small muted">La copia no lleva la clave de OpenRouteService. Al restaurar, lo que había se guarda aparte y se puede recuperar con «Deshacer».</p>
  <h2>Datos en el móvil ${hq('ajustes.movil')}</h2>
  <div class="card"><p id="stInfo" class="small">Comprobando el almacenamiento…</p>${errorsBox()}</div>
  <h2 id="instalar">Instalar en el móvil ${hq('ajustes.instalar')}</h2>
  <div class="card">${isInstalled() ? html`<p>✅ Estás usando la app instalada.</p>`
    : isIOS() ? html`<p>En iPhone o iPad: abre esta página en <b>Safari</b>, toca <b>Compartir</b> (el cuadrado con la flecha; en iOS 26 está dentro de <b>⋯</b>), elige <b>Añadir a pantalla de inicio</b>, deja activado <b>Abrir como app web</b> y toca <b>Añadir</b>. Aparece como «Overland» entre tus apps y funciona sin conexión.</p>
      <p class="warn">Sin instalarla, Safari borra los datos de la app (viajes, gastos, mapas) si pasas 7 días sin abrirla. Instalada no los borra, pero haz copias de seguridad de vez en cuando: si borras la app del iPhone, sus datos se van con ella.</p>
      <p class="small muted">Desde iOS 16.4 también se puede desde Chrome o Edge con el mismo menú Compartir. El acceso directo «Apuntar hoy» (mantener pulsado el icono) solo existe en Android.</p>`
    : canInstall() ? html`<p>Chrome permite instalarla. Quedará en el cajón de aplicaciones como cualquier otra.</p><button class="pri" data-act="install">Instalar app</button>`
    : html`<p>Para instalarla en Android con Chrome: menú ⋮ → <b>Instalar aplicación</b> (o <b>Instalar y crear acceso directo</b>) → en el diálogo elige <b>Instalar</b>, no «Crear acceso directo». Tras unos segundos aparece en el cajón de aplicaciones.</p>
      <p class="small muted">Si no ves la opción, recarga la página una vez con conexión y espera unos segundos: la app tiene que quedar guardada para funcionar sin conexión antes de que Chrome la ofrezca. Si ya la instalaste, búscala en el cajón de aplicaciones como «Overland».</p>`}</div>
  <h2 id="acerca">Acerca de ${hq('ajustes.acerca')}</h2>
  <div class="card"><p>Xeito Overland <b>${VERSION}</b>${updateReady() ? html` · versión nueva <b>${pendingVersion() || 'lista'}</b> descargada, sin instalar` : ''}.</p>
    <div class="row">${updateReady() ? html`<button class="pri" data-act="appUpdate">Actualizar la app</button>` : ''}<button data-act="appCheck">Buscar actualizaciones</button><button data-act="appNews">Novedades</button></div>
    <p class="small muted">La app busca versiones nuevas sola al abrirla con conexión y pregunta antes de instalarlas. Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.</p>
    <div class="row">${feedbackBtn('💡 Sugerir o avisar de un fallo', 'idea', '', '')}</div></div>`;
}

/** Ajustes sueltos (data-s = clave en S.settings). También los usan Calendario, Combustible y Presupuesto. */
on('change', 'setting', el => {
  const k = el.dataset.s;
  if (el.type === 'number') return setNum(el, SETTINGS[k] || {}, v => { S.settings[k] = v; });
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
on('click', 'theme', el => { setTheme(el.dataset.v); render(); });
on('click', 'install', async () => { if (await promptInstall() === 'accepted') toast('Instalando… aparecerá en el cajón de aplicaciones'); });

on('click', 'appNews', () => openChangelog({upTo: VERSION}));

const CHECK_MSG = {current: `Ya tienes la última versión (${VERSION}).`, offline: 'Sin conexión: no se pueden buscar actualizaciones.', unavailable: 'Este navegador no permite actualizar la app desde aquí; recarga la página con conexión.'};
on('click', 'appCheck', async el => {
  el.disabled = true; el.textContent = 'Buscando…';
  const r = await checkUpdate();
  if (CHECK_MSG[r]) toast(CHECK_MSG[r]);
  render(); // con versión nueva aparece el aviso «¿Actualizar?» y el botón «Actualizar la app»
});
on('click', 'appUpdate', el => { el.disabled = true; el.textContent = 'Actualizando…'; applyUpdate(); });

/** Estado para la copia de seguridad: sin la clave de OpenRouteService, que es personal y no debe ir en un archivo. */
const backupState = extra => JSON.stringify({...S, settings: {...S.settings, orsKey: ''}, ...extra}, null, extra ? 0 : 1);
on('click', 'backupCopy', async () => {
  try { await navigator.clipboard.writeText(backupState()); toast('Copia de seguridad copiada al portapapeles.'); } catch { toast('No se pudo copiar; usa «Descargar copia».'); }
});
on('click', 'backupDownload', () => download(`xeito-overland-${today()}.json`, backupState(), 'application/json'));
on('click', 'backupPhotos', async () => {
  const photos = await photosOf(photoItems(S));
  download(`xeito-overland-fotos-${today()}.json`, backupState({photos}), 'application/json');
});

/** Motivo por el que un archivo no es una copia de la app, o '' si lo es. */
export function backupProblem(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'no es una copia de Xeito Overland';
  if (o.type === 'xeito-diario') return 'es un diario compartido: ábrelo con «Recibir un diario» en Diario';
  if (!Array.isArray(o.scenarios)) return 'no tiene escenarios';
  if (versionOf(o) > STATE_VERSION) return 'es de una versión más nueva de la app: actualízala primero (Acerca de › Buscar actualizaciones)';
  const notList = ['expenses', 'journals', 'days', 'vehicles', 'docs'].find(k => o[k] != null && !Array.isArray(o[k]));
  if (notList) return `«${notList}» no es una lista`;
  if (o.settings != null && (typeof o.settings !== 'object' || Array.isArray(o.settings))) return 'los ajustes no son válidos';
  return '';
}
on('change', 'backupRestore', async el => {
  const f = el.files[0]; if (!f) return;
  el.value = ''; // permite elegir otra vez el mismo archivo
  let o;
  try { o = JSON.parse(await f.text()); } catch { return toast('El archivo no es una copia válida: no se puede leer.'); }
  const why = backupProblem(o);
  if (why) return toast(`El archivo no es una copia válida: ${why}.`);
  const photos = o.photos || {};
  delete o.photos;
  await store.set(PREV, {date: today(), state: S}); // si esto falla, no se restaura: no se pierde nada
  for (const [id, p] of Object.entries(photos)) await putPhoto(id, p);
  useState(keepDevice(S, o)); // la copia no lleva la clave ORS ni los mapas de este móvil: se conservan los de aquí
  S.live.restoredAt = today();
  toast(`Copia restaurada${Object.keys(photos).length ? ` con ${Object.keys(photos).length} fotos` : ''}. Lo anterior se puede recuperar con «Deshacer».`);
  return commit();
});
on('click', 'backupUndo', async () => {
  const prev = await store.get(PREV);
  if (!prev?.state) { delete S.live.restoredAt; toast('No queda nada que recuperar.'); return commit(); }
  useState(prev.state);
  delete S.live.restoredAt;
  await commit();
  await store.del(PREV);
  toast('Recuperado lo que había antes de restaurar la copia.');
});

/* ---------- Perfiles ---------- */
let profForm = ''; // '' | 'new' | 'rename': formulario de nombre abierto
function profilesBox() {
  const R = profiles(), P = activeProfile();
  return html`<h2>${t('prof.title')} ${hq('ajustes.perfiles')}</h2>
  <div class="card">
    <div class="row">${field('prof', t('prof.active'), P.id, 'select', R.list.map(p => [p.id, profName(p)]), 'data-ch="profSel"')}</div>
    <div class="btns"><button class="pri sm" data-act="profForm" data-v="new">${t('prof.new')}</button><button class="sm" data-act="profForm" data-v="rename">${t('prof.rename')}</button><button class="sm" data-act="profDel">${t('prof.del')}</button></div>
    ${profForm ? html`<form class="btns" data-sub="profSave"><input id="prof_name" aria-label="${t('prof.name')}" placeholder="${t('prof.nameEg')}" value="${profForm === 'rename' ? P.name : ''}" required><button class="pri sm">${profForm === 'new' ? t('prof.create') : t('prof.save')}</button></form>` : ''}
    <p class="small muted">${t('prof.note')}</p>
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
    <p class="small muted">${t('sync.note')}</p>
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
  if (!list.length) return html`<p class="small muted">Sin errores apuntados.</p>`;
  const when = t => fdate(t, 'when');
  return html`<details><summary>Errores apuntados (${list.length})</summary>
    <ul class="dense small">${list.map(e => html`<li><b>${when(e.t)}</b> · ${e.where} · ${e.msg}</li>`)}</ul>
    <div class="btns">${feedbackBtn('🐞 Avisar del fallo', 'fallo')}<button class="sm" data-act="errCopy">Copiar</button><button class="sm" data-act="errClear">Borrar</button></div></details>`;
}
on('click', 'errCopy', async () => {
  try { await navigator.clipboard.writeText(JSON.stringify({version: VERSION, ua: navigator.userAgent, errores: errorLog()}, null, 1)); toast('Errores copiados: pégalos donde quieras.'); } catch { toast('No se pudo copiar.'); }
});
on('click', 'errClear', () => { clearErrors(); render(); });

/** Rellena el estado del almacenamiento (asíncrono, tras pintar). */
export async function after() {
  const [kept, sp] = await Promise.all([store.persist(), store.space()]), el = document.getElementById('stInfo');
  if (!el) return;
  const mb = b => fmt(b / 1e6, b < 1e8 ? 1 : 0) + ' MB';
  el.textContent = (kept ? '🔒 Datos protegidos: el móvil no los borrará aunque le falte espacio.' : '⚠ El móvil podría borrar los datos de la app si se queda sin espacio. Instálala y descarga copias a menudo.')
    + (sp ? ` Ocupado: ${mb(sp.usage)} · libre para la app: ${mb(sp.free)}.` : '');
}

/** Resumen para la cabecera plegada: cuántos servicios funcionan y cuántos fallan. */
function netSummary() {
  const st = Object.keys(SERVICES).map(k => S.live.net?.[k]).filter(Boolean), bad = st.filter(o => !o.ok).length;
  return st.length ? `🟢 ${st.length - bad}${bad ? ` · 🔴 ${bad}` : ''} de ${Object.keys(SERVICES).length}` : 'sin probar';
}

/** Último acierto y último fallo de cada servicio en línea, para saber qué funciona en este móvil. */
function netTable() {
  const N = S.live.net || {}, when = t => t ? fdate(t, 'when') : '—';
  return html`<div class="scroll"><table class="stack"><thead><tr><th>Servicio</th><th>Estado</th><th>Último bien</th><th>Último fallo</th><th>Motivo</th></tr></thead><tbody>
  ${Object.entries(SERVICES).map(([k, name]) => { const o = N[k];
    return html`<tr><td>${name}</td><td>${!o ? '⚪ sin probar' : o.ok ? '🟢 funciona' : '🔴 falla'}</td><td>${when(o?.okAt)}</td><td>${when(o?.failAt)}</td><td class="wide small">${o && !o.ok ? o.err : ''}</td></tr>`; })}
  </tbody></table></div>`;
}

on('click', 'probe', async el => {
  if (!navigator.onLine) return toast('Sin conexión: conéctate y vuelve a probar.');
  el.textContent = 'Probando…'; el.disabled = true;
  const n = await probeAll();
  toast(`${n} de ${Object.keys(SERVICES).length} servicios responden.`);
  render();
});
