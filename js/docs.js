// Documentos y caducidades: personales y del vehículo, con aviso si vencen antes de volver.
import {fmt} from './util.js';

/** Documentos que se proponen al empezar (todos editables; se pueden quitar y añadir otros). */
export const DOC_TEMPLATES = [
  ['Pasaporte', 'persona'], ['Permiso de conducir', 'persona'], ['Permiso internacional de conducción', 'persona'],
  ['Seguro de viaje o médico', 'persona'], ['Vacunas (cartilla internacional)', 'persona'],
  ['Seguro del vehículo', 'vehículo'], ['Carta Verde', 'vehículo'], ['ITV', 'vehículo'], ['Permiso de circulación y ficha técnica', 'vehículo']
];

const DAY = 864e5;
const asDate = s => s ? new Date(s + 'T12:00:00') : null;

/**
 * Estado de un documento respecto al viaje: 'vencido' (ya), 'viaje' (vence antes de volver o sin el margen pedido),
 * 'pronto' (menos de 60 días), 'ok' o 'sinfecha'. margin = meses de validez extra que exige (p. ej. 6 en algunos pasaportes).
 */
export function docStatus(d, end, now = new Date()) {
  const exp = asDate(d.expires);
  if (!exp) return {st: 'sinfecha'};
  const days = Math.round((exp - now) / DAY);
  const need = end ? new Date(end.getTime() + (+d.margin || 0) * 30.44 * DAY) : null;
  if (days < 0) return {st: 'vencido', days};
  if (need && exp < need) return {st: 'viaje', days};
  if (days < 60) return {st: 'pronto', days};
  return {st: 'ok', days};
}

/** Avisos para el panel con la fecha de vuelta del escenario. */
export function docWarnings(docs, end, now = new Date()) {
  const w = [];
  for (const d of docs || []) {
    const s = docStatus(d, end, now), who = d.who ? ` (${d.who})` : '';
    if (s.st === 'vencido') w.push(['bad', `${d.name}${who}: caducado.`]);
    else if (s.st === 'viaje') w.push(['bad', `${d.name}${who}: caduca el ${asDate(d.expires).toLocaleDateString('es-ES')}, antes de volver${+d.margin ? ` con ${fmt(d.margin)} meses de margen` : ''}. Renuévalo.`]);
  }
  return w;
}
