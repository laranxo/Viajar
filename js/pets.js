// De viaje con perro, gato o hurón: qué pide cada país de la ruta y, sobre todo, qué hace falta para VOLVER a la UE, que
// es lo que más se olvida (desde muchos países hace falta un análisis de sangre hecho meses antes de salir). Es la idea
// de los perros en el overland de Norteamérica (CDC) llevada a todos los países con fuentes oficiales.
// Sin DOM ni red: tablas con su fuente y el plan para los países de una ruta.
import {EU_MEMBERS} from './countries.js';

/** Fuentes oficiales (consultadas el 2026-12-17). */
export const PET_SRC = {
  eu: {name: 'Your Europe (European Commission)', url: 'https://europa.eu/youreurope/citizens/travel/carry/animal-plant/index_en.htm'}, // i18n: no
  list: {name: 'European Commission, Regulation (EU) 2026/636', url: 'https://food.ec.europa.eu/animals/movement-pets/eu-legislation/listing-territories-and-non-eu-countries_en'}, // i18n: no
  tape: {name: 'Delegated Regulation (EU) No 1152/2011', url: 'https://eur-lex.europa.eu/eli/reg_del/2011/1152/oj'}, // i18n: no
  us: {name: 'CDC', url: 'https://www.cdc.gov/importation/dogs/rabies-free-low-risk-countries.html'} // i18n: no
};
/** Países de la UE: dentro, con el pasaporte europeo de animal de compañía. */
export const PET_EU = EU_MEMBERS;
/**
 * Países fuera de la UE de las listas de los anexos I y II del Reglamento (UE) 2026/636: desde ellos se vuelve a la UE
 * sin análisis de anticuerpos de la rabia. Desde los demás (MA, MR, DZ, TN, LY, EG, XK, AL, TR…) hace falta.
 */
export const PET_LISTED = ['AD', 'BA', 'ME', 'MK', 'RS', 'CH', 'GB', 'US', 'CA', 'MX'];
/**
 * Libres de la tenia Echinococcus multilocularis (Reglamento Delegado (UE) 1152/2011; el Reino Unido mantiene la norma):
 * los perros entran con un tratamiento del veterinario de 1 a 5 días antes, apuntado en el pasaporte.
 */
export const PET_TAPEWORM = ['FI', 'GB', 'IE', 'MT', 'NO'];

/**
 * Plan para los países de la ruta (códigos): avisos en orden de importancia [{k, lvl, cc?, src}], donde k es la clave
 * de texto (pet.<k>), lvl 2 (rojo: hay que hacerlo antes de salir), 1 (ámbar) o 0, cc los países a los que se refiere
 * y src la fuente (clave de PET_SRC) o '' si es un consejo.
 */
export function petPlan(visited = []) {
  const cs = [...new Set(visited)], out = [{k: 'eu', lvl: 0, src: 'eu'}]; // la salida y la vuelta son por la UE
  const titer = cs.filter(c => !PET_EU.includes(c) && !PET_LISTED.includes(c)), listed = cs.filter(c => PET_LISTED.includes(c));
  if (titer.length) out.unshift({k: 'titer', lvl: 2, cc: titer, src: 'eu'});
  if (listed.length) out.push({k: 'listed', lvl: 0, cc: listed, src: 'list'});
  const tape = cs.filter(c => PET_TAPEWORM.includes(c));
  if (tape.length) out.push({k: 'tapeworm', lvl: 1, cc: tape, src: 'tape'});
  if (cs.includes('US')) out.push({k: 'us', lvl: 1, cc: ['US'], src: 'us'});
  const other = cs.filter(c => !PET_EU.includes(c) && c !== 'US');
  if (other.length) out.push({k: 'entry', lvl: 1, cc: other, src: ''});
  return out;
}
