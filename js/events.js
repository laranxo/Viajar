// Eventos declarativos: en el HTML, data-act="nombre" (clic), data-ch="nombre" (cambio), data-in="nombre" (cada tecla)
// y data-sub="nombre" (formulario).
// Cada pantalla registra sus manejadores con on(); main.js los despacha. Al guardar se bajan las regiones de la base
// que pida la ruta nueva (model.ensureRegions).
import {save, applyUserEdits, ensureRegions} from './model.js';
import {fitAll} from './fitdays.js';
import {checkNum} from './valid.js';
import {toast} from './util.js';
import {t} from './i18n.js';

const handlers = {click: {}, change: {}, input: {}, submit: {}};
/** Registra el manejador de la acción name para un tipo de evento (click, change, input, submit). Un nombre repetido es un fallo de programación y lanza un error. */
export function on(type, name, fn) {
  if (handlers[type][name]) throw new Error(`Manejador duplicado: ${type}/${name}`); // i18n: no (fallo de programación)
  handlers[type][name] = fn;
}
/** Manejador registrado para ese tipo y nombre, o undefined. */
export const handler = (type, name) => handlers[type][name];

let renderFn = () => {};
/** Fija la función que repinta la pantalla (main.js le pasa draw). */
export const setRenderer = fn => { renderFn = fn; };
/** Repinta la pantalla actual sin guardar. */
export const render = () => renderFn();
/** Guarda el estado y repinta; devuelve false si no se pudo guardar. Antes cuadra los escenarios de ruta base sin tocar (js/fitdays.js). */
export async function commit() { fitAll(); const ok = await save(); render(); await moreRegions(); return ok; }
/** Igual, pero tras cambiar datos de la base (ferris, fronteras, lugares, datos añadidos). */
export async function commitData() { applyUserEdits(); fitAll(); await save(); render(); await moreRegions(); }
/** Si la ruta o los ajustes piden una región de la base que aún no está (js/regions.js), la baja y repinta. */
async function moreRegions() { if (await ensureRegions().catch(() => false)) render(); }

/**
 * Cambio de un campo numérico con su regla (js/valid.js). Si el valor vale, lo guarda con apply(v) y repinta;
 * si no (vacío en uno obligatorio, fuera de rango…), avisa, no guarda nada y repinta con el valor anterior.
 */
export function setNum(el, rule, apply) {
  const r = checkNum(el.value, rule);
  if (r.ok) { apply(r.v); return commit(); }
  toast(t('ev.kept', {label: el.labels?.[0]?.textContent || t('ev.field'), msg: r.msg}));
  render();
}
