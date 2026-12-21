// Normas que dependen del vehículo: permiso de conducir, viñetas, zonas de bajas emisiones, coche de alquiler
// y gasóleo con mucho azufre. No toca el DOM: lo usa calc.js y se prueba con node --test.
import {datum, val} from './model.js';
import {cname, isEurope, toEur} from './countries.js';
import {fmt} from './util.js';
import {t} from './i18n.js';
import {HGV_KG, isTruck, hasEngine, isFoot} from './vehicles.js';

/** Fuentes de las normas que no son de un país (se citan en el texto del aviso). */
export const RULE_SRC = { // i18n: no (títulos de las fuentes, como en db.json)
  carne: {name: 'RACE – Tipos de carné de conducir', url: 'https://www.race.es/tipos-carnet-conducir'}, // i18n: no
  remolque: {name: 'DGT – Con caravana, remolque o autocaravana', url: 'https://www.dgt.es/muevete-con-seguridad/viaja-seguro/en-autocaravana/index.html'}, // i18n: no
  alquiler: {name: 'Discover Cars – ¿Puedo llevar mi coche de alquiler en un ferri?', url: 'https://www.discovercars.com/es/help/articles/on-the-road-during-your-rental/driving-rules-zones/can-i-take-my-rental-car-on-a-ferry'} // i18n: no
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
    const v = {kg: fmt(mma), src: RULE_SRC.remolque.name};
    return [['warn', mma <= 4250 ? t('rule.trailerB96', v) : t('rule.trailerBE', v)]];
  }
  if (!(mma > 3500)) return [];
  const v = {kg: fmt(mma), src: RULE_SRC.carne.name};
  return [['warn', mma <= 7500 ? t('rule.licenceC1', v) : t('rule.licenceC', v)]];
}

/** Pases de viñeta y su duración en días: en db.json, <país>.carreteras.vineta_<pase> (vineta_moto_… y vineta_pesado_… para motos y pesados). */
export const VIGNETTE_PASSES = [['dia', 1], ['semana', 7], ['10dias', 10], ['mes', 30], ['2meses', 60], ['anual', 365]];

/** Tramos de la tasa por km de Islandia en ISK (hasta 10, 20 y 30 días) y el tope de 3,5 a 10 t (island.is, 2026). */
const IS_KM = {moto: [8300, 12450, 14525], car: [13900, 20850, 24325], heavyMax: 46130};
/**
 * Tasa por km de Islandia para vehículos de fuera (island.is, 2026; dato IS.aduanas.coste): tramo fijo según los días,
 * hasta 30. {isk, doubt} o null sin motor. doubt: más de 3,5 t (34.475-46.130 ISK por 21 días o más según el peso; para
 * menos días y desde 10 t no hay cifra: se toma el tope) o más de 30 días (6,95 ISK por km: se toma el tramo fijo).
 */
export function icelandKmFee(V, days) {
  if (!hasEngine(V)) return null;
  const i = days <= 10 ? 0 : days <= 20 ? 1 : 2, long = days > 30;
  if (V.type === 'moto') return {isk: IS_KM.moto[i], doubt: long};
  if (heavy(V)) return {isk: IS_KM.heavyMax, doubt: true};
  return {isk: IS_KM.car[i], doubt: long};
}

/**
 * Peso por encima del cual la viñeta no vale en un país (vineta_max_kg), o solo para los matriculados como camión
 * (vineta_max_kg_camion, como en Eslovaquia, donde las autocaravanas de cualquier peso llevan viñeta). null si no hay.
 */
const vignetteMaxKg = (c, V) => val(`${c}.carreteras.vineta_max_kg`) ?? (V.type === 'camion' ? val(`${c}.carreteras.vineta_max_kg_camion`) ?? null : null);

/** El pase más barato de un tipo (kind: '', 'moto_', 'pesado_', 'remolque_' o 'pesado_remolque_') para d días: {local, cur}, o null. */
function cheapestPass(c, kind, d) {
  const passes = VIGNETTE_PASSES.map(([p, n]) => [datum(`${c}.carreteras.vineta_${kind}${p}`), n]).filter(([x]) => x && val(x.id) != null);
  if (!passes.length) return null;
  return {local: Math.min(...passes.map(([x, n]) => Math.ceil(d / n) * val(x.id))), cur: passes[0][0].currency || 'EUR'};
}

/**
 * Viñeta de un país para los días de estancia (al menos uno si solo pasas), en euros: la combinación más barata de
 * un mismo pase (días, semanas, meses o años). null si el país no tiene viñeta o el vehículo no la necesita (bici).
 * Con remolque, más su viñeta si el país la cobra aparte (vineta_remolque_…, como Moldavia).
 * Por encima del peso máximo de la viñeta (vignetteMaxKg; sin MMA apuntada, si es un camión) cuenta la tasa de pesados
 * por tiempo si la hay (vineta_pesado_…, con un mínimo por pago vineta_pesado_min, más el remolque si lo cobra aparte,
 * vineta_pesado_remolque_…, la U húngara): {eur, heavy: 'time'}. Si el país tiene viñeta de pesados sin precio conocido
 * (vineta_pesado_sin_precio), la de coche con {heavy: 'doubt'}; si se paga por km, {eur: null, heavy: true}.
 */
export function vignette(c, days, V) {
  if (!hasEngine(V)) return null;
  const max = vignetteMaxKg(c, V), moto = V.type === 'moto';
  let big = !moto && max != null && (+V.mma ? +V.mma > max : isTruck(V));
  const d = Math.max(1, +days || 0), tow = !moto && +V.trailer > 0;
  const unknown = big && !cheapestPass(c, 'pesado_', d) && val(`${c}.carreteras.vineta_pesado_sin_precio`) === true;
  if (unknown) big = false;
  const p = cheapestPass(c, moto ? 'moto_' : big ? 'pesado_' : '', d);
  if (!p) return big ? {eur: null, heavy: true} : null;
  const trailer = tow ? cheapestPass(c, big ? 'pesado_remolque_' : 'remolque_', d) : null;
  const local = Math.max(big ? val(`${c}.carreteras.vineta_pesado_min`) || 0 : 0, p.local) + (trailer?.local || 0);
  const eur = toEur(local, p.cur, c);
  return big ? {eur, heavy: 'time'} : unknown ? {eur, heavy: 'doubt'} : {eur};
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
    const vg = vignette(c, 1, V);
    const v = {c: cname(c), kg: fmt(vignetteMaxKg(c, V))};
    if (vg?.heavy) w.push(['warn', vg.heavy === 'time' ? t('rule.heavyCharge', v) : vg.heavy === 'doubt' ? t('rule.heavyDoubt', v) : t('rule.noVignette', v)]);
    const s = datum(`${c}.combustible.azufre`);
    if (s && V.fuel === 'gasoleo' && +V.year >= MODERN_DIESEL_YEAR)
      w.push(['warn', t('rule.sulphur', {c: cname(c), v: s.value, year: V.year, notes: s.notes, src: s.source_name})]);
  }
  if (V.rental && !isFoot(V) && (hasFerry || seq.some(c => !isEurope(c))))
    w.push(['bad', t('rule.rental', {src: RULE_SRC.alquiler.name})]);
  return w;
}
