// Libro del viaje (D-08, Pro; pedido por Manu el 2026-12-18): el diario día a día con sus fotos (Hoy), el mapa del
// recorrido real, km, gasto y países. Se lee en la app (js/views/libro.js), se imprime o se guarda en PDF con la
// impresión del navegador, o se descarga en un solo archivo HTML con las fotos dentro, que se abre sin conexión en
// cualquier móvil u ordenador. Sin servidor ni dependencias. Solo lleva lo apuntado en el diario: nada inventado.
import {html, raw} from './html.js';
import {t, getLang} from './i18n.js';
import {S, cname, jName} from './model.js';
import {SLEEP, entriesOf, daysOf, daysWithKm, daily, summary} from './journal.js';
import {trackPoints, trackSegments, trackLines} from './track.js';
import {loadWorld, trackSvg} from './mapsvg.js';
import {getPhoto, blobToDataUrl, isImage} from './photos.js';
import {fmt, fdate, esc, today} from './util.js';
import {eur} from './money.js';

/** Datos del libro de un diario: resumen, días con algo que contar (en orden) y noches con ubicación. */
export function bookData(J) {
  const E = entriesOf(J.id), D = daysOf(J.id), M = summary(E, D);
  const byDate = new Map(daysWithKm(D).map(d => [d.date, d]));
  const chapters = daily(E, D).map(r => ({...r, day: byDate.get(r.date)})).filter(r => r.day || r.eur);
  return {J, E, D, M, chapters, from: chapters[0]?.date, to: chapters.at(-1)?.date};
}

/** Mapa del recorrido real (trazado por carretera si se calculó en Diario; si no, en línea recta). */
export async function bookMap({E, D, M}) {
  await loadWorld();
  const nights = D.filter(d => d.place?.lat != null).map(d => ({lat: d.place.lat, lon: d.place.lon, name: d.place.name || fdate(d.date, 'num')}));
  return trackSvg(trackLines(trackSegments(trackPoints(E, D), S.live.track)), nights, M.byCountry.map(x => x.c), t('lb.map'));
}

/** Dónde se durmió: tipo de noche y sitio. */
const where = d => [SLEEP[d?.place?.kind], d?.place?.name].filter(Boolean).join(' · ');

/** Un día del libro: fecha, país y noche, km, gasto, el texto del día y sus fotos (<img data-ph>, se llenan luego). */
function chapter(c) {
  const d = c.day, bits = [c.km != null ? `${fmt(c.km)} km` : '', d?.odo ? t('lb.odo', {n: fmt(d.odo)}) : '', c.eur ? eur(c.eur) : ''].filter(Boolean);
  return html`<article class="lb-day"><h3>${fdate(c.date, 'day')}${d?.country ? html` <span class="small muted">· ${cname(d.country)}</span>` : ''}</h3>
    ${where(d) || bits.length ? html`<p class="small">${[where(d) && `🌙 ${where(d)}`, ...bits].filter(Boolean).join(' · ')}</p>` : ''}
    ${d?.notes ? html`<p class="lb-note">${d.notes}</p>` : ''}
    ${d?.photos?.length ? html`<div class="lb-ph">${d.photos.map(id => html`<img data-ph="${id}" alt="${t('lb.photoOf', {date: fdate(c.date, 'num')})}" loading="lazy">`)}</div>` : ''}
  </article>`;
}

/**
 * Cuerpo del libro (sin botones): portada con las cifras, mapa, países y días. map = el <svg> del recorrido en texto
 * (o el hueco donde se dibuja); q(id) = el «?» de cada bloque en la app (hq; en el archivo, nada).
 */
export function bookBody(B, map, q = () => '') {
  const {J, M, chapters} = B;
  return html`<h1>📕 ${jName(J)}</h1>
  <h2>${t('lb.cover')} ${q('libro.portada')}</h2>
  ${B.from ? html`<p>${t('lb.dates', {from: fdate(B.from), to: fdate(B.to)})}</p>` : ''}
  <ul class="lb-kpis">
    <li><b>${M.days}</b> ${t('lb.k.days')}</li><li><b>${fmt(M.km)} km</b> ${t('lb.k.km')}</li>
    <li><b>${M.byCountry.length}</b> ${t('lb.k.countries')}</li><li><b>${eur(M.spent)}</b> ${t('lb.k.spent')}</li>
    <li><b>${chapters.reduce((n, c) => n + (c.day?.photos?.length || 0), 0)}</b> ${t('lb.k.photos')}</li>
  </ul>
  <h2>${t('lb.map')} ${q('libro.mapa')}</h2>
  ${map}
  ${M.byCountry.length ? html`<h2>${t('lb.countries')} ${q('libro.paises')}</h2>
  <table class="lb-tab"><thead><tr><th>${t('hoy.country')}</th><th class="n">${t('j.th.days')}</th><th class="n">km</th><th class="n">${t('j.th.spent')}</th></tr></thead><tbody>
  ${M.byCountry.map(x => html`<tr><td>${cname(x.c)}</td><td class="n">${x.days}</td><td class="n">${fmt(x.km)}</td><td class="n">${eur(x.spent, 0, x.c)}</td></tr>`)}
  </tbody></table>` : ''}
  <h2>${t('lb.days', {n: chapters.length})} ${q('libro.dias')}</h2>
  ${chapters.length ? chapters.map(chapter) : html`<p class="muted">${t('lb.none')}</p>`}
  <p class="small muted lb-foot">${t('lb.foot', {app: t('app.name'), date: fdate(new Date(), 'num')})}</p>`;
}

/** Estilos del archivo descargado: se lee igual en el móvil, en el ordenador y en papel (sin los de la app). */
const FILE_CSS = `/* i18n: no */:root{--land:#ece8df;--vis:#cfe3df;--line:#b9b2a3;--ink:#222;--bg:#fff}
body{font:16px/1.5 system-ui,sans-serif;color:#222;background:#fff;max-width:900px;margin:0 auto;padding:16px}
h1{font-size:1.8em;margin:.2em 0}h2{margin:1.4em 0 .4em;border-bottom:1px solid #ccc}h3{margin:1em 0 .2em}
.small{font-size:.9em}.muted{color:#666}.n{text-align:right}
.lb-kpis{display:flex;flex-wrap:wrap;gap:8px 18px;padding:0;list-style:none}
.lb-map{width:100%;height:auto;border:1px solid #ccc}
.lb-tab{border-collapse:collapse;width:100%}.lb-tab td,.lb-tab th{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}
.lb-note{white-space:pre-wrap}.lb-ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:6px}
.lb-ph img{width:100%;height:auto;border-radius:4px}.lb-day{break-inside:avoid-page}
@media print{body{padding:0}h2,h3{break-after:avoid}.lb-ph img{break-inside:avoid}}`;

/** Nombre del archivo del libro: libro-<diario>-<fecha>.html, sin caracteres raros. */
export const bookName = J => `libro-${jName(J).normalize('NFD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'viaje'}-${today()}.html`; // i18n: no (nombre de archivo)

/**
 * El libro en un solo archivo HTML (Blob), con las fotos dentro como data URL y el mapa en SVG. Se arma por partes,
 * una foto cada vez, para no juntar cientos de MB de texto en memoria. La política de contenido del archivo no deja
 * cargar nada de fuera ni ejecutar código; solo pasan fotos JPEG, PNG o WebP (una copia manipulada podría traer otra cosa).
 */
export async function bookFile(J) {
  const B = bookData(J), body = String(bookBody(B, raw(await bookMap(B))));
  const parts = [`<!DOCTYPE html><html lang="${esc(getLang())}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">`
    + `<title>${esc(jName(J))}</title><style>${FILE_CSS}</style></head><body>`]; // i18n: no (HTML)
  const re = /<img data-ph="([^"]*)"/g;
  let at = 0, m;
  while ((m = re.exec(body))) {
    const b = await getPhoto(m[1]).catch(() => null);
    parts.push(body.slice(at, m.index), isImage(b) ? new Blob([`<img src="${await blobToDataUrl(b)}"`]) : '<img hidden'); // i18n: no (HTML)
    at = m.index + m[0].length;
  }
  parts.push(body.slice(at), '</body></html>'); // i18n: no (HTML)
  return new Blob(parts, {type: 'text/html'});
}
