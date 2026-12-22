// De viaje con perro, gato o hurón: qué pide cada país de la ruta y, sobre todo, qué hace falta para VOLVER a la UE, que
// es lo que más se olvida (desde muchos países hace falta un análisis de sangre hecho meses antes de salir). Es la idea
// de los perros en el overland de Norteamérica (CDC) llevada a todos los países con fuentes oficiales.
// Sin DOM ni red: tablas con su fuente y el plan para los países de una ruta.
import {EU_MEMBERS} from './countries.js';

/** Fuentes oficiales (consultadas el 2026-12-17). */
export const PET_SRC = {
  eu: {name: 'Your Europe (European Commission)', url: 'https://europa.eu/youreurope/citizens/travel/carry/animal-plant/index_en.htm'}, // i18n: no
  list: {name: 'European Commission, Regulation (EU) 2026/636', url: 'https://food.ec.europa.eu/animals/movement-pets/eu-legislation/listing-territories-and-non-eu-countries_en'}, // i18n: no
  is: {name: 'Info Norden, Travelling to Iceland with dogs or cats', url: 'https://www.norden.org/en/info-norden/travelling-iceland-dogs-or-cats'}, // i18n: no
  tape: {name: 'Delegated Regulation (EU) No 1152/2011', url: 'https://eur-lex.europa.eu/eli/reg_del/2011/1152/oj'}, // i18n: no
  us: {name: 'CDC', url: 'https://www.cdc.gov/importation/dogs/rabies-free-low-risk-countries.html'}, // i18n: no
  jp: {name: 'MAFF, Animal Quarantine Service', url: 'https://www.maff.go.jp/aqs/english/animal/dog/import-other.html'} // i18n: no
};
/**
 * Países de la UE y del Espacio Económico Europeo (Noruega e Islandia): con el pasaporte europeo de animal de compañía y
 * vuelta a la UE sin más. Islandia, además, pide permiso y cuarentena para entrar (PET_QUARANTINE).
 */
export const PET_EU = [...EU_MEMBERS, 'NO', 'IS'];
/** Entrada solo con permiso de importación y 14 días de cuarentena, también en una visita corta. */
export const PET_QUARANTINE = ['IS'];
/**
 * Países fuera de la UE de las listas de los anexos I y II del Reglamento (UE) 2026/636: desde ellos se vuelve a la UE
 * sin análisis de anticuerpos de la rabia. Desde los demás (MA, MR, DZ, TN, LY, EG, XK, AL, TR, MD, KR…) hace falta.
 */
export const PET_LISTED = ['AD', 'LI', 'MC', 'SM', 'BA', 'ME', 'MK', 'RS', 'CH', 'GB', 'US', 'CA', 'MX', 'JP', 'AE', 'MY', 'BH', 'RU', 'BY'];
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
  const quar = cs.filter(c => PET_QUARANTINE.includes(c));
  if (quar.length) out.unshift({k: 'quarantine', lvl: 2, cc: quar, src: 'is'});
  if (listed.length) out.push({k: 'listed', lvl: 0, cc: listed, src: 'list'});
  const tape = cs.filter(c => PET_TAPEWORM.includes(c));
  if (tape.length) out.push({k: 'tapeworm', lvl: 1, cc: tape, src: 'tape'});
  if (cs.includes('US')) out.push({k: 'us', lvl: 1, cc: ['US'], src: 'us'});
  // Japón, sin rabia: análisis y 180 días de espera para ENTRAR; si no, hasta 180 días de cuarentena
  if (cs.includes('JP')) out.unshift({k: 'jp', lvl: 2, cc: ['JP'], src: 'jp'});
  const other = cs.filter(c => !PET_EU.includes(c) && c !== 'US');
  if (other.length) out.push({k: 'entry', lvl: 1, cc: other, src: ''});
  return out;
}
