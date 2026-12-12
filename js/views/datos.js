// Datos y fiabilidad: estado de la base, actualización, copias de seguridad, pendientes, histórico.
import {html} from '../html.js';
import {S, DB, datum, cname, setState, applyUserEdits} from '../model.js';
import {updateAll, probeAll} from '../online.js';
import {SERVICES} from '../netlog.js';
import {kpi, badge} from '../components.js';
import {on, commit, render} from '../events.js';
import {fmt, today, toast, download} from '../util.js';
import {VERSION, isInstalled, canInstall, promptInstall, checkUpdate, updateReady, pendingVersion, applyUpdate} from '../install.js';
import {photosOf, putPhoto} from '../photos.js';
import {THEMES, getTheme, setTheme} from '../theme.js';

/** Días tras los que un dato se considera desactualizado, por categoría. */
const MAX_AGE = {economia: 7, combustible: 30};
const DEFAULT_MAX_AGE = 180;
const ageDays = d => (Date.now() - new Date(d)) / 864e5;

export function view() {
  const all = DB.data.map(x => datum(x.id)), count = {};
  all.forEach(d => { count[d.status] = (count[d.status] || 0) + 1; });
  const old = DB.data.filter(x => x.consulted && ageDays(x.consulted) > (MAX_AGE[x.category] ?? DEFAULT_MAX_AGE));
  const pending = DB.data.filter(x => datum(x.id).status === 'pendiente');
  const history = [
    ...S.dbHistory.slice(-60).map(h => ({date: h.date, what: h.id, from: h.from, to: h.to})),
    ...S.live.fxHistory.slice(-60).map(h => ({date: h.date, what: 'Cambio ' + h.cur, from: fmt(h.from, 4), to: fmt(h.to, 4)}))
  ].sort((a, b) => b.date.localeCompare(a.date));
  return html`<h1>Datos y fiabilidad</h1>
  <div class="kpis">${['confirmado', 'estimado', 'contradictorio', 'pendiente', 'usuario'].map(s => kpi(count[s] || 0, badge(s)))}${kpi(old.length, 'desactualizados')}</div>
  <div class="card">
    <p>Base de datos <b>${DB.meta.version}</b> (${DB.meta.region}). Última actualización con conexión: <b>${S.live.lastUpdate ? new Date(S.live.lastUpdate).toLocaleString('es-ES') : 'nunca'}</b>.</p>
    <div class="row"><button class="pri" data-act="updateNow">Actualizar ahora</button><button data-act="backupCopy">Copiar copia de seguridad</button><button data-act="backupDownload">Descargar copia</button><button data-act="backupPhotos">Descargar copia con fotos</button>
      <label class="btn" for="imp">Restaurar copia</label><input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden></div>
    <p class="small muted">Con conexión se actualizan solos la base de datos (si hay versión nueva), los tipos de cambio y los km reales de la ruta activa. Gasóleo, visados, aduanas y ferris se revisan en el proyecto y llegan con la nueva versión de la base.</p>
  </div>
  <h2>Apariencia</h2>
  <div class="seg" role="group" aria-label="Modo claro u oscuro">${THEMES.map(t => html`<button data-act="theme" data-v="${t.id}" aria-pressed="${t.id === getTheme()}">${t.label}</button>`)}</div>
  <h2>Conexiones</h2>
  ${netTable()}
  <div class="btns"><button class="sm" data-act="probe">Probar conexiones ahora</button></div>
  <h2>Instalar en el móvil</h2>
  <div class="card">${isInstalled() ? html`<p>✅ Estás usando la app instalada.</p>`
    : canInstall() ? html`<p>Chrome permite instalarla. Quedará en el cajón de aplicaciones como cualquier otra.</p><button class="pri" data-act="install">Instalar app</button>`
    : html`<p>Para instalarla en Android con Chrome: menú ⋮ → <b>Instalar aplicación</b> (o <b>Instalar y crear acceso directo</b>) → en el diálogo elige <b>Instalar</b>, no «Crear acceso directo». Tras unos segundos aparece en el cajón de aplicaciones.</p>
      <p class="small muted">Si no ves la opción, recarga la página una vez con conexión y espera unos segundos: la app tiene que quedar guardada para funcionar sin conexión antes de que Chrome la ofrezca. Si ya la instalaste, búscala en el cajón de aplicaciones como «Overland».</p>`}</div>
  <h2>Tipos de fuente</h2>
  <p class="small">A oficial · B organismo internacional · C empresa u operador · D asociación profesional · E experiencia verificable de viajeros · F estimación estadística · U dato tuyo</p>
  <h2>Pendientes de investigar</h2>${pending.length ? html`<ul>${pending.map(x => html`<li>${cname(x.country)}: ${x.label}</li>`)}</ul>` : html`<p class="muted">Ninguno.</p>`}
  <h2>Desactualizados</h2>${old.length ? html`<ul>${old.map(x => html`<li>${cname(x.country)}: ${x.label} (${x.consulted})</li>`)}</ul>` : html`<p class="muted">Ninguno.</p>`}
  <h2>Histórico de cambios</h2>
  ${history.length ? html`<div class="scroll"><table><thead><tr><th>Fecha</th><th>Dato</th><th class="n">Antes</th><th class="n">Ahora</th></tr></thead><tbody>${history.map(h => html`<tr><td>${h.date}</td><td>${h.what}</td><td class="n">${h.from}</td><td class="n">${h.to}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Todavía sin cambios.</p>`}
  <h2>Notas generales</h2><ul>${DB.meta.notes.map(n => html`<li>${n}</li>`)}</ul>
  <p class="small muted">Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.</p>
  <h2 id="acerca">Acerca de</h2>
  <div class="card"><p>Xeito Overland <b>${VERSION}</b>${updateReady() ? html` · versión nueva <b>${pendingVersion() || 'lista'}</b> descargada, sin instalar` : ''}.</p>
    <div class="row">${updateReady() ? html`<button class="pri" data-act="appUpdate">Actualizar la app</button>` : ''}<button data-act="appCheck">Buscar actualizaciones</button></div>
    <p class="small muted">La app busca versiones nuevas sola al abrirla con conexión y pregunta antes de instalarlas.</p></div>`;
}

on('click', 'theme', el => { setTheme(el.dataset.v); render(); });
on('click', 'updateNow', () => updateAll(true, render));
on('click', 'backupCopy', async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Copia de seguridad copiada al portapapeles.'); } catch { toast('No se pudo copiar; usa «Descargar copia».'); }
});
on('click', 'backupDownload', () => download(`xeito-overland-${today()}.json`, JSON.stringify(S, null, 1), 'application/json'));
on('click', 'backupPhotos', async () => {
  const photos = await photosOf([...S.expenses, ...(S.docs || []).map(d => ({...d, id: 'doc_' + d.id}))]);
  download(`xeito-overland-fotos-${today()}.json`, JSON.stringify({...S, photos}), 'application/json');
});
on('change', 'backupRestore', async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!Array.isArray(o.scenarios)) throw new Error('sin escenarios');
    const photos = o.photos || {};
    delete o.photos;
    for (const [id, p] of Object.entries(photos)) await putPhoto(id, p);
    setState(o); applyUserEdits(); toast(`Copia restaurada${Object.keys(photos).length ? ` con ${Object.keys(photos).length} fotos` : ''}.`);
    return commit();
  } catch { toast('El archivo no es una copia válida.'); }
});

const CHECK_MSG = {current: `Ya tienes la última versión (${VERSION}).`, offline: 'Sin conexión: no se pueden buscar actualizaciones.', unavailable: 'Este navegador no permite actualizar la app desde aquí; recarga la página con conexión.'};
on('click', 'appCheck', async el => {
  el.disabled = true; el.textContent = 'Buscando…';
  const r = await checkUpdate();
  if (CHECK_MSG[r]) toast(CHECK_MSG[r]);
  render(); // con versión nueva aparece el aviso «¿Actualizar?» y el botón «Actualizar la app»
});
on('click', 'appUpdate', el => { el.disabled = true; el.textContent = 'Actualizando…'; applyUpdate(); });
on('click', 'install', async () => { if (await promptInstall() === 'accepted') toast('Instalando… aparecerá en el cajón de aplicaciones'); });

/** Último acierto y último fallo de cada servicio en línea, para saber qué funciona en este móvil. */
function netTable() {
  const N = S.live.net || {}, when = t => t ? new Date(t).toLocaleString('es-ES', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—';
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
