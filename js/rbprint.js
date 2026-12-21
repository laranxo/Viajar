// Roadbook en papel o PDF (fase 6 del editor de roadbooks, Manu 2026-12-21): A4 (gratis), rollo de 148 mm para los
// portarrollos de moto y 4x4 (Pro) y PDF detallado con coordenadas y fotos (Pro). Se imprime con el navegador (o se
// guarda en PDF desde su diálogo): sin servidor. Aquí, el documento; js/rbprintui.js lo imprime.
import {html, raw} from './html.js';
import {t} from './i18n.js';
import {fmt, haversine} from './util.js';
import {tulipSvg} from './tulip.js';
import {dangerMark, capText} from './rbedit.js';

/**
 * Formatos: feature (de js/apoyo.js FEATURES; null = gratis), page (tamaño de la hoja para @page), margin y tulip (px
 * del dibujo del cruce). El rollo es de 148 mm de ancho (A5 en vertical, lo que cabe en los portarrollos).
 */
export const PRINTS = {
  a4: {feature: null, page: 'A4', margin: '10mm', tulip: 56},
  roll: {feature: 'rollo', page: '148mm 210mm', margin: '5mm', tulip: 64}, // i18n: no (tamaño de hoja)
  pdf: {feature: 'rbpdf', page: 'A4', margin: '10mm', tulip: 110}
};
/** Una foto de un punto de la pista vale para la viñeta si está a menos de esto (km). */
export const PHOTO_KM = 0.05;

/** Id de la foto de una viñeta: la suya (viñetas hechas al grabar) o la del punto marcado de la pista más cercano. */
export function rowPhoto(r, pts = []) {
  if (r.photo) return r.photo;
  if (r.lat == null) return null;
  let best = null, d0 = PHOTO_KM;
  for (const p of pts) if (p?.photo && p.lat != null) { const d = haversine(r, p); if (d <= d0) { d0 = d; best = p.photo; } }
  return best;
}

/** Km como en un roadbook: con dos decimales (en papel se comprueba con el parcial). */
const kmT = v => fmt(v, 2);
/**
 * Una casilla: número, km y parcial; dibujo e icono; peligro, texto (label: el de la tabla en pantalla, con subidas,
 * bajadas y terreno; si no, name), nota y CAP; en el PDF, coordenadas y foto.
 */
function box(r, i, k, src) {
  const P = PRINTS[k], cap = r.cap != null ? `${t('rb.cap')} ${capText(r.cap)}` : '';
  const where = k === 'pdf' && r.lat != null ? html`<small class="rbp-ll">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</small>` : ''; // i18n: no
  const img = k === 'pdf' && src ? html`<img class="rbp-ph" src="${src}" alt="${t('rbp.photo', {n: i + 1})}">` : '';
  return html`<div class="rbp-box"><div class="rbp-km"><small>${i + 1}</small><b>${kmT(r.km)}</b>${i ? html`<small>+${kmT(r.d)}</small>` : ''}</div>
    <div class="rbp-tul">${r.tulip ? raw(tulipSvg(r.tulip, P.tulip)) : ''}<span class="rbp-ic">${r.icon}</span></div>
    <div class="rbp-what">${r.danger ? html`<b class="rbp-danger">${dangerMark(r.danger)}</b> ` : ''}<b>${r.label ?? r.name ?? ''}</b>
      ${r.note ? html`<span class="rbp-note">${r.note}</span>` : ''}${cap ? html`<small>${cap}</small>` : ''}${where}${img}</div></div>`;
}

/**
 * El documento para imprimir: título, resumen (km, casillas, fecha) y las casillas en el formato k. rows: las de
 * roadbookui.rbRows (con km, d, icon, name, cap y, si lo hay, tulip). photos: Map id → URL de cada foto (PDF).
 * osm: fecha de los cruces de OpenStreetMap usados (su crédito), o null. date: hoy, ya escrito.
 */
export function printDoc(k, {title, rows, photos = new Map(), pts = [], osm = null, date, app}) {
  const total = rows.at(-1)?.km || 0;
  // sin <header>: al imprimir, la app esconde los suyos
  return html`<article class="rbp rbp-${k}"><div class="rbp-head"><h1>📋 ${title}</h1>
    <p>${t('rbp.sum', {km: fmt(total, 1), n: rows.length, date})}</p></div>
    ${rows.map((r, i) => box(r, i, k, photos.get(rowPhoto(r, pts))))}
    <p class="rbp-foot">${t('rbp.foot', {app, date})}${osm ? ` · ${t('rbp.osm', {date: osm})}` : ''}</p></article>`;
}

/** Estilo de la hoja (tamaño y márgenes) del formato k: va en un <style> solo mientras se imprime. */
export const pageCss = k => `@page{size:${PRINTS[k].page};margin:${PRINTS[k].margin}}`; // i18n: no
