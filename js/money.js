// Cifras de dinero en dos monedas: la del sitio (o el euro, en el que calcula la app) y, entre paréntesis,
// la tuya (Ajustes › Cálculos › Tu moneda). Todas las pantallas formatean el dinero con estas funciones.
import {S, DB, datum} from './model.js';
import {ccur, fxRate} from './countries.js';
import {fmt} from './util.js';
import {t} from './i18n.js';

/** Tu moneda de referencia (por defecto, el euro). */
export const homeCur = () => S?.settings?.homeCur || 'EUR';

/** Monedas que se ofrecen como «tu moneda» además de las de los países de la base (nombres con util.curName). */
export const HOME_CURS = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'NZD', 'MXN', 'ARS', 'CLP', 'COP', 'BRL', 'PEN', 'UYU', 'SEK', 'NOK', 'DKK',
  'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'ZAR'];

const sym = c => c === 'EUR' ? '€' : c;
/** Cantidad con su moneda: «1.234 €», «15,20 MAD». */
export const cash = (n, cur, d = 0) => n == null || isNaN(n) ? '—' : `${fmt(n, d)} ${sym(cur)}`;

/** Cambio (unidades por 1 €) de una moneda; el paralelo del país solo vale para la moneda de ese país. */
const rate = (cur, country) => fxRate(cur, country && ccur(country) === cur ? country : null);

/** Convierte de una moneda a otra pasando por el euro. null si falta algún cambio. */
export function convert(n, from, to, country) {
  if (n == null || isNaN(n)) return null;
  if (from === to) return +n;
  const a = rate(from, country), b = rate(to, country);
  return a && b ? n / a * b : null;
}

/** « (≈ 12 USD)»: la cantidad en tu moneda, o '' si ya está en ella o no hay cambio. */
export function homeParen(n, cur, d = 0, country) {
  const h = homeCur();
  if (cur === h || !+n) return '';
  const v = convert(n, cur, h, country);
  return v == null ? '' : ` (≈ ${cash(v, h, d)})`;
}

/** Cantidad en su moneda y, entre paréntesis, en la tuya: «150 MAD (≈ 13,70 €)». */
export const two = (n, cur, d = 0, country) => n == null || isNaN(n) ? '—' : cash(n, cur, d) + homeParen(n, cur, d, country);

/**
 * Cifra que la app calcula en euros. Con país, en la moneda de ese país; si no, en euros.
 * Entre paréntesis, en tu moneda cuando es otra.
 */
export function eur(n, d = 0, country) {
  if (n == null || isNaN(n)) return '—';
  const cur = country ? ccur(country) : 'EUR', local = convert(n, 'EUR', cur, country);
  return local == null ? two(n, 'EUR', d) : two(local, cur, d, country);
}

/** Apunte real: el importe en la moneda en que se pagó y, entre paréntesis, en la tuya con el cambio guardado del apunte. */
export function paid(e, d = 2) {
  const h = homeCur();
  if (e.cur === h || e.eur == null) return cash(e.amount, e.cur, d);
  const v = h === 'EUR' ? e.eur : convert(e.eur, 'EUR', h);
  return cash(e.amount, e.cur, d) + (v == null ? '' : ` (≈ ${cash(v, h, d)})`);
}

/** Primer país de la base con esa moneda (para buscar su cambio de la base o el paralelo). */
const countryOf = cur => Object.keys(DB?.countries || {}).find(k => DB.countries[k].cur === cur);

/** De dónde sale el cambio de una moneda: «1 € = 10,95 MAD · ExchangeRate-API, 2026-12-13», o null si no hay. */
export function rateSource(cur, country) {
  if (cur === 'EUR') return null;
  const c = country && ccur(country) === cur ? country : countryOf(cur), r = rate(cur, c);
  if (!r) return null;
  const head = `1 € = ${fmt(r, r < 10 ? 4 : 2)} ${cur}`;
  if (S.settings.fxMode === 'paralelo' && c && datum(c + '.economia.fx_paralelo')?.value === r) return `${head} · ${t('fx.src.parallel')}`;
  const live = S.live.fx[cur];
  if (live?.rate === r) return `${head} · ${live.src}, ${live.date}`;
  const b = c && datum(c + '.economia.fx_eur');
  return b?.value === r ? `${head} · ${b.source_name || t('fx.src.db')}${b.consulted ? ', ' + b.consulted : ''}` : `${head} · ${t('fx.src.fallback')}`;
}
