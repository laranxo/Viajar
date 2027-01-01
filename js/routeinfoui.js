// Ficha de la ruta base en Ruta y en el Cuaderno de ruta: de qué va, qué ver, cifras calculadas (js/routeinfo.js) y
// fuentes, en el idioma de la app.
import {html} from './html.js';
import {t, getLang} from './i18n.js';
import {place} from './model.js';
import {fmt, month, list} from './util.js';
import {link} from './components.js';
import {sheetOf, routeFacts, inLang, seasonOf} from './routeinfo.js';

/** Ficha de la ruta base del escenario: de qué va, qué ver, cifras calculadas y fuentes. Vacío si no salió de una. */
export function routeSheet(sc, R, help) {
  const s = sheetOf(sc);
  if (!s) return '';
  const F = routeFacts(R), season = seasonOf(sc), best = season?.months || F.best, total = Object.values(F.km).reduce((a, b) => a + b, 0) || 1;
  const terr = Object.entries(F.km).filter(([k, v]) => k !== 'ferry' && v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${t(`terrain.${k}`)} ${fmt(v / total * 100)} %`);
  const wv = p => `https://${getLang()}.wikivoyage.org/w/index.php?search=${encodeURIComponent(p.name)}`; // i18n: no (dirección)
  return html`<div class="card sheet"><h3>${t('sheet.title', {name: s.r.name})} ${help}</h3>
    <p>${inLang(s.summary)}</p>
    <p class="small"><b>${t('sheet.facts')}:</b> ${terr.join(' · ')}${F.borders ? ` · ${t('sheet.borders', {n: F.borders})}` : ''}${F.ferries ? ` · ${t('sheet.ferries', {n: F.ferries})}` : ''}</p>
    ${best.length ? html`<p class="small"><b>${t('sheet.best')}:</b> ${list(best.map(month))} <span class="muted">(${season?.note || t('sheet.bestNote')})</span></p>` : ''}
    ${s.see?.length ? html`<p class="small"><b>${t('sheet.see')}:</b> ${s.see.map((x, i) => { const p = place(x.place);
      return p ? html`${i ? ' · ' : ''}${link(wv(p), p.name)} (${inLang(x.what)})` : ''; })}</p>` : ''}
    <p class="small muted">${t('sheet.src')}: ${s.sources.map((x, i) => html`${i ? ' · ' : ''}${link(x.url, x.source_name)}`)} · ${t('sheet.note')}</p></div>`;
}
