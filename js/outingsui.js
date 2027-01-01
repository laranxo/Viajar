// Salidas en pantalla (viaje multimodal, fase 3): tras grabar o importar una pista, «¿Es una salida de hoy?» con el medio
// que sugiere la velocidad (un toque lo guarda en el día); en Mapas y pistas, corregir el medio o quitarla del día; en
// el Diario, las salidas de cada día con km y tiempo. La lógica, en js/outings.js.
import {html} from './html.js';
import {t} from './i18n.js';
import {S, journal} from './model.js';
import {on, commit} from './events.js';
import {fmt, fdate, hm, today, toast, uid} from './util.js';
import {options} from './components.js';
import {daysOf, entriesOf, suggested, tripMark} from './journal.js';
import {MODES, outingsOf, outingDay, setOuting, outingStats, guessMode} from './outings.js';

/** Medio con su icono, en tu idioma. */
const modeName = m => `${MODES[m] || ''} ${t(`out.mode.${m}`)}`;
/** «5,2 km · 1 h 20 min» de una salida (el tiempo, si la pista trae horas). */
const statsText = ly => { const o = outingStats(ly); return [`${fmt(o.km, 1)} km`, o.h ? hm(o.h * 36e5) : ''].filter(Boolean).join(' · '); };

/** Apunta que hay que preguntar por esta pista (al parar de grabar o al importarla). */
export const askOuting = ly => { if (ly?.lines?.length) S.live.askOuting = ly.id; };
const asked = () => { const ly = S.layers.find(l => l.id === S.live.askOuting); return ly && !ly.recOn && !outingDay(ly, S) ? ly : null; };

/** Tarjeta «¿Es una salida de hoy?»: un botón por medio (el sugerido, el primero y resaltado) y «No». Vacía si no toca. */
export function outingAsk() {
  const ly = asked(); if (!ly) return '';
  const {date} = outingStats(ly), guess = guessMode(ly), d = date || today();
  const modes = [guess, ...Object.keys(MODES).filter(m => m !== guess)];
  return html`<div class="card out-ask"><p><b>${d === today() ? t('out.askToday') : t('out.askDay', {date: fdate(d)})}</b>
    <span class="small muted">${ly.name} · ${statsText(ly)}</span></p>
    <div class="btns">${modes.map(m => html`<button class="sm${m === guess ? ' pri' : ''}" data-act="outingSet" data-mode="${m}">${modeName(m)}</button>`)}
    <button class="sm" data-act="outingNo">${t('out.no')}</button></div></div>`;
}

/** En la fila de una pista de Mapas y pistas: el día del que cuelga y el medio, para corregirlo o quitarla del día. */
export function outingTag(ly, i) {
  const d = outingDay(ly, S); if (!d) return '';
  const opts = options([...Object.keys(MODES).map(m => [m, modeName(m)]), ['', t('out.unlink')]], ly.mode);
  return html`<span class="small">${t('out.ofDay', {date: fdate(d.date)})}
    <select class="sm" data-ch="outingMode" data-i="${i}" aria-label="${t('out.modeLabel')}">${opts}</select></span>`;
}

/** Las salidas de un día del Diario: icono, nombre, km y tiempo. */
export const dayOutings = d => outingsOf(d.id, S).map(ly => html`<span class="small out-day">${MODES[ly.mode] || MODES.otro} ${ly.name} · ${statsText(ly)}</span> `);

on('click', 'outingSet', el => {
  const ly = asked(); if (!ly) return;
  const J = journal(), date = outingStats(ly).date || today();
  let d = S.days.find(x => x.journal === J.id && x.date === date);
  if (!d) S.days.push(d = {id: uid(), journal: J.id, date, odo: null, country: suggested(entriesOf(J.id), daysOf(J.id), undefined, date).country, scenario: tripMark(date), place: {name: '', kind: ''}, notes: ''});
  setOuting(ly, d.id, el.dataset.mode);
  delete S.live.askOuting;
  toast(t('out.saved', {mode: modeName(ly.mode), date: fdate(date)}));
  return commit();
});
on('click', 'outingNo', () => { delete S.live.askOuting; return commit(); });
on('change', 'outingMode', el => {
  const ly = S.layers[+el.dataset.i]; if (!ly) return;
  setOuting(ly, el.value ? ly.day : '', el.value);
  return commit();
});
