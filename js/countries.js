// Consultas sobre los países de la base en uso (DB): nombre en el idioma de la app, moneda y cambio, Europa, UE y
// Schengen, país de salida y nacionalidades con datos de visado. Sin DOM.
import {DB, S, place, val} from './model.js';
import {getLang, t} from './i18n.js';
import {regionName, validRate} from './util.js';

/** Nombre del país: en español, el de la base de datos; en otro idioma, el del navegador (Intl) si lo sabe. */
export const cname = c => {
  const own = getLang() !== 'es' && regionName(c);
  return own && own !== c ? own : DB?.countries[c]?.name || regionName(c);
};
/** Países en corto, para el título de un bloque plegado: sus nombres hasta dos y, si son más, cuántos. */
export const countriesAns = cs => cs.length > 2 ? t('fold.a.countries', {n: cs.length}) : cs.map(cname).join(', ');
/** Monedas de los selectores y de la actualización de cambios: el euro, las de los países, el dólar y la tuya (Ajustes). */
export const currencies = () => [...new Set(['EUR', ...Object.values(DB?.countries || {}).map(x => x.cur).filter(Boolean), 'USD', S?.settings?.homeCur].filter(Boolean))];
/** Moneda de un país (EUR si no la sabe). */
export const ccur = c => DB?.countries[c]?.cur || 'EUR';
/** País de Europa donde la matrícula de la UE vale como seguro (Carta Verde): origen (España, Francia…), UE, Reino Unido y Suiza. */
export const isEurope = c => ['europa', 'ue', 'resto_europa'].includes(DB.countries[c]?.region);
/** Año en que el país entró de pleno en el espacio Schengen (db.json «schengen.since»), o 0 si no está. */
export const schengenSince = c => DB?.schengen?.since?.[c] || DB?.countries[c]?.schengen || 0;
/** Mónaco y San Marino no son miembros, pero no tienen controles con Francia e Italia: se entra por Schengen y sus días cuentan en los 90 de 180. */
export const SCHENGEN_OPEN = ['MC', 'SM'];
/** País del espacio Schengen o abierto a él: sin control fijo en la frontera con otro país Schengen. */
export const isSchengen = c => !!schengenSince(c) || SCHENGEN_OPEN.includes(c);
/** País de la UE (unión aduanera): al entrar desde fuera hay aduana de la UE. */
export const isEU = c => !!(DB?.schengen?.eu?.includes(c) || DB?.countries[c]?.eu);
/** Los 27 países de la UE (también los que aún no están en la base): 112, pasaporte de animales y PMR446 comunes. */
export const EU_MEMBERS = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'];
/** Pasaportes con libre circulación en Schengen (UE, EEE y Suiza): sin EES ni límite de 90 días en 180. */
export const FREE_MOVEMENT = [...EU_MEMBERS, 'IS', 'LI', 'NO', 'CH'];
/** País de origen o de paso hacia los puertos (España, Francia, Portugal, Andorra): no se le cuentan días ni gastos de estancia. */
export const isHome = c => DB.countries[c]?.region === 'europa';
/** País que usa el euro: no hay cambio de moneda, así que tampoco comisión de cambio. */
export const usesEuro = c => ccur(c) === 'EUR';
/** País de salida de un escenario (primer lugar de su ruta), o el de tu nacionalidad si la ruta está vacía. */
export const startCountry = sc => place(sc?.legs?.[0]?.a)?.country || (DB?.countries[S.settings.nationality] ? S.settings.nationality : 'ES');
/** Pasaportes habituales del selector de Ajustes (códigos ISO; el nombre lo da util.regionName en el idioma de la app). */
export const NATIONALITIES = ['ES', 'PT', 'FR', 'IT', 'DE', 'BE', 'NL', 'AT', 'CH', 'GB', 'IE', 'US', 'AR', 'MX'];
/** Nacionalidades que tienen datos de visado en la base (las demás salen como pendientes). */
export const natsWithData = () => [...new Set(DB.data.map(x => x.nationality).filter(Boolean))];

/* ---------- Divisas ---------- */
const USD_FALLBACK = 1.0762; // EUR→USD de la base (11-12-2026) si no hay dato en vivo
/**
 * Unidades de moneda local por 1 EUR. Con «paralelo», usa el cambio de mercado paralelo del país si existe y la moneda
 * es la de ese país (63 USD de un visado en Libia van al cambio del dólar, no al del dinar).
 */
export function fxRate(cur, country) {
  if (cur === 'EUR') return 1;
  if (S.settings.fxMode === 'paralelo' && country && ccur(country) === cur) { const p = val(country + '.economia.fx_paralelo'); if (p) return p; }
  if (validRate(S.live.fx[cur]?.rate)) return S.live.fx[cur].rate; // uno guardado raro (0, texto) no vale: el de la base
  const c = Object.keys(DB.countries).find(k => DB.countries[k].cur === cur);
  const v = c && val(c + '.economia.fx_eur');
  if (v) return v;
  return cur === 'USD' ? USD_FALLBACK : null;
}
/** Pasa un importe en moneda local a euros con el cambio en uso (fxRate); null si no hay cambio para esa moneda. */
export const toEur = (amount, cur, country) => { const r = fxRate(cur, country); return r ? amount / r : null; };
