// Hoy: todo lo del día en una pantalla. Apuntar un gasto en dos toques (importe y partida; el combustible, con sus litros) y guardar km, noche y nota.
import {backupReminder} from '../backup.js';
import {html} from '../html.js';
import {t} from '../i18n.js';
import {missing, hq, ans} from '../helpitems.js';
import {S, journal, jName, journalScn} from '../model.js';
import {ccur, cname} from '../countries.js';
import {SLEEP, entriesOf, daysOf, daysWithKm, saveDay, suggested, tripMark, daily, averages, planLifePerDay, dayReport} from '../journal.js';
import {expenseCats, catName} from '../cats.js';
import {realConsumption} from '../consumo.js';
import {compute} from '../calc.js';
import {odoDays, dayOdo} from '../tripnow.js';
import {quickForm} from '../quickexp.js';
import {calcCard} from '../fxcalc.js';
import {compressDay, putPhoto, getPhoto, showPhoto, fillPhotos, dayPhotoId, origId, DAY_MAX, EXIF_HEAD} from '../photos.js';
import {keepOriginal, storedOriginals, spaceText, isFull, origMode} from '../originals.js';
import {moveBtn} from '../originalsui.js';
import {dropPhotos} from '../profiles.js';
import {readExif, placeByTime} from '../exif.js';
import {storageSpace} from '../restore.js';
import {canAdd} from '../apoyo.js';
import {allowAdd} from '../apoyoui.js';
import {kpi, options, routeCountryOptions} from '../components.js';
import {on, commit, render} from '../events.js';
import {$, fmt, fdate, megas, sum, today, toast, here, days, shareText, localDay} from '../util.js';
import {eur, paid} from '../money.js';
import {outingAsk} from '../outingsui.js';
import {tripAsk} from '../tripui.js';


/** Fecha que se está apuntando (hoy salvo que la cambies) y ubicación del día. */
let date = null, spot = null;

/** Pinta Hoy: apuntar un gasto o repostaje, el día (km, noche, nota), parte, calculadora y lo apuntado hoy. */
export function view() {
  const J = journal(), st = S.settings, d0 = date ||= today();
  const E = entriesOf(J.id), D = daysOf(J.id), last = suggested(E, D, undefined, d0);
  const day = daysWithKm(D).find(d => d.date === d0);
  // un día pasado, su país; hoy, lo que propone la ruta en uso (aunque el día se guardara antes de cambiar de ruta)
  const country = d0 !== today() && day?.country || last.country, cur = last.country === country ? last.cur : ccur(country);
  const list = E.filter(e => e.date === d0), ex = list.filter(e => e.kind !== 'ingreso');
  const isToday = d0 === today();
  // el cuentakilómetros puesto en Mantenimiento cuenta igual que el de un día (odoDays)
  const K = daysWithKm(odoDays(J)), kday = K.find(d => d.date === d0), kprev = K.filter(d => d.date < d0 && d.odo).at(-1);
  // los km del día, desde el último día apuntado: los mismos que dará Diario
  const logged = D.filter(d => d.date < d0 && d.odo).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const km = logged && kday?.odo > logged.odo ? kday.odo - logged.odo : null;
  return html`<h1>${isToday ? t('nav.tab.hoy') : t('hoy.day')} <span class="small muted">· ${jName(J)}</span></h1>
  ${backupReminder()}
  ${tripAsk()}
  ${outingAsk()}
  <div class="kpis hoy-top">
    <div><label for="h_date">${t('hoy.date')}</label><input type="date" id="h_date" value="${d0}" data-ch="hoyDate" required></div>
    ${kpi(eur(sum(ex.map(e => e.eur))), t('hoy.spent', {n: ex.length}))}
    ${kpi(km != null ? fmt(km) + ' km' : '—', t('hoy.driven'))}
    ${hq('hoy.dia', true)}
  </div>

  <h2>${t('hoy.add')} ${hq('hoy.gasto')}</h2>
  ${quickForm({J, date: d0, country, cur, last, odo: kday?.odo || kprev?.odo || '', city: day?.place?.name || '', more: 'hoy.mas'})}
  ${calcCard(country, 'hoy.calc')}

  <h2>${t('hoy.theDay')} ${hq('hoy.eldia')}</h2>
  <form id="hf" class="card" data-sub="hoyDay"><div class="row">
    <div><label for="h_odo">${t('hoy.odo')}</label><input type="number" inputmode="numeric" id="h_odo"
      value="${kday?.odo || ''}" placeholder="${kprev?.odo ? t('hoy.odoPrev', {n: kprev.odo}) : ''}"></div>
    <div><label for="h_kind">${t('hoy.sleep')}</label><select id="h_kind">${options([['', '—'], ...Object.entries(SLEEP)], day?.place?.kind || '')}</select></div>
    <div class="btns"><button class="pri">${day ? t('hoy.dayUpdate') : t('hoy.daySave')}</button><button type="button" data-act="hoyReport">📤 ${t('hoy.report')}</button>${hq('hoy.parte')}</div></div>
    <details class="fx" ${moreOpen() ? 'open' : ''}><summary class="small">${t('hoy.dayMore')}${dayHas(day, day?.country || country)}</summary><div class="row">
    <div><label for="h_c">${t('hoy.country')}</label><select id="h_c" data-ch="dayCountry">${routeCountryOptions(day?.country || country)}</select></div>
    <div><label for="h_name">${t('hoy.site')}</label><input id="h_name" value="${day?.place?.name || ''}" placeholder="${t('hoy.siteEg')}"></div>
    <div><label>${t('hoy.loc')}</label><button type="button" class="sm" data-act="hoySpot">📍 ${spot ? `${spot.lat}, ${spot.lon}` : day?.place?.lat != null ? t('hoy.loc.saved') : t('hoy.loc.take')}</button></div>
    <div class="wide-field"><label for="h_n">${t('hoy.dayNote')}</label><textarea id="h_n" rows="3" maxlength="${NOTE_MAX}">${day?.notes || ''}</textarea></div>
    ${dayPhotos(day)}
    </div></details></form>

  <h2>${isToday ? t('hoy.listToday', {n: list.length}) : t('hoy.listDay', {n: list.length})} ${hq('hoy.lista')}</h2>
  ${list.length ? html`<div class="card"><ul class="hoy-list">${list.map(e => html`<li class="${e.kind === 'ingreso' ? 'inc' : ''}">
    <span>${e.kind === 'ingreso' ? '＋ ' : ''}${catName(e, st)}${e.notes ? html` <span class="small muted">· ${e.notes}</span>` : ''}</span>
    <b>${paid(e)}</b>
    <button class="sm" data-act="expDel" data-id="${e.id}" aria-label="${t('hoy.del')}">✕</button></li>`)}</ul></div>`
    : html`<p class="small muted">${t('hoy.none')}</p>`}
  ${pace(J, E, D, d0, st)}
  <div class="btns"><a class="btn" href="#gastos">${t('hoy.allExp')}</a><a class="btn" href="#diario">${t('hoy.diary')}</a></div>`;
}

/** ¿Está abierto «Más» de «El día»? Se mira en la pantalla de ahora: al repintar (una foto, la ubicación) sigue como estaba. */
const moreOpen = () => $('#hf details.fx')?.open; // i18n: no (selector)
/** Lo que se guardará con «Más» cerrado, en su título: el país y, si ya los hay, el sitio, la nota y las fotos. */
const dayHas = (day, country) => { const n = day?.photos?.length;
  return html` <b>· <span id="h_cn">${cname(country)}</span>${[day?.place?.name, day?.notes && '📝', n && `📷 ${n}`].filter(Boolean).map(x => ` · ${x}`)}</b>`; };
on('change', 'dayCountry', el => { $('#h_cn').textContent = cname(el.value); });

/** Largo máximo del texto del día: da para una página del diario (D-06) sin hacer pesado el estado. */
export const NOTE_MAX = 4000;

/** Fotos del día (D-06): miniaturas (se llenan en after), ✕ para quitar una y «Añadir fotos» hasta DAY_MAX. */
function dayPhotos(day) {
  const ids = day?.photos || [], room = canAdd('fotos', ids.length);
  return html`<div class="wide-field day-ph"><span class="lbl">${t('hoy.photos', {n: ids.length, max: DAY_MAX})}</span>
    ${hq('hoy.fotos')}<div class="ph-row">${ids.map((id, i) => html`<span class="ph"><button type="button" class="ph-see" data-act="dayPhotoSee" data-id="${id}" aria-label="${t('hoy.photo.see', {n: i + 1})}"><img data-ph="${id}" alt=""></button><button type="button" class="sm" data-act="dayPhotoDel" data-id="${id}" aria-label="${t('hoy.photo.del', {n: i + 1})}">✕</button></span>`)}
    ${ids.length < DAY_MAX ? room ? html`<label class="btn sm" for="h_photo">📷 ${t('hoy.photo.add')}</label><input type="file" id="h_photo" accept="image/*" multiple data-ch="dayPhoto" hidden>`
    : html`<button type="button" class="sm" data-act="dayPhotoPro">📷 ${t('hoy.photo.add')}</button>` : ''}</div>
    <span id="h_space" class="small muted" aria-live="polite"></span><span id="h_orig"></span></div>`;
}

/** Medias del viaje frente al día que se mira: €, litros, km, l/100 km y cada partida (real y previsto). */
function pace(J, E, D, d0, st) {
  const rows = daily(E, D);
  if (!rows.length) return missing('hoy.medias', t('need.log'));
  const A = averages(rows), W = averages(rows.filter(r => r.date <= d0).slice(-7)), day = rows.find(r => r.date === d0);
  const R = compute(journalScn(J)), C = realConsumption(E, D);
  const cats = expenseCats(st), keys = Object.keys(cats).filter(k => A.cats[k] || day?.cats[k] || R.cost[k]);
  return html`<h2>${t('hoy.avg')} <span class="small muted">· ${days(A.days)}</span> ${hq('hoy.medias')}${ans(t('fold.a.day', {v: eur(A.lifePerDay)}))}</h2>
  <div class="kpis">
    ${kpi(eur(A.lifePerDay), t('hoy.avg.life'))}${W.days ? kpi(eur(W.lifePerDay), t('hoy.avg.last', {n: W.days})) : ''}
    ${kpi(eur(planLifePerDay(R)), t('hoy.avg.plan'))}${kpi(fmt(A.litersPerDay, 1) + ' l', t('hoy.avg.fuel'))}
    ${kpi(fmt(A.kmPerDay) + ' km', t('hoy.avg.perDay'))}${kpi(C.overall ? fmt(C.overall.l100, 1) : '—', C.overall ? t('hoy.avg.l100', {km: fmt(C.overall.km)}) : t('hoy.avg.l100none'))}
  </div>
  ${keys.length ? html`<div class="scroll"><table class="stack"><thead><tr><th>${t('hoy.th.cat')}</th><th class="n">${d0 === today() ? t('nav.tab.hoy') : t('hoy.th.day')}</th><th class="n">${t('hoy.th.avg')}</th><th class="n">${t('hoy.th.last', {n: W.days})}</th><th class="n">${t('hoy.th.plan')}</th></tr></thead><tbody>
  ${keys.map(k => html`<tr><td>${cats[k]}</td><td class="n">${eur(day?.cats[k] || 0, 2)}</td><td class="n">${eur(A.cats[k] || 0, 2)}</td><td class="n">${eur(W.cats[k] || 0, 2)}</td><td class="n">${R.cost[k] != null ? eur(R.cost[k] / R.totalDays, 2) : '—'}</td></tr>`)}
  </tbody></table></div>` : ''}`;
}

/**
 * Miniaturas del día, espacio que ocupa la app (las fotos son lo que más pesa) y, con los originales en una carpeta,
 * los que esperan en la app a pasar a ella (el navegador pide un toque para escribir).
 */
export async function after() {
  await fillPhotos($('#hf'));
  if (!$('#hf img[data-ph]')) return; // i18n: no (selector)
  const [sp, orig] = await Promise.all([storageSpace(), storedOriginals()]), el = $('#h_space'), box = $('#h_orig');
  const info = spaceText(sp, orig.length);
  if (info && el?.isConnected) { el.textContent = info.text; el.classList.toggle('bad', info.low); }
  if (box?.isConnected && origMode() === 'carpeta') box.innerHTML = moveBtn(orig.length);
}


// al añadir o quitar una foto se repinta Hoy: antes, lo escrito en «El día» (texto, noche…) pasa al día para no perderlo
const dayPhotoOf = id => S.days.find(d => d.photos?.includes(id));

on('change', 'dayPhoto', async el => {
  const files = [...el.files]; el.value = '';
  if (!files.length) return;
  const d = formDay(), ids = d.photos ||= [], J = journal().id;
  let n = 0, moved = 0, out = 0;
  const sp = await storageSpace();
  if (spaceText(sp)?.low) toast(t('orig.low', {free: megas(Math.max(0, sp.free))}));
  for (const f of files) {
    // fase 7: la hora en que se hizo y dónde (de la foto o, si no lo trae, de lo grabado a esa hora)
    // solo la hora de la propia foto: la del archivo suele ser la de elegirla o recibirla (iPhone, WhatsApp)
    // el EXIF va al principio del archivo (64 KB como mucho): no hace falta leer la foto entera
    const ex = await f.slice(0, EXIF_HEAD).arrayBuffer().then(readExif).catch(() => ({})), time = ex.time ?? null;
    const tp = ex.lat == null && placeByTime(time, S.layers);
    const pos = ex.lat != null ? {lat: ex.lat, lon: ex.lon, by: 'exif'} : tp ? {...tp, by: 'track'} : null;
    // de otro día del diario que ya existe (y con sitio): va a ese día
    const other = time && localDay(time) !== d.date ? S.days.find(x => x.journal === J && x.date === localDay(time)) : null;
    const to = other && (other.photos?.length || 0) < DAY_MAX && canAdd('fotos', other.photos?.length || 0) ? other : d, list = to.photos ||= [];
    if (list.length >= DAY_MAX || !allowAdd('fotos', list.length)) break;
    try {
      const id = dayPhotoId(); await putPhoto(id, await compressDay(f)); list.push(id); n++;
      if (pos) (to.photoAt ||= {})[id] = {lat: pos.lat, lon: pos.lon, by: pos.by, ...time && {t: time}};
      if (to !== d) moved++;
      // el original, después de la foto: si no cabe, la foto del día ya está guardada y se avisa
      try { if (await keepOriginal(id, f, to.date) === 'pendiente') out++; } catch (e) { toast(isFull(e) ? t('orig.full') : t('orig.fail')); }
    } catch (e) { toast(isFull(e) ? t('orig.full') : t('doc.photo.fail')); break; }
  }
  if (n) toast(t('hoy.photo.added', {n}) + (moved ? ' ' + t('hoy.photo.moved', {n: moved}) : '') + (out ? ' ' + t('orig.waiting', {n: out}) : ''));
  if (files.length > n && ids.length >= DAY_MAX) toast(t('hoy.photo.max', {max: DAY_MAX}));
  return commit();
});
on('click', 'dayPhotoPro', () => allowAdd('fotos', DAY_MAX));
on('click', 'dayPhotoSee', async el => { const p = await getPhoto(el.dataset.id); if (p) showPhoto(p, fdate(date)); else toast(t('doc.photo.none')); });
on('click', 'dayPhotoDel', async el => {
  const d = dayPhotoOf(el.dataset.id);
  if (!d || !confirm(t('hoy.photo.confirmDel'))) return;
  if ($('#hf')) formDay(); // i18n: no (selector)
  d.photos = d.photos.filter(x => x !== el.dataset.id);
  if (d.photoAt) delete d.photoAt[el.dataset.id];
  await dropPhotos([el.dataset.id, origId(el.dataset.id)]);
  return commit();
});
on('change', 'hoyDate', el => { date = el.value || today(); spot = null; render(); });
on('click', 'hoySpot', async el => {
  el.textContent = '📍 ' + t('hoy.locating');
  spot = await here();
  if (!spot) toast(t('hoy.locFail'));
  render();
});
/** Pasa al día lo que hay en el formulario de «El día» (lo crea si no existe), con su cuentakilómetros en toda la app, y lo devuelve. */
function formDay() {
  const odo = +$('#h_odo').value || null, was = odoDays().find(d => d.date === date)?.odo;
  const d = saveDay(S.days, {journal: journal().id, scenario: tripMark(date), date, odo, country: $('#h_c').value,
    place: {name: $('#h_name').value.trim(), kind: $('#h_kind').value, ...(spot || {})}});
  d.notes = $('#h_n').value.trim().slice(0, NOTE_MAX); // el cuadro manda: también se puede dejar vacío
  spot = null;
  dayOdo(odo, date, was);
  return d;
}
on('submit', 'hoyDay', () => {
  toast(+$('#h_odo').value ? t('hoy.savedOdo') : t('hoy.savedNoOdo'));
  formDay();
  return commit();
});
// «Guardar y enviar parte»: guarda el día y lo manda por WhatsApp, SMS… (lo elige el viajero en su móvil)
on('click', 'hoyReport', async () => {
  formDay();
  await commit();
  const J = journal(), day = daysWithKm(daysOf(J.id)).find(d => d.date === date);
  const r = await shareText(dayReport(day, J), t('hoy.report'));
  if (r === 'copied') toast(t('hoy.report.copied'));
  else if (r === 'fail') toast(t('hoy.report.fail'));
});

/** Abre Hoy en otra fecha (desde Diario, para corregir un día pasado). */
export function openDay(d) { date = d || null; spot = null; }

/** Al salir de la pantalla, la próxima vez vuelve a abrir en el día de hoy. */
export function leave() { date = null; spot = null; }
