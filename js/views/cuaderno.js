// Cuaderno de ruta: el escenario activo entero en un solo documento para leer, imprimir o guardar en PDF (con la
// impresión del propio navegador: gratis y sin conexión). No tiene datos propios: junta lo que ya calcula la app
// (etapas, países, fronteras, avisos, dinero, papeles y fuentes) y las notas del escenario. Se abre desde el Panel.
import {html, tmd} from '../html.js';
import {t} from '../i18n.js';
import {hq} from '../helpitems.js';
import {S, scn, DB, save} from '../model.js';
import {cname} from '../countries.js';
import {compute} from '../calc.js';
import {kpi, costBars, warnings, sourcesTable, link} from '../components.js';
import {fmt, fdate, $} from '../util.js';
import {eur} from '../money.js';
import {stages} from '../stages.js';
import {stageLine} from './ruta.js';
import {stageKm} from '../fitdays.js';
import {checklist} from '../formalities.js';
import {docStatus, DOC_CLASS} from '../docs.js';
import {LEVELS} from '../safety.js';
import {hasEngine} from '../vehicles.js';
import {routeMap} from '../mapsvg.js';
import {datesLine} from '../share.js';
import {routeSheet} from '../routeinfoui.js';
import {openForPrint} from '../fold.js';
import {on} from '../events.js';

/** Medidas del vehículo del usuario (nunca las del ejemplo) que importan en fronteras, ferris y pistas. */
function vehicleLine(V) {
  const dims = [['length', 'm'], ['width', 'm'], ['height', 'm'], ['mma', 'kg']].filter(([k]) => +V[k] > 0)
    .map(([k, u]) => `${t(`cdn.v.${k}`)} ${fmt(+V[k], u === 'm' ? 2 : 0)} ${u}`);
  return [V.name || t('u.unnamed'), ...dims, t('cdn.v.occ', {n: +V.occupants || 1})].join(' · ');
}

/** Días del viaje, uno por línea: fecha, km y de dónde a dónde, con la luz del día y el clima normal de ese mes. */
function stagesList(R) {
  const km = stageKm(), stg = stages(R.legs, km, S.settings.start);
  if (!stg.length) return html`<p class="muted">${t('ruta.stages.none')}</p>`;
  return html`<p class="small muted">${t('cdn.stages.note', {km: fmt(km)})}</p>
  <ol class="dense">${stg.map(s => html`<li>${stageLine(s)}</li>`)}</ol>`;
}

/** Países con sus fechas, días y la peor zona de riesgo según el MAEC (con su fecha y enlace). */
function countries(R) {
  return html`<div class="scroll"><table class="stack"><thead><tr><th>${t('cal.country')}</th><th>${t('cal.in')}</th><th>${t('cal.out')}</th><th class="n">${t('cal.days')}</th><th>${t('cdn.safety')}</th></tr></thead><tbody>
  ${R.cal.map(x => { const s = DB.safety?.[x.c];
    return html`<tr><td>${cname(x.c)}</td><td>${fdate(x.from)}</td><td>${fdate(x.to)}</td><td class="n">${x.n}</td>
      <td class="small wide">${s ? html`<b>${LEVELS[s.worst] || s.worst}</b> · <span class="nl">${s.summary}</span> <span class="muted">(${link(s.url, s.source_name)}, ${fdate(s.updated)})</span>` : '—'}</td></tr>`; })}
  </tbody></table></div>`;
}

/** Cada frontera del viaje con sus pasos (policía, aduana, seguro, dinero) y la fuente de cada uno. */
function borders(R) {
  const list = checklist(R.legs);
  if (!list.length) return html`<p class="muted">${t('cdn.borders.none')}</p>`;
  return list.map(x => html`<h3>${cname(x.from)} → ${cname(x.to)} <span class="small muted">· ${x.A.name} → ${x.B.name}${x.via === 'ferri' ? ` (${t('cdn.byFerry')})` : ''}</span></h3>
    <ul class="small">${x.steps.map(s => html`<li><b>${s.who}:</b> ${s.what}${s.detail ? html`. ${s.detail}` : ''}${s.src ? html` <span class="muted">(${link(s.src.url, s.src.name)})</span>` : ''}</li>`)}</ul>`);
}

/** Papeles con su caducidad frente a la vuelta del viaje. Sin números de documento: el cuaderno se imprime y se comparte. */
function papers(end) {
  const list = S.docs || [];
  if (!list.length) return html`<p class="muted">${t('cdn.docs.none')}</p>`;
  return html`<ul class="small">${list.map(d => { const s = docStatus(d, end);
    return html`<li><b>${d.name}</b>${d.who ? ` (${d.who})` : ''}: ${d.expires ? fdate(d.expires) : '—'} · <span class="${DOC_CLASS[s.st]}">${t(`doc.st.${s.st}`)}</span></li>`; })}</ul>`;
}

/** Pinta el Cuaderno de ruta del escenario activo. */
export function view() {
  const sc = scn(); if (!sc) return html`<p>${t('sc.none')}</p>`;
  const R = compute(sc), V = S.vehicle;
  return html`<div class="cdn">
  <div class="btns cdn-tools"><button class="sm pri" data-act="cdnPrint">🖨️ ${t('cdn.print')}</button><button class="sm" data-act="sharePlan">📤 ${t('share.btn')}</button><a class="btn sm" href="#panel">${t('cdn.back')}</a></div>
  <h1>📖 ${sc.name}</h1>
  <h2>${t('cdn.cover')} ${hq('cuaderno.portada')}</h2>
  <p>${datesLine(R)}</p>
  <p class="small">${vehicleLine(V)}${V.example ? html` <span class="bad">${t('cdn.v.example')}</span>` : ''}</p>
  <div class="kpis">
    ${kpi(eur(R.total), t('panel.total'))}
    ${kpi(eur(R.total / R.occ), t('panel.perPerson', {n: R.occ}))}
    ${kpi(fmt(R.kmTotal) + ' km', R.visited.map(cname).join(', '))}
    ${hasEngine(V) ? kpi(fmt(R.litersTotal) + ' l', t('cdn.liters')) : ''}
  </div>
  <div class="blk"><svg id="map" role="img" aria-label="${t('panel.map')}"></svg></div>
  ${routeSheet(sc, R, hq('cuaderno.ruta'))}
  <h2>${t('cdn.notes')} ${hq('cuaderno.notas')}</h2>
  <textarea id="cdnNotes" class="cdn-notes" data-ch="cdnNotes" rows="4" placeholder="${t('cdn.notes.ph')}">${sc.notes || ''}</textarea>
  <p class="cdn-notes-print">${sc.notes || ''}</p>
  <h2>${t('ruta.stages')} ${hq('cuaderno.etapas')}</h2>
  ${stagesList(R)}
  <h2>${t('cdn.countries')} ${hq('cuaderno.paises')}</h2>
  ${countries(R)}
  <h2>${t('nav.tab.fronteras')} ${hq('cuaderno.fronteras')}</h2>
  ${borders(R)}
  <h2>${t('panel.warnings')} ${hq('cuaderno.avisos')}</h2>
  ${R.warn.length || R.flags.size ? warnings(R, {flat: true}) : html`<p class="muted">${t('panel.noWarnings')}</p>`}
  <h2>${t('panel.money')} ${hq('cuaderno.dinero')}</h2>
  ${costBars(R.cost)}
  <h2>${t('nav.tab.papeles')} ${hq('cuaderno.papeles')}</h2>
  ${papers(R.cal.at(-1)?.to)}
  ${sourcesTable(R, null, 'cuaderno.fuentes')}
  <div class="small muted note">${tmd('app.notice')}</div>
  <p class="small muted">${t('cdn.foot', {app: t('app.name'), date: fdate(new Date()), url: globalThis.location ? location.origin + location.pathname : ''})}</p>
  </div>`;
}

/** Notas escritas y aún sin guardar (se imprime con el foco en el cuadro, sin «change»): se guardan y pasan al texto
 *  que sale en el papel. Sin repintar: al tocar «Imprimir» con el cuadro enfocado, el botón no cambia bajo el dedo. */
function syncNotes() {
  const el = $('#cdnNotes'), sc = scn();
  if (!el || !sc) return;
  const v = el.value.trim();
  $('.cdn-notes-print').textContent = v; // i18n: no (selector)
  if (v !== (sc.notes || '')) { sc.notes = v; save(); }
}
/** Antes de imprimir (también desde el menú del navegador, js/main.js): las notas, al día. */
export const beforePrint = syncNotes;

/** Dibuja el mapa de la ruta. */
export const after = () => routeMap($('#map'), compute(scn()));

on('click', 'cdnPrint', () => { syncNotes(); openForPrint(); print(); });
on('change', 'cdnNotes', syncNotes);
