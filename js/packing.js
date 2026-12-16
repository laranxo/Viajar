// Lista de equipaje: lo que conviene llevar según el vehículo y la ruta (pistas, arena, fuera de Europa, dormir
// dentro o en tienda). Se propone al abrirla por primera vez y luego es del usuario: marcar, quitar y añadir.
// Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {uid} from './util.js';
import {hasEngine, isAwd, AWD_TERRAINS} from './vehicles.js';

/** Grupos en el orden en que salen; su nombre, en locales/ (pack.g.*). */
export const PACK_GROUPS = ['papeles', 'vehiculo', 'recambios', 'agua', 'dormir', 'ropa', 'salud', 'electro'];

/**
 * Situación del viaje que decide qué se propone: con motor o en bici, moto, 4x4 o pistas en la ruta, arena,
 * fuera de Europa y si se duerme en el vehículo o en tienda (no solo en hotel).
 */
export function packContext(V, R, isEurope) {
  const terrains = new Set((R?.legs || []).map(r => r.l.terrain));
  return {engine: hasEngine(V), moto: V.type === 'moto', car: hasEngine(V) && V.type !== 'moto',
    offroad: isAwd(V) || AWD_TERRAINS.some(x => terrains.has(x)), sand: terrains.has('arena'),
    away: (R?.visited || []).some(c => !isEurope(c)), camp: (+V.nights?.camping || 0) + (+V.nights?.libre || 0) > 0};
}

/** Sugerencias: [grupo, clave del nombre (pack.i.*), cuándo se propone]. Sin condición, siempre. */
const ITEMS = [
  ['papeles', 'copies'], ['papeles', 'cash'], ['papeles', 'cards'], ['papeles', 'photos'], ['papeles', 'insurance', c => c.engine],
  ['vehiculo', 'vest', c => c.engine], ['vehiculo', 'triangles', c => c.car], ['vehiculo', 'extinguisher', c => c.car], ['vehiculo', 'spare', c => c.car],
  ['vehiculo', 'jack', c => c.car], ['vehiculo', 'compressor', c => c.engine], ['vehiculo', 'jumper', c => c.engine], ['vehiculo', 'tools'],
  ['vehiculo', 'strap', c => c.car && c.offroad], ['vehiculo', 'shovel', c => c.car && c.offroad], ['vehiculo', 'sandTracks', c => c.car && c.sand],
  ['vehiculo', 'jerrycan', c => c.engine && c.away], ['vehiculo', 'bikeRepair', c => !c.engine], ['vehiculo', 'pump', c => !c.engine], ['vehiculo', 'lock'],
  ['recambios', 'filters', c => c.engine], ['recambios', 'belts', c => c.car], ['recambios', 'fluids', c => c.engine], ['recambios', 'fuses', c => c.engine],
  ['recambios', 'tubes', c => !c.engine || c.moto], ['recambios', 'chain', c => !c.engine || c.moto], ['recambios', 'tape'],
  ['agua', 'waterCans'], ['agua', 'purifier', c => c.away], ['agua', 'stove', c => c.camp], ['agua', 'cookware', c => c.camp], ['agua', 'food'],
  ['dormir', 'sleepingBag', c => c.camp], ['dormir', 'mat', c => c.camp && !c.car], ['dormir', 'tent', c => c.camp && !c.car], ['dormir', 'headlamp'], ['dormir', 'mosquitoNet', c => c.away],
  ['ropa', 'warm'], ['ropa', 'rain'], ['ropa', 'sunHat'], ['ropa', 'sandals'], ['ropa', 'helmet', c => c.moto || !c.engine],
  ['salud', 'firstAid'], ['salud', 'meds'], ['salud', 'sunscreen'], ['salud', 'repellent', c => c.away], ['salud', 'rehydration', c => c.away],
  ['electro', 'chargers'], ['electro', 'powerbank'], ['electro', 'adapter', c => c.away], ['electro', 'offlineMaps']
];

/** Sugerencias para esa situación, con el texto del idioma de ese momento: [{id, g, k, name, done}]. */
export const packTemplate = ctx => ITEMS.filter(([, , when]) => !when || when(ctx)).map(([g, k]) => ({id: uid(), g, k, name: t(`pack.i.${k}`), done: false}));

/** Sugerencias que faltan en la lista (las que el usuario quitó vuelven solo si las pide). */
export const missingItems = (list, ctx) => packTemplate(ctx).filter(x => !list.some(y => y.k === x.k));

/** Cuántos hay marcados de cuántos, en total y por grupo. */
export function packProgress(list) {
  const by = Object.fromEntries(PACK_GROUPS.map(g => [g, {done: 0, n: 0}]));
  for (const x of list) { const b = by[x.g] ||= {done: 0, n: 0}; b.n++; if (x.done) b.done++; }
  return {done: list.filter(x => x.done).length, n: list.length, by};
}
