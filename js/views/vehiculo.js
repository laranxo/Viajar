// Vehículo: 8 datos imprescindibles a la vista y el resto, editable, en «Más datos» (con los factores de consumo por terreno).
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans, titled, group} from '../helpitems.js';
import {S, scn, useVehicle, dropVehicle} from '../model.js';
import {mineBtn, mineCard, closeMine, focusMine} from '../mineui.js';
import {TERRAINS, typedVehicle} from '../defaults.js';
import {field, options, isNum, moreMenu, withMenu, dangerItem} from '../components.js';
import {openForm} from '../formui.js';
import {on, commit, render, setNum} from '../events.js';
import {allowAdd} from '../apoyoui.js';
import {VEHICLE, FACTOR} from '../valid.js';
import {fmt, sum, uid, toast, toNum, inputNum, list} from '../util.js';
import {SITE_CATS} from '../sites.js';
import {askForum} from '../forum.js';
import {convoyOthers} from '../convoy.js';
import {VTYPES, FUELS, typePreset, estKeys, isEst, ownData, setType, vtype, isAwd, hasEngine, isFoot, routeProfile, tollClass, ferryClass, FERRY_CLASSES} from '../vehicles.js';

const typeOpts = () => Object.entries(VTYPES).map(([k, x]) => [k, `${x.icon} ${x.label}`]);
const byType = () => t('veh.byType');
/** Lo imprescindible (Manu 2027-01-01), además del tipo, el combustible y los depósitos: lo que más cambia la ruta, los ferris y el gasto. */
const BASIC = ['length', 'width', 'height', 'mma', 'cons'];
/**
 * El resto de datos, en bloques plegables dentro de «Más datos», cada uno con su título (veh.g.*) y su «?»:
 * [id del «?», campos: [campo (nombre en veh.f.*), tipo]].
 */
const GROUPS = [
  ['vehiculo.ident', [['name', 'long'], ['make', 'long'], ['year'], ['engine', 'long'], ['power']]],
  ['vehiculo.medidas', [['weight'], ['scale'], ['axles'], ['ford'], ['tyres', 'text']]],
  ['vehiculo.consumo', [['reserve'], ['speed'], ['occupants'], ['load']]],
  ['vehiculo.agua', [['water'], ['waterPP'], ['foodDays']]]
];
/** Campos que no tienen sentido sin motor (bici y a pie): motor, potencia, ejes, vadeo, consumo, reserva y carga. */
const ENGINE_ONLY = new Set(['engine', 'power', 'axles', 'ford', 'cons', 'reserve', 'load']);
/** Y a pie tampoco las medidas, el peso en báscula ni los neumáticos. */
const FOOT_HIDE = new Set([...ENGINE_ONLY, 'length', 'width', 'height', 'weight', 'scale', 'tyres']);
/** Nombre de un campo: sin motor, el peso es el total con el equipaje y el agua, la que se lleva encima. */
const fieldName = (k, V, engine) => k === 'mma' && V.type === 'caravana' ? t('veh.f.mmaTrain') : !engine && (k === 'mma' || k === 'water') ? t(`veh.f.${k}.body`) : t(`veh.f.${k}`);
const CH = 'data-ch="vehicle"';
/** Campos que no lleva este vehículo (sin motor, a pie). */
const hideOf = (V, engine) => isFoot(V) ? FOOT_HIDE : engine ? new Set() : ENGINE_ONLY;
/** Un campo del vehículo, con «típico» si aún lleva el valor de su tipo. */
const vehField = (k, type, V, engine) => field(k, fieldName(k, V, engine), V[k], type, [], CH, isEst(V, k) ? t('veh.typical') : '');

/** Lo imprescindible: 8 datos (en bici, el tipo, las medidas y el peso; a pie, el tipo y el peso) y cómo cuentan en rutas y ferris. */
function basics(V, engine) {
  const hide = hideOf(V, engine), n = [...BASIC, 'tanks'].filter(k => !hide.has(k) && (k !== 'tanks' || engine) && isEst(V, k)).length;
  return html`${titled('vehiculo.basico')}
  <div class="card row">
    <div class="wide-field"><label for="vehType">${t('veh.type')}</label><select id="vehType" data-ch="vehType">${options(typeOpts(), V.type)}</select></div>
    ${engine ? field('fuel', t('er.fuel'), V.fuel, 'select', Object.entries(FUELS), CH) : ''}
    ${BASIC.filter(k => !hide.has(k)).map(k => vehField(k, 'number', V, engine))}
    ${engine ? field('tanks', t('veh.f.tanks'), V.tanks.map(inputNum).join(' + '), 'text', [], 'data-ch="tanks"', isEst(V, 'tanks') ? t('veh.typical') : '') : ''}
  </div>
  ${n ? html`<p class="small">${t('veh.typical.note', {n})} <button class="sm" data-act="vehOwn">${t('veh.typical.own')}</button></p>` : ''}
  <p class="small muted">${t(`veh.route.${routeProfile(V)}`)}</p>
  <p class="small muted">${engine ? '' : t('veh.bike') + ' '}${t('veh.ferry', {cls: FERRY_CLASSES[ferryClass(V)].label})}</p>`;
}

/** 4x4, alquiler y «Valores típicos». */
const typeBlock = (V, engine) => html`${titled('vehiculo.tipo', engine && isAwd(V) ? '4x4' : '')}
  <div class="card row">
    ${engine ? html`<div><label for="vehAwd">${vtype(V).awd ? t('veh.awd.yes') : t('veh.awd.no')}</label>
      <select id="vehAwd" data-ch="vehAwd">${options([['', byType()], ['1', t('u.yes')], ['0', t('u.no')]], V.awd == null ? '' : V.awd ? '1' : '0')}</select></div>` : ''}
    ${isFoot(V) ? '' : html`<div><label for="vehRent">${t('veh.rental')}</label>
      <select id="vehRent" data-ch="vehRent">${options([['0', t('u.no')], ['1', t('u.yes')]], V.rental ? '1' : '0')}</select></div>`}
    <button data-act="vehPreset">${t('veh.preset')}</button>
  </div>`;

/** Un bloque de «Más datos» (GROUPS); en Pesos, además, la MMA de la caravana y la clase de peaje. */
function dataBlock([hid, fields], V, engine) {
  const id = hid.split('.')[1], hide = hideOf(V, engine), shown = fields.filter(([k]) => !hide.has(k));
  const toll = () => html`<div><label for="vehToll">${t('veh.toll', {n: tollClass(V)})}</label><select id="vehToll" data-ch="vehToll">
    ${options([['', byType()], ...[1, 2, 3].map(n => [String(n), t('veh.toll.cls', {n})])], V.tollClass ? String(V.tollClass) : '')}</select></div>`;
  const extra = id === 'medidas' ? html`${V.type === 'caravana' ? vehField('trailer', 'number', V, engine) : ''}${engine ? toll() : ''}` : '';
  if (!shown.length) return missing(hid, t('veh.foot'));
  return html`<h2>${t(`veh.g.${id}${id === 'consumo' && !engine ? '.bike' : ''}`)} ${hq(hid)}${ans(groupAns(id, V, engine))}</h2>
  <div class="card row">${shown.map(([k, type = 'number']) => vehField(k, type, V, engine))}${extra}</div>`;
}

/** Lo principal de cada bloque, para leerlo plegado: modelo, peso, reserva y agua (lo que falte no sale). */
function groupAns(id, V, engine) {
  if (id === 'ident') return V.make;
  if (id === 'medidas') return V.weight ? `${fmt(V.weight)} kg` : '';
  if (id === 'consumo') return engine ? `${fmt(V.reserve)} l` : V.speed ? `${fmt(V.speed)} km/h` : '';
  return V.water ? `${fmt(V.water)} l` : '';
}

const factorsBlock = (V, engine) => engine ? html`<h2>${t('veh.factors')} ${hq('vehiculo.factores')}</h2>
  <p class="small muted">${t('veh.factors.note')}</p>
  <div class="card row">${Object.keys(V.factors).map(k => field(k, TERRAINS[k], V.factors[k], 'number', [], 'data-ch="factor"'))}</div>
  <p class="small">${th('veh.range', {km: html`<b>${fmt((sum(V.tanks) - V.reserve) / V.cons * 100)} km</b>`})}</p>` : missing('vehiculo.factores', t('veh.bike'));

const vname = v => v.name || t('u.unnamed');
/** Resumen de un vehículo en una línea: tipo, consumo y largo. */
const size = v => [vtype(v).label, hasEngine(v) && v.cons && `${fmt(v.cons, 1)} l/100 km`, !isFoot(v) && v.length && `${fmt(v.length, 2)} m`].filter(Boolean).join(' · ');

/** Al salir de la pantalla se cierra «Mis vehículos». */
export const leave = closeMine;

/** Pinta Vehículo: vehículo activo, lo imprescindible, «Más datos» y convoy. */
export function view() {
  const V = S.vehicle, engine = hasEngine(V);
  return html`<h1>${t('nav.tab.vehiculo')}</h1>
  ${mineCard('vehiculos', {cur: {name: vname(V), size: size(V)}, act: 'vehUse', groups: [['', S.vehicles.filter(v => v !== V).map(v => ({id: v.id, name: vname(v), size: size(v)}))]]})}
  ${V.example ? html`<div class="warn info">${t('veh.example')} <button class="sm" data-act="vehMine">${t('veh.example.mine')}</button></div>` : ''}
  <div class="card row">
    <div class="wide-field"><span class="lbl">${t('mine.cur')}</span><b class="inuse">${vname(V)}</b> <span class="small muted">${size(V)}</span></div>
    ${mineBtn('vehiculos')}
    ${withMenu(html`<button data-act="vehAdd" class="pri">${t('veh.add')}</button>`,
      moreMenu([html`<button class="sm" data-act="vehDup">${t('veh.dup')}</button>`, S.vehicles.length > 1 ? dangerItem('vehDel', t('veh.del')) : '']))}
    ${hq('vehiculo.activo', true)}
  </div>
  ${basics(V, engine)}
  ${group('vehiculo.mas', '', html`${dataBlock(GROUPS[0], V, engine)}
  ${typeBlock(V, engine)}
  ${GROUPS.slice(1).map(g => dataBlock(g, V, engine))}
  ${factorsBlock(V, engine)}`)}
  ${convoyBlock()}
  ${askForum('compraventa', t('veh.forum'))}`;
}

on('change', 'vehicle', el => {
  const k = el.dataset.k;
  if (isNum(el)) return setNum(el, VEHICLE[k] || {}, v => { mine(); S.vehicle[k] = v; ownData(S.vehicle, k); });
  mine(); S.vehicle[k] = el.value;
  if (k === 'fuel') S.vehicle.fuelMine = true; // elegido por ti: cambiar el tipo ya no lo toca (setType)
  return commit();
});
on('change', 'tanks', el => {
  const tanks = el.value.split('+').map(toNum).filter(x => x > 0);
  if (!tanks.length) { toast(t('veh.tanks.bad')); return render(); }
  mine(); S.vehicle.tanks = tanks; ownData(S.vehicle, 'tanks'); return commit();
});
on('change', 'vehToll', el => { S.vehicle.tollClass = +el.value || null; return commit(); });
on('change', 'factor', el => setNum(el, FACTOR, v => { S.vehicle.factors[el.dataset.k] = v; }));

/**
 * Vehículo nuevo (de un tipo o copia). Gratis hasta LIMITS.vehiculos propios; el de ejemplo no cuenta. then: lo que
 * cambia además al añadirlo (nada si no se puede añadir).
 */
const addVehicle = (v, then) => { if (!allowAdd('vehiculos', S.vehicles.filter(x => !x.example).length)) return false; then?.(); delete v.example; v.id = uid(); S.vehicles.push(v); useVehicle(v.id); return true; };
/** Tocar cualquier dato del vehículo de ejemplo lo hace del usuario: deja de avisar. */
const mine = () => { delete S.vehicle.example; };
on('click', 'vehUse', async el => {
  useVehicle(el.dataset.id); closeMine();
  await commit();
  toast(t('mine.veh.now', {veh: vname(S.vehicle), name: scn().name})); focusMine();
});
/** La ventana de un vehículo nuevo: tipo y nombre; lo demás sale con los valores típicos y se cambia después. from: el que se copia. */
function openVehicle(from = null) {
  openForm({title: from ? t('veh.dup') : t('veh.add.t'), help: 'vehiculo.activo', body: html`${from ? '' : html`<p class="small">${t('veh.add.pick')}</p>`}
    <div class="row">${from ? '' : field('type', t('veh.type'), 'furgoneta', 'select', typeOpts())}
      ${field('name', t('u.name'), from ? t('veh.copy', {name: from.name || t('nav.tab.vehiculo')}) : '', 'long')}</div>`,
  save: f => from ? addVehicle({...structuredClone(from), name: f.name.trim() || from.name}) : newVehicle(f.type, f.name.trim())});
}
/** Crea un vehículo de un tipo, con sus valores típicos. Devuelve el aviso, o false si no se puede (tope de la versión gratis). */
export function newVehicle(k, name = '') {
  const vt = VTYPES[k];
  if (!vt) return false;
  // perfil de viajero: lo que se busca en la ruta. Las noches no: son de cómo viajas (Presupuesto) y un vehículo más
  // (el de un amigo para el convoy, por ejemplo) no las cambia; solo las propone el primer uso (js/onboard.js)
  return addVehicle(typedVehicle(k, name || `${vt.label} ${S.vehicles.length + 1}`), () => { S.settings.siteCats = [...vt.sites]; })
    && t('veh.sites', {list: list(vt.sites.map(k => SITE_CATS[k].label.toLowerCase()))});
}
on('click', 'vehDup', () => openVehicle(S.vehicle));
on('click', 'vehAdd', () => openVehicle());
on('click', 'vehMine', () => { mine(); return commit(); });
on('click', 'vehOwn', () => { ownData(S.vehicle); return commit(); });
on('change', 'vehType', el => { mine(); setType(S.vehicle, el.value); return commit(); });
on('change', 'vehRent', el => { S.vehicle.rental = el.value === '1'; return commit(); });
on('change', 'vehAwd', el => { S.vehicle.awd = el.value === '' ? null : el.value === '1'; return commit(); });
on('click', 'vehPreset', () => {
  if (!confirm(t('veh.preset.confirm', {type: vtype(S.vehicle).label}))) return;
  mine(); Object.assign(S.vehicle, typePreset(S.vehicle.type), {est: estKeys(S.vehicle.type)}); delete S.vehicle.fuelMine; // el combustible vuelve a ser el típico
  toast(t('veh.preset.done'));
  return commit();
});
on('click', 'vehDel', () => {
  if (S.vehicles.length < 2 || !confirm(t('veh.del.confirm', {name: S.vehicle.name}))) return;
  dropVehicle(S.vehicleId);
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
