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

/** Pasos: 1 aviso, 2 vehículo, 3 ruta, 4 tutorial. Quien ya vio el aviso (versiones de antes) empieza en el vehículo. */
const step = () => S.settings.onboard || (S.settings.noticeOk ? 2 : 1);
const next = () => { S.settings.onboard = step() + 1; return commit(); };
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
    const V = S.vehicle, mine = !V.example;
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

on('click', 'obNotice', () => { Object.assign(S.settings, {noticeOk: true, privacyNoted: true, onboard: 2}); return commit(); });
on('click', 'obFull', () => goTo('ajustes', 'aviso'));
on('click', 'obNext', next);

/** Vehículo del tipo tocado, con sus valores típicos (como «Añadir vehículo»); si ya tocaste uno tuyo aquí, cambia su tipo. */
on('click', 'obVeh', el => {
  const k = el.dataset.k, vt = VTYPES[k];
  if (!vt) return;
  S.settings.siteCats = [...vt.sites]; // perfil de viajero: lo que se busca en la ruta
  const v = {...defaultVehicle(), make: '', year: null, engine: '', power: null, tyres: '', weight: null, scale: null, maint: genericMaint(k), ...typePreset(k), name: vt.label};
  if (S.vehicle.example) { v.id = uid(); S.vehicles.push(v); S.vehicleId = v.id; } // el de ejemplo se queda para comparar
  else Object.assign(S.vehicle, v, {id: S.vehicle.id});
  return commit();
});
on('change', 'obSize', el => setNum(el, VEHICLE[el.dataset.k] || {}, v => { S.vehicle[el.dataset.k] = v; }));

/** Ruta base para el escenario en uso (como el selector de Ruta); «Siguiente» pasa al último paso. */
on('change', 'obRoute', el => {
  const r = DB.routes.find(x => x.id === el.value);
  if (!r) return;
  const {legs, days, base, fit} = newScenario(r);
  Object.assign(scn(), {legs, origin: null, days, name: r.name, base, fit});
  return commit(); // commit reparte los días de la ruta en noches por parada (js/fitdays.js)
});
/** Ruta vacía: se empieza en Ruta añadiendo paradas. */
on('click', 'obEmpty', () => {
  const sc = scn();
  Object.assign(sc, {legs: [], origin: null, days: {}, name: t('scn.untitled')});
  delete sc.base; delete sc.fit;
  return next();
});
on('click', 'welcomeTour', () => { S.settings.welcomed = true; save(); startTour('inicio'); });
on('click', 'welcomeClose', () => { S.settings.welcomed = true; return commit(); });

