// Ficha de país: todos los datos con su fuente, y edición de datos, ferris, fronteras y lugares.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {askForum} from '../forum.js';
import {S, DB, datum, cname, ccur, place, allPlaces, isHome, baseValue, doubt} from '../model.js';
import {badge, link, field, readFields, placeOptions, options, doubtNote, aboutData} from '../components.js';
import {feedbackBtn} from '../feedback.js';
import {on, commit, commitData, render} from '../events.js';
import {fmt, today, uid, toast, parseValue} from '../util.js';
import {eur, homeParen} from '../money.js';
import {ferryPrice, FERRY_HIGH_M} from '../calc.js';
import {checkLatLon} from '../valid.js';
import {STD_FIELDS, fieldId, countryData} from '../newcountry.js';
import {LEVELS} from '../safety.js';
import {FERRY_CLASSES, FERRY_CLASS_SRC} from '../vehicles.js';

const CATEGORIES = {economia: 'Economía y moneda', combustible: 'Combustible', visados: 'Visados', aduanas: 'Aduanas y vehículo', seguros: 'Seguros', carreteras: 'Carreteras y seguridad', vida: 'Coste de vida', mantenimiento: 'Mantenimiento'};
/** Grupos del selector de país, en orden; los que no encajan van a «Añadidos por ti». */
const REGIONS = [['europa', 'Salida (España, Francia, Portugal, Andorra)'], ['norte_africa', 'Norte de África'], ['ue', 'Unión Europea'], ['balcanes', 'Balcanes (fuera de la UE)'], ['turquia', 'Turquía'], ['usuario', 'Añadidos por ti']];
const regionOf = c => REGIONS.some(([r]) => r === DB.countries[c]?.region) ? DB.countries[c].region : 'usuario';
const countrySelect = (list, sel) => html`<select data-ch="country" aria-label="País">${REGIONS.map(([r, t]) => {
  const xs = list.filter(x => regionOf(x) === r);
  return xs.length ? html`<optgroup label="${t}">${options(xs.map(x => [x, cname(x)]), sel)}</optgroup>` : '';
})}</select>`;
const BORDER_STATES = ['abierta', 'restringida', 'cerrada', 'desconocida'].map(x => [x, x]);
const NEIGHBOURS = ['SD', 'NE', 'ML', 'SN', 'TD'];
let selected = null, adding = false;

const showValue = (d, x) => {
  if (d.value == null) return html`<span class="muted">Pendiente de verificar</span>`;
  if (typeof d.value === 'boolean') return d.value ? 'Sí' : 'No';
  if (typeof d.value !== 'number') return d.value;
  const n = fmt(d.value, d.value % 1 ? 2 : 0), cur = x.currency;
  // los cambios (fx_…) ya son una relación entre monedas: no se convierten
  const also = cur && !/^fx_/.test(x.key) ? homeParen(d.value, cur, d.value % 1 ? 2 : 0, x.country) : '';
  return `${n} ${cur || ''} ${x.unit || ''}${also}`;
};
const source = x => x.source
  ? html`Fuente ${x.source_type}: ${link(x.url, x.source_name)} · consultado ${x.consulted} · fiabilidad ${x.reliability || '—'}`
  : 'Sin fuente todavía';

/** Ficha de un ferri, con su aviso de dato dudoso o, si no lo hay, su «Avisar» junto a la fuente. */
function ferryCard(f) {
  const name = `${place(f.from)?.name} ⇄ ${place(f.to)?.name}`, about = {...f, label: 'Ferri ' + name}, doubtful = doubtNote(about);
  return html`<div class="card"><b>${name}</b> ${badge(f.status)}
    <p class="small">${f.operators} · ${f.hours ? fmt(f.hours, 1) + ' h' : 'duración pendiente'} · ${f.frequency} · autocaravana ${f.price_camper_from_eur ? `desde ${eur(f.price_camper_from_eur)}` : 'precio pendiente'}${f.price_high_eur ? ` · vehículo alto (> ${fmt(FERRY_HIGH_M, 1)} m) hasta ${f.high_max_len} m: ${eur(f.price_high_eur)}` : ''}</p>
    ${ferryForVehicle(f)}${doubtful}${f.price_high_eur != null && doubt({reliability: f.high_reliability}) ? html`<div class="warn">Tarifa de vehículo alto dudosa: ${doubt({reliability: f.high_reliability})}. Pide cotización.</div>` : ''}
    <p class="small">${f.notes}</p><p class="small muted src">Fuente ${f.source_type}: ${link(f.url, f.source_name)}${f.high_url ? html` · Vehículo alto: ${link(f.high_url, f.high_source)} (${f.high_basis})` : ''}${f.freight ? html` · Tope de carga: ${link(f.freight.url, 'tarifa de mercancías GNV desde ' + f.freight.valid_from)}` : ''} ${doubtful ? '' : feedbackBtn('⚑ Avisar', 'dato', aboutData(about))}</p>
    <details><summary class="small">Editar ferri</summary><div class="row" data-ferry="${f.id}">
      ${field('operators', 'Navieras', f.operators, 'text')}${field('price_camper_from_eur', 'Precio un sentido (€)', f.price_camper_from_eur)}${field('ref_len', 'Para vehículo de (m de largo)', f.ref_len)}${field('price_high_eur', 'Vehículo alto (€)', f.price_high_eur)}${field('high_max_len', 'Alto, hasta (m de largo)', f.high_max_len)}${field('hours', 'Duración (h)', f.hours)}
      ${field('frequency', 'Frecuencia', f.frequency, 'text')}${field('season', 'Temporada', f.season, 'text')}${field('notes', 'Notas', f.notes, 'text')}
      <button class="sm" data-act="ferrySave">Guardar</button>${S.edit.ferries[f.id] ? html`<button class="sm" data-act="ferryReset">Volver al original</button>` : ''}</div></details></div>`;
}

function dataCard(x) {
  const d = datum(x.id) || x, ov = S.overrides[x.id], doubtful = doubtNote(d); // el aviso de dato dudoso ya trae su «Avisar»
  return html`<div class="card">
    <div class="row spread"><b>${x.label}</b>${badge(d.status)}</div>
    <div class="big">${showValue(d, x)}</div>
    ${doubtful}
    ${d.notes ? html`<p class="small">${d.notes}</p>` : ''}
    <p class="small muted src">${source(x)} ${doubtful ? '' : feedbackBtn('⚑ Avisar', 'dato', aboutData({...d, label: x.label}))}</p>
    <details><summary class="small">Corregir con dato propio</summary><div class="row" data-id="${x.id}">
      ${field('value', 'Nuevo valor', ov?.value, 'text')}${field('note', 'De dónde sale', ov?.note, 'text')}
      <button class="sm" data-act="ovSave">Guardar</button>${ov ? html`<button class="sm" data-act="ovReset">Volver al dato base</button>` : ''}
    </div></details>
  </div>`;
}

/** Seguridad según el MAEC: peor nivel, resumen por zonas, fecha de la ficha y aviso si ha cambiado. */
function safetyCard(c) {
  const x = DB.safety?.[c], seen = S.safetySeen[c];
  const edit = html`<details><summary class="small">Corregir</summary><div class="row" data-c="${c}">
    ${field('worst', 'Peor zona', x?.worst, 'select', Object.entries(LEVELS))}${field('updated', 'Fecha de la ficha', x?.updated, 'date')}
    <div class="wide-field">${field('summary', 'Resumen', x?.summary, 'text')}</div>
    <button class="sm" data-act="safetySave">Guardar</button>${S.edit.safety[c] ? html`<button class="sm" data-act="safetyReset">Volver al original</button>` : ''}</div></details>`;
  if (!x) return html`<h2>Seguridad ${hq('paises.seguridad')}</h2><div class="card"><span class="muted">Pendiente: sin ficha del MAEC en la base.</span>${edit}</div>`;
  return html`<h2>Seguridad ${hq('paises.seguridad')}</h2><div class="card">
    <div class="row spread"><b>Peor zona: ${LEVELS[x.worst] || x.worst}</b>${badge(x.status)}</div>
    ${seen && seen !== x.updated ? html`<div class="warn">Ficha actualizada el ${x.updated}; tú viste la del ${seen}. <button class="sm" data-act="safetySeen" data-c="${c}">Vista</button></div>` : ''}
    <p class="small">${x.summary}</p>
    <p class="small muted src">Fuente ${x.source_type}: ${link(x.url, x.source_name)} · ficha del ${x.updated} · consultado ${x.consulted}</p>
    ${edit}</div>`;
}

export function view() {
  const order = REGIONS.map(([r]) => r), list = Object.keys(DB.countries).sort((a, b) => order.indexOf(regionOf(a)) - order.indexOf(regionOf(b)));
  // sin elegir, el primer país de destino: los de salida también se ven y se corrigen, pero no son el destino
  const c = selected && list.includes(selected) ? selected : list.find(x => !isHome(x)) || list[0];
  const nat = S.settings.nationality;
  const items = countryItems(c, nat);
  const borders = DB.borders.filter(b => b.a === c || b.b === c);
  const ferries = DB.ferries.filter(f => [place(f.from), place(f.to)].some(p => p?.country === c));
  const live = S.live.fx[ccur(c)];
  const ports = p => p.type === 'puerto';
  return html`<h1>Ficha de país</h1>
  <div class="row">${countrySelect(list, c)}<button class="sm" data-act="cAddOpen">＋ País</button>${hq('paises.pais')}</div>
  ${askForum('noticias', 'Novedades de otros viajeros en el foro: Noticias de ruta')}
  ${adding ? addForm(nat) : ''}
  ${DB.countries[c]?.custom ? html`<div class="warn info">País añadido por ti. Los datos vacíos cuentan como pendientes (se usan tus valores por defecto). <button class="sm" data-act="cDel" data-c="${c}">Quitar país</button></div>` : ''}
  ${live ? html`<p class="small">Cambio actualizado: 1 € = ${fmt(live.rate, 3)} ${ccur(c)} (${live.src}, ${live.date})</p>` : ''}
  ${safetyCard(c)}
  ${Object.entries(CATEGORIES).map(([cat, title]) => { const L = items.filter(x => x.category === cat);
    return L.length ? html`<h2>${cat === 'visados' ? `${title} (pasaporte ${nat})` : title} ${hq('paises.datos')}</h2>${L.map(dataCard)}` : ''; })}

  <h2>Fronteras ${hq('paises.fronteras')}</h2>
  ${borders.length ? borders.map(b => html`<div class="warn ${b.status === 'cerrada' ? 'bad' : 'info'}"><b>${b.name}</b>: ${b.status}. ${b.notes} <span class="small muted">(${link(b.url, b.source_name)})</span>
    <details><summary class="small">Editar</summary><div class="row" data-border="${b.id}">${field('status', 'Estado', b.status, 'select', BORDER_STATES)}${field('notes', 'Notas', b.notes, 'text')}
    <button class="sm" data-act="borderSave">Guardar</button>${S.edit.borders[b.id] ? html`<button class="sm" data-act="borderReset">Volver al original</button>` : ''}</div></details></div>`) : html`<p class="muted">Sin datos.</p>`}
  <details class="card"><summary>Añadir paso fronterizo</summary><div class="row" id="nb">
    ${field('b', 'País vecino', '', 'select', Object.keys(DB.countries).concat(NEIGHBOURS).map(x => [x, cname(x)]))}${field('name', 'Nombre del paso', '', 'text')}
    ${field('status', 'Estado', 'abierta', 'select', BORDER_STATES)}${field('notes', 'Notas y fuente', '', 'text')}<button class="sm pri" data-act="borderAdd" data-c="${c}">Añadir</button></div></details>

  <h2>Ferris ${hq('paises.ferris')}</h2>
  ${ferries.length ? ferries.map(ferryCard) : html`<p class="muted">Sin ferris registrados.</p>`}
  <details class="card"><summary>Añadir ferri</summary><div class="row" id="nf">
    <div><label for="nf_from">Puerto de salida</label><select id="nf_from" data-k="from">${placeOptions(null, ports)}</select></div>
    <div><label for="nf_to">Puerto de llegada</label><select id="nf_to" data-k="to">${placeOptions(null, ports)}</select></div>
    ${field('operators', 'Navieras', '', 'text')}${field('price_camper_from_eur', 'Precio (€)', '')}${field('hours', 'Duración (h)', '')}${field('notes', 'Notas y fuente', '', 'text')}
    <button class="sm pri" data-act="ferryAdd">Añadir</button></div></details>

  <h2>Lugares ${hq('paises.lugares')}</h2>
  <details class="card"><summary>Editar lugares de ${cname(c)}</summary>
    ${allPlaces().filter(p => p.country === c).map(p => html`<div class="row" data-place="${p.id}">${field('name', 'Nombre', p.name, 'text')}${field('lat', 'Latitud', p.lat)}${field('lon', 'Longitud', p.lon)}
      ${field('type', 'Tipo', p.type, 'select', [['ciudad', 'ciudad'], ['puerto', 'puerto'], ['frontera', 'frontera'], ['usuario', 'otro']])}
      ${field('fuel', 'Combustible', p.fuel === false ? 'no' : p.fuel === 'escaso' ? 'escaso' : 'si', 'select', [['si', 'hay'], ['escaso', 'escaso'], ['no', 'no hay']])}
      <button class="sm" data-act="placeSave">Guardar</button></div>`)}
  </details>

  <h2>Añadir dato nuevo ${hq('paises.nuevo')}</h2>
  <div class="card row" id="nd">
    ${field('category', 'Categoría', 'vida', 'select', Object.entries(CATEGORIES))}${field('label', 'Qué es', '', 'text')}${field('value', 'Valor', '', 'text')}
    ${field('unit', 'Unidad', '', 'text')}${field('currency', 'Moneda', ccur(c), 'text')}${field('notes', 'Fuente o de dónde sale', '', 'text')}
    <button class="sm pri" data-act="dataAdd" data-c="${c}">Añadir</button>
  </div>
  ${S.customData.some(x => x.country === c) ? html`<p class="small">Tus datos añadidos: ${S.customData.filter(x => x.country === c).map(x => html`${x.label} <button class="sm" data-act="dataDel" data-id="${x.id}" aria-label="Borrar dato">✕</button> `)}</p>` : ''}`;
}

/**
 * Datos de un país para tu pasaporte. Si la base no tiene los de visado para tu nacionalidad, salen como
 * pendientes (con los mismos campos que los de otro pasaporte) para que puedas apuntarlos con «Corregir».
 */
export function countryItems(c, nat) {
  const own = DB.data.filter(x => x.country === c && (!x.nationality || x.nationality === nat));
  if (own.some(x => x.nationality === nat)) return own;
  const keys = new Map();
  DB.data.filter(x => x.country === c && x.nationality).forEach(x => keys.has(x.key) || keys.set(x.key, x));
  const pending = [...keys.values()].map(x => ({...x, id: `${c}.${x.category}.${x.key}.${nat}`, nationality: nat, value: null, status: 'pendiente',
    source: '', source_name: '', url: '', consulted: '', reliability: '', notes: `Sin dato para pasaporte ${nat}: apunta el tuyo con su fuente.`, history: []}));
  return own.concat(pending);
}

const row = (el, attr) => el.closest(`[${attr}]`);
on('change', 'country', el => { selected = el.value; render(); });
on('click', 'ovSave', el => {
  const r = row(el, 'data-id'), id = r.dataset.id, {value, note} = readFields(r);
  if (value === '') return toast('Escribe el nuevo valor.');
  S.overrides[id] = {value: parseValue(value), note, date: today()};
  S.dbHistory.push({id, date: today(), from: baseValue(id), to: S.overrides[id].value});
  return commit();
});
on('click', 'ovReset', el => { delete S.overrides[row(el, 'data-id').dataset.id]; return commit(); });
on('click', 'ferrySave', el => { const r = row(el, 'data-ferry'); S.edit.ferries[r.dataset.ferry] = readFields(r); return commitData(); });
on('click', 'ferryReset', el => { delete S.edit.ferries[row(el, 'data-ferry').dataset.ferry]; return commitData(); });
on('click', 'ferryAdd', () => {
  const o = readFields(document.getElementById('nf'));
  if (o.from === o.to) return toast('Elige dos puertos distintos.');
  S.customFerries.push({id: 'UF_' + uid(), frequency: '', season: '', source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), source_type: 'U', reliability: '', status: 'usuario', ...o});
  return commitData();
});
on('click', 'borderSave', el => { const r = row(el, 'data-border'); S.edit.borders[r.dataset.border] = readFields(r); return commitData(); });
on('click', 'borderReset', el => { delete S.edit.borders[row(el, 'data-border').dataset.border]; return commitData(); });
on('click', 'borderAdd', el => {
  const o = readFields(document.getElementById('nb'));
  if (!o.name) return toast('Pon nombre al paso.');
  S.customBorders.push({id: 'UB_' + uid(), a: el.dataset.c, source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), source_type: 'U', reliability: '', ...o});
  return commitData();
});
on('click', 'placeSave', el => {
  const r = row(el, 'data-place'), o = readFields(r), pos = checkLatLon(o.lat ?? '', o.lon ?? '');
  if (!pos.ok) return toast(pos.msg + '.');
  Object.assign(o, {lat: pos.lat, lon: pos.lon});
  o.fuel = o.fuel === 'no' ? false : o.fuel === 'escaso' ? 'escaso' : true;
  const custom = S.customPlaces.find(p => p.id === r.dataset.place);
  if (custom) Object.assign(custom, o); else S.edit.places[r.dataset.place] = o;
  return commitData();
});
on('click', 'dataAdd', el => {
  const o = readFields(document.getElementById('nd')), c = el.dataset.c;
  if (!o.label || o.value === '') return toast('Faltan «qué es» y el valor.');
  S.customData.push({id: `${c}.${o.category}.u_${uid()}`, country: c, category: o.category, key: 'u', label: o.label, value: parseValue(o.value), unit: o.unit, currency: o.currency,
    nationality: '', source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), valid_until: '', source_type: 'U', reliability: '', status: 'usuario', notes: o.notes, history: []});
  return commitData();
});
on('click', 'dataDel', el => { S.customData = S.customData.filter(x => x.id !== el.dataset.id); return commitData(); });

/** Precio estimado del ferri para el vehículo activo, en hipótesis probable y desfavorable. */
function ferryForVehicle(f) {
  const V = S.vehicle, p = ferryPrice(f, V, 'pro'), d = ferryPrice(f, V, 'des');
  if (p.eur == null) return '';
  const how = {desde: 'precio «desde»', escalado: `escalado por longitud desde ${p.ref} m${p.refAssumed ? ', longitud de referencia supuesta' : ''}`, carga: 'tarifa de carga por metro lineal', alto: `tarifa de vehículo alto hasta ${p.ref} m`,
    clase: html`${FERRY_CLASSES[p.cls]?.label}: «desde» de ${p.base} × ${fmt(FERRY_CLASSES[p.cls]?.k, 2)}, relación de la ${link(FERRY_CLASS_SRC.url, 'tarifa oficial de La Méridionale')}`};
  return html`<p class="small">Para ${V.name} (${fmt(V.length, 1)} × ${fmt(V.height, 1)} m): <b>${eur(p.eur)}</b> probable (${how[p.how]})${d.how === 'carga' ? html` · <b>${eur(d.eur)}</b> si lo cobran como camión` : ''}${p.high && p.how !== 'alto' ? ' · más de 2,9 m de alto: confirmar tarifa de vehículo alto' : ''}.</p>`;
}


/** Formulario de alta de un país: identidad, datos estándar que usa el cálculo y una fuente común. */
function addForm(nat) {
  return html`<form class="card" id="cadd" data-sub="cAdd">
  <h3>Añadir país</h3>
  <div class="row">
    <div><label for="ca_code">Código (2 letras ISO)</label><input id="ca_code" maxlength="2" required style="width:5em;text-transform:uppercase" placeholder="SN"></div>
    <div><label for="ca_name">Nombre</label><input id="ca_name" required placeholder="Senegal"></div>
    <div><label for="ca_cur">Moneda (código)</label><input id="ca_cur" maxlength="3" required style="width:5em;text-transform:uppercase" placeholder="XOF"></div>
  </div>
  <p class="small muted">Rellena lo que sepas; lo vacío queda pendiente. Visado para pasaporte ${nat}.</p>
  <div class="row">${STD_FIELDS.map(f => html`<div><label>${f.label}</label><input data-f="${fieldId(f, 'XX', nat)}" ${f.key === 'carta_verde' ? '' : 'inputmode="decimal"'}></div>`)}</div>
  <h3>Fuente</h3>
  <div class="row">
    <div><label for="ca_sn">Nombre de la fuente</label><input id="ca_sn" placeholder="p. ej. Embajada, iOverlander, foro"></div>
    <div><label for="ca_su">Enlace</label><input id="ca_su" type="url" placeholder="https://…"></div>
    <div><label for="ca_st">Tipo</label><select id="ca_st">${options([['U', 'U · dato tuyo'], ['A', 'A · oficial'], ['B', 'B · organismo internacional'], ['C', 'C · empresa'], ['D', 'D · asociación'], ['E', 'E · viajeros'], ['F', 'F · estadística']])}</select></div>
  </div>
  <div class="btns"><button class="pri">Guardar país</button><button type="button" data-act="cAddClose">Cancelar</button></div>
  </form>`;
}

on('click', 'cAddOpen', () => { adding = true; render(); });
on('click', 'cAddClose', () => { adding = false; render(); });
on('submit', 'cAdd', () => {
  const $v = id => document.getElementById(id).value.trim();
  const c = $v('ca_code').toUpperCase(), cur = $v('ca_cur').toUpperCase(), nat = S.settings.nationality;
  if (!/^[A-Z]{2}$/.test(c)) return toast('El código son 2 letras (ISO), p. ej. SN.');
  if (DB.countries[c]) return toast(`${cname(c)} ya existe: corrige sus datos en su ficha.`);
  const values = {};
  document.querySelectorAll('#cadd [data-f]').forEach(i => { values[i.dataset.f.replace(/^XX\./, c + '.')] = i.value; });
  S.customCountries[c] = {name: $v('ca_name'), cur, region: 'usuario'};
  S.customData.push(...countryData(c, cur, nat, values, {name: $v('ca_sn'), url: $v('ca_su'), type: $v('ca_st'), date: today()}));
  adding = false; selected = c;
  toast(`${$v('ca_name')} añadido`);
  return commitData();
});
on('click', 'cDel', el => {
  const c = el.dataset.c;
  if (!confirm(`¿Quitar ${cname(c)} y sus datos?`)) return;
  delete S.customCountries[c];
  S.customData = S.customData.filter(x => x.country !== c);
  selected = null;
  return commitData();
});

on('click', 'safetySeen', el => { S.safetySeen[el.dataset.c] = DB.safety[el.dataset.c].updated; return commit(); });
on('click', 'safetySave', el => {
  const box = el.closest('[data-c]'), v = readFields(box);
  S.edit.safety[box.dataset.c] = {...v, status: 'usuario'};
  S.safetySeen[box.dataset.c] = v.updated;
  return commitData();
});
on('click', 'safetyReset', el => { delete S.edit.safety[el.closest('[data-c]').dataset.c]; return commitData(); });
