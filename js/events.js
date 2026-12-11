// Eventos declarativos: en el HTML, data-act="nombre" (clic), data-ch="nombre" (cambio) y data-sub="nombre" (formulario).
// Cada pantalla registra sus manejadores con on(); main.js los despacha.
import {save, applyUserEdits} from './model.js';

const handlers = {click: {}, change: {}, submit: {}};
export function on(type, name, fn) {
  if (handlers[type][name]) throw new Error(`Manejador duplicado: ${type}/${name}`);
  handlers[type][name] = fn;
}
export const handler = (type, name) => handlers[type][name];

let renderFn = () => {};
export const setRenderer = fn => { renderFn = fn; };
export const render = () => renderFn();
/** Guarda el estado y repinta. */
export async function commit() { await save(); render(); }
/** Igual, pero tras cambiar datos de la base (ferris, fronteras, lugares, datos añadidos). */
export async function commitData() { applyUserEdits(); await save(); render(); }
