// Panel: resumen del escenario activo, mapa esquemático y avisos.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, scn, cname, journal, place} from '../model.js';
import {money, entriesOf} from '../journal.js';
import {compute} from '../calc.js';
import {kpi, costBars, warnings, cols2} from '../components.js';
import {drawRoute, loadWorld} from '../mapsvg.js';
import {fmt, sum, $, days, shareText, toast} from '../util.js';
import {planText} from '../share.js';
import {on} from '../events.js';
import {eur} from '../money.js';
import {hasEngine} from '../vehicles.js';
import {noticeBox} from '../apoyoui.js';
import {backupReminder} from '../backup.js';
import {carRouteNote} from '../stopsui.js';

/** «Con <vehículo> · consumo · depósito» (en bici, la velocidad media), con enlace a Vehículo. */
function vehLine(V) {
  const veh = html`<a href="#vehiculo">${V.name || t('u.unnamed')}</a>`;
  return hasEngine(V) ? th('panel.with', {veh, cons: fmt(V.cons, 1), tank: fmt(sum(V.tanks))}) : th('panel.withBike', {veh, speed: fmt(V.speed)});
}

/** Pinta el Panel: cifras del escenario activo, compartir, mapa esquemático, dinero y avisos. */
export function view() {
  const sc = scn(); if (!sc) return html`<p>${t('sc.none')}</p>`;
  const R = compute(sc), lo = compute(sc, 'opt').total, hi = compute(sc, 'des').total;
  const budget = +S.settings.budget || 0, J = journal(), M = money(entriesOf(J.id), budget);
  return html`${noticeBox()}${backupReminder()}${cols2(html`<h1>${sc.name}</h1>
  ${carRouteNote(sc)}
  <p class="small muted">${vehLine(S.vehicle)} ${hq('panel.cifras')}</p>
  ${S.vehicle.example ? html`<div class="warn info">${th('panel.example', {link: html`<a href="#vehiculo">${t('nav.tab.vehiculo')}</a>`})}</div>` : ''}
  <div class="kpis">
    ${kpi(eur(R.total), t('panel.total'))}
    ${kpi(fmt(R.kmTotal) + ' km', R.visited.map(cname).join(', '))}
    ${R.relief.n ? kpi(`↗ ${fmt(R.relief.up)} m`, t('panel.relief', {top: fmt(R.relief.top)})) : ''}
    ${kpi(days(R.totalDays), t('u.perDay', {v: eur(R.total / R.totalDays)}))}
    ${kpi(eur(R.total / R.occ), t('panel.perPerson', {n: R.occ}))}
    ${kpi(eur(R.kmTotal ? R.total / R.kmTotal : 0, 2), t('panel.perKm'))}
    ${kpi(`${eur(lo)} – ${eur(hi)}`, t('panel.range'))}
    ${budget ? kpi(eur(M.left), M.earned ? t('panel.leftEarned', {j: J.name, budget: eur(budget), earned: eur(M.earned), spent: eur(M.spent)}) : t('panel.left', {j: J.name, budget: eur(budget), spent: eur(M.spent)})) : ''}
  </div>
  <div class="btns"><button class="sm" data-act="sharePlan">📤 ${t('share.btn')}</button>${hq('panel.compartir')}</div>`,
  html`<div class="blk"><svg id="map" role="img" aria-label="${t('panel.map')}"></svg>
  <p class="small muted">${t('panel.map.legend')} ${hq('panel.mapa')}</p></div>
  <h2>${t('panel.money')} ${hq('panel.dinero')}</h2>${costBars(R.cost)}`,
  html`<h2>${t('panel.warnings')} ${hq('panel.avisos')}</h2>${R.warn.length || R.flags.size ? warnings(R) : html`<p class="muted">${t('panel.noWarnings')}</p>`}`)}`;
}

// «Compartir el plan»: hoja de compartir del móvil (WhatsApp, correo, SMS…); sin ella, se copia
on('click', 'sharePlan', async () => {
  const sc = scn(), text = planText(sc, compute(sc), S.vehicle, {place, cname, url: location.origin + location.pathname});
  const r = await shareText(text, sc.name);
  if (r === 'copied') toast(t('share.copied')); else if (r === 'fail') toast(t('share.fail'));
});

let observer;
/** Dibuja la ruta en el mapa esquemático y la redibuja si cambia su tamaño. */
export async function after() {
  await loadWorld();
  const svg = $('#map'); if (!svg) return;
  const draw = () => { const s = $('#map'); if (s) drawRoute(s, compute(scn())); };
  draw();
  observer?.disconnect(); observer = new ResizeObserver(draw); observer.observe(svg);
}
