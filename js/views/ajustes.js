// Ajustes: lo que configura la app y no es un dato de viaje. Apariencia, valores por defecto,
// servicios en línea, copias de seguridad, instalación y versión.
import {html} from '../html.js';
import {S, save, setState, applyUserEdits} from '../model.js';
import {probeAll} from '../online.js';
import {SERVICES} from '../netlog.js';
import {field} from '../components.js';
import {on, commit, render} from '../events.js';
import {today, toast, download} from '../util.js';
import {VERSION, isInstalled, isIOS, canInstall, promptInstall, checkUpdate, updateReady, pendingVersion, applyUpdate} from '../install.js';
import {photosOf, putPhoto} from '../photos.js';
import {THEMES, getTheme, setTheme} from '../theme.js';

/** Valores que el cálculo usa cuando la base no tiene el dato del país (clave en S.settings, etiqueta). */
const DEFAULTS = [['defFuelEur', 'Gasóleo (€/l)'], ['defFood', 'Comida por persona y día (€)'], ['defCamp', 'Pernocta por noche (€)'], ['defOther', 'Otros por persona y día (€)']];

export function view() {
  const st = S.settings;
  return html`<h1>Ajustes</h1>
  <h2>Apariencia</h2>
  <div class="seg" role="group" aria-label="Modo claro u oscuro">${THEMES.map(t => html`<button data-act="theme" data-v="${t.id}" aria-pressed="${t.id === getTheme()}">${t.label}</button>`)}</div>
  <h2>Cálculos</h2>
  <div class="card row">
    ${field('fxMode', 'Tipo de cambio', st.fxMode, 'select', [['oficial', 'Oficial'], ['paralelo', 'Paralelo (Argelia, Libia)']], 'data-s="fxMode" data-ch="setting"')}
  </div>
  <p class="small muted">Si falta el dato de un país, se usan estos valores y la app lo avisa en el Presupuesto.</p>
  <div class="card row">${DEFAULTS.map(([k, l]) => field(k, l, st[k], 'number', [], `data-s="${k}" data-ch="setting"`))}</div>
  <h2>Servicios en línea</h2>
  <div class="card row">${field('orsKey', 'Clave gratuita de OpenRouteService (ruta de camión en Mapa)', st.orsKey, 'text', [], 'data-ch="orsKey" placeholder="pega aquí tu clave"')}</div>
  <details class="card"><summary>Estado de las conexiones · ${netSummary()}</summary>${netTable()}
    <div class="btns"><button class="sm" data-act="probe">Probar conexiones ahora</button></div></details>
  <h2>Copia de seguridad</h2>
  <div class="card row"><button class="pri" data-act="backupDownload">Descargar copia</button><button data-act="backupPhotos">Descargar copia con fotos</button><button data-act="backupCopy">Copiar al portapapeles</button>
    <label class="btn" for="imp">Restaurar copia</label><input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden></div>
  <h2 id="instalar">Instalar en el móvil</h2>
  <div class="card">${isInstalled() ? html`<p>✅ Estás usando la app instalada.</p>`
    : isIOS() ? html`<p>En iPhone o iPad: abre esta página en <b>Safari</b>, toca <b>Compartir</b> (el cuadrado con la flecha; en iOS 26 está dentro de <b>⋯</b>), elige <b>Añadir a pantalla de inicio</b>, deja activado <b>Abrir como app web</b> y toca <b>Añadir</b>. Aparece como «Overland» entre tus apps y funciona sin conexión.</p>
      <p class="warn">Sin instalarla, Safari borra los datos de la app (viajes, gastos, mapas) si pasas 7 días sin abrirla. Instalada no los borra, pero haz copias de seguridad de vez en cuando: si borras la app del iPhone, sus datos se van con ella.</p>
      <p class="small muted">Desde iOS 16.4 también se puede desde Chrome o Edge con el mismo menú Compartir. El acceso directo «Apuntar hoy» (mantener pulsado el icono) solo existe en Android.</p>`
    : canInstall() ? html`<p>Chrome permite instalarla. Quedará en el cajón de aplicaciones como cualquier otra.</p><button class="pri" data-act="install">Instalar app</button>`
    : html`<p>Para instalarla en Android con Chrome: menú ⋮ → <b>Instalar aplicación</b> (o <b>Instalar y crear acceso directo</b>) → en el diálogo elige <b>Instalar</b>, no «Crear acceso directo». Tras unos segundos aparece en el cajón de aplicaciones.</p>
      <p class="small muted">Si no ves la opción, recarga la página una vez con conexión y espera unos segundos: la app tiene que quedar guardada para funcionar sin conexión antes de que Chrome la ofrezca. Si ya la instalaste, búscala en el cajón de aplicaciones como «Overland».</p>`}</div>
  <h2 id="acerca">Acerca de</h2>
  <div class="card"><p>Xeito Overland <b>${VERSION}</b>${updateReady() ? html` · versión nueva <b>${pendingVersion() || 'lista'}</b> descargada, sin instalar` : ''}.</p>
    <div class="row">${updateReady() ? html`<button class="pri" data-act="appUpdate">Actualizar la app</button>` : ''}<button data-act="appCheck">Buscar actualizaciones</button></div>
    <p class="small muted">La app busca versiones nuevas sola al abrirla con conexión y pregunta antes de instalarlas. Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.</p></div>`;
}

/** Ajustes sueltos (data-s = clave en S.settings). También los usan Calendario, Combustible y Presupuesto. */
on('change', 'setting', el => { S.settings[el.dataset.s] = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value; return commit(); });
on('change', 'orsKey', el => { S.settings.orsKey = el.value.trim(); return save(); });
on('click', 'theme', el => { setTheme(el.dataset.v); render(); });
on('click', 'install', async () => { if (await promptInstall() === 'accepted') toast('Instalando… aparecerá en el cajón de aplicaciones'); });

const CHECK_MSG = {current: `Ya tienes la última versión (${VERSION}).`, offline: 'Sin conexión: no se pueden buscar actualizaciones.', unavailable: 'Este navegador no permite actualizar la app desde aquí; recarga la página con conexión.'};
on('click', 'appCheck', async el => {
  el.disabled = true; el.textContent = 'Buscando…';
  const r = await checkUpdate();
  if (CHECK_MSG[r]) toast(CHECK_MSG[r]);
  render(); // con versión nueva aparece el aviso «¿Actualizar?» y el botón «Actualizar la app»
});
on('click', 'appUpdate', el => { el.disabled = true; el.textContent = 'Actualizando…'; applyUpdate(); });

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

/** Resumen para la cabecera plegada: cuántos servicios funcionan y cuántos fallan. */
function netSummary() {
  const st = Object.keys(SERVICES).map(k => S.live.net?.[k]).filter(Boolean), bad = st.filter(o => !o.ok).length;
  return st.length ? `🟢 ${st.length - bad}${bad ? ` · 🔴 ${bad}` : ''} de ${Object.keys(SERVICES).length}` : 'sin probar';
}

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
