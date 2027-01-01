// Piezas de interfaz reutilizables.
import {html, raw} from './html.js';
import {t, has, dbText, locale} from './i18n.js';
import {DB, S, allPlaces, doubt, scn, routeCountries} from './model.js';
import {CATS} from './defaults.js';
import {cname} from './countries.js';
import {on, render} from './events.js';
import {expenseCats} from './cats.js';
import {fmt, fmtDec, fdate, uid, numOrNull, inputNum, geoUrl, esc} from './util.js';
import {eur} from './money.js';
import {hq} from './helpitems.js';
import {visitOpen, setVisitOpen} from './fold.js';
import {feedbackBtn} from './feedback.js';
import {REGION_ORDER} from './regions.js';

/** Orden alfabético en el idioma de la app. */
export const abc = (a, b) => new Intl.Collator(locale()).compare(a, b);

/**
 * Lista larga partida en bloques plegables por país (o por lo que devuelva key), en orden alfabético del idioma.
 * name(k): título del grupo (por defecto, el país); info(k, xs): lo que va al lado (cuenta, tamaño…);
 * open(k, xs): si empieza abierto; body(xs, k): su contenido. Lo que abras o pliegues sigue así al repintar, mientras
 * sigas en la pantalla (visitOpen de js/fold.js, clave id + '.' + k). first: claves que van antes que el resto.
 */
export function foldGroups(id, items, key, {name = cname, info = () => '', open = () => false, body, first = []}) {
  const by = new Map();
  for (const x of items) { const k = key(x); by.has(k) ? by.get(k).push(x) : by.set(k, [x]); }
  const rank = k => first.includes(k) ? first.indexOf(k) - first.length : 0;
  return [...by].map(([k, xs]) => ({k, xs, n: name(k)})).sort((a, b) => rank(a.k) - rank(b.k) || abc(a.n, b.n)).map(({k, xs, n}) => {
    const fk = `${id}.${k}`, isOpen = visitOpen(fk) ?? open(k, xs);
    return html`<details class="grp"${isOpen ? ' open' : ''}><summary data-act="grpFold" data-k="${fk}"><b>${n}</b> ${info(k, xs)}</summary>${body(xs, k)}</details>`;
  });
}
on('click', 'grpFold', el => { setVisitOpen(el.dataset.k, !el.parentElement.open); });

/** Estado de un dato (confirmado, estimado…), en el idioma actual si es uno conocido. */
export const badge = s => html`<span class="st st-${s}">${has(`st.${s}`) ? t(`st.${s}`) : s}</span>`;
/** Fiabilidad de una fuente (alta, media, baja) en el idioma actual; si no es una de esas, tal cual. */
export const rel = r => (r && has(`rel.${r}`) ? t(`rel.${r}`) : r) || '—';
/** «875,00 MAD (≈ 81,02 €)» (js/money.js) en sus dos partes: la cifra y, si la lleva, la equivalencia en tu moneda. */
export const splitRef = v => typeof v === 'string' ? v.split(/ (?=\(≈ )/) : [v];
/** Importe en una tabla: la equivalencia en tu moneda, en su propia línea, y ninguna de las dos cifras partida. */
export const amount = value => {
  const [main, ref] = splitRef(value);
  return html`<span class="nobr">${main}</span>${ref ? html` <small class="ref nobr">${ref}</small>` : ''}`;
};
/** Cifra destacada; lo que va entre paréntesis en tu moneda («(≈ 57 USD)», js/money.js) sale debajo, más pequeño. */
export const kpi = (value, label) => {
  const [main, ref] = splitRef(value);
  return html`<div class="kpi"><b>${main}${ref ? html`<small class="ref">${ref}</small>` : ''}</b><span>${label}</span></div>`;
};
/**
 * Pantalla a dos columnas en tablet horizontal y ordenador (app.css, .cols2): `top` y `rest` a un lado y `side`
 * (mapa o resumen) al otro, a la vista al desplazar. En el móvil y la tablet vertical no cambia nada: van una tras
 * otra en este mismo orden (top, side, rest). Los trozos no son tarjetas: sus títulos se pliegan uno a uno
 * (js/fold.js). kind: 'map' pone `side` a la izquierda y más ancho (el mapa del planificador); 'side-rest', sin
 * `side`, pone `rest` a la derecha sin pegarse (Presupuesto).
 */
export const cols2 = (top, side, rest, kind = '') =>
  html`<div class="cols2 ${kind}"><div class="c-top">${top}</div><div class="c-side">${side}</div><div class="c-rest">${rest}</div></div>`;
/**
 * Menú «⋯ Más» (reglas de los botones, docs/DISENO.md): lo que no hace falta a la vista, en una lista de frases
 * completas que se abre al tocarlo. items: botones o enlaces ya hechos (los vacíos no cuentan); sin ninguno, nada.
 * text: rótulo a la vista («Ordenar ▾»); sin él, solo «⋯» con su nombre para el lector de pantalla.
 */
export function moreMenu(items, {text = '', label = t('u.menu'), cls = ''} = {}) {
  const list = items.filter(Boolean);
  if (!list.length) return '';
  return html`<details class="smenu${cls ? ' ' + cls : ''}"><summary class="btn sm" aria-label="${text || label}" ${text ? '' : html`title="${label}"`}>${text || '⋯'}</summary><div class="menu">${list}</div></details>`;
}
/** Un botón y el menú «⋯» que le sigue, siempre en la misma línea: si no caben, bajan los dos y el «⋯» no se queda solo. */
export const withMenu = (btn, menu) => menu ? html`<span class="with-menu">${btn}${menu}</span>` : btn;
/** Botones de una ficha abierta, iguales en todas las listas: «✎ Editar» (abre la ventana, js/formui.js), los suyos (extra) y «✕ Borrar», el último. */
export const rowBtns = (act, id, del, extra = '', delText = t('u.delete')) => html`<div class="btns"><button class="sm pri" data-act="${act}" data-id="${id}">✎ ${t('u.edit')}</button>${extra}${
  del ? html`<button class="sm danger" data-act="${del}" data-id="${id}">✕ ${delText}</button>` : ''}</div>`;
/**
 * Poner una foto, igual en toda la app (Manu 2027-01-01): hacerla con la cámara o elegirla de la galería y, si ya hay,
 * verla, cambiarla (con las mismas dos) o borrarla. act: manejador «change» de las dos; id: el del campo de la galería;
 * key: data-id; many: varias a la vez de la galería; has: ya hay una; see y del: acciones de ver y borrar.
 */
export const photoBtns = ({act, id, key = '', many = false, has = true, see = '', del = ''}) => {
  const input = (i, extra) => html`<input type="file" id="${i}" accept="image/*" ${raw(extra)} data-ch="${act}" data-id="${key}" hidden>`;
  return [has && see ? html`<button type="button" class="sm" data-act="${see}" data-id="${key}">${t('photo.see')}</button>` : '',
    html`<label class="btn sm" for="${id}_cam" role="button" tabindex="0">📷 ${t('photo.take')}</label>${input(`${id}_cam`, 'capture="environment"')}`, // i18n: no (atributo)
    html`<label class="btn sm" for="${id}" role="button" tabindex="0">🖼 ${t('photo.pick')}</label>${input(id, many ? 'multiple' : '')}`, // i18n: no (atributo)
    has && del ? dangerItem(del, t('photo.del'), `type="button" data-id="${esc(key)}"`) : ''];
};
/** Lo mismo en un solo botón que abre el menú. text: «Ticket», «Añadir fotos»…; has: ya hay una. */
export const photoMenu = ({text = t('doc.photo'), has = false, cls = '', ...o}) =>
  moreMenu(photoBtns({...o, has}), {text: `📷 ${text}${has ? ' ✓' : ''}`, cls: `ph-menu ${cls}`.trim()}); // i18n: no (clase)

/** Botón u opción de un menú que deshace trabajo o borra: «✕ …» en rojo y, en un menú, la última (regla 6). */
export const dangerItem = (act, label, attrs = '') => html`<button class="sm danger" data-act="${act}" ${raw(attrs)}>✕ ${label}</button>`;
/**
 * Al abrir un menú «⋯ Más», lo mueve a lo ancho lo justo para que quepa entero; si por abajo lo tapa el menú fijo de
 * abajo, sube la página lo que falte o, si ya no se puede bajar más, lo abre hacia arriba (main.js escucha «toggle»).
 */
export function fitMenu(e) {
  const d = e.target;
  if (!d.matches?.('details.smenu') || !d.open || d.closest('.leaflet-popup')) return; // i18n: no (selector) · en una ficha del mapa se abre dentro de ella
  const m = d.querySelector('.menu'); // i18n: no (selector)
  if (getComputedStyle(m).position === 'fixed') return; // en Navegar, hoja abajo: ya cabe (app.css)
  m.style.translate = ''; d.classList.remove('up');
  // todo lo que se mide, antes de escribir (una sola vez de cálculo); #secs solo tapa si está abajo (en tablet va a un lado)
  const r = m.getBoundingClientRect(), w = document.documentElement.clientWidth, top = d.getBoundingClientRect().top,
    nav = document.getElementById('secs')?.getBoundingClientRect(), room = document.documentElement.scrollHeight - innerHeight - scrollY;
  const low = (nav?.height && nav.top > innerHeight / 2 ? nav.top : innerHeight) - 8, need = r.bottom - low;
  const dx = r.left < 8 ? 8 - r.left : r.right > w - 8 ? w - 8 - r.right : 0;
  if (dx) m.style.translate = `${Math.round(dx)}px 0`; // i18n: no (estilo)
  if (need <= 0) return;
  if (room >= need) scrollBy(0, need); else if (top - r.height > 70) d.classList.add('up');
}
/** Cierra los menús «⋯ Más» abiertos al elegir una de sus opciones o al tocar fuera (main.js lo escucha en todo el documento). */
export function closeMenus(e) {
  for (const d of document.querySelectorAll('details.smenu[open]')) { // i18n: no (selector)
    if (!d.contains(e.target) || e.target.closest('.menu button, .menu a, .menu label')) d.open = false; // i18n: no (selector)
  }
}

/**
 * Botones que actúan sobre todo un bloque (calcular, probar, actualizar…), justo debajo de su título y no al final:
 * con listas largas no hay que bajar hasta abajo para pulsarlos. info = texto corto a la izquierda (estado, cuenta).
 */
export const actionBar = (info, btns) => html`<div class="row actbar">${info ? html`<span class="small muted">${info}</span>` : ''}${btns}</div>`;
/** Fila de una zona (mapa detallado o ligero, sitios sin conexión): nombre y tamaño a la izquierda, botones apilados a la derecha y, si hay, lo que abarca debajo, a todo el ancho. */
export const zoneRow = ({name, route, info, btns, where}) => html`<li class="mz"><b>${name}${route ? html` <span class="st">${t('map.inRoute')}</span>` : ''}</b>
    <span class="small muted">${info}</span><span class="btns">${btns}</span>${where ? html`<span class="small muted mzw">${where}</span>` : ''}</li>`;
/** Enlace externo en otra pestaña si la URL es https:// (con la clase cls, si se da); si no, solo el texto (nunca un enlace inseguro). */
export const link = (url, text, cls = '') => /^https:\/\//.test(url || '') ? html`<a${cls ? html` class="${cls}"` : ''} href="${url}" target="_blank" rel="noopener">${text}</a>` : html`${text}`;
/** Opción «📍 Abrir en la app de mapas» de un punto ({lat, lon}) para un menú «⋯». */
export const mapsItem = p => html`<a class="btn sm" href="${geoUrl(p)}">📍 ${t('site.openApp')}</a>`;

/**
 * Aviso «Dato dudoso» de un dato, ferri o taller: el motivo de doubt() (fuentes que se contradicen o fiabilidad baja)
 * y, si lo hay, el aviso concreto del campo «warning». Nada si es tuyo.
 */
export function doubtNote(x) {
  if (!x || x.status === 'usuario') return '';
  const why = doubt(x);
  if (!why && !x.warning) return '';
  return html`<div class="warn">${why ? t('doubt.why', {why}) : t('doubt.title')} ${x.warning || t('doubt.check')} ${feedbackBtn(t('doubt.report'), 'dato', aboutData(x))}</div>`;
}

/** De qué dato se avisa (para «Sugerir o avisar»): país, nombre y valor con su fuente. */
export function aboutData(x) {
  const v = x.value == null || x.value === '' ? '' : `: ${x.value}${x.unit ? ' ' + x.unit : ''}`;
  return [x.country && cname(x.country), (x.label || x.name || x.id || '') + v, x.source_name && `fuente ${x.source_name}`].filter(Boolean).join(' · '); // i18n: no (para los administradores)
}

/** Temas de los avisos (R.warn[i][2], js/calc.js), en el orden en que salen; nombre en warn.g.<tema>. */
export const WARN_TOPICS = ['seguridad', 'papeles', 'ruta', 'vehiculo', 'combustible', 'clima', 'dinero', 'datos'];
/** Lo que puede impedir el viaje: sale siempre a la vista, arriba (además de todo aviso grave). */
const URGENT = ['seguridad', 'papeles'];
/** Con tan pocos avisos no compensa agruparlos. */
const FEW = 4;
/** Avisos del cálculo (R.warn: [nivel, texto, tema]) y los informativos (R.flags, tema «datos») como lista plana. */
export const warnList = (R, topics) => [...R.warn.map(([k, txt, tp = 'datos']) => ({k, txt, tp})), ...[...R.flags].map(f => ({k: 'info', txt: t(`flag.${f}`), tp: 'datos'}))]
  .filter(x => !topics || topics.includes(x.tp));
const warnBox = x => html`<div class="warn ${x.k === 'bad' ? 'bad' : x.k === 'info' ? 'info' : ''}">${x.txt}</div>`;
/**
 * Avisos, cada uno en su recuadro .warn (n.º 3 de «más intuitiva», Manu 2026-12-20): arriba y a la vista los graves y
 * los de seguridad y papeles; el resto, plegado por tema con su cuenta. topics: solo esos temas (Presupuesto);
 * flat: todos seguidos, sin agrupar (Cuaderno de ruta, que se imprime). id: dónde se recuerda qué grupos abriste.
 */
export function warnings(R, {topics, flat = false, id = 'avisos'} = {}) {
  const all = warnList(R, topics);
  if (flat || all.length <= FEW) return html`${all.map(warnBox)}`;
  const top = all.filter(x => x.k === 'bad' || URGENT.includes(x.tp)), rest = all.filter(x => !top.includes(x));
  return html`${top.map(warnBox)}${foldGroups(id, rest, x => x.tp, {name: tp => t(`warn.g.${tp}`), // i18n: claves warn.g.*
    info: (k, xs) => html`<span class="small muted">${xs.length}</span>`, body: xs => xs.map(warnBox), first: WARN_TOPICS})}`;
}

/** Barras horizontales comparables: rows = [{label, v, text?}]; la más larga ocupa todo el ancho y text sustituye al importe. */
export function bars(rows) {
  const max = Math.max(...rows.map(r => r.v), 1e-9);
  return html`<div class="bars">${rows.map(r => html`<div class="b"><span>${r.label}</span><span class="t"><i style="width:${(r.v / max * 100).toFixed(1)}%"></i></span><span class="n">${r.text ?? eur(r.v)}</span></div>`)}</div>`;
}
/** Barras del coste por partida (solo las de más de 0,5 €), de mayor a menor, con el nombre que les da el usuario. */
export const costBars = cost => { const names = expenseCats(S.settings); return bars(Object.keys(CATS).filter(k => cost[k] > 0.5).sort((a, b) => cost[b] - cost[a]).map(k => ({label: names[k], v: cost[k]}))); };

/** Opciones de un <select>: list = [[valor, texto]], con selected marcada. */
export const options = (list, selected) => list.map(([v, t]) => html`<option value="${v}" ${v === selected ? 'selected' : ''}>${t}</option>`);
/** ¿Depósito lleno? «No» de serie: un parcial marcado lleno estropea su tramo; un lleno marcado parcial solo une dos tramos. */
export const fullOptions = (sel = '0') => options([['0', t('hoy.full.no')], ['1', t('hoy.full.yes')]], sel);
/** Opciones de lugares (base y tuyos) ordenadas por país y nombre; filter deja fuera los que no valgan. */
export const placeOptions = (sel, filter = () => true) => options(allPlaces().filter(filter).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name)).map(p => [p.id, `${cname(p.country)} · ${p.name}`]), sel);
/**
 * Opciones de un selector de país, las mismas en toda la app (Manu 2027-01-01): los de la ruta en uso, en orden de paso, y
 * después los demás por zonas (pc.reg.*), cada zona por su nombre. extra: códigos que no están en la base. Cada país sale
 * una sola vez; sel, aunque ya no esté.
 */
export function countryOptions(sel, extra = []) {
  const route = [...new Set(routeCountries(scn()))].filter(c => c && (DB.countries[c] || extra.includes(c)));
  const all = [...new Set([...Object.keys(DB.countries), ...extra, ...sel ? [sel] : []])].filter(c => !route.includes(c));
  const zone = c => !DB.countries[c] ? 'other' : REGION_ORDER.includes(DB.countries[c].region) ? DB.countries[c].region : 'usuario';
  const byZone = {}, group = (label, xs = []) => xs.length ? html`<optgroup label="${label}">${options(xs, sel)}</optgroup>` : '';
  for (const x of all.map(c => [c, cname(c)]).sort((a, b) => a[1].localeCompare(b[1], locale()))) (byZone[zone(x[0])] ??= []).push(x);
  return html`${group(t('pc.reg.route'), route.map(c => [c, cname(c)]))}${[...REGION_ORDER, 'other'].map(r => group(t(`pc.reg.${r}`), byZone[r]))}`; // i18n: claves pc.reg.*
}

/** Atributos de un campo de números: texto con teclado decimal (un type=number pierde «12,5» en muchos móviles), leído con toNum (C-02, C-03). */
export const NUM_INPUT = raw('type="text" inputmode="decimal" autocomplete="off" data-num'); // i18n: no

/**
 * Campo de formulario con etiqueta. type: text, number, date, select (opts = [[valor, texto]]), opts (opts = las <option> ya hechas, con la suya marcada); long: texto a todo el
 * ancho de la fila (nombres, direcciones); url: dirección web; area: texto de varias líneas (notas), los dos también a todo el ancho.
 * attrs: atributos extra ya preparados, p. ej. data-ch. note: marca corta junto a la etiqueta («típico»).
 */
export function field(key, label, value, type = 'number', opts = [], attrs = '', note = '') {
  const id = 'f_' + uid();
  const input = type === 'select' || type === 'opts'
    ? html`<select id="${id}" data-k="${key}" ${raw(attrs)}>${type === 'opts' ? opts : options(opts, value)}</select>`
    : type === 'number'
      ? html`<input id="${id}" data-k="${key}" ${NUM_INPUT} value="${inputNum(value)}" ${raw(attrs)}>` // i18n: no
      : type === 'area'
        ? html`<textarea id="${id}" data-k="${key}" rows="3" ${raw(attrs)}>${value ?? ''}</textarea>`
        : html`<input id="${id}" data-k="${key}" type="${type === 'long' ? 'text' : type}" step="any" value="${value ?? ''}" ${raw(attrs)}>`;
  return html`<div${['long', 'area', 'url'].includes(type) ? raw(' class="wide-field"') : ''}><label for="${id}">${label}${note ? html` <span class="typ">${note}</span>` : ''}</label>${input}</div>`;
}
/**
 * Botones de elegir uno (.seg) con su título encima, como un campo: así cada grupo se distingue del de al lado.
 * cls: otra clase para el grupo («chips sm», varias a la vez). buttons = los <button aria-pressed>; el título nombra el grupo para los lectores de pantalla (aria-labelledby).
 */
export function segField(label, buttons, cls = 'seg') {
  const id = 'g_' + uid();
  return html`<div class="segf"><span class="lbl" id="${id}">${label}</span><div class="${cls}" role="group" aria-labelledby="${id}">${buttons}</div></div>`;
}
/** true si el campo es de números (type=number o de field(): texto con teclado decimal, data-num). */
export const isNum = el => el.type === 'number' || el.dataset?.num != null;
/** ¿Ha cambiado el campo desde que se pintó? */
export function dirty(el) {
  if (['checkbox', 'radio'].includes(el.type)) return el.checked !== el.defaultChecked; // i18n: no (tipos de campo)
  if (!el.options) return el.value !== el.defaultValue;
  const o = [...el.options];
  return el.selectedIndex !== Math.max(0, o.findLastIndex(x => x.defaultSelected));
}
/** Lee los campos data-k de un contenedor (los de números con toNum: admiten coma decimal). */
export function readFields(el) {
  const o = {};
  el.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : isNum(i) ? numOrNull(i.value) : i.value; }); // vacío o «aprox 300»: sin dato, nunca NaN
  return o;
}

/**
 * Valor de un dato de la base con su moneda y su unidad («15,2 MAD /l», «Sí», «10,946 MAD/EUR»), o null si no lo tiene.
 * dec: decimales; sin él, los que ya tenga. Los cambios (fx_…) ya llevan las dos monedas en la unidad: no se repite.
 */
export function datumValue(d, dec) {
  if (d.value == null) return null;
  if (typeof d.value === 'boolean') return t(d.value ? 'u.yes' : 'u.no'); // i18n: claves u.yes, u.no
  if (typeof d.value !== 'number') return d.value;
  return [dec == null ? fmtDec(d.value) : fmt(d.value, dec), isRate(d) ? '' : d.currency, dbText(d.unit || '')].filter(Boolean).join(' ');
}
/** ¿Es un cambio de moneda (fx_eur, fx_paralelo)? Ya es una relación entre monedas: ni se convierte ni lleva moneda aparte. */
export const isRate = d => /^fx_/.test(d.key || '');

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
  const row = d => html`<tr><td>${d.label || d.id}</td><td class="n wide">${datumValue(d) ?? '—'}</td><td class="wide">${badge(d.status)}</td><td class="small wide">${src(d)}</td></tr>`;
  const table = rows => html`<div class="scroll"><table class="stack"><thead><tr><th>${t('src.datum')}</th><th class="n">${t('src.value')}</th><th>${t('src.status')}</th><th>${t('src.source')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  const src = x => html`${x.source_type ? html`<b>${x.source_type}</b> · ` : ''}${link(x.url, x.source_name || '—')}${x.consulted ? html` · ${fdate(x.consulted)}` : ''}${x.reliability ? html` · ${t('u.reliability', {r: rel(x.reliability)})}` : ''}`;
  // lo general (datos sin país, ferris, cambios de moneda y km) arriba; lo de cada país, en su bloque plegable
  const ferryRows = ferries.map(r => html`<tr><td>${t('src.ferry', {a: r.A.name, b: r.B.name})}</td><td class="n wide">${eur(r.ferryEur)}</td><td class="wide">${badge(r.ferryHow === 'usuario' ? 'usuario' : 'estimado')}</td><td class="small wide">${r.ferry ? src(r.ferry) : t('src.noFerry')}</td></tr>`);
  const fxRows = curs.map(c => html`<tr><td>${t('src.fx', {cur: c})}</td><td class="n wide">${fmt(S.live.fx[c].rate, 4)}</td><td class="wide">${badge('confirmado')}</td><td class="small wide">${link(S.live.fx[c].url, S.live.fx[c].src)} · ${t('src.fxAuto', {date: fdate(S.live.fx[c].date)})}</td></tr>`);
  const kmRow = html`<tr><td>${t('src.km')}</td><td class="n wide">${R.legs.length}</td><td class="wide">${badge(kmSrc.estimado ? 'estimado' : 'confirmado')}</td><td class="small wide">${Object.entries(kmSrc).map(([k, n]) => `${n} × ${has(`km.${k}`) ? t(`km.${k}`) : k}`).join(' · ')}</td></tr>`;
  const general = [...used.filter(d => !d.country).map(row), ...ferryRows, ...fxRows, ...(only ? [] : [kmRow])];
  return html`<details class="card"><summary>${t('src.title', {n: used.length + ferries.length + curs.length})} ${help ? hq(help) : ''}</summary>
  <p class="small muted">${t('src.types')}</p>
  ${general.length ? table(general) : ''}
  ${foldGroups(`fuentes.${help}`, used.filter(d => d.country), d => d.country, {info: (k, ds) => html`<span class="small muted">${ds.length}</span>`, body: ds => table(ds.map(row))})}
  <p class="small">${feedbackBtn(t('src.report'), 'dato')}</p></details>`;
}

/**
 * Gráfico de un análisis: columnas en el tiempo (días, semanas, meses) o barras horizontales ordenadas.
 * rows: [{label, v}]; unit: texto tras el valor (€, %, €/día). Los negativos (balance) van en rojo.
 */
export function chart(rows, time, unit) {
  if (!rows.length) return html`<p class="small muted">${t('chart.empty')}</p>`;
  const max = Math.max(...rows.map(r => Math.abs(r.v)), 1e-9), val = v => `${fmt(v, Math.abs(v) >= 100 ? 0 : 1)} ${unit}`;
  if (!time) return html`<div class="bars">${rows.map(r => html`<div class="b"><span>${r.label}</span><span class="t"><i class="${r.v < 0 ? 'neg' : ''}" style="width:${(Math.abs(r.v) / max * 100).toFixed(1)}%"></i></span><span class="n">${val(r.v)}</span></div>`)}</div>`;
  const W = 100 / rows.length;
  return html`<div class="chartbox"><svg class="cols" viewBox="0 0 100 50" preserveAspectRatio="none" role="img" aria-label="${t('chart.byDate')}">${rows.map((r, i) => {
    const h = Math.abs(r.v) / max * 46;
    return html`<rect x="${(i * W + W * 0.1).toFixed(2)}" y="${(48 - h).toFixed(2)}" width="${(W * 0.8).toFixed(2)}" height="${h.toFixed(2)}" class="${r.v < 0 ? 'neg' : ''}"><title>${r.label}: ${val(r.v)}</title></rect>`;
  })}</svg><div class="cols-x small muted"><span>${rows[0].label}</span><span>${t('chart.max', {v: val(rows.reduce((a, b) => Math.abs(b.v) > Math.abs(a.v) ? b : a).v)})}</span><span>${rows.at(-1).label}</span></div></div>`;
}

/**
 * Pliega las explicaciones largas (p.small.muted de más de `min` letras) tras cada pintado:
 * se ve la primera frase y el resto queda en «más». Las fuentes (.src) no se pliegan: cada cifra enseña de dónde sale.
 */
export function foldNotes(root, min = 140) {
  for (const p of root.querySelectorAll('p.small.muted, div.note.small.muted')) { // i18n: no (selector) — div.note: notas con viñetas (tmd)
    if (p.closest('details') || p.classList.contains('src') || p.textContent.length <= min) continue;
    const d = document.createElement('details'), s = document.createElement('summary');
    d.className = 'more';
    const qs = [...p.querySelectorAll('.hq')]; // los «?» del párrafo, a la vista en la primera línea
    qs.forEach(q => q.remove());
    const first = p.textContent.match(/^[^]{20,}?[.:;](?=\s)/)?.[0] || p.textContent.slice(0, 90) + '…';
    s.textContent = first + ' ';
    s.append(...qs);
    s.dataset.more = t('u.more');
    p.replaceWith(d);
    d.append(s, p);
  }
}

/** Nombre del puerto de montaña de una subida o bajada del relieve (x.pass, de OpenStreetMap), delante de su línea. */
export const passTag = x => x.pass ? html`<b>⛰ ${x.pass.name}</b>${x.pass.ele ? ` (${fmt(x.pass.ele)} m)` : ''}: ` : '';

/* Listas largas (apuntes de Gastos, días del Diario) de LIST_PAGE en LIST_PAGE: pintar miles de filas a la vez tardaba
   segundos en un móvil medio (sobre todo la maquetación); los totales siempre cuentan todas (A-14). */
const LIST_PAGE = 100, listShown = {};
/** Lista larga key por páginas: {rows} que se pintan ahora (las primeras) y {more}, el botón «Ver N más (quedan M)» o nada. */
export function paged(key, all) {
  const n = listShown[key] ||= LIST_PAGE, left = all.length - n;
  return {rows: all.slice(0, n), more: left > 0
    ? html`<div class="btns"><button class="sm" data-act="listMore" data-k="${key}">${t('exp.more', {n: Math.min(LIST_PAGE, left), left})}</button></div>` : ''};
}
/** Al cambiar de pantalla, las listas largas vuelven a su primera página. */
export const resetPages = () => { for (const k in listShown) delete listShown[k]; };
on('click', 'listMore', el => { listShown[el.dataset.k] += LIST_PAGE; render(); });
