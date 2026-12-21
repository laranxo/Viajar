// Walkies y emisoras en la ruta: qué radio se puede llevar y usar sin licencia en cada país. Es la idea de la radio en el
// overland de Norteamérica (FRS sin licencia y GMRS con licencia de la FCC) llevada a todos los países: en Europa y los
// países de la CEPT, el PMR446 (446 MHz, 0,5 W) es de uso y transporte libres. Sin DOM ni red: tabla con su fuente.
import {EU_MEMBERS} from './countries.js';

/** Fuentes oficiales con la fecha en que se consultaron. */
export const RADIO_SRC = {
  cept: {name: 'CEPT, ECC/DEC/(15)05 (PMR446)', url: 'https://docdb.cept.org/document/448', date: '2026-12-17'}, // i18n: no
  frs: {name: 'FCC, Family Radio Service', url: 'https://www.fcc.gov/wireless/bureau-divisions/mobility-division/family-radio-service-frs', date: '2026-12-17'}, // i18n: no
  gmrs: {name: 'FCC, GMRS', url: 'https://www.fcc.gov/wireless/bureau-divisions/mobility-division/general-mobile-radio-service-gmrs', date: '2026-12-17'}, // i18n: no
  mic: {name: 'MIC (Japón), radios extranjeras', url: 'https://www.soumu.go.jp/soutsu/tokai/denpa/osirase/gaikokumusen.html', date: '2026-12-21'} // i18n: no
};
/** Países de la UE: PMR446 sin licencia, armonizado por la CEPT. */
const EU = EU_MEMBERS;
/** Otros miembros de la CEPT en la app: la misma decisión, pero cada país decide si la aplica: confírmalo. */
const CEPT = ['AD', 'CH', 'GB', 'NO', 'IS', 'LI', 'MC', 'SM', 'MD', 'BA', 'ME', 'MK', 'RS', 'AL', 'TR'];

/** Regla de un país: {k: clave de texto radio.<k>, lvl 0 verde, 1 ámbar, 2 rojo, src: claves de RADIO_SRC (puede ir vacía)}. */
export function radioRule(c) {
  if (EU.includes(c)) return {k: 'eu', lvl: 0, src: ['cept']};
  if (CEPT.includes(c)) return {k: 'cept', lvl: 1, src: ['cept']};
  if (c === 'US') return {k: 'us', lvl: 1, src: ['frs', 'gmrs']};
  if (c === 'JP') return {k: 'jp', lvl: 2, src: ['mic']}; // sin la marca técnica japonesa, prohibida (multa o cárcel)
  return {k: 'ask', lvl: 1, src: []};
}

/**
 * Reglas de una tabla por país (rule(c) → {k, lvl, …}) para los países de la ruta, agrupadas por regla:
 * [{…regla, cc: [países], src: fuentes de todos sin repetir}], las de más cuidado primero. La usan los walkies y los drones (js/drones.js).
 */
export function planBy(rule, visited = []) {
  const groups = new Map();
  for (const c of new Set(visited)) {
    const r = rule(c), g = groups.get(r.k) || groups.set(r.k, {...r, src: [], cc: []}).get(r.k);
    g.cc.push(c);
    for (const s of r.src) if (!g.src.includes(s)) g.src.push(s); // cada país del grupo puede traer su fuente
  }
  return [...groups.values()].sort((a, b) => b.lvl - a.lvl);
}

/** Walkies para los países de la ruta (ver planBy). */
export const radioPlan = visited => planBy(radioRule, visited);
