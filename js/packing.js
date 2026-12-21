// Lista de equipaje: lo que conviene llevar según el vehículo y la ruta (pistas, arena, fuera de Europa, dormir
// dentro o en tienda). Se propone al abrirla por primera vez y luego es del usuario: marcar, quitar y añadir.
// Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {uid} from './util.js';
import {hasEngine, isFoot, vtype, isAwd, isTruck, AWD_TERRAINS, HGV_KG, nightMix} from './vehicles.js';

/** Grupos en el orden en que salen; su nombre, en locales/ (pack.g.*). */
export const PACK_GROUPS = ['papeles', 'vehiculo', 'recambios', 'agua', 'dormir', 'ropa', 'salud', 'electro'];

/**
 * Situación del viaje que decide qué se propone: con motor, en bici o a pie, moto, 4x4 o pistas en la ruta, arena,
 * fuera de Europa y si se duerme en el vehículo o en tienda (no solo en hotel).
 */
export function packContext(V, R, isEurope, equipment = {}, nights = {}) {
  const N = nightMix(nights);
  const terrains = new Set((R?.legs || []).map(r => r.l.terrain));
  return {required: requiredGear(V, R?.crossed || R?.visited || [], equipment), engine: hasEngine(V), moto: V.type === 'moto', car: hasEngine(V) && V.type !== 'moto',
    foot: isFoot(V), bike: vtype(V).kind === 'bike',
    offroad: isAwd(V) || AWD_TERRAINS.some(x => terrains.has(x)), sand: terrains.has('arena'),
    away: (R?.visited || []).some(c => !isEurope(c)), camp: N.camping + N.libre > 0};
}

const MOTO_GEAR = ['vest'];
/**
 * Equipo obligatorio en los países de la ruta (db.json equipment, D-16): {clave de pack.i.*: [países]}. Solo con motor;
 * lo de más de 3,5 t (heavy), si el vehículo es un camión o su MMA pasa de 3,5 t (siempre la del vehículo del usuario);
 * a una moto, el chaleco y lo propio de las motos (moto: en Francia, guantes homologados).
 */
export function requiredGear(V, countries, equipment) {
  const out = {};
  if (!hasEngine(V)) return out;
  const heavy = isTruck(V) || +V.mma > HGV_KG, moto = V.type === 'moto';
  for (const c of countries) {
    const e = equipment?.[c]; if (!e) continue;
    // la fuente da el equipo de los coches (y lo de >3,5 t): a una moto solo se le aplica el chaleco y lo suyo (moto)
    const own = moto ? e.moto || [] : [];
    for (const k of [...e.items || [], ...heavy ? e.heavy || [] : [], ...own]) if (!moto || MOTO_GEAR.includes(k) || own.includes(k)) (out[k] ||= []).includes(c) || out[k].push(c);
  }
  return out;
}

/** Sugerencias: [grupo, clave del nombre (pack.i.*), cuándo se propone]. Sin condición, siempre. */
const ITEMS = [
  ['papeles', 'copies'], ['papeles', 'cash'], ['papeles', 'cards'], ['papeles', 'photos'], ['papeles', 'insurance', c => c.engine],
  ['vehiculo', 'vest', c => c.engine], ['vehiculo', 'triangles', c => c.car], ['vehiculo', 'extinguisher', c => c.car], ['vehiculo', 'spare', c => c.car],
  ['vehiculo', 'jack', c => c.car], ['vehiculo', 'compressor', c => c.engine], ['vehiculo', 'jumper', c => c.engine], ['vehiculo', 'tools'],
  ['vehiculo', 'strap', c => c.car && c.offroad], ['vehiculo', 'shovel', c => c.car && c.offroad], ['vehiculo', 'sandTracks', c => c.car && c.sand],
  ['vehiculo', 'jerrycan', c => c.engine && c.away], ['vehiculo', 'bikeRepair', c => c.bike], ['vehiculo', 'pump', c => c.bike], ['vehiculo', 'lock', c => !c.foot],
  ['vehiculo', 'boots', c => c.foot], ['vehiculo', 'poles', c => c.foot], ['vehiculo', 'backpack', c => c.foot], ['vehiculo', 'bulbs', () => false],
  ['recambios', 'filters', c => c.engine], ['recambios', 'belts', c => c.car], ['recambios', 'fluids', c => c.engine], ['recambios', 'fuses', c => c.engine],
  ['recambios', 'tubes', c => c.bike || c.moto], ['recambios', 'chain', c => c.bike || c.moto], ['recambios', 'tape'],
  ['agua', 'waterCans'], ['agua', 'purifier', c => c.away], ['agua', 'stove', c => c.camp], ['agua', 'cookware', c => c.camp], ['agua', 'food'],
  ['dormir', 'sleepingBag', c => c.camp], ['dormir', 'mat', c => c.camp && !c.car], ['dormir', 'tent', c => c.camp && !c.car], ['dormir', 'headlamp'], ['dormir', 'mosquitoNet', c => c.away],
  ['ropa', 'warm'], ['ropa', 'rain'], ['ropa', 'sunHat'], ['ropa', 'sandals'], ['ropa', 'helmet', c => c.moto || c.bike],
  ['salud', 'firstAid'], ['salud', 'meds'], ['salud', 'sunscreen'], ['salud', 'repellent', c => c.away], ['salud', 'rehydration', c => c.away],
  ['electro', 'chargers'], ['electro', 'powerbank'], ['electro', 'adapter', c => c.away], ['electro', 'offlineMaps']
];

/** Sugerencias para esa situación, con el texto del idioma de ese momento: [{id, g, k, name, done}]. */
export const packTemplate = ctx => ITEMS.filter(([, k, when]) => !when || when(ctx) || ctx.required?.[k]).map(([g, k]) => ({id: uid(), g, k, name: t(`pack.i.${k}`), done: false}));

/** Sugerencias que faltan en la lista (las que el usuario quitó vuelven solo si las pide). */
export const missingItems = (list, ctx) => packTemplate(ctx).filter(x => !list.some(y => y.k === x.k));

/** Cuántos hay marcados de cuántos, en total y por grupo. */
export function packProgress(list) {
  const by = Object.fromEntries(PACK_GROUPS.map(g => [g, {done: 0, n: 0}]));
  for (const x of list) { const b = by[x.g] ||= {done: 0, n: 0}; b.n++; if (x.done) b.done++; }
  return {done: list.filter(x => x.done).length, n: list.length, by};
}
