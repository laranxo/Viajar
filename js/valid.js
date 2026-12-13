// Validación de los campos numéricos que escribe el usuario. Sin DOM ni estado: se prueba con node --test.
// Un campo vacío o absurdo no puede convertirse en 0 sin avisar: el combustible o un terreno saldrían gratis
// y el consumo en blanco daría NaN o Infinity.
import {fmt, toNum} from './util.js';

/**
 * Regla de un campo: min y max (incluidos), int (entero), req (obligatorio) y empty (valor si se deja vacío,
 * para los que tienen un «nada» natural, como 0 € de imprevistos). Sin req ni empty, vacío = null (sin dato).
 */
const R = (min, max = Infinity, o = {}) => ({min, max, ...o});
const req = (min, max, o = {}) => R(min, max, {req: true, ...o});

/** Vehículo (S.vehicle). Los que no están aquí son texto o selectores. */
export const VEHICLE = {
  cons: req(0.1, 200), reserve: req(0, 5000), speed: req(1, 200), occupants: req(1, 60, {int: true}), load: req(0.1, 5),
  length: R(0.5, 30), width: R(0.3, 5), height: R(0.3, 6), weight: R(0, 60000), scale: R(0, 60000), mma: R(0, 60000), trailer: R(0, 40000),
  axles: R(1, 10, {int: true}), year: R(1900, 2100, {int: true}), power: R(0, 2000),
  water: R(0, 5000), waterPP: R(0, 50), foodDays: R(0, 365)
};
/** Factor de consumo de un terreno: multiplica el de referencia; 0 haría gratis ese terreno. */
export const FACTOR = req(0.1, 10);
/** Hipótesis del Presupuesto (S.settings.hyp.opt / .des). */
export const HYP = {fuel: req(0.1, 10), life: req(0.1, 10), km: req(0.1, 10), extra: R(0, 1e7, {empty: 0})};
/** Ajustes numéricos (S.settings). */
export const SETTINGS = {
  initialFuel: R(0, 5000, {empty: 0}), budget: R(0, 1e8),
  maintKm: R(0, 100, {empty: 0}), healthDay: R(0, 1000, {empty: 0}), bankPct: R(0, 100, {empty: 0}), contingency: R(0, 1e7, {empty: 0}),
  defFuelEur: req(0.01, 20), defFood: req(0, 1000), defCamp: req(0, 1000), defHotel: req(0, 5000), defOther: req(0, 1000)
};

const fmtN = n => fmt(n, (String(n).split('.')[1] || '').length);

/**
 * Lee un número escrito (admite coma decimal). Devuelve {ok: true, v} con el valor que hay que guardar
 * o {ok: false, msg} con el motivo, para avisar y dejar el valor anterior.
 */
export function checkNum(raw, rule = {}) {
  const t = String(raw ?? '').trim();
  if (t === '') {
    if (rule.req) return {ok: false, msg: 'no puede quedar vacío'};
    return {ok: true, v: rule.empty ?? null};
  }
  const v = toNum(t);
  if (!Number.isFinite(v)) return {ok: false, msg: 'no es un número'};
  if (rule.int && !Number.isInteger(v)) return {ok: false, msg: 'tiene que ser un número entero'};
  const min = rule.min ?? -Infinity, max = rule.max ?? Infinity;
  if (v < min || v > max) return {ok: false, msg: max === Infinity ? `tiene que ser ${fmtN(min)} o más` : `tiene que estar entre ${fmtN(min)} y ${fmtN(max)}`};
  return {ok: true, v};
}

/** ¿Vale este valor ya guardado? null solo en los campos opcionales que no tienen valor de «vacío». */
export function validNum(v, rule) {
  if (v == null) return !rule.req && rule.empty == null;
  return typeof v === 'number' && checkNum(String(v), rule).ok;
}

/**
 * Arregla un objeto guardado con valores que ya no valen (copias antiguas, versiones con el fallo):
 * cada campo que no cumple su regla vuelve a su valor por defecto (o queda vacío si es opcional). Devuelve las claves arregladas.
 */
export function repair(obj, rules, defaults) {
  const fixed = [];
  if (!obj) return fixed;
  for (const [k, rule] of Object.entries(rules)) {
    if (!(k in obj) || validNum(obj[k], rule)) continue;
    // obligatorio: su valor por defecto; opcional: vacío (sin dato), mejor que inventar uno
    obj[k] = rule.req ? defaults[k] : rule.empty ?? null;
    fixed.push(k);
  }
  return fixed;
}

/** Latitud y longitud: números en su rango; 0 vale (ecuador, meridiano de Greenwich). */
export function checkLatLon(lat, lon) {
  const a = checkNum(lat, req(-90, 90)), b = checkNum(lon, req(-180, 180));
  if (!a.ok) return {ok: false, msg: `Latitud: ${a.msg}`};
  if (!b.ok) return {ok: false, msg: `Longitud: ${b.msg}`};
  return {ok: true, lat: a.v, lon: b.v};
}
