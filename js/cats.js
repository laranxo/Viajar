// Partidas de gasto e ingreso: las de serie (traducidas) y las tuyas; crear, renombrar, ocultar y fusionar.
// Los apuntes guardan la clave de la partida, nunca el nombre: renombrar no toca ningún apunte.
// Sin DOM: todo lo que hay aquí se prueba con node --test.
import {CATS} from './defaults.js';
import {labels} from './i18n.js';
import {uid} from './util.js';
import {FUEL_CAT} from './consumo.js';

export const INCOME_CATS = labels('inc', ['trabajo', 'venta', 'reembolso', 'regalo', 'otros_ing']); // i18n: claves inc.*
/** Tipos de apunte y sus partidas de serie. */
const BASE = {gasto: CATS, ingreso: INCOME_CATS};
/** Dónde se guardan las partidas tuyas de cada tipo (S.settings): {clave: nombre}. */
const OWN = {gasto: 'customCats', ingreso: 'customInc'};
/** A dónde van los apuntes de una partida tuya que se quita. */
export const FALLBACK = {gasto: 'imprevistos', ingreso: 'otros_ing'};
/** No se fusionan en otra: de ella salen el consumo real, el depósito de En ruta y el mantenimiento. */
export const FIXED = [FUEL_CAT];

/** ¿Es de serie (no tuya)? */
export const isBase = (kind, k) => k in BASE[kind];
/** Tipo de un apunte: 'ingreso' o 'gasto' (los antiguos, sin tipo, son gastos). */
export const kindOfEntry = e => e.kind === 'ingreso' ? 'ingreso' : 'gasto';
const own = (st, kind) => st[OWN[kind]] || {};
const norm = s => String(s || '').trim().toLocaleLowerCase();

/**
 * Partidas de un tipo ({clave: nombre}): las de serie con el nombre que les hayas puesto y luego las tuyas.
 * pick: true quita las ocultas (para apuntar), salvo keep (la que ya tiene el apunte que se corrige).
 */
export function catsOf(st, kind = 'gasto', {pick = false, keep = null} = {}) {
  const names = st.catNames || {}, out = {};
  for (const k of Object.keys(BASE[kind])) out[k] = names[k] || BASE[kind][k];
  Object.assign(out, own(st, kind));
  if (pick) for (const k of st.hiddenCats || []) if (k !== keep) delete out[k];
  return out;
}
/** Partidas de gasto ({clave: nombre}); o: las opciones de catsOf (pick, keep). */
export const expenseCats = (st, o) => catsOf(st, 'gasto', o);
/** Partidas de ingreso ({clave: nombre}); o: las opciones de catsOf (pick, keep). */
export const incomeCats = (st, o) => catsOf(st, 'ingreso', o);
/** Tipo de una partida por su clave (las claves no se repiten entre gastos e ingresos). */
export const kindOfCat = (st, k) => k in incomeCats(st) ? 'ingreso' : 'gasto';
/** Nombre de la partida de un apunte (gasto o ingreso). */
export const catName = (e, st) => catsOf(st, kindOfEntry(e))[e.cat] || e.cat;

/** Partidas para gestionarlas: [{k, name, base: nombre de serie (null si es tuya), hidden, n: apuntes}]. */
export function catRows(st, kind, entries) {
  const n = {}, hidden = new Set(st.hiddenCats || []);
  for (const e of entries) if (kindOfEntry(e) === kind) n[e.cat] = (n[e.cat] || 0) + 1;
  return Object.entries(catsOf(st, kind)).map(([k, name]) => ({k, name, base: BASE[kind][k] ?? null, hidden: hidden.has(k), n: n[k] || 0}));
}

/** Clave de la partida de ese tipo que ya se llama así (sin mirar mayúsculas), o undefined. */
export const findCat = (st, kind, name) => Object.entries(catsOf(st, kind)).find(([, n]) => norm(n) === norm(name))?.[0];

/** Crea una partida tuya. Devuelve su clave (la que ya existía si hay otra con ese nombre) o null si el nombre está vacío. */
export function addCat(st, kind, name) {
  name = String(name || '').trim();
  if (!name) return null;
  const have = findCat(st, kind, name);
  if (have) { unhide(st, have); return have; }
  const k = 'u_' + uid();
  st[OWN[kind]] = {...own(st, kind), [k]: name};
  return k;
}

/**
 * Cambia el nombre de una partida. En las de serie, vacío o el nombre original lo devuelve al de serie
 * (y vuelve a traducirse). Devuelve false si el nombre ya lo usa otra partida del mismo tipo o una tuya queda sin nombre.
 */
export function renameCat(st, kind, k, name) {
  name = String(name || '').trim();
  const other = name && findCat(st, kind, name);
  if (other && other !== k) return false;
  if (isBase(kind, k)) {
    const names = {...st.catNames};
    if (!name || name === BASE[kind][k]) delete names[k]; else names[k] = name;
    st.catNames = names;
    return true;
  }
  if (!name || !(k in own(st, kind))) return false;
  st[OWN[kind]] = {...own(st, kind), [k]: name};
  return true;
}

/** Oculta (no sale al apuntar) o vuelve a mostrar una partida. Lo ya apuntado se sigue viendo y sumando. */
export function setHidden(st, k, hide) {
  const set = new Set(st.hiddenCats || []);
  if (hide) set.add(k); else set.delete(k);
  st.hiddenCats = [...set];
}
const unhide = (st, k) => setHidden(st, k, false);

/** ¿Se puede fusionar from en to? Mismo tipo, distintas, y from no es una de las fijas. */
export const canMerge = (st, kind, from, to) => from !== to && !FIXED.includes(from) && from in catsOf(st, kind) && to in catsOf(st, kind);

/**
 * Pasa los apuntes de from a to en todos los diarios, y los gráficos del Diario que miraban from.
 * Una partida tuya desaparece; una de serie se oculta (el presupuesto previsto se sigue calculando con ella).
 * state: {settings, expenses}. Devuelve cuántos apuntes se movieron, o -1 si no se puede.
 */
export function mergeCat(state, kind, from, to) {
  const st = state.settings;
  if (!canMerge(st, kind, from, to)) return -1;
  let n = 0;
  for (const e of state.expenses) if (e.cat === from && kindOfEntry(e) === kind) { e.cat = to; n++; }
  for (const c of st.charts || []) if (c.cat === from) c.cat = to;
  if (isBase(kind, from)) { setHidden(st, from, true); return n; }
  const rest = {...own(st, kind)};
  delete rest[from];
  st[OWN[kind]] = rest;
  unhide(st, from);
  return n;
}
/** Quita una partida tuya: sus apuntes pasan a Imprevistos (gastos) u Otros ingresos. */
export const removeCat = (state, kind, k) => isBase(kind, k) ? -1 : mergeCat(state, kind, k, FALLBACK[kind]);

/** Partidas tuyas que usan unos apuntes, para llevarlas con un diario compartido: {gasto: {…}, ingreso: {…}}. */
export function ownUsed(st, entries) {
  const used = new Set(entries.map(e => e.cat));
  const pick = kind => Object.fromEntries(Object.entries(own(st, kind)).filter(([k]) => used.has(k)));
  return {gasto: pick('gasto'), ingreso: pick('ingreso')};
}
/** Añade partidas tuyas recibidas sin pisar las de este móvil. */
export function addOwn(st, kind, cats) {
  st[OWN[kind]] = {...(cats || {}), ...own(st, kind)};
}
