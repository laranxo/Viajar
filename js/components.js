// Piezas de interfaz reutilizables.
import {html, raw} from './html.js';
import {CATS, DB, S, allPlaces, cname, doubt} from './model.js';
import {fmt, uid} from './util.js';
import {eur} from './money.js';
import {hq} from './helpitems.js';
import {feedbackBtn} from './feedback.js';

export const badge = s => html`<span class="st st-${s}">${s}</span>`;
/** Cifra destacada; lo que va entre paréntesis en tu moneda («(≈ 57 USD)», js/money.js) sale debajo, más pequeño. */
export const kpi = (value, label) => {
  const [main, ref] = typeof value === 'string' ? value.split(/ (?=\(≈ )/) : [value];
  return html`<div class="kpi"><b>${main}${ref ? html`<small class="ref">${ref}</small>` : ''}</b><span>${label}</span></div>`;
};
export const link = (url, text) => /^https:\/\//.test(url || '') ? html`<a href="${url}" target="_blank" rel="noopener">${text}</a>` : html`${text}`;

/**
 * Aviso «Dato dudoso» de un dato, ferri o taller: el motivo de doubt() (fuentes que se contradicen o fiabilidad baja)
 * y, si lo hay, el aviso concreto del campo «warning». Nada si es tuyo.
 */
export function doubtNote(x) {
  if (!x || x.status === 'usuario') return '';
  const why = doubt(x);
  if (!why && !x.warning) return '';
  return html`<div class="warn">Dato dudoso${why ? `: ${why}` : ''}. ${x.warning || 'Compruébalo antes de fiarte.'} ${feedbackBtn('⚑ ¿Sabes el bueno? Avisar', 'dato', aboutData(x))}</div>`;
}

/** De qué dato se avisa (para «Sugerir o avisar»): país, nombre y valor con su fuente. */
export function aboutData(x) {
  const v = x.value == null || x.value === '' ? '' : `: ${x.value}${x.unit ? ' ' + x.unit : ''}`;
  return [x.country && cname(x.country), (x.label || x.name || x.id || '') + v, x.source_name && `fuente ${x.source_name}`].filter(Boolean).join(' · ');
}

const FLAG_TEXT = {
  km: 'Kilómetros estimados en línea recta × 1,25 (se recalculan con OSRM al actualizar con conexión).',
  ferry: 'Precio de ferri estimado a partir del «desde» de coche o autocaravana, o pendiente: pide cotización para tu vehículo y apúntala en Ruta.',
  fuel: 'En algún país falta el precio del combustible: se usa tu precio por defecto.',
  visa: 'Falta el coste de algún visado.',
  seguro: 'Falta el coste del seguro fronterizo en algún país.',
  vida: 'Coste de vida sin fuente en algún país: se usan tus valores por defecto.',
  hotel: 'Precio de hotel sin fuente en algún país: se usa tu precio por defecto por habitación doble (Ajustes).'
};
export const warnings = R => html`${R.warn.map(([k, t]) => html`<div class="warn ${k === 'bad' ? 'bad' : ''}">${t}</div>`)}${[...R.flags].map(f => html`<div class="warn info">${FLAG_TEXT[f]}</div>`)}`;

export function bars(rows) {
  const max = Math.max(...rows.map(r => r.v), 1e-9);
  return html`<div class="bars">${rows.map(r => html`<div class="b"><span>${r.label}</span><span class="t"><i style="width:${(r.v / max * 100).toFixed(1)}%"></i></span><span class="n">${r.text ?? eur(r.v)}</span></div>`)}</div>`;
}
export const costBars = cost => bars(Object.keys(CATS).filter(k => cost[k] > 0.5).sort((a, b) => cost[b] - cost[a]).map(k => ({label: CATS[k], v: cost[k]})));

export const options = (list, selected) => list.map(([v, t]) => html`<option value="${v}" ${v === selected ? 'selected' : ''}>${t}</option>`);
export const placeOptions = (sel, filter = () => true) => options(allPlaces().filter(filter).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name)).map(p => [p.id, `${cname(p.country)} · ${p.name}`]), sel);
export const countryOptions = (sel, extra = []) => options(Object.keys(DB.countries).concat(extra).map(c => [c, cname(c)]), sel);

/**
 * Campo de formulario con etiqueta. type: text, number, date, select (opts = [[valor, texto]]).
 * attrs: atributos extra ya preparados, p. ej. data-ch.
 */
export function field(key, label, value, type = 'number', opts = [], attrs = '') {
  const id = 'f_' + uid();
  const input = type === 'select'
    ? html`<select id="${id}" data-k="${key}" ${raw(attrs)}>${options(opts, value)}</select>`
    : html`<input id="${id}" data-k="${key}" type="${type}" step="any" value="${value ?? ''}" ${raw(attrs)}>`;
  return html`<div><label for="${id}">${label}</label>${input}</div>`;
}
/** Lee los campos data-k de un contenedor. */
export function readFields(el) {
  const o = {};
  el.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value; });
  return o;
}

const KM_SRC = {osrm: 'OSRM (rutas reales de OpenStreetMap)', ors: 'OpenRouteService', usuario: 'dato tuyo', estimado: 'estimado: línea recta × 1,25', ferri: 'ferri'};
/**
 * «¿De dónde sale cada dato?»: todas las cifras que ha usado el cálculo, con su fuente, fecha y estado.
 * only: filtra los datos por categoría (p. ej. ['combustible']); sin él, todos. help: clave de su «?» (helpitems.js).
 */
export function sourcesTable(R, only, help) {
  const used = R.used.filter(d => !only || only.includes(d.category));
  const ferries = only ? [] : R.legs.filter(r => r.ferry);
  const curs = [...new Set(R.visited.map(c => DB.countries[c]?.cur).filter(c => c && c !== 'EUR' && S.live.fx[c]))];
  const kmSrc = {};
  R.legs.forEach(r => { if (r.kmSrc !== 'ferri') kmSrc[r.kmSrc] = (kmSrc[r.kmSrc] || 0) + 1; });
  const src = x => html`${x.source_type ? html`<b>${x.source_type}</b> · ` : ''}${link(x.url, x.source_name || '—')}${x.consulted ? html` · ${x.consulted}` : ''}${x.reliability ? html` · fiabilidad ${x.reliability}` : ''}`;
  return html`<details class="card"><summary>¿De dónde sale cada dato? (${used.length + ferries.length + curs.length}) ${help ? hq(help) : ''}</summary>
  <p class="small muted">Tipo de fuente: A oficial · B organismo internacional · C empresa u operador · D asociación profesional · E experiencia verificable de viajeros · F estimación estadística · U dato tuyo. «usuario» = corregido por ti en Países. «pendiente» = sin dato: se usa tu valor por defecto de Presupuesto.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Dato</th><th class="n">Valor</th><th>Estado</th><th>Fuente</th></tr></thead><tbody>
  ${used.map(d => html`<tr><td>${d.country ? cname(d.country) + ' · ' : ''}${d.label || d.id}</td><td class="n">${d.value === true ? 'Sí' : d.value === false ? 'No' : d.value ?? '—'} ${d.unit || ''}</td><td>${badge(d.status)}</td><td class="small wide">${src(d)}</td></tr>`)}
  ${ferries.map(r => html`<tr><td>Ferri ${r.A.name} → ${r.B.name}</td><td class="n">${eur(r.ferryEur)}</td><td>${badge(r.ferryHow === 'usuario' ? 'usuario' : 'estimado')}</td><td class="small wide">${r.ferry ? src(r.ferry) : 'sin ferri registrado'}</td></tr>`)}
  ${curs.map(c => html`<tr><td>Cambio EUR → ${c}</td><td class="n">${S.live.fx[c].rate}</td><td>${badge('confirmado')}</td><td class="small wide">${link(S.live.fx[c].url, S.live.fx[c].src)} · ${S.live.fx[c].date} (automático al abrir con conexión)</td></tr>`)}
  ${only ? '' : html`<tr><td>Kilómetros de los tramos</td><td class="n">${R.legs.length}</td><td>${badge(kmSrc.estimado ? 'estimado' : 'confirmado')}</td><td class="small wide">${Object.entries(kmSrc).map(([k, n]) => `${n} × ${KM_SRC[k] || k}`).join(' · ')}</td></tr>`}
  </tbody></table></div><p class="small">${feedbackBtn('⚑ Avisar de un dato erróneo', 'dato')}</p></details>`;
}

/**
 * Gráfico de un análisis: columnas en el tiempo (días, semanas, meses) o barras horizontales ordenadas.
 * rows: [{label, v}]; unit: texto tras el valor (€, %, €/día). Los negativos (balance) van en rojo.
 */
export function chart(rows, time, unit) {
  if (!rows.length) return html`<p class="small muted">Sin datos todavía.</p>`;
  const max = Math.max(...rows.map(r => Math.abs(r.v)), 1e-9), val = v => `${fmt(v, Math.abs(v) >= 100 ? 0 : 1)} ${unit}`;
  if (!time) return html`<div class="bars">${rows.map(r => html`<div class="b"><span>${r.label}</span><span class="t"><i class="${r.v < 0 ? 'neg' : ''}" style="width:${(Math.abs(r.v) / max * 100).toFixed(1)}%"></i></span><span class="n">${val(r.v)}</span></div>`)}</div>`;
  const W = 100 / rows.length;
  return html`<svg class="cols" viewBox="0 0 100 50" preserveAspectRatio="none" role="img" aria-label="Gráfico por fecha">${rows.map((r, i) => {
    const h = Math.abs(r.v) / max * 46;
    return html`<rect x="${(i * W + W * 0.1).toFixed(2)}" y="${(48 - h).toFixed(2)}" width="${(W * 0.8).toFixed(2)}" height="${h.toFixed(2)}" class="${r.v < 0 ? 'neg' : ''}"><title>${r.label}: ${val(r.v)}</title></rect>`;
  })}</svg><div class="cols-x small muted"><span>${rows[0].label}</span><span>máx. ${val(rows.reduce((a, b) => Math.abs(b.v) > Math.abs(a.v) ? b : a).v)}</span><span>${rows.at(-1).label}</span></div>`;
}

/**
 * Pliega las explicaciones largas (p.small.muted de más de `min` letras) tras cada pintado:
 * se ve la primera frase y el resto queda en «más». Las fuentes (.src) no se pliegan: cada cifra enseña de dónde sale.
 */
export function foldNotes(root, min = 140) {
  for (const p of root.querySelectorAll('p.small.muted')) {
    if (p.closest('details') || p.classList.contains('src') || p.textContent.length <= min) continue;
    const d = document.createElement('details'), s = document.createElement('summary');
    d.className = 'more';
    const qs = [...p.querySelectorAll('.hq')]; // los «?» del párrafo, a la vista en la primera línea
    qs.forEach(q => q.remove());
    const first = p.textContent.match(/^[^]{20,}?[.:;](?=\s)/)?.[0] || p.textContent.slice(0, 90) + '…';
    s.textContent = first + ' ';
    s.append(...qs);
    s.dataset.more = 'más';
    p.replaceWith(d);
    d.append(s, p);
  }
}
