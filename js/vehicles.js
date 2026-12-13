// Tipos de vehículo: valores típicos para empezar, combustible, tracción y cómo se calcula la ruta.
// Los valores típicos son supuestos para no partir de cero, no datos medidos: se corrigen en Vehículo.

/** Combustibles: clave del dato de cada país (<país>.combustible.<clave>) y nombre. */
export const FUELS = {gasoleo: 'Gasóleo', gasolina: 'Gasolina'};

/** Peso (kg) por encima del cual se calcula la ruta como camión (restricciones de peso de las carreteras). */
export const HGV_KG = 3500;
/** Altura (m) por encima de la cual se calcula la ruta como camión (túneles y puentes bajos). */
export const HGV_HEIGHT = 3;

/** sites: categorías de sitios útiles que se eligen al crear un vehículo de ese tipo (perfil de viajero). */
const T = (label, icon, awd, v, sites = ['pernocta', 'agua', 'vaciado']) => ({label, icon, awd, v, sites});
/** Reparto típico de las noches en %: camping (o área de pago), libre (gratis) y hotel. */
const N = (camping, libre, hotel) => ({camping, libre, hotel});
export const NIGHTS = {camping: 'Camping o área de pago', libre: 'Libre (gratis)', hotel: 'Hotel o alojamiento'};
/** Cada tipo: nombre, icono, si suele ser 4x4 y sus valores típicos (todos los mismos campos, para que «Valores típicos» los cambie todos). */
export const VTYPES = {
  camion: T('Camión o bus 4x4', '🚚', true, {length: 7.5, width: 2.5, height: 3.5, mma: 12000, cons: 22, tanks: [300], reserve: 30, speed: 65, water: 200, nights: N(50, 50, 0)}),
  autocaravana: T('Autocaravana', '🚐', false, {length: 7, width: 2.3, height: 3, mma: 3500, cons: 11, tanks: [90], reserve: 10, speed: 75, water: 100, nights: N(60, 40, 0)}),
  furgoneta: T('Furgoneta camper', '🚐', false, {length: 6, width: 2.05, height: 2.65, mma: 3500, cons: 10, tanks: [75], reserve: 10, speed: 80, water: 80, nights: N(50, 50, 0)}),
  caravana: T('Coche con caravana', '🚙', false, {length: 11, width: 2.3, height: 2.6, mma: 3500, trailer: 1300, cons: 12, tanks: [60], reserve: 8, speed: 75, water: 40, nights: N(90, 10, 0)}),
  todoterreno: T('Todoterreno 4x4', '🛻', true, {length: 4.9, width: 1.9, height: 2.1, mma: 3000, cons: 13, tanks: [90], reserve: 10, speed: 75, water: 60, nights: N(60, 40, 0)}, ['pernocta', 'agua', 'taller']),
  coche: T('Coche', '🚗', false, {length: 4.5, width: 1.8, height: 1.5, mma: 1900, fuel: 'gasolina', cons: 7, tanks: [50], reserve: 7, speed: 85, water: null, nights: N(0, 0, 100)}, ['hotel', 'dinero']),
  moto: T('Moto', '🏍️', false, {length: 2.3, width: 1, height: 1.4, mma: 450, fuel: 'gasolina', cons: 5, tanks: [20], reserve: 3, speed: 75, occupants: 1, water: 6, nights: N(40, 0, 60)}, ['hotel', 'pernocta', 'taller'])
};
/** Terrenos que un vehículo sin tracción 4x4 no debería pisar. */
export const AWD_TERRAINS = ['pista', 'arena', 'barro'];

export const vtype = V => VTYPES[V?.type] || VTYPES.camion;
/** Nombre del combustible del vehículo, en minúscula para usarlo dentro de una frase. */
export const fuelName = V => (FUELS[V?.fuel] || FUELS.gasoleo).toLowerCase();
/** ¿Es 4x4? Lo que diga el vehículo y, si no lo dice, lo típico de su tipo. */
export const isAwd = V => V.awd ?? vtype(V).awd;

/** Valores típicos de un tipo (para un vehículo nuevo o para «Aplicar valores típicos»). */
export const typePreset = type => ({type, awd: null, fuel: 'gasoleo', occupants: 2, trailer: null, ...VTYPES[type].v});

/** Perfil de ruta: camión si pesa o mide más de lo que admite un turismo; si no, coche. */
export const routeProfile = V => V.type === 'camion' || +V.mma > HGV_KG || +V.height > HGV_HEIGHT ? 'hgv' : 'car';

/** Combustible guardado como texto libre en versiones antiguas («gasóleo», «Diesel», «gasolina 95»…) → clave. */
export const fuelKey = s => FUELS[s] ? s : /gasolin|petrol|benzin|essence|nafta/i.test(s || '') ? 'gasolina' : 'gasoleo';

/**
 * Avisos de la ruta según el vehículo: tramos de pista o arena sin 4x4, y gasolina donde solo
 * está comprobado el gasóleo (las gasolineras conocidas del Sáhara y Mauritania).
 */
export function vehicleWarnings(V, legs, fuelGap) {
  const w = [], bad = isAwd(V) ? [] : legs.filter(r => AWD_TERRAINS.includes(r.l.terrain));
  if (bad.length) {
    const list = bad.slice(0, 4).map(r => `${r.A.name} → ${r.B.name}`).join(', ') + (bad.length > 4 ? '…' : '');
    w.push(['bad', `${bad.length} tramo${bad.length > 1 ? 's' : ''} de pista o arena y tu vehículo no es 4x4 (${list}). Busca una alternativa asfaltada o cambia el tipo de vía si sabes que está asfaltado.`]);
  }
  if (V.fuel === 'gasolina' && fuelGap?.along.some(x => x.scarce))
    w.push(['warn', 'Dato dudoso: las gasolineras del Sáhara y de Mauritania están comprobadas para gasóleo; la gasolina puede faltar en las pequeñas. Lleva un bidón.']);
  return w;
}

/** Reparto de las noches del vehículo en fracciones que suman 1 (sin reparto: todas en camping, como antes). */
export function nightMix(V) {
  const n = V.nights || {}, t = Object.keys(NIGHTS).reduce((a, k) => a + Math.max(0, +n[k] || 0), 0);
  return t ? Object.fromEntries(Object.keys(NIGHTS).map(k => [k, Math.max(0, +n[k] || 0) / t])) : {camping: 1, libre: 0, hotel: 0};
}

/**
 * Clase de peaje de las autopistas de Marruecos (ADM): 1 = 2 ejes y hasta 1,30 m de alto sobre el eje delantero
 * (coches, motos), 2 = 2 ejes y más alto, o más de 2 ejes y bajo (furgonetas, autocaravanas, coche con caravana),
 * 3 = más de 2 ejes y alto (camiones grandes, autobuses). La que pongas en el vehículo manda.
 */
export function tollClass(V) {
  if (+V.tollClass) return +V.tollClass;
  if (['moto', 'coche', 'todoterreno'].includes(V.type)) return 1;
  return V.type === 'camion' && +V.axles > 2 ? 3 : 2;
}

/**
 * Clase de ferri según la tarifa oficial de La Méridionale (Marsella–Tánger Med, 2026), con lo que cuesta cada una
 * frente a un coche bajo de hasta 4,5 m (55 € de mínimo): moto 28, coche bajo 55 (60 si es más largo), coche de
 * 1,80-2,50 m 61 (66), furgoneta o autocaravana de 1,80-2,50 m 98 y vehículo de más de 2,50 m 146.
 */
export const FERRY_CLASSES = {
  moto: {label: 'moto', k: 28 / 55}, coche: {label: 'coche bajo', k: 1}, cocheLargo: {label: 'coche bajo de más de 4,5 m', k: 60 / 55},
  cocheAlto: {label: 'coche de 1,80-2,50 m', k: 61 / 55}, cocheAltoLargo: {label: 'coche de 1,80-2,50 m y más de 4,5 m', k: 66 / 55},
  camper: {label: 'furgoneta o autocaravana de hasta 2,50 m', k: 98 / 55}, alto: {label: 'vehículo de más de 2,50 m', k: 146 / 55}
};
export const FERRY_CLASS_SRC = {name: 'La Méridionale – tarifa oficial Marruecos 2026 (relación entre clases)', url: 'https://www.lameridionale.fr/sites/default/files/media/document/2026-03/2603_laMeridionale_grille_tarifaire-Maroc.pdf'};
export function ferryClass(V) {
  const h = +V.height || 0, long = (+V.length || 0) > 4.5;
  if (V.type === 'moto') return 'moto';
  if (h > 2.5) return 'alto';
  if (['autocaravana', 'furgoneta', 'caravana', 'camion'].includes(V.type) && h >= 1.8) return 'camper';
  if (h >= 1.8) return long ? 'cocheAltoLargo' : 'cocheAlto';
  return long ? 'cocheLargo' : 'coche';
}

/** Talleres que se buscan en OpenStreetMap: de camión, de moto o de coche (también furgonetas y autocaravanas de hasta 3,5 t). */
export const SHOP_LABELS = {camion: 'de camión', coche: 'de coche', moto: 'de moto'};
export const shopKind = V => V.type === 'moto' ? 'moto' : V.type === 'camion' || +V.mma > HGV_KG ? 'camion' : 'coche';
