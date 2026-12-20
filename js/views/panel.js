// Panel: resumen del escenario activo, mapa esquemático y avisos.
import {html, th} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, scn, cname, journal, jName, place, optIn} from '../model.js';
import {money, entriesOf, daysOf, summary, expensesOnly} from '../journal.js';
import {screenOn, goTo} from '../nav.js';
import {onboardStep} from '../onboard.js';
import {PHASES, tripPhase} from '../trip.js';
import {tripContext} from './enruta.js';
import {BACKUP_DAYS} from '../backup.js';
import {compute} from '../calc.js';
import {kpi, costBars, warnings, cols2} from '../components.js';
import {routeMap} from '../mapsvg.js';
import {fmt, sum, $, days, shareText, toast, today, localDay, daysSince} from '../util.js';
import {planText} from '../share.js';
import {on, commit} from '../events.js';
import {eur} from '../money.js';
import {hasEngine} from '../vehicles.js';
import {noticeBox} from '../apoyoui.js';
import {backupReminder} from '../backup.js';
import {carRouteNote} from '../stopsui.js';
import {securityStrip} from '../safetyui.js';

/** «Con <vehículo> · consumo · depósito» (en bici, la velocidad media), con enlace a Vehículo. */
function vehLine(V) {
  const veh = html`<a href="#vehiculo">${V.name || t('u.unnamed')}</a>`;
  return hasEngine(V) ? th('panel.with', {veh, cons: fmt(V.cons, 1), tank: fmt(sum(V.tanks))}) : th('panel.withBike', {veh, speed: fmt(V.speed)});
}

const INFO = 'ℹ️'; // i18n: no (icono)
/**
 * Línea discreta, una sola vez: la app no descarga nada sola al abrir (de serie, por privacidad y datos), cómo poner
 * al día cambio, km y sitios, y dónde se activa. Si ya activaste «Actualizar al abrir», no sale.
 */
function privacyNote() {
  if (S.settings.privacyNoted || optIn('autoUpdate') || onboardStep() === 1) return ''; // mientras sale, lo dice el paso 1 del primer uso (js/onboard.js)
  return html`<div class="warn info small" role="status">${INFO} ${th('panel.privacy.off', {src: html`<a href="#datos">${t('nav.tab.datos')}</a>`, where: html`<a href="#ajustes">${t('nav.tab.ajustes')} › ${t('set.privacy')}</a>`})}
    <button class="sm" data-act="privacyOk">${t('panel.privacy.ok')}</button></div>`;
}
on('click', 'privacyOk', () => { S.settings.privacyNoted = true; return commit(); });

/**
 * Fechas del viaje (AAAA-MM-DD; end = último día del calendario, null sin calendario) y si ya se está de viaje según lo
 * apuntado desde la salida: un día en el diario o un gasto en otro país que el de salida (las compras de antes, en
 * casa, no cuentan, aunque la fecha de salida de serie sea el día de instalar).
 */
function tripDates(R, J) {
  const start = S.settings.start, to = R.cal.at(-1)?.to;
  const end = to ? localDay(new Date(new Date(to).getTime() - 864e5)) : null, home = R.legs[0]?.A?.country;
  const logged = !!start && (daysOf(J.id).some(d => d.date >= start) || entriesOf(J.id).some(e => e.date >= start && e.country && e.country !== home));
  return {start, end, logged};
}
/** Momento del viaje: el que elegiste en el Panel o el que sale de las fechas y lo apuntado (tripPhase). */
export function phaseOf(R, J, now = today()) {
  const {start, end, logged} = tripDates(R, J), auto = tripPhase(start, end, now, logged);
  if (!start) return {auto, phase: auto, fixed: true}; // sin fecha de salida no hay día de viaje que contar
  return {auto, phase: PHASES.includes(S.settings.phase) ? S.settings.phase : auto};
}
// elegir el momento que detecta la app vuelve a automático; otro lo fija hasta que vuelvas a cambiarlo
on('click', 'phaseSet', el => {
  const {auto} = phaseOf(compute(scn()), journal());
  S.settings.phase = el.dataset.p === auto ? null : el.dataset.p;
  return commit();
});

/**
 * Siguientes pasos antes de salir: [{k, ok, tab, id}] (texto en panel.step.<k>; tocarlo abre esa pantalla y ese bloque). Lo que se puede comprobar en el móvil;
 * «sin conexión» no lleva marca: lo comprueba «¿Listo para desconectar?» en En ruta.
 */
export function nextSteps(R, sc = scn(), now = new Date()) {
  const b = S.live.backup;
  return [
    {k: 'veh', ok: !S.vehicle.example, tab: 'vehiculo'},
    {k: 'km', ok: !!sc.legs.length && !R.flags.has('km'), tab: 'ruta'},
    {k: 'warn', ok: !R.warn.some(w => w[0] === 'bad'), tab: 'panel', id: 'avisos'},
    {k: 'prices', ok: !R.flags.has('ferry'), tab: 'ruta'},
    {k: 'docs', ok: (S.docs || []).some(d => d.expires), tab: 'papeles'},
    {k: 'backup', ok: !!b?.date && daysSince(b.date, now) < BACKUP_DAYS, tab: 'ajustes', id: 'copia'},
    {k: 'offline', ok: null, tab: 'enruta', id: 'ready'}
  ];
}
const MARK = {false: '⬜', null: '➜'}; // i18n: no (iconos; los pasos hechos solo cuentan en el título)

/** Tarjeta de arriba del Panel según el momento: siguientes pasos (solo los que faltan), el día de viaje o el resumen de la vuelta. */
function phaseCard(R, J, sc) {
  const {auto, phase, fixed} = phaseOf(R, J), {start, end} = tripDates(R, J);
  const chips = fixed ? '' : html`<div class="btns phase" role="group" aria-label="${t('panel.phase')}">${PHASES.map(p => html`<button type="button"
    class="sm${p === phase ? ' on' : ''}" aria-pressed="${p === phase}" data-act="phaseSet" data-p="${p}">${t(`panel.phase.${p}`)}</button>`)}
    ${phase !== auto ? html`<button type="button" class="sm" data-act="phaseSet" data-p="${auto}">↺ ${t('panel.phase.auto')}</button>` : ''}${hq('panel.momento')}</div>`;
  if (phase === 'viaje') {
    const C = tripContext(), n = Math.max(1, daysSince(start) + 1);
    const total = Math.max(n, end ? daysSince(start, new Date(`${end}T00:00:00`)) + 1 : R.totalDays);
    const plan = R.totalDays ? R.total / R.totalDays : 0;
    const spent = sum(expensesOnly(entriesOf(J.id)).filter(e => e.date === today()).map(e => +e.eur || 0));
    return html`${chips}<div class="card phase-card"><h3>${t('panel.today', {n, total})}</h3>
      <p>${t('panel.todaySpent', {spent: eur(spent), plan: eur(plan)})}${C ? html`<br>${t('panel.next', {name: C.L.B.name, km: fmt(C.toNext)})}` : ''}</p>
      <div class="btns"><a class="btn pri" href="#hoy">＋ ${t('panel.addExp')}</a><a class="btn" href="#enruta">${t('nav.tab.enruta')}</a>
        <a class="btn" href="#mapa">🗺️ ${t('nav.tab.mapa')}</a></div></div>`;
  }
  if (phase === 'vuelta') {
    const Y = summary(entriesOf(J.id), daysOf(J.id));
    return html`${chips}<div class="card phase-card"><h3>${t('panel.back')}</h3>
      <p>${t('panel.backSum', {spent: eur(Y.spent), plan: eur(R.total), days: days(Y.days), km: fmt(Y.km)})}</p>
      <div class="btns"><a class="btn pri" href="#diario">${t('nav.tab.diario')}</a>
        ${screenOn('libro') ? html`<a class="btn" href="#libro">📕 ${t('nav.tab.libro')}</a>` : ''}<a class="btn" href="#ruta">${t('panel.newTrip')}</a></div></div>`;
  }
  const steps = nextSteps(R, sc), done = steps.filter(x => x.ok).length, checked = steps.filter(x => x.ok !== null).length;
  return html`${chips}<div class="card phase-card"><h3>${t('panel.steps', {n: done, total: checked})}</h3>
    <ul class="steps">${steps.filter(x => !x.ok).map(x => html`<li><button type="button" data-act="stepGo" data-tab="${x.tab}"
      data-id="${x.id || ''}"><span aria-hidden="true">${MARK[x.ok]}</span> ${t(`panel.step.${x.k}`, {title: t('ready.title')})}</button></li>`)}</ul></div>`;
}
on('click', 'stepGo', el => goTo(el.dataset.tab, el.dataset.id));

/** Pinta el Panel: cifras del escenario activo, compartir, mapa esquemático, dinero y avisos. */
export function view() {
  const sc = scn(); if (!sc) return html`<p>${t('sc.none')}</p>`;
  const R = compute(sc), lo = compute(sc, 'opt').total, hi = compute(sc, 'des').total;
  const budget = +S.settings.budget || 0, J = journal(), M = money(entriesOf(J.id), budget);
  return html`${noticeBox()}${backupReminder() || privacyNote()}${cols2(html`<h1>${sc.name}</h1>
  ${phaseCard(R, J, sc)}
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
    ${budget ? kpi(eur(M.left), M.earned ? t('panel.leftEarned', {j: jName(J), budget: eur(budget), earned: eur(M.earned), spent: eur(M.spent)}) : t('panel.left', {j: jName(J), budget: eur(budget), spent: eur(M.spent)})) : ''}
  </div>
  <div class="btns"><a class="btn sm" href="#cuaderno">📖 ${t('nav.tab.cuaderno')}</a><button class="sm" data-act="sharePlan">📤 ${t('share.btn')}</button>${hq('panel.compartir')}</div>`,
  html`<div class="blk"><svg id="map" role="img" aria-label="${t('panel.map')}"></svg>
  <p class="small muted">${t('panel.map.legend')} <a href="#mapa">🗺️ ${t('panel.map.open')}</a> ${hq('panel.mapa')}</p></div>
  <h2>${t('panel.money')} ${hq('panel.dinero')}</h2>${costBars(R.cost)}`,
  html`<h2 id="avisos">${t('panel.warnings')} ${hq('panel.avisos')}</h2>${securityStrip(R.crossed)}
    ${R.warn.length || R.flags.size ? warnings(R) : html`<p class="muted">${t('panel.noWarnings')}</p>`}`)}`;
}

// «Compartir el plan»: hoja de compartir del móvil (WhatsApp, correo, SMS…); sin ella, se copia
on('click', 'sharePlan', async () => {
  const sc = scn(), text = planText(sc, compute(sc), S.vehicle, {place, cname, url: location.origin + location.pathname});
  const r = await shareText(text, sc.name);
  if (r === 'copied') toast(t('share.copied')); else if (r === 'fail') toast(t('share.fail'));
});

/** Dibuja la ruta en el mapa esquemático y la redibuja si cambia su tamaño. */
export const after = () => routeMap($('#map'), compute(scn()));
