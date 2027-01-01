// «Preparar sin conexión»: la lista de lo que hace falta en el móvil (js/ready.js) y un solo botón que baja lo que falta de la
// ruta. El mismo bloque en Mapa y en En ruta (Manu 2027-01-01); los datos guardados se leen sin repintar la pantalla.
import {html} from './html.js';
import {t} from './i18n.js';
import {ans} from './helpitems.js';
import {scn} from './model.js';
import {compute} from './calc.js';
import {on, commit} from './events.js';
import {$, list, toast} from './util.js';
import {okBig} from './metered.js';
import {LAYERS_EVENT} from './markui.js';
import {tripSaved, whereNow} from './tripnow.js';
import {readyItems, readyData, readyList, getMissing, missingBytes} from './ready.js';

/** Las próximas paradas (lugares de llegada de los tramos desde el actual), sin repetir. */
export const nextStops = (R, i, n = 4) => [...new Map(R.legs.slice(i).map(r => [r.B.id || r.B.name, r.B])).values()].slice(0, n);

/** Lo que dice el botón mientras baja (vacío: no está bajando); vale aunque se cambie de pantalla. */
let getting = '';

/** Sitio de la respuesta del título plegado; la pone fillReady. */
export const readySlot = () => html`<span id="readyAns"></span>`;
/** La misma, para un título propio (sin group). */
export const readyAns = () => ans(readySlot());
/** Sitio de la lista; la pone fillReady. */
export const readyBox = () => html`<div id="ready" aria-live="polite"><p class="small muted">${t('ready.checking')}</p></div>`;

/** Última vez que se pidió rellenar: una lectura lenta no pisa la de una ruta más nueva. */
let turn = 0;
/** Rellena la lista de la pantalla, si está, y la respuesta de su título: qué falta, o ✅. */
export async function fillReady() {
  const R = compute(scn()), show = (body, a) => { $('#ready').innerHTML = String(body); $('#readyAns').textContent = a; };
  if (!$('#ready')) return;
  if (!R.legs.length) { turn++; return show(html`<p class="small muted">${t('need.route')}</p>`, ''); }
  const mine = ++turn, data = await readyData(R);
  if (mine !== turn || !$('#ready')) return; // cambió la ruta o la pantalla mientras se leía
  const items = readyItems(R, data), miss = items.filter(x => x.st === 'bad' || x.st === 'warn').length;
  show(readyList(items, {busy: getting, bytes: missingBytes(data.maps)}), miss ? t('fold.a.miss', {n: miss}) : '✅');
}

on('click', 'readyGet', async () => {
  if (getting) return;
  if (!navigator.onLine) return toast(t('er.wx.needNet'));
  const say = txt => { getting = `⏳ ${txt}`; const b = $('[data-act=readyGet]'); if (b) { b.textContent = getting; b.disabled = true; } };
  const sc = scn(), R = compute(sc);
  say(t('ready.checking')); // ya: con mala cobertura, mirar qué falta tarda, y un segundo toque lo bajaría todo dos veces
  let fails;
  try {
    const data = await readyData(R);
    if (okBig(missingBytes(data.maps))) fails = await getMissing(R, sc, data, nextStops(R, whereNow(R, tripSaved()).i), say);
  } finally { getting = ''; }
  if (!fails) return fillReady(); // no quiso gastar datos
  globalThis.dispatchEvent(new Event(LAYERS_EVENT)); // el mapa abierto pasa a usar lo guardado
  toast(fails.length ? t('ready.fail', {list: list(fails.map(k => t(`ready.step.${k}`)))}) : t('ready.done'));
  return commit();
});
