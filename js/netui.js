// Ajustes › Conexión y privacidad: servicios en línea (clave ORS, mapas, relieve, alertas de EE. UU.), estado de cada
// conexión con «Probar conexiones» y privacidad (contador anónimo de js/stats.js), con su aviso de una vez en el Panel.
import {html, tmd} from './html.js';
import {hq} from './helpitems.js';
import {S, save, optIn} from './model.js';
import {probeAll} from './online.js';
import {SERVICES, netState} from './netlog.js';
import {field, link, actionBar} from './components.js';
import {on, commit, render} from './events.js';
import {toast, fdate, list} from './util.js';
import {t, getLang} from './i18n.js';
import {MAPS_URL, RELIEF_URL} from './basemap.js';
import {statsCode, statsOn, setStatsOn, privacySignal, counting, noteSeen, markNoteSeen, lastSent, sendStats} from './stats.js';
import {goTo} from './nav.js';
import {usOn} from './safetyui.js';

/** Servicios en línea: clave ORS, mapas, relieve y alertas de EE. UU. */
export const onlineBox = (st = S.settings) => html`<h2>${t('set.online')} ${hq('ajustes.servicios')}</h2>
  <div class="card row">${field('orsKey', t('set.ors'), st.orsKey, 'text', [], `data-ch="orsKey" placeholder="${t('set.orsPh')}"`)}
    ${field('mapsUrl', t('set.mapsUrl'), st.mapsUrl, 'url', [], `data-ch="mapsUrl" placeholder="${MAPS_URL}"`)}
    ${field('reliefUrl', t('set.reliefUrl'), st.reliefUrl, 'url', [], `data-ch="reliefUrl" placeholder="${RELIEF_URL}"`)}
    <label class="btn"><input type="checkbox" data-ch="setFlag" data-s="usAlerts" ${usOn() ? 'checked' : ''}> ${t('set.usAlerts')}</label></div>`;

/** Estado de cada conexión, plegado, con «Probar conexiones». */
export const netBox = () => html`<details class="card" id="conexiones"><summary>${t('set.net')} <span class="nobr">${netSummary()} ${hq('ajustes.conexiones')}</span></summary>
    ${actionBar('', html`<button class="pri" data-act="probe">${t('set.probe')}</button>`)}${netTable()}</details>`;

on('change', 'orsKey', el => { S.settings.orsKey = el.value.trim(); return save(); });
on('change', 'mapsUrl', el => { S.settings.mapsUrl = el.value.trim(); return save(); });
on('change', 'reliefUrl', el => { S.settings.reliefUrl = el.value.trim(); return save(); });
/* ---------- Privacidad ---------- */
/** Política de privacidad de GoatCounter, el contador de usuarios. */
const GC_PRIVACY = 'https://www.goatcounter.com/help/privacy';
/** Enlace a la política de privacidad, la página pública privacidad/ en el idioma de la app (español: index.html). En esta
 *  misma ventana: volver desde otra abriría una segunda app y esta dejaría de guardar (js/onewin.js). */
export const policyLink = () => html`<a href="privacidad/${getLang() === 'es' ? 'index' : getLang()}.html">${t('set.policy')}</a>`;
/** Interruptor de privacidad de este móvil (apagado de serie). */
const optSwitch = k => html`<label class="btn"><input type="checkbox" data-ch="setFlag" data-s="${k}" ${optIn(k) ? 'checked' : ''}> ${t(`set.${k}`)}</label>`;
/** Privacidad: contador anónimo de usuarios (GoatCounter) y los interruptores de lo que sale a la red. */
export function privacyBox() {
  const code = statsCode(), dnt = privacySignal(), last = lastSent();
  return html`<h2 id="privacidad">${t('set.privacy')} ${hq('ajustes.privacidad')}</h2>
  <div class="card"><h3>${t('set.promise.t')}</h3>${tmd('set.promise')}</div>
  <div class="card">
    ${tmd('set.privacyData')}
    <div class="small muted note">${tmd('set.privacyNet', {list: list(Object.values(SERVICES))})}</div>
    <details class="small"><summary>${t('set.flows.t')}</summary>${tmd('set.flows')}</details>
    <p class="small">${policyLink()}</p>
    ${optSwitch('autoUpdate')}
    <div class="small muted note">${tmd('set.autoUpdateWhat')}</div>
    ${optSwitch('autoTrace')}
    <label class="btn"><input type="checkbox" data-ch="statsOn" ${statsOn() ? 'checked' : ''} ${dnt ? 'disabled' : ''}> ${t('set.stats')}</label>
    <p class="small">${t('set.statsWhat')} ${link(GC_PRIVACY, t('set.statsPolicy'))}</p>
    ${dnt ? html`<p class="small muted">${t('set.statsDnt')}</p>` : !code ? html`<p class="small muted">${t('set.statsIdle')}</p>`
      : counting() && last ? html`<p class="small muted">${t('set.statsLast', {date: fdate(last)})}</p>` : ''}
  </div>`;
}
on('change', 'setFlag', el => { S.settings[el.dataset.s] = el.checked; return commit(); });
on('change', 'statsOn', el => { setStatsOn(el.checked); markNoteSeen(); if (el.checked) sendStats(); render(); });

/** Línea de la primera vez en el Panel: la app cuenta de forma anónima. Solo si el contador está en marcha en este móvil
 *  (host: el de la página, como en sendStats). */
export function statsNote(name, host) {
  if (name !== 'panel' || noteSeen() || !counting(host)) return '';
  return html`<div class="card welcome"><p>📊 ${t('set.statsNote')}</p>
    <div class="row"><button class="pri sm" data-act="statsSeen">${t('app.notice.ok')}</button><button class="sm" data-act="statsMore">${t('set.privacy')}</button></div></div>`;
}
on('click', 'statsSeen', () => { markNoteSeen(); render(); });
on('click', 'statsMore', () => { markNoteSeen(); goTo('ajustes', 'privacidad'); });

/**
 * Resumen para la cabecera plegada: cuántos servicios funcionan, cuántos van en ámbar (no afecta o límite) y cuántos fallan,
 * con puntos de color pequeños y sin el total (va en su title) para que quepa en la misma línea que el título en el móvil.
 */
function netSummary() {
  const keys = Object.keys(SERVICES), n = s => keys.filter(k => netState(S.live.net, k).state === s).length;
  const counts = {ok: n('ok'), warn: n('warn'), fail: n('fail')}, total = keys.length;
  if (!counts.ok && !counts.warn && !counts.fail) return html`<span class="netsum">${t('set.netUntested')}</span>`;
  return html`<span class="netsum" title="${t('set.netOf', {total})}">${Object.entries(counts).filter(([s, c]) => s === 'ok' || c).map(([s, c]) => html`<span><span class="dot ${s}"></span>${c}</span>`)}</span>`;
}

/**
 * Último acierto y último fallo de cada servicio en línea, para saber qué funciona en este móvil.
 * En el móvil cada servicio ocupa su título y una sola línea: punto de color y estado, y las dos fechas (hoy la hora; otro día la fecha corta), con etiqueta corta.
 */
function netTable() {
  // hoy, solo la hora; otro día, solo la fecha (corta, como en toda la app): las dos caben en una línea a 360 px
  const N = S.live.net || {}, day = fdate(Date.now()), when = x => !x ? '—' : fdate(x) === day ? fdate(x, 'time') : fdate(x, 'dm'), okL = t('set.nt.okShort'), failL = t('set.nt.failShort');
  return html`<div class="scroll"><table class="stack net"><thead><tr><th>${t('set.nt.service')}</th><th>${t('set.nt.state')}</th><th>${t('set.nt.okAt')}</th><th>${t('set.nt.failAt')}</th><th>${t('set.nt.why')}</th></tr></thead><tbody>
  ${Object.entries(SERVICES).map(([k, name]) => { const o = N[k], {state, why} = netState(N, k);
    return html`<tr><td>${name}</td><td class="nst"><span class="dot ${state}"></span>${{none: t('set.ns.none'), ok: t('set.ns.ok'), warn: t('set.ns.warn'), fail: t('set.ns.fail')}[state]}</td><td data-l="${okL}">${when(o?.okAt)}</td><td data-l="${failL}">${when(o?.failAt)}</td><td class="wide small">${why}</td></tr>`; })}
  </tbody></table></div>`;
}

on('click', 'probe', async el => {
  if (!navigator.onLine) return toast(t('set.probeOffline'));
  el.textContent = t('set.probing'); el.disabled = true;
  const n = await probeAll();
  toast(t('set.probed', {n, total: Object.keys(SERVICES).length}));
  render();
});
