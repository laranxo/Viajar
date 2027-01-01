// Tipos de vehículo: valores típicos para empezar, combustible, tracción y cómo se calcula la ruta.
// Los valores típicos son supuestos para no partir de cero, no datos medidos: se corrigen en Vehículo.
import {t, labels} from './i18n.js';

/** Combustibles: clave del dato de cada país (<país>.combustible.<clave>) y nombre. */
export const FUELS = labels('fuel', ['gasoleo', 'gasolina']); // i18n: claves fuel.*

/** Peso (kg) por encima del cual se calcula la ruta como camión (restricciones de peso de las carreteras). */
export const HGV_KG = 3500;
/** Altura (m) por encima de la cual se calcula la ruta como camión (túneles y puentes bajos). */
export const HGV_HEIGHT = 3;

/**
 * sites: categorías de sitios útiles que se eligen al crear un vehículo de ese tipo (perfil de viajero). label: vtype.<id>.
 * kind: 'truck' (camión: ruta, viñetas, peajes y talleres de camión), 'bike' o 'foot' (sin motor: sin combustible, peajes ni permiso).
 */
/** group: grupo para Navegar y el roadbook (drive.js): truck, home, car, awd, moto o bike; datos de serie, avisos y forma del roadbook. */
const T = (id, icon, awd, {nights, ...v}, sites = ['pernocta', 'agua', 'vaciado'], kind = '', group = 'truck') =>
  ({icon, awd, v, nights, sites, kind, group, get label() { return t(`vtype.${id}`); }}); // i18n: claves vtype.*
/**
 * Reparto típico de las noches en %: camping (o área de pago), libre (gratis) y hotel. Es de cómo se viaja, no del
 * vehículo: se guarda en S.settings.nights (Presupuesto › Parámetros) y el tipo solo lo propone en el primer uso (travelProfile).
 */
const N = (camping, libre, hotel) => ({camping, libre, hotel});
export const NIGHTS = labels('night', ['camping', 'libre', 'hotel']); // i18n: claves night.*
/** Cada tipo: nombre, icono, si suele ser 4x4 y sus valores típicos (todos los mismos campos, para que «Valores típicos» los cambie todos). */
export const VTYPES = {
  camion: T('camion', '🚚', true, {length: 7.5, width: 2.5, height: 3.5, mma: 12000, cons: 22, tanks: [300], reserve: 30, speed: 65, water: 200, nights: N(50, 50, 0)}, undefined, 'truck', 'truck'),
  // camión camper (célula sobre chasis de camión de 7,5 t, el límite del permiso C1); el 4x4 se elige en Vehículo
  camper: T('camper', '🚛', false, {length: 7, width: 2.45, height: 3.4, mma: 7490, cons: 20, tanks: [200], reserve: 20, speed: 70, water: 150, nights: N(30, 70, 0)}, ['pernocta', 'agua', 'vaciado', 'taller'], 'truck', 'home'),
  autocaravana: T('autocaravana', '🚐', false, {length: 7, width: 2.3, height: 3, mma: 3500, cons: 11, tanks: [90], reserve: 10, speed: 75, water: 100, nights: N(60, 40, 0)},
    undefined, '', 'home'),
  furgoneta: T('furgoneta', '🚐', false, {length: 6, width: 2.05, height: 2.65, mma: 3500, cons: 10, tanks: [75], reserve: 10, speed: 80, water: 80, nights: N(50, 50, 0)}, undefined, '', 'home'),
  caravana: T('caravana', '🚙', false, {length: 11, width: 2.3, height: 2.6, mma: 3500, trailer: 1300, cons: 12, tanks: [60], reserve: 8, speed: 75, water: 40, nights: N(90, 10, 0)},
    undefined, '', 'home'),
  todoterreno: T('todoterreno', '🛻', true, {length: 4.9, width: 1.9, height: 2.1, mma: 3000, cons: 13, tanks: [90], reserve: 10, speed: 75, water: 60, nights: N(60, 40, 0)}, ['pernocta', 'agua', 'taller'], '', 'awd'),
  coche: T('coche', '🚗', false, {length: 4.5, width: 1.8, height: 1.5, mma: 1900, fuel: 'gasolina', cons: 7, tanks: [50], reserve: 7, speed: 85, water: null, nights: N(0, 0, 100)}, ['hotel', 'dinero'], '', 'car'),
  moto: T('moto', '🏍️', false, {length: 2.3, width: 1, height: 1.4, mma: 450, fuel: 'gasolina', cons: 5, tanks: [20], reserve: 3, speed: 75, occupants: 1, water: 6, nights: N(40, 0, 60)}, ['hotel', 'pernocta', 'taller'], '', 'moto'),
  // bicicleta de viaje con alforjas: sin combustible; mma = ciclista + bici + equipaje
  bici: T('bici', '🚲', false, {length: 1.9, width: 0.7, height: 1.2, mma: 130, cons: 0, tanks: [], reserve: 0, speed: 15, occupants: 1, water: 4, nights: N(50, 30, 20)}, ['pernocta', 'agua', 'comida', 'hotel'], 'bike', 'bike'),
  // a pie con mochila: mma = persona + mochila; speed = media del día con paradas (los km al día salen de ella); en Navegar, como la bici
  pie: T('pie', '🥾', false, {length: 0.5, width: 0.6, height: 1.8, mma: 90, cons: 0, tanks: [], reserve: 0, speed: 4, occupants: 1, water: 3,
    nights: N(40, 30, 30)}, ['pernocta', 'agua', 'refugio', 'comida'], 'foot', 'foot')
};
/** Terrenos que un vehículo sin tracción 4x4 no debería pisar. */
export const AWD_TERRAINS = ['pista', 'arena', 'barro'];

/** Tipo del vehículo (VTYPES), o camión si no tiene uno válido. */
export const vtype = V => VTYPES[V?.type] || VTYPES.camion;
/** Nombre del combustible del vehículo para usarlo dentro de una frase («gasóleo»). */
export const fuelName = V => t(`fuel.in.${FUELS[V?.fuel] ? V.fuel : 'gasoleo'}`);
/** ¿Es 4x4? Lo que diga el vehículo y, si no lo dice, lo típico de su tipo. */
export const isAwd = V => V.awd ?? vtype(V).awd;
/** ¿Es un camión (también el camión camper)? */
export const isTruck = V => vtype(V).kind === 'truck';
/** Tipos sin motor: su kind es también su perfil de ruta y el valor su clave de ferri y de tiendas. */
const MUSCLE = {bike: 'bici', foot: 'pie'};
/** ¿Tiene motor? En bici o a pie no se gasta combustible, no se pagan peajes ni viñetas y no hace falta permiso. */
export const hasEngine = V => !(vtype(V).kind in MUSCLE);
/** ¿Va a pie? */
export const isFoot = V => vtype(V).kind === 'foot';

/** Valores típicos de un tipo (para un vehículo nuevo o para «Aplicar valores típicos»). Copia: editar las noches o los depósitos no cambia el tipo. */
/**
 * Perfil de viajero de un tipo de vehículo, al elegirlo en el primer uso (js/onboard.js): qué sitios útiles buscar en la
 * ruta y el reparto típico de las noches. Se cambian luego en Mapa o En ruta (sitios) y en Presupuesto (noches).
 */
export function travelProfile(st, type) {
  const vt = VTYPES[type];
  st.siteCats = [...vt.sites];
  st.nights = {...vt.nights};
}

/** Valores típicos de un tipo de vehículo (medidas, consumo, depósitos…), copia propia para poder cambiarlos. */
export const typePreset = type => ({type, awd: null, fuel: 'gasoleo', occupants: 2, trailer: null, ...structuredClone((VTYPES[type] || VTYPES.camion).v)});
/** Datos con número típico de un tipo: los que se marcan como estimados (V.est) hasta que pones los tuyos. */
export const estKeys = type => Object.entries((VTYPES[type] || VTYPES.camion).v).filter(([k, x]) => x != null && !['nights', 'fuel'].includes(k)).map(([k]) => k);
/** ¿Lleva aún el valor típico que puso la app? Con uno guardado de antes no se sabe: sin marca. */
export const isEst = (V, k) => Array.isArray(V.est) && V.est.includes(k);
/** El dato ya es tuyo: deja de estar marcado como estimado (sin k, todos). */
export const ownData = (V, k) => { if (Array.isArray(V.est)) V.est = k ? V.est.filter(x => x !== k) : []; };
/**
 * Cambia el tipo de un vehículo. El combustible pasa al típico del tipo nuevo (la moto y el coche, gasolina) salvo que lo
 * hayas elegido tú en Vehículo (fuelMine) o el tipo nuevo no lleve motor. Los datos aún estimados (V.est) pasan a los del tipo
 * nuevo; los tuyos no se tocan.
 */
export function setType(V, type) {
  if (!V.fuelMine && VTYPES[type] && VTYPES[type].kind !== 'bike' && VTYPES[type].kind !== 'foot') V.fuel = typePreset(type).fuel;
  if (Array.isArray(V.est)) {
    const P = typePreset(type);
    for (const k of V.est) V[k] = P[k] ?? null;
    V.est = estKeys(type).filter(k => V.est.includes(k) || V[k] == null);
    for (const k of V.est) V[k] = P[k];
  }
  V.type = type;
  return V;
}

/** Perfil de ruta: bici, a pie; camión si lo es o pesa o mide más de lo que admite un turismo; si no, coche. */
export const routeProfile = V => !hasEngine(V) ? vtype(V).kind : isTruck(V) || +V.mma > HGV_KG || +V.height > HGV_HEIGHT ? 'hgv' : 'car';

/** Combustible guardado como texto libre en versiones antiguas («gasóleo», «Diesel», «gasolina 95»…) → clave. */
export const fuelKey = s => FUELS[s] ? s : /gasolin|petrol|benzin|essence|nafta/i.test(s || '') ? 'gasolina' : 'gasoleo';

/**
 * Avisos de la ruta según el vehículo: tramos de pista o arena sin 4x4, y gasolina donde solo
 * está comprobado el gasóleo (las gasolineras conocidas del Sáhara y Mauritania).
 */
export function vehicleWarnings(V, legs, fuelGap) {
  const w = [], bad = isAwd(V) || !hasEngine(V) ? [] : legs.filter(r => AWD_TERRAINS.includes(r.l.terrain));
  if (bad.length) {
    const legs = bad.slice(0, 4).map(r => `${r.A.name} → ${r.B.name}`).join(', ') + (bad.length > 4 ? '…' : '');
    w.push(['bad', t('veh.w.awd', {n: bad.length, legs})]);
  }
  if (V.fuel === 'gasolina' && fuelGap?.along.some(x => x.scarce)) w.push(['warn', t('veh.w.petrol')]);
  return w;
}

/** Reparto de las noches (S.settings.nights) en fracciones que suman 1 (sin reparto: todas en camping, como antes). */
export function nightMix(n = {}) {
  n ||= {};
  const t = Object.keys(NIGHTS).reduce((a, k) => a + Math.max(0, +n[k] || 0), 0);
  return t ? Object.fromEntries(Object.keys(NIGHTS).map(k => [k, Math.max(0, +n[k] || 0) / t])) : {camping: 1, libre: 0, hotel: 0};
}

/**
 * Clase de peaje de las autopistas de Marruecos (ADM): 1 = 2 ejes y hasta 1,30 m de alto sobre el eje delantero
 * (coches, motos; las bicis no entran: 0), 2 = 2 ejes y más alto, o más de 2 ejes y bajo (furgonetas, autocaravanas, coche con caravana),
 * 3 = más de 2 ejes y alto (camiones grandes, autobuses). La que pongas en el vehículo manda.
 */
export function tollClass(V) {
  if (!hasEngine(V)) return 0;
  if (+V.tollClass) return +V.tollClass;
  if (['moto', 'coche', 'todoterreno'].includes(V.type)) return 1;
  return isTruck(V) && +V.axles > 2 ? 3 : 2;
}

/**
 * Precio de un peaje de la base (tolls) para el vehículo: la moto, su precio aparte si lo hay (moto); el resto, por clase
 * (classes[tollClass − 1], como en Marruecos o en las autopistas polacas; las clases de más, por ejes), por el largo si el
 * peaje cobra por largo (by_length: límites en m, como el puente de Storebælt: hasta 6, 6-10, más de 10) o por la MMA
 * (by_mma, Japón). Sin clase que encaje, el precio general (cost).
 */
export function tollPrice(toll, V) {
  if (V.type === 'moto' && toll.moto != null) return toll.moto;
  if (toll.by_length) return toll.classes[toll.by_length.filter(m => +V.length > m).length] ?? toll.cost;
  // por peso (by_mma: límites en kg, como NEXCO en Japón: hasta 3,5 t, hasta 8 t, 8 t o más; con 4 ejes o más, la cuarta clase)
  if (toll.by_mma && +V.mma) return toll.classes[+V.axles >= 4 && toll.classes.length > 3 ? 3 : toll.by_mma.filter(m => +V.mma > m).length] ?? toll.cost;
  const c = tollClass(V);
  // con más clases que las tres de siempre, las siguientes son de 4 y 5 ejes o más (Corea)
  return toll.classes?.[c === 3 && toll.classes.length > 3 ? Math.min(toll.classes.length, +V.axles) - 1 : c - 1] ?? toll.cost;
}

/**
 * Clase de ferri según la tarifa oficial de La Méridionale (Marsella–Tánger Med, 2026), con lo que cuesta cada una
 * frente a un coche bajo de hasta 4,5 m (55 € de mínimo): moto 28, coche bajo 55 (60 si es más largo), coche de
 * 1,80-2,50 m 61 (66), furgoneta o autocaravana de 1,80-2,50 m 98, vehículo de más de 2,50 m 146, bicicleta 15 (precio fijo)
 * y pasajero adulto sin vehículo 32 (a pie).
 */
const FC = (id, k) => ({k, get label() { return t(`ferryCls.${id}`); }}); // i18n: claves ferryCls.*
export const FERRY_CLASSES = {pie: FC('pie', 32 / 55),
  bici: FC('bici', 15 / 55), moto: FC('moto', 28 / 55), coche: FC('coche', 1), cocheLargo: FC('cocheLargo', 60 / 55), cocheAlto: FC('cocheAlto', 61 / 55),
  cocheAltoLargo: FC('cocheAltoLargo', 66 / 55), camper: FC('camper', 98 / 55), alto: FC('alto', 146 / 55)};
export const FERRY_CLASS_SRC = {get name() { return t('ferryCls.src'); }, url: 'https://www.lameridionale.fr/sites/default/files/media/document/2026-03/2603_laMeridionale_grille_tarifaire-Maroc.pdf'};
/**
 * ¿Se duerme dentro? Camión, autocaravana, furgoneta o caravana: a los que afecta «no admite autocaravanas» en un sitio.
 * Un convoy (envelope en js/convoy.js) lo dice en V.livesIn si lo cumple cualquiera de sus vehículos.
 */
export const livesIn = V => V.livesIn ?? (isTruck(V) || ['autocaravana', 'furgoneta', 'caravana'].includes(V.type));

/** Clase del vehículo en las tarifas de ferri (FERRY_CLASSES), por motor, tipo, altura y largo. */
export function ferryClass(V) {
  const h = +V.height || 0, long = (+V.length || 0) > 4.5;
  if (!hasEngine(V)) return MUSCLE[vtype(V).kind];
  if (V.type === 'moto') return 'moto';
  if (h > 2.5) return 'alto';
  if ((isTruck(V) || ['autocaravana', 'furgoneta', 'caravana'].includes(V.type)) && h >= 1.8) return 'camper';
  if (h >= 1.8) return long ? 'cocheAltoLargo' : 'cocheAlto';
  return long ? 'cocheLargo' : 'coche';
}

/** Talleres que se buscan en OpenStreetMap: de camión, de moto, de bici, de coche (también furgonetas y autocaravanas de hasta
 * 3,5 t) o, a pie, tiendas de montaña. */
export const SHOP_LABELS = labels('shop', ['camion', 'coche', 'moto', 'bici', 'pie']); // i18n: claves shop.*
/** Qué talleres buscar en OpenStreetMap para el vehículo: 'pie', 'bici', 'moto', 'camion' (camión o más de 3,5 t) o 'coche'. */
export const shopKind = V => !hasEngine(V) ? MUSCLE[vtype(V).kind] : V.type === 'moto' ? 'moto' : isTruck(V) || +V.mma > HGV_KG ? 'camion' : 'coche';
