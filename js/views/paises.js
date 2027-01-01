// Ficha de país: todos los datos con su fuente, y edición de datos, ferris, fronteras y lugares.
import {html, th} from '../html.js';
import {inHistory} from '../route.js';
import {t, labels} from '../i18n.js';
import {missing, hq, ans, group} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, datum, val, place, allPlaces, baseValue, doubt, logDbChange, correctionsText, applyUserEdits} from '../model.js';
import {cname, ccur, isHome, schengenSince} from '../countries.js';
import {movePlace, forgetRoutes} from '../geo.js';
import {badge, datumValue, isRate, link, field, placeOptions, options, doubtNote, aboutData, rel, rowBtns} from '../components.js';
import {feedbackBtn} from '../feedback.js';
import {openForm} from '../formui.js';
import {on, commit, commitData, render} from '../events.js';
import {esc, fmt, fmtDec, fdate, today, uid, toast, parseValue, inputNum, sure, days} from '../util.js';
import {eur, homeParen, homeCur, convert, cash} from '../money.js';
import {ferryPrice, fuelEur, FERRY_HIGH_M} from '../calc.js';
import {checkLatLon} from '../valid.js';
import {STD_FIELDS, fieldId, countryData} from '../newcountry.js';
import {LEVELS} from '../safety.js';
import {FERRY_CLASSES, FERRY_CLASS_SRC, hasEngine, FUELS, fuelKey} from '../vehicles.js';
import {brandOf, otherBrandDatum} from '../brands.js';
import {REGION_ORDER, regionMissing} from '../regions.js';

const CATEGORIES = labels('pc.cat', ['economia', 'combustible', 'visados', 'aduanas', 'seguros', 'carreteras', 'vida', 'mantenimiento']); // i18n: claves pc.cat.*
/** Grupos del selector de país, en orden (nombre en pc.reg.*); los que no encajan van a «Añadidos por ti». */
const REGIONS = REGION_ORDER;
const regionOf = c => REGIONS.includes(DB.countries[c]?.region) ? DB.countries[c].region : 'usuario';
const countrySelect = (list, sel) => html`<select data-ch="country" aria-label="${t('hoy.country')}">${REGIONS.map(r => {
  const xs = list.filter(x => regionOf(x) === r);
  return xs.length ? html`<optgroup label="${t(`pc.reg.${r}`)}">${options(xs.map(x => [x, cname(x)]), sel)}</optgroup>` : '';
})}</select>`;
/** Estado de un paso (se guarda como en la base: abierta, cerrada…) y su nombre (pc.bst.*). */
const BORDER_IDS = ['abierta', 'restringida', 'cerrada', 'desconocida'];
const borderState = s => BORDER_IDS.includes(s) ? t(`pc.bst.${s}`) : s;
const borderStates = () => BORDER_IDS.map(x => [x, borderState(x)]);
const NEIGHBOURS = ['SD', 'NE', 'ML', 'SN', 'TD'];
let selected = null;
/** Tipos de lugar y su nombre. */
const PLACE_TYPES = ['ciudad', 'puerto', 'frontera', 'usuario'];
const PLACE_TYPE = k => k === 'usuario' ? t('pc.pl.other') : PLACE_TYPES.includes(k) ? t(`place.${k}`) : k;

const showValue = (d, x) => {
  if (d.value == null) return html`<span class="muted">${t('ws.pending')}</span>`;
  const dec = d.value % 1 ? 2 : 0, text = datumValue({...x, value: d.value}, dec);
  return typeof d.value === 'number' && x.currency && !isRate(x) ? text + homeParen(d.value, x.currency, dec, x.country) : text;
};
const source = x => x.source
  ? html`${t('pc.src', {type: x.source_type})}: ${link(x.url, x.source_name)} · ${t('pc.consulted', {date: fdate(x.consulted)})} · ${t('u.reliability', {r: rel(x.reliability)})}`
  : t('pc.noSrc');

/** Ficha de un ferri, con su aviso de dato dudoso o, si no lo hay, su «Avisar» junto a la fuente. */
function ferryCard(f) {
  const name = `${place(f.from)?.name} ⇄ ${place(f.to)?.name}`, about = {...f, label: t('pc.ferry', {name})}, doubtful = doubtNote(about);
  return html`<div class="card"><b>${name}</b> ${badge(f.status)}
    <p class="small">${f.operators} · ${f.hours ? fmt(f.hours, 1) + ' h' : t('pc.f.noHours')} · ${f.frequency} · ${f.price_camper_from_eur ? t('pc.f.camper', {v: eur(f.price_camper_from_eur)}) : t('pc.f.camperNone')}${f.price_high_eur ? ' · ' + t('pc.f.high', {h: fmt(FERRY_HIGH_M, 1), len: fmtDec(f.high_max_len), v: eur(f.price_high_eur)}) : ''}</p>
    ${ferryForVehicle(f)}${doubtful}${f.price_high_eur != null && doubt({reliability: f.high_reliability}) ? html`<div class="warn">${t('pc.f.highDoubt', {why: doubt({reliability: f.high_reliability})})}</div>` : ''}
    <p class="small nl">${f.notes}</p><p class="small muted src">${t('pc.src', {type: f.source_type})}: ${link(f.url, f.source_name)}${f.high_url ? html` · ${t('pc.f.highSrc')}: ${link(f.high_url, f.high_source)} (${f.high_basis})` : ''}${f.freight ? html` · ${t('pc.f.freight')}: ${link(f.freight.url, t('pc.f.freightSrc', {date: f.freight.valid_from}))}` : ''} ${doubtful ? '' : feedbackBtn(t('pc.report'), 'dato', aboutData(about))}</p>
    ${rowBtns('ferryEdit', f.id, f.source === 'usuario' ? 'ferryDel' : '')}</div>`;
}

/** Un dato: valor, estado, notas y fuente a la vista; al tocarlo salen «✎ Editar» y «Avisar» (Manu 2027-01-01). */
function dataCard(x) {
  const d = datum(x.id) || x, doubtful = doubtNote(d); // el aviso de dato dudoso ya trae su «Avisar»
  return html`<div class="card">
    <details class="dat"><summary><b>${x.label}</b>${badge(d.status)}<span class="big">${showValue(d, x)}</span></summary>
      <div class="btns"><button class="sm pri" data-act="ovEdit" data-id="${x.id}">✎ ${t('u.edit')}</button>${doubtful ? '' : feedbackBtn(t('pc.report'), 'dato', aboutData({...d, label: x.label}))}</div></details>
    ${doubtful}
    ${d.notes ? html`<p class="small nl">${d.notes}</p>` : ''}
    <p class="small muted src">${source(x)}</p>
  </div>`;
}

/** Seguridad según el MAEC: peor nivel, resumen por zonas, fecha de la ficha y aviso si ha cambiado. */
function safetyCard(c) {
  const x = DB.safety?.[c], seen = S.safetySeen[c];
  const edit = html`<div class="btns"><button class="sm" data-act="safetyEdit" data-id="${c}">✎ ${t('u.edit')}</button></div>`;
  if (!x) return html`<h2>${t('pc.safety')} ${hq('paises.seguridad')}</h2><div class="card"><span class="muted">${t('pc.s.none')}</span>${edit}</div>`;
  return html`<h2>${t('pc.safety')} ${hq('paises.seguridad')}${ans(LEVELS[x.worst] && t('pc.a.risk', {r: LEVELS[x.worst]}))}</h2><div class="card">
    <div class="row spread"><b>${t('pc.s.worst')}: ${LEVELS[x.worst] || x.worst}</b>${badge(x.status)}</div>
    ${seen && seen !== x.updated ? html`<div class="warn">${t('pc.s.new', {date: fdate(x.updated), seen: fdate(seen)})} <button class="sm" data-act="safetySeen" data-c="${c}">${t('pc.s.seen')}</button></div>` : ''}
    <p class="small nl">${x.summary}</p>
    <p class="small muted src">${t('pc.src', {type: x.source_type})}: ${link(x.url, x.source_name)} · ${t('pc.s.srcDates', {date: fdate(x.updated), consulted: fdate(x.consulted)})}</p>
    ${edit}</div>`;
}

/** Si el país está en el espacio Schengen (y desde cuándo), con su fuente. Nada en América ni en los países añadidos. */
function schengenLine(c) {
  const y = schengenSince(c), s = DB.sources?.[DB.schengen?.source], r = DB.countries[c]?.region;
  if (!y && (!r || ['america', 'usuario'].includes(r))) return '';
  return html`<p class="small">${y ? t('pc.sch.in', {c: cname(c), y}) : t('pc.sch.out', {c: cname(c)})}${s ? html` <span class="muted">(${link(s.url, s.name)})</span>` : ''}</p>`;
}
/** Control temporal vigente en un paso interior (notificado a la Comisión); pasada su fecha no se enseña. */
const tmpControl = b => b.tmp_control?.until >= today() ? html`<b>${t('pc.sch.tmp', {c: cname(b.tmp_control.by), until: fdate(b.tmp_control.until)})}</b> ` : '';

/** «Tienes N correcciones» con el botón para mandarlas todas al autor por correo o foro (D-14). */
function correctionsLine() {
  const n = Object.keys(S.overrides).length, b = n && feedbackBtn(t('pc.ov.send'), 'dato', correctionsText());
  return b ? html`<p class="small">✎ ${t('pc.ov.mine', {n})} ${b}</p>` : '';
}
/** Aviso si los datos de la región del país aún no están en el móvil (js/regions.js), con el botón para bajarlos. */
function regionLine(c) {
  const r = DB.countries[c]?.region;
  return regionMissing(DB, r) ? html`<div class="warn info">${t('pc.regMissing', {reg: t(`pc.reg.${r}`)})} <button class="sm" data-act="dbRegionGet" data-r="${r}">${t('pc.regGet')}</button></div>` : '';
}
/** Respuestas de los grupos plegados, con los datos de la ficha: nada si el dato falta. */
const num = id => { const v = val(id); return typeof v === 'number' ? v : null; };
/** ¿Hace falta visado? El dato empieza por «No…» en los cinco idiomas cuando no; cualquier otro texto cuenta como que sí. */
const NO_VISA = /^(no|not|non|nein|nicht|kein\w*|pas|für die EU nicht)(?![\p{L}])/iu; // i18n: no (principio del dato)
const visaNeeded = v => v === true || typeof v === 'string' && !NO_VISA.test(v.trim());
/** ¿El dato lleva una fecha límite («hasta el 31-12-2026») que ya pasó? Las fechas van igual en los cinco idiomas. */
const expired = v => { const m = typeof v === 'string' && v.match(/(\d\d)-(\d\d)-(\d{4})/); return !!m && `${m[3]}-${m[2]}-${m[1]}` < today(); };
function enterAns(c, nat, shut) {
  const stay = num(`${c}.visados.dias_max.${nat}`), car = num(`${c}.aduanas.dias_max`);
  const v = val(`${c}.visados.visado.${nat}`), visa = visaNeeded(v);
  const me = expired(v) ? t('pc.a.visaCheck') : visa ? (stay ? t('pc.a.visaDays', {d: days(stay)}) : t('pc.a.visa')) : stay && days(stay);
  return [me, car && t('pc.a.car', {n: car}), shut && t('pc.a.shut', {n: shut})].filter(Boolean).join(' · ');
}
function driveAns(c) {
  if (!hasEngine(S.vehicle)) return '';
  const p = fuelEur({country: c}), h = p.flag === 'supuesto' ? null : convert(p.eur, 'EUR', homeCur()); // sin dato del país, el de reserva no es su precio
  return h ? t('pc.a.fuel', {fuel: FUELS[fuelKey(S.vehicle.fuel)], v: cash(h, homeCur(), h < 0.05 ? 3 : 2)}) : '';
}
/** El cambio, por una unidad de tu moneda; si la tuya vale muy poco, al revés, para no enseñar «0,00». */
function moneyAns(c) {
  const cur = ccur(c), h = homeCur(), r = convert(1, h, cur, c), unit = x => cash(1, x).replace(/^1\s/, '');
  const per = (n, a, b) => t('pc.a.fx', {v: cash(n, a, n < 100 ? 2 : 0), cur: unit(b)});
  return cur === h ? unit(h) : !r ? '' : r < 0.2 ? per(1 / r, h, cur) : per(r, cur, h);
}
/** Cuántos datos de este país has puesto tú: corregidos y añadidos. */
const ownCount = c => Object.keys(S.overrides).filter(id => id.startsWith(c + '.')).length + S.customData.filter(x => x.country === c).length;

/** Pinta Países: la ficha del país en cuatro preguntas (seguridad, entrar, conducir y dinero) y lo que añades tú. */
export function view() {
  const order = REGIONS, list = Object.keys(DB.countries).sort((a, b) => order.indexOf(regionOf(a)) - order.indexOf(regionOf(b)));
  // sin elegir, el primer país de destino: los de salida también se ven y se corrigen, pero no son el destino
  const c = selected && list.includes(selected) ? selected : list.find(x => !isHome(x)) || list[0];
  const nat = S.settings.nationality;
  const b = brandOf(S.vehicle, DB.brands), items = countryItems(c, nat).filter(x => !otherBrandDatum(x, DB.brands, b));
  const gap = cat => cat === 'mantenimiento' && hasEngine(S.vehicle) ? t('need.brand', {brand: b?.name || t('need.yourBrand')}) : t('need.country');
  // un país creado a mano o de una región sin descargar ya lo dice arriba: sin repetirlo en cada categoría
  const gaps = !DB.countries[c]?.custom && !regionMissing(DB, DB.countries[c]?.region);
  const borders = DB.borders.filter(b => b.a === c || b.b === c);
  const ferries = DB.ferries.filter(f => [place(f.from), place(f.to)].some(p => p?.country === c));
  const live = S.live.fx[ccur(c)];
  const ports = p => p.type === 'puerto';
  /** Los datos de esas categorías, cada una con su título; si no hay, lo dice. */
  const cats = (...ks) => ks.map(cat => { const L = items.filter(x => x.category === cat), title = CATEGORIES[cat];
    return L.length ? html`<h2 data-fold="${cat}">${cat === 'visados' ? t('pc.visas', {title, nat}) : title} ${hq('paises.datos')}</h2>${L.map(dataCard)}`
      : gaps ? missing('paises.datos', gap(cat), {title, fold: cat}) : ''; });
  return html`<h1>${t('pc.title')}</h1>
  <div class="row">${countrySelect(list, c)}<button class="sm" data-act="cAddOpen">${t('pc.add')}</button>${hq('paises.pais')}</div>
  ${askForum('noticias', t('pc.forum'))}
  ${DB.countries[c]?.custom ? html`<div class="warn info">${t('pc.custom')} <button class="sm" data-act="cDel" data-c="${c}">${t('pc.del')}</button></div>` : ''}
  ${correctionsLine()}
  ${regionLine(c)}
  ${safetyCard(c)}
  ${group('paises.entrar', enterAns(c, nat, borders.filter(b => b.status === 'cerrada').length), html`${cats('visados', 'aduanas')}
  <h2>${t('nav.tab.fronteras')} ${hq('paises.fronteras')}</h2>
  ${schengenLine(c)}
  ${borders.length ? borders.map(b => html`<div class="warn ref ${b.status === 'cerrada' ? 'bad' : 'info'}"><b>${b.name}</b>: ${borderState(b.status)}. <span class="nl">${b.notes}</span> ${tmpControl(b)}<span class="small muted">(${link(b.url, b.source_name)})</span>
    ${rowBtns('borderEdit', b.id, b.source === 'usuario' ? 'borderDel' : '')}</div>`) : html`<p class="muted">${t('pc.noData')}</p>`}
  <div class="btns"><button class="sm" data-act="borderAdd" data-c="${c}">＋ ${t('pc.b.add')}</button></div>

  <h2>${t('cat.ferris')} ${hq('paises.ferris')}</h2>
  ${ferries.length ? ferries.map(ferryCard) : html`<p class="muted">${t('pc.f.none')}</p>`}
  <div class="btns"><button class="sm" data-act="ferryAdd">＋ ${t('pc.f.add')}</button></div>`)}
  ${group('paises.conducir', driveAns(c), cats('combustible', 'carreteras', 'seguros', 'mantenimiento'))}
  ${group('paises.dinero', moneyAns(c), html`${live
    ? html`<p class="small">${t('pc.fx', {rate: fmt(live.rate, 3), cur: ccur(c), src: live.src, date: fdate(live.date)})}</p>` : ''}${cats('economia', 'vida')}`)}
  ${group('paises.propios', ownCount(c) ? fmt(ownCount(c)) : t('pc.a.add'), html`<h2>${t('pc.places')} ${hq('paises.lugares')}</h2>
  <details class="card"><summary>${t('pc.pl.edit', {c: cname(c)})}</summary>
    <ul class="dense places">${allPlaces().filter(p => p.country === c).map(p => html`<li><b>${p.name}</b> <span class="small muted">· ${PLACE_TYPE(p.type)}${p.fuel === false ? ` · ⛽ ${t('pc.pl.fuelNo')}` : p.fuel === 'escaso' ? ` · ⛽ ${t('pc.pl.fuelScarce')}` : ''}</span>
      ${rowBtns('placeEdit', p.id, S.customPlaces.some(x => x.id === p.id) ? 'placeDel' : '', html`<a class="btn sm" href="#mapa" data-act="placeMap" data-id="${p.id}">${t('ruta.seeMap')}</a>`)}</li>`)}</ul>
  </details>

  <h2>${t('pc.new')} ${hq('paises.nuevo')}</h2>
  <div class="btns"><button class="sm" data-act="dataAdd" data-c="${c}">＋ ${t('pc.new')}</button></div>
  ${S.customData.some(x => x.country === c) ? html`<p class="small">${t('pc.new.mine')} ${S.customData.filter(x => x.country === c).map(x => html`${x.label} <button class="sm" data-act="dataDel" data-id="${x.id}" aria-label="${t('pc.new.del')}">✕</button> `)}</p>` : ''}`)}`;
}

/**
 * Datos de un país para tu pasaporte. Si la base no tiene los de visado para tu nacionalidad, salen como
 * pendientes (con los mismos campos que los de otro pasaporte) para que puedas apuntarlos con «✎ Editar».
 */
export function countryItems(c, nat) {
  const own = DB.data.filter(x => x.country === c && (!x.nationality || x.nationality === nat));
  if (own.some(x => x.nationality === nat)) return own;
  const keys = new Map();
  DB.data.filter(x => x.country === c && x.nationality).forEach(x => keys.has(x.key) || keys.set(x.key, x));
  const pending = [...keys.values()].map(x => ({...x, id: `${c}.${x.category}.${x.key}.${nat}`, nationality: nat, value: null, status: 'pendiente',
    source: '', source_name: '', url: '', consulted: '', reliability: '', notes: t('pc.noVisa', {nat}), history: []}));
  return own.concat(pending);
}

on('change', 'country', el => { selected = el.value; render(); });
/** Lo que se guarda en todo dato tuyo: que es tuyo y cuándo lo pusiste. */
const mineData = () => ({source: 'usuario', source_name: t('ws.mine'), url: '', consulted: today(), source_type: 'U', reliability: ''});
/** «Volver al original»: quita tu versión de un dato de la base, si la hay. */
const undoOf = (map, id) => map[id] && (() => { delete map[id]; });

on('click', 'ovEdit', el => {
  const {id} = el.dataset, ov = S.overrides[id], x = datum(id) || countryItems(id.split('.')[0], S.settings.nationality).find(y => y.id === id);
  openForm({title: x?.label || t('u.edit'), help: 'paises.datos', base: !ov, reset: undoOf(S.overrides, id), body: html`
    <div class="row">${field('value', t('pc.ov.value'), inputNum(ov ? ov.value : x?.value), 'text')}${field('note', t('pc.ov.note'), ov?.note, 'long')}</div>`,
  save: ({value, note}) => {
    if (value === '') { toast(t('pc.ov.empty')); return false; }
    S.overrides[id] = {value: parseValue(value), note, date: today()};
    logDbChange({id, date: today(), from: baseValue(id), to: S.overrides[id].value});
  }});
});

/** La ventana de un ferri: la misma para añadirlo (sin f) y para «✎ Editar». */
function openFerry(f) {
  const ports = p => p.type === 'puerto', end = (k, label) => field(k, label, null, 'opts', placeOptions(f?.[k] ?? null, ports));
  const own = f?.source === 'usuario';
  openForm({title: f && !own ? `${place(f.from)?.name} ⇄ ${place(f.to)?.name}` : f ? t('pc.f.edit') : t('pc.f.add'), help: 'paises.ferris', done: commitData, base: f && !own, reset: f && !own && undoOf(S.edit.ferries, f.id), body: html`
    ${f ? '' : html`<div class="row">${end('from', t('pc.f.from'))}${end('to', t('pc.f.to'))}</div>`}
    <div class="row">${field('operators', t('pc.f.operators'), f?.operators, 'long')}${field('price_camper_from_eur', t('pc.f.price'), f?.price_camper_from_eur)}${field('ref_len', t('pc.f.refLen'), f?.ref_len)}
      ${field('price_high_eur', t('pc.f.priceHigh'), f?.price_high_eur)}${field('high_max_len', t('pc.f.highLen'), f?.high_max_len)}${field('hours', t('pc.f.hours'), f?.hours)}
      ${field('frequency', t('pc.f.freq'), f?.frequency, 'long')}${field('season', t('pc.f.season'), f?.season, 'long')}${field('notes', t('pc.notesSrc'), f?.notes, 'area')}</div>`,
  save: o => {
    if (f) { S.edit.ferries[f.id] = o; return; }
    if (o.from === o.to) { toast(t('pc.f.samePort')); return false; }
    S.customFerries.push({id: 'UF_' + uid(), ...mineData(), status: 'usuario', ...o});
  }});
}
on('click', 'ferryEdit', el => openFerry(DB.ferries.find(f => f.id === el.dataset.id)));
on('click', 'ferryAdd', () => openFerry());
on('click', 'ferryDel', el => {
  const {id} = el.dataset, f = S.customFerries.find(x => x.id === id);
  if (!f || !sure(`${place(f.from)?.name || f.from} ⇄ ${place(f.to)?.name || f.to}`)) return;
  S.customFerries = S.customFerries.filter(x => x !== f); delete S.edit.ferries[id];
  return commitData();
});
/** La ventana de un paso fronterizo: la misma para añadirlo al país c (sin b) y para «✎ Editar». */
function openBorder(b, c) {
  const own = b?.source === 'usuario';
  openForm({title: b && !own ? b.name : b ? t('pc.b.edit') : t('pc.b.add'), help: 'paises.fronteras', done: commitData, base: b && !own, reset: b && !own && undoOf(S.edit.borders, b.id), body: html`
    ${b && !own ? '' : html`<div class="row">${b ? '' : field('b', t('pc.b.neighbour'), '', 'select', Object.keys(DB.countries).concat(NEIGHBOURS).map(x => [x, cname(x)]))}${field('name', t('pc.b.name'), b?.name || '', 'long')}</div>`}
    <div class="row">${field('status', t('fuel.sup.state'), b?.status || 'abierta', 'select', borderStates())}${field('notes', t('pc.notesSrc'), b?.notes || '', 'area')}</div>`,
  save: o => {
    if (o.name != null && !o.name.trim()) { toast(t('u.noName')); return false; }
    if (b) S.edit.borders[b.id] = o; else S.customBorders.push({id: 'UB_' + uid(), a: c, ...mineData(), ...o});
  }});
}
on('click', 'borderEdit', el => openBorder(DB.borders.find(b => b.id === el.dataset.id)));
on('click', 'borderAdd', el => openBorder(null, el.dataset.c));
on('click', 'borderDel', el => {
  const {id} = el.dataset, b = S.customBorders.find(x => x.id === id);
  if (!b || !sure(S.edit.borders[id]?.name || b.name)) return;
  S.customBorders = S.customBorders.filter(x => x !== b); delete S.edit.borders[id];
  return commitData();
});
/** Dónde se usa un lugar tuyo: las rutas y los ferris que pasan por él (con alguno, no se puede borrar). */
const placeUses = id => [...(inHistory(id) ? [t('pc.place.undo')] : []), ...S.scenarios.filter(sc => sc.origin === id || sc.legs.some(l => l.a === id || l.b === id)).map(sc => sc.name),
  ...DB.ferries.filter(f => f.from === id || f.to === id).map(f => `${place(f.from)?.name} ⇄ ${place(f.to)?.name}`)];
on('click', 'placeDel', el => {
  const {id} = el.dataset, p = S.customPlaces.find(x => x.id === id), uses = placeUses(id);
  if (!p) return;
  if (uses.length) return toast(t('pc.place.used', {list: [...new Set(uses)].join(', ')}));
  if (!sure(p.name)) return;
  S.customPlaces = S.customPlaces.filter(x => x !== p); delete S.edit.places[id];
  return commitData();
});
const FUEL_AT = {si: true, escaso: 'escaso', no: false};
on('click', 'placeEdit', el => {
  const p = place(el.dataset.id), custom = S.customPlaces.find(x => x.id === p?.id);
  if (!p) return;
  const undo = !custom && undoOf(S.edit.places, p.id);
  // al volver a su sitio, los km calculados desde donde lo habías puesto ya no valen
  const reset = undo && (() => { undo(); applyUserEdits(); const o = place(p.id); if (o?.lat !== p.lat || o?.lon !== p.lon) forgetRoutes(p.id); });
  openForm({title: p.name, help: 'paises.lugares', done: commitData, base: !custom, reset, body: html`
    <div class="row">${field('name', t('u.name'), p.name, 'long')}${field('lat', t('u.lat'), p.lat)}${field('lon', t('u.lon'), p.lon)}
      ${field('type', t('veh.type'), p.type, 'select', PLACE_TYPES.map(k => [k, PLACE_TYPE(k)]))}
      ${field('fuel', t('er.fuel'), p.fuel === false ? 'no' : p.fuel === 'escaso' ? 'escaso' : 'si', 'select', [['si', t('pc.pl.fuelYes')], ['escaso', t('pc.pl.fuelScarce')], ['no', t('pc.pl.fuelNo')]])}</div>`,
  save: o => {
    const pos = checkLatLon(o.lat ?? '', o.lon ?? '');
    if (!pos.ok) { toast(pos.msg + '.'); return false; }
    Object.assign(o, {lat: pos.lat, lon: pos.lon, fuel: FUEL_AT[o.fuel]});
    if (p.lat !== pos.lat || p.lon !== pos.lon) movePlace(p.id, pos.lat, pos.lon);
    if (custom) Object.assign(custom, o); else S.edit.places[p.id] = o;
  }});
});
on('click', 'dataAdd', el => {
  const {c} = el.dataset;
  openForm({title: t('pc.new'), help: 'paises.nuevo', done: commitData, body: html`
    <div class="row">${field('category', t('bud.th.cat'), 'vida', 'select', Object.entries(CATEGORIES))}${field('label', t('pc.new.what'), '', 'long')}${field('value', t('src.value'), '', 'text')}
      ${field('unit', t('pc.new.unit'), '', 'text')}${field('currency', t('hoy.cur'), ccur(c), 'text')}${field('notes', t('pc.new.src'), '', 'area')}</div>`,
  save: o => {
    if (!o.label || o.value === '') { toast(t('pc.new.missing', {what: t('pc.new.what')})); return false; }
    S.customData.push({id: `${c}.${o.category}.u_${uid()}`, country: c, category: o.category, key: 'u', label: o.label, value: parseValue(o.value), unit: o.unit, currency: o.currency,
      nationality: '', ...mineData(), valid_until: '', status: 'usuario', notes: o.notes, history: []});
  }});
});
on('click', 'dataDel', el => { if (!sure(S.customData.find(x => x.id === el.dataset.id)?.label)) return; S.customData = S.customData.filter(x => x.id !== el.dataset.id); return commitData(); });

/** Precio estimado del ferri para el vehículo activo, en hipótesis probable y desfavorable. */
function ferryForVehicle(f) {
  const V = S.vehicle, p = ferryPrice(f, V, 'pro'), d = ferryPrice(f, V, 'des');
  if (p.eur == null) return '';
  const how = {desde: () => t('pc.fv.from'), escalado: () => p.refAssumed ? t('pc.fv.scaledAssumed', {m: fmtDec(p.ref)}) : t('pc.fv.scaled', {m: fmtDec(p.ref)}), carga: () => t('pc.fv.freight'), alto: () => t('pc.fv.high', {m: fmtDec(p.ref)}),
    clase: () => th('pc.fv.class', {cls: FERRY_CLASSES[p.cls]?.label, base: p.base, k: fmt(FERRY_CLASSES[p.cls]?.k, 2), src: link(FERRY_CLASS_SRC.url, t('pc.fv.classSrc'))})};
  return html`<p class="small">${th('pc.fv', {name: V.name, size: `${fmt(V.length, 1)} × ${fmt(V.height, 1)} m`, v: html`<b>${eur(p.eur)}</b>`, how: how[p.how]?.() ?? p.how})}${d.how === 'carga' ? html` · ${th('pc.fv.truck', {v: html`<b>${eur(d.eur)}</b>`})}` : ''}${p.high && p.how !== 'alto' ? ' · ' + t('pc.fv.checkHigh') : ''}.</p>`;
}


/** Ejemplos en el formulario de alta: códigos y forma de un enlace, iguales en todos los idiomas. */
const EG = {code: 'SN', cur: 'XOF', url: 'https://…'}; // i18n: no (ejemplos)

/** La ventana de alta de un país: identidad, datos estándar que usa el cálculo y una fuente común. */
on('click', 'cAddOpen', () => {
  const nat = S.settings.nationality, std = f => fieldId(f, 'XX', nat);
  openForm({title: t('pc.nc'), help: 'paises.pais', done: commitData, body: html`
  <div class="row">${field('code', t('pc.nc.code'), '', 'text', [], `maxlength="2" class="up" placeholder="${EG.code}"`)}${field('name', t('u.name'), '', 'text', [], `placeholder="${esc(cname('SN'))}"`)}
    ${field('cur', t('pc.nc.cur'), '', 'text', [], `maxlength="3" class="up" placeholder="${EG.cur}"`)}</div>
  <p class="small muted">${t('pc.nc.note', {nat})}</p>
  <div class="row">${STD_FIELDS.map(f => field(std(f), f.label, '', 'text', [], f.key === 'carta_verde' ? '' : 'inputmode="decimal"'))}</div>
  <h3>${t('fuel.th.src')}</h3>
  <div class="row">${field('sn', t('pc.nc.srcName'), '', 'text', [], `placeholder="${esc(t('pc.nc.srcEg'))}"`)}${field('su', t('pc.nc.link'), '', 'url', [], `placeholder="${EG.url}"`)}
    ${field('st', t('veh.type'), 'U', 'select', ['U', 'A', 'B', 'C', 'D', 'E', 'F'].map(k => [k, `${k} · ${t(`pc.stype.${k}`)}`]))}</div>`,
  save: o => {
    const c = o.code.trim().toUpperCase(), cur = o.cur.trim().toUpperCase(), name = o.name.trim(), no = msg => { toast(msg); return false; };
    if (!/^[A-Z]{2}$/.test(c)) return no(t('pc.nc.badCode'));
    if (DB.countries[c]) return no(t('pc.nc.exists', {c: cname(c)}));
    if (!name) return no(t('u.noName'));
    if (!cur) return no(t('pc.nc.noCur'));
    const values = Object.fromEntries(STD_FIELDS.map(f => [std(f).replace(/^XX\./, c + '.'), o[std(f)]]));
    S.customCountries[c] = {name, cur, region: 'usuario'};
    S.customData.push(...countryData(c, cur, nat, values, {name: o.sn.trim(), url: o.su.trim(), type: o.st, date: today()}));
    selected = c;
    return t('pc.nc.added', {c: name});
  }});
});
on('click', 'cDel', el => {
  const c = el.dataset.c;
  if (!confirm(t('pc.del.confirm', {c: cname(c)}))) return;
  delete S.customCountries[c];
  S.customData = S.customData.filter(x => x.country !== c);
  selected = null;
  return commitData();
});

on('click', 'safetySeen', el => { S.safetySeen[el.dataset.c] = DB.safety[el.dataset.c].updated; return commit(); });
on('click', 'safetyEdit', el => {
  const {id: c} = el.dataset, x = DB.safety?.[c];
  openForm({title: `${t('pc.safety')}: ${cname(c)}`, help: 'paises.seguridad', done: commitData, base: true, reset: undoOf(S.edit.safety, c), body: html`
    <div class="row">${field('worst', t('pc.s.worst'), x?.worst, 'select', Object.entries(LEVELS))}${field('updated', t('pc.s.date'), x?.updated, 'date')}${field('summary', t('pc.s.summary'), x?.summary, 'area')}</div>`,
  save: v => {
    S.edit.safety[c] = {...v, status: 'usuario'};
    S.safetySeen[c] = v.updated;
  }});
});
on('click', 'dbRegionGet', el => {
  if (!navigator.onLine) return toast(t('upd.offline'));
  if (!S.settings.regions.includes(el.dataset.r)) S.settings.regions.push(el.dataset.r);
  return commit(); // al guardar se baja la región (events.moreRegions)
});
