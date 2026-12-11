// Seguridad por país: recomendaciones de viaje del Ministerio de Asuntos Exteriores (MAEC), con fecha y enlace.

/** Peor zona de riesgo que señala el MAEC en el país. */
export const LEVELS = {bajo: '🟢 bajo', medio: '🟡 medio', alto: '🟠 alto', extremo: '🔴 extremo'};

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
    if (x.worst === 'extremo') w.push(['bad', `Seguridad ${cname(c)}: el MAEC desaconseja viajar (riesgo extremo, ficha del ${x.updated}).`]);
    else if (x.worst === 'alto') w.push(['warn', `Seguridad ${cname(c)}: hay zonas de riesgo alto según el MAEC (ficha del ${x.updated}); mira cuáles en Países.`]);
    if (seen[c] && seen[c] !== x.updated) w.push(['warn', `Seguridad ${cname(c)}: el MAEC actualizó la ficha el ${x.updated} (tú viste la del ${seen[c]}). Revísala en Países.`]);
  }
  return w;
}
