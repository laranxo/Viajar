// Seguridad por país: recomendaciones de viaje del Ministerio de Asuntos Exteriores (MAEC), con fecha y enlace.
import {t, labels} from './i18n.js';
import {fdate} from './util.js';

/** Peor zona de riesgo que señala el MAEC en el país. */
export const LEVELS = labels('risk', ['bajo', 'medio', 'alto', 'extremo']); // i18n: claves risk.*

/**
 * Avisos para el panel: países del viaje con zonas de riesgo alto o extremo,
 * y fichas que el MAEC ha actualizado desde la última vez que las marcaste como vistas.
 * seen: {país: fecha 'updated' que viste}.
 */
export function safetyWarnings(safety, countries, seen = {}, cname = c => c) {
  const w = [];
  for (const c of countries) {
    const x = safety?.[c];
    if (!x) continue;
    const v = {c: cname(c), date: fdate(x.updated, 'num'), seen: fdate(seen[c], 'num')};
    if (x.worst === 'extremo') w.push(['bad', t('safety.w.extreme', v)]);
    else if (x.worst === 'alto') w.push(['warn', t('safety.w.high', v)]);
    if (seen[c] && seen[c] !== x.updated) w.push(['warn', t('safety.w.new', v)]);
  }
  return w;
}
