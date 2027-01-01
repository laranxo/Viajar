// Vehículo: todos los datos editables y factores de consumo por terreno.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans} from '../helpitems.js';
import {S} from '../model.js';
import {TERRAINS, typedVehicle} from '../defaults.js';
import {field, options, isNum, moreMenu, withMenu, dangerItem} from '../components.js';
import {on, commit, render, setNum} from '../events.js';
import {allowAdd} from '../apoyoui.js';
import {VEHICLE, FACTOR} from '../valid.js';
import {fmt, fmtDec, sum, uid, toast, toNum, inputNum, list} from '../util.js';
import {SITE_CATS} from '../sites.js';
import {askForum} from '../forum.js';
import {convoyOthers} from '../convoy.js';
import {VTYPES, FUELS, typePreset, setType, vtype, hasEngine, isFoot, routeProfile, tollClass, ferryClass, FERRY_CLASSES} from '../vehicles.js';

const typeOpts = () => Object.entries(VTYPES).map(([k, x]) => [k, `${x.icon} ${x.label}`]);
const byType = () => t('veh.byType');
/** Selector de tipo abierto tras pulsar «＋ Añadir mi vehículo». */
let picking = false;
/**
 * Datos del vehículo en bloques plegables, cada uno con su título (veh.g.*) y su «?», abiertos de serie:
 * [id del «?», campos: [campo (nombre en veh.f.*), tipo]].
 */
const GROUPS = [
  ['vehiculo.ident', [['name', 'long'], ['make', 'long'], ['year'], ['engine', 'long'], ['power']]],
  ['vehiculo.medidas', [['length'], ['width'], ['height'], ['ford'], ['weight'], ['scale'], ['mma'], ['axles'], ['tyres', 'text']]],
  ['vehiculo.consumo', [['cons'], ['reserve'], ['speed'], ['occupants'], ['load']]],
  ['vehiculo.agua', [['water'], ['waterPP'], ['foodDays']]]
];
/** Campos que no tienen sentido sin motor (bici y a pie): motor, potencia, ejes, vadeo, consumo, reserva y carga. */
const ENGINE_ONLY = new Set(['engine', 'power', 'axles', 'ford', 'cons', 'reserve', 'load']);
/** Y a pie tampoco las medidas, el peso en báscula ni los neumáticos. */
const FOOT_HIDE = new Set([...ENGINE_ONLY, 'length', 'width', 'height', 'weight', 'scale', 'tyres']);
/** Nombre de un campo: sin motor, el peso es el total con el equipaje y el agua, la que se lleva encima. */
const fieldName = (k, V, engine) => k === 'mma' && V.type === 'caravana' ? t('veh.f.mmaTrain') : !engine && (k === 'mma' || k === 'water') ? t(`veh.f.${k}.body`) : t(`veh.f.${k}`);
/**
 * Un bloque de datos del vehículo (GROUPS) con su título: en Medidas, la caravana, la clase de peaje y la de ferri (salen
 * de las medidas); en Consumo, los depósitos (sin motor, «Velocidad y ocupantes» y lo que no paga).
 */
function group([hid, fields], V, engine) {
  const id = hid.split('.')[1], ch = 'data-ch="vehicle"', hide = isFoot(V) ? FOOT_HIDE : engine ? new Set() : ENGINE_ONLY;
  const toll = () => html`<div><label for="vehToll">${t('veh.toll', {n: tollClass(V)})}</label><select id="vehToll" data-ch="vehToll">${options([['', byType()], ...[1, 2, 3].map(n => [String(n), t('veh.toll.cls', {n})])], V.tollClass ? String(V.tollClass) : '')}</select></div>`;
  const extra = id === 'medidas' ? html`${V.type === 'caravana' ? field('trailer', t('veh.f.trailer'), V.trailer, 'number', [], ch) : ''}${engine ? toll() : ''}`
    : id === 'consumo' && engine ? field('tanks', t('veh.f.tanks'), V.tanks.map(inputNum).join(' + '), 'text', [], 'data-ch="tanks"') : '';
  const note = id === 'medidas' ? t('veh.ferry', {cls: FERRY_CLASSES[ferryClass(V)].label}) : id === 'consumo' && !engine ? t('veh.bike') : '';
  return html`<h2>${t(`veh.g.${id}${id === 'consumo' && !engine ? '.bike' : ''}`)} ${hq(hid)}${ans(groupAns(id, V, engine))}</h2>
  <div class="card row">${fields.filter(([k]) => !hide.has(k)).map(([k, type = 'number']) => field(k, fieldName(k, V, engine), V[k], type, [], ch))}${extra}</div>
  ${note ? html`<p class="small muted">${note}</p>` : ''}`;
}

/** Lo principal de cada bloque, para leerlo plegado: modelo, medidas, consumo y agua (lo que falte no sale). */
function groupAns(id, V, engine) {
  if (id === 'ident') return V.make;
  if (id === 'medidas') return isFoot(V) || !(V.length && V.width && V.height) ? '' : `${[V.length, V.width, V.height].map(x => fmtDec(+x)).join(' × ')} m`;
  if (id === 'consumo') return engine && V.cons ? `${fmt(V.cons, 1)} l/100` : '';
  return V.water ? `${fmt(V.water)} l` : '';
}

/** Pinta Vehículo: vehículo activo, tipo, datos (en bloques), factores de consumo y convoy. */
export function view() {
  const V = S.vehicle, engine = hasEngine(V);
  const TYPE_OPTS = typeOpts();
  return html`<h1>${t('nav.tab.vehiculo')}</h1>
  ${V.example ? html`<div class="warn info">${t('veh.example')} <button class="sm" data-act="vehMine">${t('veh.example.mine')}</button></div>` : ''}
  <div class="card row">
    <div><label for="vehSel">${t('veh.active', {n: S.vehicles.length})}</label><select id="vehSel" data-ch="vehSel">${options(S.vehicles.map(v => [v.id, v.name || t('u.unnamed')]), S.vehicleId)}</select></div>
    ${withMenu(html`<button data-act="vehAdd" class="pri" aria-expanded="${picking}">${t('veh.add')}</button>`,
      moreMenu([html`<button class="sm" data-act="vehDup">${t('veh.dup')}</button>`, S.vehicles.length > 1 ? dangerItem('vehDel', t('veh.del')) : '']))}
    ${hq('vehiculo.activo', true)}
  </div>
  ${picking ? html`<div class="card"><p class="small">${t('veh.add.pick')}</p><div class="btns">${TYPE_OPTS.map(([k, l]) => html`<button data-act="vehNew" data-k="${k}">${l}</button>`)}</div></div>` : ''}
  <div class="card row">
    <div class="wide-field"><label for="vehType">${t('veh.type')}</label><select id="vehType" data-ch="vehType">${options(TYPE_OPTS, V.type)}</select></div>
    ${engine ? html`${field('fuel', t('er.fuel'), V.fuel, 'select', Object.entries(FUELS), 'data-ch="vehicle"')}
    <div><label for="vehAwd">${vtype(V).awd ? t('veh.awd.yes') : t('veh.awd.no')}</label><select id="vehAwd" data-ch="vehAwd">${options([['', byType()], ['1', t('u.yes')], ['0', t('u.no')]], V.awd == null ? '' : V.awd ? '1' : '0')}</select></div>` : ''}
    ${isFoot(V) ? '' : html`<div><label for="vehRent">${t('veh.rental')}</label>
      <select id="vehRent" data-ch="vehRent">${options([['0', t('u.no')], ['1', t('u.yes')]], V.rental ? '1' : '0')}</select></div>`}
    <button data-act="vehPreset">${t('veh.preset')}</button>
    ${hq('vehiculo.tipo', true)}
  </div>
  <p class="small muted">${t(`veh.route.${routeProfile(V)}`)}</p>
  ${GROUPS.map(g => group(g, V, engine))}
  ${engine ? html`<h2>${t('veh.factors')} ${hq('vehiculo.factores')}</h2>
  <p class="small muted">${t('veh.factors.note')}</p>
  <div class="card row">${Object.keys(V.factors).map(k => field(k, TERRAINS[k], V.factors[k], 'number', [], 'data-ch="factor"'))}</div>
  <p class="small">${th('veh.range', {km: html`<b>${fmt((sum(V.tanks) - V.reserve) / V.cons * 100)} km</b>`})}</p>` : missing('vehiculo.factores', t('veh.bike'))}
  ${convoyBlock()}
  ${askForum('compraventa', t('veh.forum'))}`;
}

on('change', 'vehicle', el => {
  const k = el.dataset.k;
  if (isNum(el)) return setNum(el, VEHICLE[k] || {}, v => { mine(); S.vehicle[k] = v; });
  mine(); S.vehicle[k] = el.value;
  if (k === 'fuel') S.vehicle.fuelMine = true; // elegido por ti: cambiar el tipo ya no lo toca (setType)
  return commit();
});
on('change', 'tanks', el => {
  const tanks = el.value.split('+').map(toNum).filter(x => x > 0);
  if (!tanks.length) { toast(t('veh.tanks.bad')); return render(); }
  mine(); S.vehicle.tanks = tanks; return commit();
});
on('change', 'vehToll', el => { S.vehicle.tollClass = +el.value || null; return commit(); });
on('change', 'factor', el => setNum(el, FACTOR, v => { S.vehicle.factors[el.dataset.k] = v; }));

/**
 * Vehículo nuevo (de un tipo o copia). Gratis hasta LIMITS.vehiculos propios; el de ejemplo no cuenta. then: lo que
 * cambia además al añadirlo (nada si no se puede añadir).
 */
const addVehicle = (v, then) => { if (!allowAdd('vehiculos', S.vehicles.filter(x => !x.example).length)) return; then?.(); delete v.example; v.id = uid(); S.vehicles.push(v); S.vehicleId = v.id; picking = false; return commit(); };
/** Tocar cualquier dato del vehículo de ejemplo lo hace del usuario: deja de avisar. */
const mine = () => { delete S.vehicle.example; };
on('change', 'vehSel', el => { S.vehicleId = el.value; return commit(); });
on('click', 'vehDup', () => addVehicle({...structuredClone(S.vehicle), name: t('veh.copy', {name: S.vehicle.name || t('nav.tab.vehiculo')})}));
on('click', 'vehAdd', () => { picking = !picking; render(); });
on('click', 'vehMine', () => { mine(); return commit(); });
on('click', 'vehNew', el => {
  const k = el.dataset.k, vt = VTYPES[k];
  if (!vt) return;
  // perfil de viajero: lo que se busca en la ruta. Las noches no: son de cómo viajas (Presupuesto) y un vehículo más
  // (el de un amigo para el convoy, por ejemplo) no las cambia; solo las propone el primer uso (js/onboard.js)
  return addVehicle(typedVehicle(k, `${vt.label} ${S.vehicles.length + 1}`), () => {
    S.settings.siteCats = [...vt.sites];
    toast(t('veh.sites', {list: list(vt.sites.map(k => SITE_CATS[k].label.toLowerCase()))}));
  });
});
on('change', 'vehType', el => { setType(S.vehicle, el.value); return commit(); });
on('change', 'vehRent', el => { S.vehicle.rental = el.value === '1'; return commit(); });
on('change', 'vehAwd', el => { S.vehicle.awd = el.value === '' ? null : el.value === '1'; return commit(); });
on('click', 'vehPreset', () => {
  if (!confirm(t('veh.preset.confirm', {type: vtype(S.vehicle).label}))) return;
  Object.assign(S.vehicle, typePreset(S.vehicle.type)); delete S.vehicle.fuelMine; // el combustible vuelve a ser el típico
  toast(t('veh.preset.done'));
  return commit();
});
on('click', 'vehDel', () => {
  if (S.vehicles.length < 2 || !confirm(t('veh.del.confirm', {name: S.vehicle.name}))) return;
  S.vehicles = S.vehicles.filter(v => v.id !== S.vehicleId);
  S.vehicleId = S.vehicles[0].id;
  toast(t('veh.deleted'));
  return commit();
});

/** Viaje en grupo: qué otros vehículos de la lista van con el activo (botones que se encienden). */
function convoyBlock() {
  const others = S.vehicles.filter(v => v.id !== S.vehicleId), on = new Set(convoyOthers().map(v => v.id));
  return html`<h2>${t('convoy.title')} ${hq('vehiculo.convoy')}${ans(on.size ? t('fold.a.vehicles', {n: on.size + 1}) : '')}</h2>
  ${others.length ? html`<div class="chips" role="group" aria-label="${t('convoy.title')}">${others.map(v => html`<button class="chip" data-act="convoyVeh" data-id="${v.id}" aria-pressed="${String(on.has(v.id))}">${vtype(v).icon} ${v.name || t('u.unnamed')}</button>`)}</div>
  <p class="small muted">${on.size ? t('convoy.on', {n: on.size + 1}) : t('convoy.pick')}</p>` : html`<p class="small muted">${t('convoy.none', {add: t('veh.add')})}</p>`}`;
}
on('click', 'convoyVeh', el => {
  const id = el.dataset.id, c = new Set(S.settings.convoy || []);
  if (c.has(id)) c.delete(id); else c.add(id);
  S.settings.convoy = [...c];
  return commit();
});
