// Documentos y caducidades: personales y del vehículo, con aviso si vencen antes de volver.
import {fmt, fdate} from './util.js';
import {t} from './i18n.js';

/** Documentos que se proponen al empezar: [clave del nombre (doc.tpl.*), de quién (doc.who.*)]. Se crean con el texto
 *  del idioma de ese momento y luego son del usuario: todos editables, se pueden quitar y añadir otros. */
const TEMPLATES = [['passport', 'person'], ['license', 'person'], ['idp', 'person'], ['health', 'person'], ['vaccines', 'person'],
  ['vehInsurance', 'vehicle'], ['greenCard', 'vehicle'], ['inspection', 'vehicle'], ['registration', 'vehicle']];
/** Documentos que se proponen al empezar, en el idioma actual: [[nombre, de quién]]. */
export const docTemplates = () => TEMPLATES.map(([k, w]) => [t(`doc.tpl.${k}`), t(`doc.who.${w}`)]);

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

/** Clase de color de cada estado de un documento; su nombre, en locales/ (doc.st.*). Papeles y Cuaderno de ruta. */
export const DOC_CLASS = {vencido: 'bad', viaje: 'bad', pronto: 'warn', ok: 'ok', sinfecha: 'mut'};

/** Avisos para el panel con la fecha de vuelta del escenario. */
export function docWarnings(docs, end, now = new Date()) {
  const w = [];
  for (const d of docs || []) {
    const s = docStatus(d, end, now), who = d.who ? ` (${d.who})` : '';
    if (s.st === 'vencido') w.push(['bad', t('doc.w.expired', {doc: d.name + who})]);
    else if (s.st === 'viaje') w.push(['bad', +d.margin ? t('doc.w.marginBefore', {doc: d.name + who, date: fdate(asDate(d.expires), 'num'), n: fmt(d.margin)}) : t('doc.w.before', {doc: d.name + who, date: fdate(asDate(d.expires), 'num')})]);
  }
  return w;
}
