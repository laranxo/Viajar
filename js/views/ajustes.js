// Ajustes: lo que configura la app y no es un dato de viaje. Apariencia, valores por defecto,
// servicios en línea, copias de seguridad, instalación y versión.
import {html} from '../html.js';
import {S, save, setState, applyUserEdits} from '../model.js';
import {probeAll} from '../online.js';
import {SERVICES} from '../netlog.js';
import {field} from '../components.js';
import {on, commit, render} from '../events.js';
import {today, toast, download} from '../util.js';
import {isInstalled, canInstall, promptInstall} from '../install.js';
import {photosOf, putPhoto} from '../photos.js';
import {THEMES, getTheme, setTheme} from '../theme.js';

export const VERSION = '2.23.0';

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
  ${netTable()}
  <div class="btns"><button class="sm" data-act="probe">Probar conexiones ahora</button></div>
  <h2>Copia de seguridad</h2>
  <div class="card row"><button class="pri" data-act="backupDownload">Descargar copia</button><button data-act="backupPhotos">Descargar copia con fotos</button><button data-act="backupCopy">Copiar al portapapeles</button>
    <label class="btn" for="imp">Restaurar copia</label><input type="file" id="imp" data-ch="backupRestore" accept=".json,application/json" hidden></div>
  <h2>Instalar en el móvil</h2>
  <div class="card">${isInstalled() ? html`<p>✅ Estás usando la app instalada.</p>`
    : canInstall() ? html`<p>Chrome permite instalarla. Quedará en el cajón de aplicaciones como cualquier otra.</p><button class="pri" data-act="install">Instalar app</button>`
    : html`<p>Para instalarla en Android con Chrome: menú ⋮ → <b>Instalar aplicación</b> (o <b>Instalar y crear acceso directo</b>) → en el diálogo elige <b>Instalar</b>, no «Crear acceso directo». Tras unos segundos aparece en el cajón de aplicaciones.</p>
      <p class="small muted">Si no ves la opción, recarga la página una vez con conexión y espera unos segundos: la app tiene que quedar guardada para funcionar sin conexión antes de que Chrome la ofrezca. Si ya la instalaste, búscala en el cajón de aplicaciones como «Overland».</p>`}</div>
  <h2>Acerca de</h2>
  <p class="small muted">Xeito Overland ${VERSION}. Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.</p>`;
}

/** Ajustes sueltos (data-s = clave en S.settings). También los usan Calendario, Combustible y Presupuesto. */
on('change', 'setting', el => { S.settings[el.dataset.s] = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value; return commit(); });
on('change', 'orsKey', el => { S.settings.orsKey = el.value.trim(); return save(); });
on('click', 'theme', el => { setTheme(el.dataset.v); render(); });
on('click', 'install', async () => { if (await promptInstall() === 'accepted') toast('Instalando… aparecerá en el cajón de aplicaciones'); });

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
