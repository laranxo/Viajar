// Walkies y emisoras en la ruta: qué radio se puede llevar y usar sin licencia en cada país. Es la idea de la radio en el
// overland de Norteamérica (FRS sin licencia y GMRS con licencia de la FCC) llevada a todos los países: en Europa y los
// países de la CEPT, el PMR446 (446 MHz, 0,5 W) es de uso y transporte libres. Sin DOM ni red: tabla con su fuente.

/** Fuentes oficiales (consultadas el 2026-12-17). */
export const RADIO_SRC = {
  cept: {name: 'CEPT, ECC/DEC/(15)05 (PMR446)', url: 'https://docdb.cept.org/document/448'}, // i18n: no
  frs: {name: 'FCC, Family Radio Service', url: 'https://www.fcc.gov/wireless/bureau-divisions/mobility-division/family-radio-service-frs'}, // i18n: no
  gmrs: {name: 'FCC, GMRS', url: 'https://www.fcc.gov/wireless/bureau-divisions/mobility-division/general-mobile-radio-service-gmrs'} // i18n: no
};
/** Países de la app en la UE: PMR446 sin licencia, armonizado por la CEPT. */
const EU = ['ES', 'FR', 'PT', 'IT', 'SI', 'HR', 'BG', 'GR', 'AT'];
/** Otros miembros de la CEPT en la app: la misma decisión, pero cada país decide si la aplica: confírmalo. */
const CEPT = ['AD', 'CH', 'GB', 'BA', 'ME', 'MK', 'RS', 'AL', 'TR'];

/** Regla de un país: {k: clave de texto radio.<k>, lvl 0 verde, 1 ámbar, src clave de RADIO_SRC o ''}. */
export function radioRule(c) {
  if (EU.includes(c)) return {k: 'eu', lvl: 0, src: 'cept'};
  if (CEPT.includes(c)) return {k: 'cept', lvl: 1, src: 'cept'};
  if (c === 'US') return {k: 'us', lvl: 1, src: 'frs'};
  return {k: 'ask', lvl: 1, src: ''};
}

/** Reglas para los países de la ruta, agrupadas: [{k, lvl, src, cc: [países]}], las de más cuidado primero. */
export function radioPlan(visited = []) {
  const groups = new Map();
  for (const c of new Set(visited)) { const r = radioRule(c); if (!groups.has(r.k)) groups.set(r.k, {...r, cc: []}); groups.get(r.k).cc.push(c); }
  return [...groups.values()].sort((a, b) => b.lvl - a.lvl);
}
