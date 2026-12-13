// Tipos de vehículo: valores típicos para empezar, combustible, tracción y cómo se calcula la ruta.
// Los valores típicos son supuestos para no partir de cero, no datos medidos: se corrigen en Vehículo.

/** Combustibles: clave del dato de cada país (<país>.combustible.<clave>) y nombre. */
export const FUELS = {gasoleo: 'Gasóleo', gasolina: 'Gasolina'};

/** Peso (kg) por encima del cual se calcula la ruta como camión (restricciones de peso de las carreteras). */
export const HGV_KG = 3500;
/** Altura (m) por encima de la cual se calcula la ruta como camión (túneles y puentes bajos). */
export const HGV_HEIGHT = 3;

const T = (label, icon, awd, v) => ({label, icon, awd, v});
/** Cada tipo: nombre, icono, si suele ser 4x4 y sus valores típicos (todos los mismos campos, para que «Valores típicos» los cambie todos). */
export const VTYPES = {
  camion: T('Camión o bus 4x4', '🚚', true, {length: 7.5, width: 2.5, height: 3.5, mma: 12000, cons: 22, tanks: [300], reserve: 30, speed: 65, water: 200}),
  autocaravana: T('Autocaravana', '🚐', false, {length: 7, width: 2.3, height: 3, mma: 3500, cons: 11, tanks: [90], reserve: 10, speed: 75, water: 100}),
  furgoneta: T('Furgoneta camper', '🚐', false, {length: 6, width: 2.05, height: 2.65, mma: 3500, cons: 10, tanks: [75], reserve: 10, speed: 80, water: 80}),
  caravana: T('Coche con caravana', '🚙', false, {length: 11, width: 2.3, height: 2.6, mma: 3500, cons: 12, tanks: [60], reserve: 8, speed: 75, water: 40}),
  todoterreno: T('Todoterreno 4x4', '🛻', true, {length: 4.9, width: 1.9, height: 2.1, mma: 3000, cons: 13, tanks: [90], reserve: 10, speed: 75, water: 60}),
  coche: T('Coche', '🚗', false, {length: 4.5, width: 1.8, height: 1.5, mma: 1900, fuel: 'gasolina', cons: 7, tanks: [50], reserve: 7, speed: 85, water: null}),
  moto: T('Moto', '🏍️', false, {length: 2.3, width: 1, height: 1.4, mma: 450, fuel: 'gasolina', cons: 5, tanks: [20], reserve: 3, speed: 75, occupants: 1, water: 6})
};
/** Terrenos que un vehículo sin tracción 4x4 no debería pisar. */
export const AWD_TERRAINS = ['pista', 'arena', 'barro'];

export const vtype = V => VTYPES[V?.type] || VTYPES.camion;
/** Nombre del combustible del vehículo, en minúscula para usarlo dentro de una frase. */
export const fuelName = V => (FUELS[V?.fuel] || FUELS.gasoleo).toLowerCase();
/** ¿Es 4x4? Lo que diga el vehículo y, si no lo dice, lo típico de su tipo. */
export const isAwd = V => V.awd ?? vtype(V).awd;

/** Valores típicos de un tipo (para un vehículo nuevo o para «Aplicar valores típicos»). */
export const typePreset = type => ({type, awd: null, fuel: 'gasoleo', occupants: 2, ...VTYPES[type].v});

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
