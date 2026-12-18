// Marca del vehículo (de «Marca y modelo») y su ficha de la base: buscador oficial de concesionarios y asistencia 24 h.
// Sin DOM. Sirve para cualquier marca: si no hay ficha, la marca es la primera palabra y se busca por su nombre en
// OpenStreetMap (online.updateOsmShops) y en la web (webSearchUrl).
import {shopKind} from './vehicles.js';

/** Minúsculas y sin tildes, para comparar marcas («Citroën» = «citroen»). */
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Marcas de dos palabras sin ficha propia (sus concesionarios en la base llevan este id). */
const TWO_WORDS = {'land rover': 'land_rover', 'range rover': 'land_rover'}; // i18n: no (marcas)
/** Palabras de «Marca y modelo» tal como las escribió el usuario. */
const words = make => String(make || '').split(/[\s,/()–-]+/).filter(Boolean);

/**
 * Marca del vehículo: {id, name, info}. id es el de la ficha de DB.brands (o el nombre en minúsculas si no hay ficha),
 * name el de la ficha (o, si es un grupo como Stellantis o no hay ficha, la palabra tal como la escribió el usuario) e info la ficha (null si no hay). null si no hay «Marca y modelo».
 * Las fichas con truck true solo valen para camiones (Volvo Trucks, Renault Trucks) y con false para lo que no lo es.
 */
export function brandOf(V, brands = []) {
  const ws = words(V?.make);
  if (!ws.length) return null;
  const truck = shopKind(V) === 'camion';
  for (const info of brands) {
    if (info.truck != null && info.truck !== truck) continue;
    const w = ws.find(x => info.match.includes(fold(x)));
    if (w) return {id: info.id, name: info.group ? w : info.name, info};
  }
  const two = fold(ws.slice(0, 2).join(' '));
  return TWO_WORDS[two] ? {id: TWO_WORDS[two], name: ws.slice(0, 2).join(' '), info: null} : {id: fold(ws[0]), name: ws[0], info: null};
}

/** ¿Es un dato de país de mantenimiento de otra marca (p. ej. «mantenimiento.iveco» con un vehículo que no es Iveco)? */
export const otherBrandDatum = (x, brands, b) => x.category === 'mantenimiento' && x.key !== b?.id && (brands || []).some(y => y.id === x.key);

/** Expresión de Overpass (ERE) que reconoce la marca como palabra en name, brand u operator: «MAN» sí, «Hermann» no. */
export function brandRegex(b) {
  const terms = (b?.info?.match || [fold(b?.name)]).map(x => x.replace(/[^\p{L}\p{N} ]/gu, '')).filter(Boolean);
  return terms.length ? `(^|[ -])(${terms.join('|')})([ -]|$)` : '';
}

/** ¿El nombre, la marca o el operador de una etiqueta de OpenStreetMap llevan la marca? */
export function hasBrand(tags, b) {
  const re = brandRegex(b);
  return !!re && new RegExp(re, 'i').test(fold([tags.name, tags.brand, tags.operator].filter(Boolean).join(' ; ')));
}

/** Búsqueda web (DuckDuckGo, sin cuenta ni rastreo) de concesionarios y talleres de la marca en un país. */
export const webSearchUrl = q => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
