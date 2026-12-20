// Primer uso en 3 pasos (n.º 4 de «más intuitiva», Manu 2026-12-20), en el Panel y de uno en uno: 1 aviso corto (datos
// orientativos y nada se descarga solo), 2 con qué viajas (tipo y medidas, o el de ejemplo) y 3 por dónde (una ruta base
// o vacía). Al final, «¿Quieres un tutorial?». El aviso entero sigue en Ajustes › Acerca de y el de privacidad en Ajustes.
import {html, tmd} from './html.js';
import {t} from './i18n.js';
import {S, DB, scn, save, defaultVehicle, newScenario} from './model.js';
import {VTYPES, typePreset} from './vehicles.js';
import {genericMaint} from './maint.js';
import {VEHICLE} from './valid.js';
import {field, options} from './components.js';
import {on, commit, setNum} from './events.js';
import {goTo} from './nav.js';
import {tourActive, startTour} from './tour.js';
import {uid} from './util.js';
import {rememberLegs} from './route.js';
import {canAdd} from './apoyo.js';

/**
 * ¿Recién instalada? Solo el vehículo de ejemplo y nada apuntado. Los pasos 2 y 3 cambian el vehículo y la ruta en uso:
 * a quien ya tiene los suyos (usaba la app antes de estos pasos) solo se le ofrece el aviso y el tutorial.
 */
const isNew = () => S.vehicles.every(v => v.example) && !S.expenses.length && !S.days.length;
/** Pasos: 1 aviso, 2 vehículo, 3 ruta, 4 tutorial. */
const step = () => S.settings.onboard || (!S.settings.noticeOk ? 1 : isNew() ? 2 : 4);
const next = () => { S.settings.onboard = step() + 1; return commit(); };
/** El paso en que va el primer uso, o 0 si ya terminó (el Panel no repite el aviso de privacidad del paso 1). */
export const onboardStep = () => S.settings.welcomed ? 0 : step();
/** Medidas que se piden en el paso 2: las que deciden por dónde se pasa (puentes, túneles, límites de peso). */
const SIZES = ['length', 'height', 'mma'];

/** Tarjeta del paso en que vas, solo en el Panel y hasta terminar (welcomed); '' si no toca. */
export function onboard(name) {
  if (S.settings.welcomed || name !== 'panel' || tourActive()) return '';
  const n = step(), dots = html`<p class="ob-dots" aria-label="${t('ob.step', {n: Math.min(n, 3)})}">${[1, 2, 3].map(i => html`<span class="${i <= n ? 'on' : ''}"></span>`)}</p>`;
  const card = (title, body) => html`<div class="card welcome ob">${n <= 3 ? dots : ''}<h3>${title}</h3>${body}</div>`;
  if (n === 1) return card(t('app.welcome.title'), html`${tmd('ob.1')}
    <div class="row"><button class="pri" data-act="obNotice">${t('ob.1.ok')}</button><button data-act="obFull">${t('ob.1.full')}</button></div>`);
  if (n === 2) {
    const V = S.vehicle, mine = V.id === S.settings.obVeh;
    return card(t('ob.2.t'), html`<div class="chips">${Object.entries(VTYPES).map(([k, x]) => html`<button class="chip" data-act="obVeh" data-k="${k}"
      aria-pressed="${String(mine && V.type === k)}">${x.icon} ${x.label}</button>`)}</div>
      ${mine ? html`<p class="small muted">${t('ob.2.sizes')}</p><div class="row">${SIZES.map(k => field(k, t(`veh.f.${k}`), V[k], 'number', [], 'data-ch="obSize"'))}</div>` : ''}
      <div class="row">${mine ? html`<button class="pri" data-act="obNext">${t('ob.next')}</button>` : ''}<button data-act="obNext">${mine ? t('ob.2.later') : t('ob.2.example')}</button></div>`);
  }
  if (n === 3) return card(t('ob.3.t'), html`<p class="small muted">${t('ob.3.text')}</p>
    <label for="ob_route">${t('ob.3.pick')}</label><select id="ob_route" data-ch="obRoute">${options(DB.routes.map(r => [r.id, r.name]), scn().base)}</select>
    <div class="row"><button class="pri" data-act="obNext">${t('ob.next')}</button><button data-act="obEmpty">${t('ob.3.empty')}</button></div>`);
  return card(t('ob.4.t'), html`<p>${t('ob.4.text')}</p>
    <div class="row"><button class="pri" data-act="welcomeTour">${t('app.welcome.tour')}</button><button data-act="welcomeClose">${t('app.welcome.later')}</button></div>`);
}

on('click', 'obNotice', () => { Object.assign(S.settings, {noticeOk: true, privacyNoted: true, onboard: isNew() ? 2 : 4}); return commit(); });
on('click', 'obFull', () => goTo('ajustes', 'aviso'));
on('click', 'obNext', next);

/** Vehículo del tipo tocado, con sus valores típicos (como «Añadir vehículo»); si ya tocaste uno tuyo aquí, cambia su tipo. */
on('click', 'obVeh', el => {
  const k = el.dataset.k, vt = VTYPES[k];
  if (!vt) return;
  S.settings.siteCats = [...vt.sites]; // perfil de viajero: lo que se busca en la ruta
  const v = {...defaultVehicle(), make: '', year: null, engine: '', power: null, tyres: '', weight: null, scale: null, maint: genericMaint(k), ...typePreset(k), name: vt.label};
  // el de ejemplo se queda para comparar; si cambias de tipo, se cambia el que creaste aquí, nunca otro tuyo
  if (S.vehicle.id === S.settings.obVeh) Object.assign(S.vehicle, v, {id: S.vehicle.id});
  else { v.id = S.settings.obVeh = uid(); S.vehicles.push(v); S.vehicleId = v.id; }
  return commit();
});
on('change', 'obSize', el => setNum(el, VEHICLE[el.dataset.k] || {}, v => { S.vehicle[el.dataset.k] = v; }));

/**
 * Ruta base: pasa a su escenario de ejemplo si ya está (recién instalada hay uno por ruta base); si no, la pone en el
 * escenario en uso, como el selector de Ruta (con Deshacer). «Siguiente» pasa al último paso.
 */
on('change', 'obRoute', el => {
  const r = DB.routes.find(x => x.id === el.value);
  if (!r) return;
  const had = S.scenarios.find(x => x.base === r.id);
  if (had) { S.active = had.id; return commit(); }
  const {legs, days, base, fit} = newScenario(r);
  rememberLegs(scn());
  Object.assign(scn(), {legs, origin: null, days, name: r.name, base, fit});
  return commit(); // commit reparte los días de la ruta en noches por parada (js/fitdays.js)
});
/** Ruta vacía: un escenario nuevo sin paradas (los de ejemplo se quedan); se empieza en Ruta añadiendo paradas. */
on('click', 'obEmpty', () => {
  if (canAdd('escenarios', S.scenarios.length)) { const sc = newScenario(null); S.scenarios.push(sc); S.active = sc.id; }
  else { const sc = scn(); rememberLegs(sc); Object.assign(sc, {legs: [], origin: null, days: {}, name: t('scn.untitled')}); delete sc.base; } // sin sitio: la en uso, con Deshacer
  return next();
});
on('click', 'welcomeTour', () => { S.settings.welcomed = true; save(); startTour('inicio'); });
on('click', 'welcomeClose', () => { S.settings.welcomed = true; return commit(); });

