// Calculadora de cambio (en Hoy y en Gastos) y conversión al momento del importe que se está apuntando.
// Se actualiza sin repintar la pantalla para no cerrar el teclado mientras escribes.
import {html} from './html.js';
import {t} from './i18n.js';
import {smoothOk} from './a11y.js';
import {hq} from './helpitems.js';
import {currencies, ccur} from './countries.js';
import {list, toNum} from './util.js';
import {options, NUM_INPUT} from './components.js';
import {on} from './events.js';
import {homeCur, convert, cash, rateSource} from './money.js';

/** Lo último que pusiste en la calculadora (se conserva al cambiar de pantalla). */
const st = {amt: '', from: null, to: null, open: false, country: null, base: null};
const byId = id => globalThis.document?.getElementById(id);

/** Moneda de destino por defecto: la tuya; si es la misma que la de origen, el euro (o el dólar si las dos son euro). */
const otherThan = cur => homeCur() !== cur ? homeCur() : cur === 'EUR' ? 'USD' : 'EUR';

/** Cantidades de la tabla rápida, a la escala de la moneda (1, 10, 100… unidades según lo que vale frente al euro). */
function quickAmounts(from) {
  const r = convert(1, 'EUR', from, st.country) || 1, k = 10 ** Math.max(0, Math.floor(Math.log10(r)));
  return [1, 5, 10, 20, 50, 100, 500, 1000].map(x => x * k);
}

/** Resultado, tabla rápida y fuente de cada cambio. */
function result() {
  const {from, to} = st, n = toNum(st.amt), v = convert(n, from, to, st.country);
  const missing = [from, to].filter(c => convert(1, c, 'EUR', st.country) == null);
  if (missing.length) return html`<p class="warn">${t('fx.calc.missing', {cur: list(missing)})}</p>`;
  const src = [from, to].map(c => rateSource(c, st.country)).filter(Boolean);
  return html`${st.amt !== '' && v != null ? html`<p class="big">${cash(n, from, 2)} = <b>${cash(v, to, 2)}</b></p>` : ''}
    <div class="fxq">${quickAmounts(from).map(a => html`<div><span>${cash(a, from)}</span><b>${cash(convert(a, from, to, st.country), to, 2)}</b></div>`)}</div>
    <p class="small muted">${src.join(' · ')}</p>`;
}
const refresh = () => { const o = byId('cx_out'); if (o) o.innerHTML = String(result()); };

/**
 * Calculadora plegable. country: país donde estás (su moneda sale de origen y decide el cambio paralelo si lo
 * usas; lo que elijas a mano se queda hasta que esa moneda cambie, por ejemplo al cambiar de ruta); key: clave de su «?» en la ayuda de la pantalla.
 */
export function calcCard(country, key) {
  st.country = country;
  const base = ccur(country);
  if (st.base !== base) { st.base = st.from = base; st.to = otherThan(base); }
  const curs = [...new Set([...currencies(), st.from, st.to])].map(c => [c, c]);
  return html`<details class="card" id="fxcalc" ${st.open ? 'open' : ''}><summary data-act="calcOpen">🧮 ${t('fx.calc')} ${hq(key)}</summary>
    <div class="row fxrow">
      <div><label for="cx_amt">${t('fx.calc.amt')}</label><input ${NUM_INPUT} id="cx_amt" value="${st.amt}" data-in="calc"></div>
      <div><label for="cx_from">${t('fx.calc.from')}</label><select id="cx_from" data-ch="calc">${options(curs, st.from)}</select></div>
      <button type="button" class="sm" data-act="calcSwap" aria-label="${t('fx.calc.swap')}">⇄</button>
      <div><label for="cx_to">${t('fx.calc.to')}</label><select id="cx_to" data-ch="calc">${options(curs, st.to)}</select></div>
    </div>
    <div id="cx_out" aria-live="polite">${result()}</div></details>`;
}

const readCalc = () => { st.amt = byId('cx_amt')?.value ?? st.amt; st.from = byId('cx_from')?.value || st.from; st.to = byId('cx_to')?.value || st.to; refresh(); };
on('input', 'calc', readCalc);
on('change', 'calc', readCalc);
on('click', 'calcOpen', (el, e) => { if (!e?.target?.closest?.('.hq')) st.open = !el.parentElement.open; });
on('click', 'calcSwap', () => {
  [st.from, st.to] = [st.to, st.from];
  const f = byId('cx_from'), to = byId('cx_to');
  if (f && to) { f.value = st.from; to.value = st.to; }
  refresh();
});

/* ---------- Conversión al apuntar un gasto ---------- */

/**
 * Texto con lo que vale un importe en euros y en tu moneda: «≈ 13,70 € · ≈ 14,80 USD».
 * rate: tu cambio (por 1 €) si lo escribiste; si no, el de la app. '' si no hace falta (todo en tu moneda) o no hay importe.
 */
export function convText({amount, cur, rate, country}) {
  if (!(amount > 0)) return '';
  const e = rate > 0 ? amount / rate : convert(amount, cur, 'EUR', country);
  if (e == null) return t('fx.conv.missing', {cur});
  return [...new Set(['EUR', homeCur()])].filter(c => c !== cur)
    .map(c => { const v = c === 'EUR' ? e : convert(e, 'EUR', c); return v == null ? '' : `≈ ${cash(v, c, 2)}`; })
    .filter(Boolean).join(' · ');
}

/** Campos del formulario de gasto marcados con data-conv (amt, cur, rate, country) y la línea de salida (out). */
const convForm = form => Object.fromEntries(['amt', 'cur', 'rate', 'country', 'out'].map(k => [k, form?.querySelector(`[data-conv=${k}]`)]));
function updateConv(el) {
  const f = convForm(el.form);
  if (f.out) f.out.textContent = convText({amount: toNum(f.amt?.value), cur: f.cur?.value, rate: toNum(f.rate?.value), country: f.country?.value});
}
on('input', 'conv', updateConv);
on('change', 'conv', el => {
  const {country, cur, rate} = convForm(el.form), was = cur?.value;
  if (el === country && cur) cur.value = ccur(el.value); // otro país: se propone su moneda (se puede cambiar después)
  if (rate && (el === cur || cur?.value !== was)) rate.value = ''; // el cambio escrito era de la otra moneda
  updateConv(el);
});

/** Botón del formulario: lleva el importe y la moneda a la calculadora, la pone a convertir a tu moneda y la abre. */
on('click', 'calcFrom', el => {
  const f = convForm(el.form), box = byId('fxcalc');
  st.amt = f.amt?.value || st.amt; st.from = f.cur?.value || st.from; st.to = otherThan(st.from);
  if (byId('cx_amt')) { byId('cx_amt').value = st.amt; byId('cx_from').value = st.from; byId('cx_to').value = st.to; }
  refresh();
  if (box) { box.open = st.open = true; box.scrollIntoView({behavior: smoothOk() ? 'smooth' : 'auto', block: 'start'}); }
});
