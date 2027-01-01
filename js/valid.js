// Validación de los campos numéricos que escribe el usuario. Sin DOM ni estado: se prueba con node --test.
// Un campo vacío o absurdo no puede convertirse en 0 sin avisar: el combustible o un terreno saldrían gratis
// y el consumo en blanco daría NaN o Infinity.
import {fmtDec, toNum} from './util.js';
import {t} from './i18n.js';

/**
 * Regla de un campo: min y max (incluidos), int (entero), req (obligatorio) y empty (valor si se deja vacío,
 * para los que tienen un «nada» natural, como 0 € de imprevistos). Sin req ni empty, vacío = null (sin dato).
 */
const R = (min, max = Infinity, o = {}) => ({min, max, ...o});
const req = (min, max, o = {}) => R(min, max, {req: true, ...o});

/** Vehículo (S.vehicle). Los que no están aquí son texto o selectores. */
export const VEHICLE = {
  cons: req(0.1, 200), reserve: req(0, 5000), speed: req(1, 200), occupants: req(1, 60, {int: true}), load: req(0.1, 5),
  length: R(0.5, 30), width: R(0.3, 5), height: R(0.3, 6), ford: R(0, 2), weight: R(0, 60000), scale: R(0, 60000), mma: R(0, 60000), trailer: R(0, 40000),
  axles: R(1, 10, {int: true}), year: R(1900, 2100, {int: true}), power: R(0, 2000),
  water: R(0, 5000), waterPP: R(0, 50), foodDays: R(0, 365)
};
/** Factor de consumo de un terreno: multiplica el de referencia; 0 haría gratis ese terreno. */
export const FACTOR = req(0.1, 10);
/** Hipótesis del Presupuesto (S.settings.hyp.opt / .des). */
export const HYP = {fuel: req(0.1, 10), life: req(0.1, 10), km: req(0.1, 10), extra: R(0, 1e7, {empty: 0})};
/** Los mismos multiplicadores escritos en % (Presupuesto › Tus márgenes): de un 90 % menos a un 900 % más. */
export const MARGIN = {less: req(0, 90), more: req(0, 900)};
/** Reparto de las noches (S.settings.nights), en % o en proporción: se normaliza al calcular (nightMix); vacío = 0. */
export const NIGHT = R(0, Infinity, {empty: 0});
/** Ajustes numéricos (S.settings). */
export const SETTINGS = {
  initialFuel: R(0, 5000, {empty: 0}), fuelMinStop: R(0, 1000, {empty: 0}), fuelMin: R(0, 5000), fuelMargin: R(0, 2000, {empty: 0}), budget: R(0, 1e8),
  maintKm: R(0, 100, {empty: 0}), healthDay: R(0, 1000, {empty: 0}), bankPct: R(0, 100, {empty: 0}), contingency: R(0, 1e7, {empty: 0}),
  defFuelEur: req(0.01, 20), defFood: req(0, 1000), defCamp: req(0, 1000), defHotel: req(0, 5000), defOther: req(0, 1000)
};


/**
 * Lee un número escrito (admite coma decimal). Devuelve {ok: true, v} con el valor que hay que guardar
 * o {ok: false, msg} con el motivo, para avisar y dejar el valor anterior.
 */
export function checkNum(raw, rule = {}) {
  const s = String(raw ?? '').trim();
  if (s === '') {
    if (rule.req) return {ok: false, msg: t('val.empty')};
    return {ok: true, v: rule.empty ?? null};
  }
  const v = toNum(s);
  if (!Number.isFinite(v)) return {ok: false, msg: t('val.nan')};
  if (rule.int && !Number.isInteger(v)) return {ok: false, msg: t('val.int')};
  const min = rule.min ?? -Infinity, max = rule.max ?? Infinity;
  if (v < min || v > max) return {ok: false, msg: max === Infinity ? t('val.min', {min: fmtDec(min)}) : t('val.range', {min: fmtDec(min), max: fmtDec(max)})};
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
  if (!a.ok) return {ok: false, msg: `${t('u.lat')}: ${a.msg}`};
  if (!b.ok) return {ok: false, msg: `${t('u.lon')}: ${b.msg}`};
  return {ok: true, lat: a.v, lon: b.v};
}

/** Claves que guardan un id o apuntan a uno (escenario activo, diario de un apunte…). */
const ID_KEYS = new Set(['id', 'active', 'vehicleId', 'journalId', 'journal', 'scenario', 'vehicle', 'trip', 'place', 'stops', 'a', 'b', 'from', 'to', 'photos']);
/** Partes del estado sin ids que limpiar: cachés con claves «a>b» (rutas, trazado) e historial de cambios de la base. */
const SKIP = new Set(['live', 'dbHistory']);
const clean = v => v.replace(/[<>"'`&]/g, '_');
/**
 * Quita de los ids los caracteres que cambian el sentido de un HTML (< > " ' ` &), en todo el objeto.
 * Los ids salen sin escapar en atributos (data-id="…"): una copia, una sincronización o un diario recibido
 * preparados con mala intención podrían colar código. Un id de la app nunca lleva esos caracteres, así que a uno
 * normal no le cambia nada y, como se limpia igual el id que quien lo nombra (paradas, tramos, ferris), las
 * referencias siguen casando. Las claves de los objetos no se tocan: las cachés usan «a>b» y lo que se pinta
 * con ellas va escapado.
 */
export function safeIds(o, depth = 0) {
  if (depth > 12 || !o || typeof o !== 'object' || (Object.getPrototypeOf(o) !== Object.prototype && !Array.isArray(o))) return o;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (!Array.isArray(o) && SKIP.has(k)) continue;
    if (typeof v === 'string' && ID_KEYS.has(k)) o[k] = clean(v);
    else if (Array.isArray(v) && ID_KEYS.has(k)) o[k] = v.map(x => typeof x === 'string' ? clean(x) : safeIds(x, depth + 1)); // lista de ids (paradas…)
    else safeIds(v, depth + 1);
  }
  return o;
}
