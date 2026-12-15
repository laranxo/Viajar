// Normas que dependen del vehículo: permiso de conducir, viñetas, zonas de bajas emisiones, coche de alquiler
// y gasóleo con mucho azufre. No toca el DOM: lo usa calc.js y se prueba con node --test.
import {datum, val, cname, isEurope} from './model.js';
import {fmt} from './util.js';
import {HGV_KG, isTruck, hasEngine} from './vehicles.js';

/** Fuentes de las normas que no son de un país (se citan en el texto del aviso). */
export const RULE_SRC = {
  carne: {name: 'RACE – Tipos de carné de conducir', url: 'https://www.race.es/tipos-carnet-conducir'},
  remolque: {name: 'DGT – Con caravana, remolque o autocaravana', url: 'https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-autocaravana/index.html'},
  alquiler: {name: 'Discover Cars – ¿Puedo llevar mi coche de alquiler en un ferri?', url: 'https://www.discovercars.com/es/help/articles/on-the-road-during-your-rental/driving-rules-zones/can-i-take-my-rental-car-on-a-ferry'}
};
/** Año desde el que casi todos los diésel llevan filtro de partículas (Euro 5) y después AdBlue (Euro 6). */
export const MODERN_DIESEL_YEAR = 2011;

const heavy = V => isTruck(V) || +V.mma > HGV_KG;

/** Permiso de conducir que pide el peso del vehículo o del conjunto con caravana (normas españolas). */
export function licenceWarnings(V) {
  const mma = +V.mma;
  if (!hasEngine(V)) return [];
  if (V.type === 'caravana') {
    if (!(+V.trailer > 750) || !(mma > 3500)) return [];
    return [['warn', `Conjunto de ${fmt(mma)} kg con caravana de más de 750 kg: ${mma <= 4250 ? 'necesitas la autorización B96 (hasta 4.250 kg) o el B+E' : 'pasa de 4.250 kg, necesitas el B+E'}. La caravana va matriculada, con su placa y su seguro (${RULE_SRC.remolque.name}).`]];
  }
  if (!(mma > 3500)) return [];
  return [['warn', `MMA (masa máxima autorizada) de ${fmt(mma)} kg: el permiso B llega a 3.500 kg; necesitas el ${mma <= 7500 ? 'C1 (hasta 7.500 kg)' : 'C'} (${RULE_SRC.carne.name}).`]];
}

/**
 * Viñeta de un país para los días de estancia (al menos uno si solo pasas): la combinación más barata de semanas
 * o meses. null si el país no tiene viñeta o el vehículo no la necesita (bici); {eur: null, heavy: true} si el vehículo pesa demasiado para ella.
 */
export function vignette(c, days, V) {
  if (!hasEngine(V)) return null;
  const moto = V.type === 'moto', week = val(`${c}.carreteras.${moto ? 'vineta_moto_semana' : 'vineta_semana'}`);
  if (week == null) return null;
  if (!moto && heavy(V) && val(`${c}.carreteras.vineta_max_kg`)) return {eur: null, heavy: true};
  const month = moto ? null : val(`${c}.carreteras.vineta_mes`), d = Math.max(1, +days || 0);
  return {eur: Math.min(Math.ceil(d / 7) * week, month != null ? Math.ceil(d / 30) * month : Infinity)};
}

/**
 * Avisos de normas para la ruta: zonas de bajas emisiones de los países por los que pasa (seq), viñetas que no
 * valen para vehículos pesados, gasóleo con mucho azufre para diésel modernos, coche de alquiler fuera de la UE
 * y el permiso de conducir. En bici solo cuenta lo del alquiler.
 */
export function ruleWarnings(V, seq, hasFerry) {
  const w = [...licenceWarnings(V)];
  for (const c of hasEngine(V) ? seq : []) {
    const zbe = datum(`${c}.carreteras.zbe`);
    if (zbe && zbe.status !== 'pendiente') w.push(['warn', `${cname(c)}: ${zbe.value}. ${zbe.notes} (${zbe.source_name}).`]);
    if (vignette(c, 1, V)?.heavy) w.push(['warn', `${cname(c)}: por encima de ${fmt(val(`${c}.carreteras.vineta_max_kg`))} kg no hay viñeta; el peaje se paga por km (no entra en el presupuesto).`]);
    const s = datum(`${c}.combustible.azufre`);
    if (s && V.fuel === 'gasoleo' && +V.year >= MODERN_DIESEL_YEAR)
      w.push(['warn', `${cname(c)}: gasóleo con ${s.value}. Tu diésel de ${V.year} seguramente lleva filtro de partículas o AdBlue. ${s.notes} (${s.source_name}).`]);
  }
  if (V.rental && (hasFerry || seq.some(c => !isEurope(c))))
    w.push(['bad', `Vehículo de alquiler: muchas compañías no dejan subirlo a un ferri ni salir de la UE, y el seguro a todo riesgo puede no cubrir el barco. Pide permiso por escrito antes de reservar (${RULE_SRC.alquiler.name}).`]);
  return w;
}
