// Límites de velocidad genéricos de cada país según el tipo de vehículo (pedido por Manu 2026-12-18 para el modo
// conducción). Solo de fuentes oficiales: la Comisión Europea (Your Europe) en los países de la UE y Suiza y GOV.UK
// en el Reino Unido. En el resto no hay una fuente oficial que la app pueda citar: se dice y no se inventa.
// Sin DOM: se prueba con node --test.
import {hasEngine, vtype} from './vehicles.js';

const YE = (c, date) => ({name: 'Comisión Europea, Your Europe: normas de tráfico', // i18n: no (nombre de la fuente)
  url: `https://europa.eu/youreurope/citizens/travel/driving-abroad/road-rules-and-safety/${c}/index_en.htm`, date});
/**
 * Por país: [ciudad, carretera, autopista o vía rápida] en km/h (mph en el Reino Unido) de cada clase: car (turismo y
 * furgoneta de hasta 3,5 t), moto, trailer (con remolque, hasta 3,5 t), heavy (más de 3,5 t; heavy12 más de 12 t si la
 * fuente lo separa) y motorhome (autocaravana pesada, solo si la fuente la da). «a/b»: la fuente da dos límites
 * (por ejemplo autopista y vía rápida, o según la señal) sin decir cuál es cuál: se enseñan los dos como dato dudoso.
 * «—»: la fuente no da ese límite.
 */
export const SPEED = {
  // España: 30 en calles de un carril por sentido y 50 con dos o más (lo dice la fuente: no es dudoso)
  ES: {src: YE('spain', '2026-10-01'), sure: true, car: ['30/50', 90, 120], moto: ['30/50', 90, 120], trailer: ['30/50', 80, 90], heavy: ['30/50', 80, 90]},
  FR: {src: YE('france', '2024-09-18'), car: [50, '80/90', '130/110'], moto: [50, '80/90', '130/110'], heavy: [50, 80, '90/80']},
  PT: {src: YE('portugal', '2024-09-18'), car: [50, 90, '120/100'], moto: [50, 90, '120/100'], trailer: [50, 70, '100/80'], heavy: [50, 80, '90/80']},
  IT: {src: YE('italy', '2024-09-18'), car: [50, 90, 130], moto: [50, 90, 130], trailer: [50, 70, 80], heavy: [50, 80, 100], heavy12: [50, 70, 80]},
  SI: {src: YE('slovenia', '2024-09-18'), car: [50, 90, '130/110'], moto: [50, 90, '130/110'], trailer: [50, 90, 100], heavy: [50, 80, '90/80']},
  HR: {src: YE('croatia', '2024-09-18'), car: [50, 90, 130], moto: [50, 90, 130], trailer: [50, 80, 90], heavy: [50, 80, 90]},
  BG: {src: YE('bulgaria', '2024-09-18'), car: [50, 90, '140/120'], moto: [50, 80, '100/90'], trailer: [50, 70, '100/90'], heavy: [50, 80, '100/90']},
  GR: {src: YE('greece', '2026-10-01'), car: [50, 90, '130/110'], moto: [50, 90, '130/110'], trailer: [50, 80, '100/90'], heavy: [50, 80, '85/80']},
  AT: {src: YE('austria', '2024-10-29'), car: [50, 100, 130], moto: [50, 100, 130], trailer: [50, '70/80', '80/100'], heavy: [50, 70, 80]},
  CH: {src: YE('switzerland', '2024-09-18'), car: [50, 80, '120/100'], moto: [50, 80, '120/100'], trailer: [50, 80, 80], heavy: [50, 80, 80]},
  // Alemania: 130 en autopista es recomendado (no hay límite general); más de 7,5 t, 60 fuera de poblado
  DE: {src: YE('germany', '2025-07-01'), car: [50, 100, 130], moto: [50, 100, 130], trailer: [50, 80, 80], heavy: [50, 80, 80], heavy7: [50, 60, 80]},
  // Bélgica: fuera de poblado 70 en Flandes y 90 en Valonia y Bruselas
  BE: {src: YE('belgium', '2024-09-18'), car: [50, '70/90', 120], moto: [50, '70/90', 120], trailer: [50, '70/90', 120], heavy: [50, '70/90', 90], heavy7: [50, 60, 90]},
  // Países Bajos: la fuente da el límite de autopista en una imagen sin número (100 de día y 130 de noche, según la señal)
  NL: {src: YE('netherlands', '2024-09-18'), car: [50, 80, '100/130'], moto: [50, 80, '100/130'], trailer: [50, 80, 90], heavy: [50, 80, 80]},
  LU: {src: YE('luxembourg', '2024-09-18'), car: [50, 90, 130], moto: [50, 90, 130], trailer: [50, 75, 90], heavy: [50, 75, 90]},
  DK: {src: YE('denmark', '2025-04-24'), car: [50, 80, 130], moto: [50, 80, 130], trailer: [50, 80, 80], heavy: [50, 80, 80]},
  IE: {src: YE('ireland', '2024-09-18'), car: [50, '80/100', 120], moto: [50, '80/100', 120], trailer: [50, 80, 80], heavy: [50, 80, 90]},
  SE: {src: YE('sweden', '2024-09-18'), car: [50, 70, 110], moto: [50, 70, 110], trailer: [50, 70, 80], heavy: [50, 70, 90]},
  // Finlandia: la fuente no da número en autopista para coches y motos (120 en verano y 100 en invierno, según la señal)
  FI: {src: YE('finland', '2024-09-18'), car: [50, 80, '100/120'], moto: [50, 80, '100/120'], trailer: [50, 80, 80], heavy: [50, 80, 80]},
  NO: {src: YE('norway', '2024-09-18'), car: [50, 80, 100], moto: [50, 80, 100], trailer: [50, 80, 80], heavy: [50, 80, 80]},
  // Polonia: 140 en autopista y 120 en vía rápida de doble calzada (la fuente los separa, pero la app solo tiene una columna)
  PL: {src: YE('poland', '2024-09-18'), car: [50, 90, '140/120'], moto: [50, 90, '140/120'], trailer: [50, 70, 80], heavy: [50, 70, 80]},
  CZ: {src: YE('czechia', '2024-09-18'), car: [50, 90, '130/110'], moto: [50, 90, '130/110'], heavy: [50, 80, 80]},
  SK: {src: YE('slovakia', '2024-09-18'), car: [50, 90, 130], moto: [50, 90, 130], trailer: [50, 90, 90], heavy: [50, 90, 90]},
  HU: {src: YE('hungary', '2024-09-18'), car: [50, 90, '130/110'], moto: [50, 90, '130/110'], trailer: [50, 70, 80], heavy: [50, 70, 80]},
  // Lituania: 130 en autopista de abril a octubre y 110 de noviembre a marzo; 70 en carreteras sin asfaltar
  LT: {src: YE('lithuania', '2026-04-24'), car: [50, '90/70', '130/110'], moto: [50, '90/70', '130/110'], trailer: [50, '90/70', 90], heavy: [50, '80/70', 90]},
  // Letonia: la fuente no da límite de autopista (casi no hay): «—»; la fila de pesados es la de más de 7,5 t
  LV: {src: YE('latvia', '2024-09-18'), car: [50, '90/80', '—'], moto: [50, '90/80', '—'], trailer: [50, 80, '—'], heavy: [50, 80, '—']},
  // Estonia: 110 en verano en las vías de doble calzada
  EE: {src: YE('estonia', '2024-09-18'), car: [50, 90, '90/110'], moto: [50, 90, '90/110'], trailer: [50, 90, 90], heavy: [50, 90, 90]},
  RO: {src: YE('romania', '2024-09-18'), car: [50, '100/90', 130], moto: [50, '100/90', 130], trailer: [50, '90/80', 120], heavy: [50, '90/80', 110]},
  CY: {src: YE('cyprus', '2024-09-18'), car: [50, 80, 100], moto: [50, 80, 100], trailer: [50, 80, 100], heavy: [50, 64, 80]},
  // Malta: las furgonetas de hasta 3,5 t tienen los límites de los pesados (40/60/60), que la app no separa
  MT: {src: YE('malta', '2024-09-18'), car: [50, 80, 80], moto: [50, 80, 80], trailer: [40, 60, 60], heavy: [40, 60, 60]},
  // GOV.UK: carretera de un carril por sentido / de dos (60/70 mph); camiones de más de 7,5 t en Inglaterra y Gales
  GB: {src: {name: 'GOV.UK, Speed limits', url: 'https://www.gov.uk/speed-limits', date: '2026-12-18'}, unit: 'mph', sure: true, // i18n: no
    car: [30, '60/70', 70], moto: [30, '60/70', 70], trailer: [30, '50/60', 60], heavy: [30, '50/60', 70], heavy7: [30, '50/60', 60], motorhome: [30, '50/60', 70]}
};
/** Países donde los límites los pone cada estado o provincia: no hay uno del país. */
export const BY_STATE = ['US', 'CA', 'MX'];

/** Clase del vehículo para los límites: null en bici; moto; trailer (con remolque); heavy (más de 3,5 t de MMA); car. */
export function speedClass(V) {
  if (!hasEngine(V)) return null;
  if (V.type === 'moto') return 'moto';
  if (+V.mma > 3500) return 'heavy';
  if (V.type === 'caravana' || +V.trailer > 0) return 'trailer';
  return 'car';
}

/**
 * Límites del país cc para el vehículo V: {vals: [ciudad, carretera, autopista], unit, src, doubt, row} o
 * {none: 'bike' | 'state' | 'class' | 'country'} si no hay dato. doubt: lista de motivos ('pair': dos valores sin decir
 * cuál es cuál; 'motorhome': la fuente da el de camiones y tu vehículo es una autocaravana o camper pesado;
 * 'gb': más de 7,5 t en el Reino Unido, donde Escocia tiene otros límites de camión y GOV.UK no da autocaravanas tan pesadas).
 */
export function speedLimits(cc, V) {
  const k = speedClass(V);
  if (!k) return {none: 'bike'};
  if (BY_STATE.includes(cc)) return {none: 'state'};
  const C = SPEED[cc];
  if (!C) return {none: 'country'};
  const mma = +V.mma || 0, truck = vtype(V).kind === 'truck' && V.type !== 'camper';
  const row = k !== 'heavy' ? k
    : !truck && C.motorhome ? 'motorhome'
      : mma > 12000 && C.heavy12 ? 'heavy12' : mma > 7500 && C.heavy7 ? 'heavy7' : 'heavy';
  const vals = C[row];
  if (!vals) return {none: 'class'};
  const doubt = [];
  if (!C.sure && vals.some(v => String(v).includes('/'))) doubt.push('pair');
  if (row === 'heavy' && !truck) doubt.push('motorhome');
  if (cc === 'GB' && mma > 7500) doubt.push('gb'); // Escocia: camiones más lentos; autocaravanas de más de 7,5 t sin fila propia
  return {vals, unit: C.unit || 'km/h', src: C.src, doubt, row}; // i18n: no (unidad)
}
