// Recordatorios en el calendario del móvil (D-10): una PWA no puede avisar con la app cerrada, pero el calendario
// sí, y sin conexión. Se genera un archivo .ics (iCalendar, RFC 5545) con caducidades de papeles, último día de
// visado e importación del vehículo por país, la hora límite del plan de regreso y el mantenimiento con fecha.
// Cada aviso tiene su alarma. Las horas van «flotantes» (sin zona): suenan a esa hora donde esté el móvil.
import {t} from './i18n.js';
import {S, startOf} from './model.js';
import {cname} from './countries.js';
import {stayLimits} from './calc.js';
import {tripDue} from './maint.js';
import {APP_NAME} from './util.js';

/** Hora a la que suenan los avisos de un día (los papeles, visados y mantenimiento no tienen hora propia). */
export const ICS_HOUR = '090000';
/** Días de antelación de la alarma por tipo de aviso (además de otra el mismo día). */
export const ICS_LEAD = {doc: 60, visa: 7, veh: 7, maint: 7};

const pad = n => String(n).padStart(2, '0');
/** AAAAMMDD de una fecha (Date o AAAA-MM-DD), en hora local. */
const ymd = d => typeof d === 'string' ? d.slice(0, 10).replace(/-/g, '') : `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/** Días que se avisa del límite de un visado o del vehículo aunque el plan salga antes: por si se alarga la estancia. */
export const ICS_SLACK = 30;
const dayN = d => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
const fromN = n => { const d = new Date(n * 864e5); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

/**
 * Último día permitido en cada estancia de un país (cal: estancias del calendario de ese país, en orden). Sin ventana,
 * cada estancia tiene sus max días desde la entrada; con ventana (p. ej. 90 en 180), cuentan los días de las estancias
 * anteriores dentro de los win días (B-07); total = true (vehículo), cuentan todas las anteriores. Devuelve [Date|null]:
 * null si en esa estancia ya no queda ningún día.
 */
export function lastDays(cal, max, {win = 0, total = false} = {}) {
  const used = [];
  return cal.map(x => {
    const from = dayN(x.from);
    let last = null;
    for (let d = from; d < from + max; d++) {
      const before = total ? used.length : win ? used.filter(u => d - u < win).length : 0;
      if (before + d - from + 1 > max) break;
      last = d;
    }
    for (let i = 0; i < x.n; i++) used.push(from + i);
    return last == null ? null : fromN(last);
  });
}

/**
 * Avisos de la ruta R (compute()): [{uid, start (AAAAMMDDTHHMMSS, hora local), title, desc, lead (días antes; 0 = solo
 * a la hora)}], ordenados por fecha. Solo los que aún no han pasado (now). Los límites de visado y vehículo se avisan si
 * caen durante la estancia o hasta ICS_SLACK días después. ids: {profile, scenario} para que cada viaje tenga los suyos
 * (el calendario trata un mismo identificador como el mismo aviso y lo pone al día).
 */
export function icsEvents(R, now = new Date(), ids = {}) {
  const out = [], at = (d, time = ICS_HOUR) => `${ymd(d)}T${time}`, p = ids.profile || 'p', sc = `${p}-${ids.scenario || 's'}`;
  for (const d of S.docs || []) {
    if (!d.expires) continue;
    const who = d.who ? ` (${d.who})` : '';
    out.push({uid: `${p}-doc-${d.id}`, start: at(d.expires), title: t('ics.doc', {doc: d.name + who}), desc: +d.margin ? t('ics.docMargin', {n: d.margin}) : '', lead: ICS_LEAD.doc});
  }
  const nat = S.settings.nationality;
  for (const c of [...new Set(R.cal.map(x => x.c))]) {
    const stays = R.cal.filter(x => x.c === c), L = stayLimits(c, nat, R.days, stays, R.cal), name = cname(c);
    const near = (last, x) => last && dayN(last) <= dayN(x.to) - 1 + ICS_SLACK;
    if (L.vmax) lastDays(stays, L.vmax, {win: L.win}).forEach((last, k) => near(last, stays[k]) && out.push({uid: `${sc}-visa-${c}-${k + 1}`, start: at(last),
      title: t('ics.visa', {c: name, n: L.vmax}), desc: L.win ? t('ics.window', {n: L.vmax, win: L.win}) : '', lead: ICS_LEAD.visa}));
    if (L.imax) {
      const ls = lastDays(stays, L.imax, {total: true}), last = ls.find((d, j) => near(d, stays[j]));
      if (last) out.push({uid: `${sc}-veh-${c}`, start: at(last), title: t('ics.veh', {c: name, n: L.imax}), desc: '', lead: ICS_LEAD.veh});
    }
  }
  if (S.ret?.due) out.push({uid: `${p}-ret`, start: S.ret.due.replace(/[-:]/g, '').slice(0, 13).padEnd(15, '0'), title: t('ics.ret'), desc: t('ics.retDesc'), lead: 0});
  const V = S.vehicle;
  if (V.maint?.tasks?.length && V.maint.odo != null) {
    for (const x of tripDue(V.maint, R.legs, startOf(), R.cal.at(-1)?.to)) {
      if (x.atKm == null && x.s.due) out.push({uid: `${p}-maint-${String(x.t.id || x.t.name).replace(/[^\w-]+/g, '_')}`, start: at(x.s.due), title: t('ics.maint', {task: x.t.name.split(':')[0]}), desc: '', lead: ICS_LEAD.maint});
    }
  }
  const today = at(now, '000000');
  return out.filter(e => e.start >= today).sort((a, b) => a.start.localeCompare(b.start));
}

/** Texto de iCalendar: escapa \ ; , y saltos de línea. */
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Parte las líneas de más de 75 octetos (la continuación empieza con un espacio), sin cortar un carácter UTF-8. */
export function fold(line) {
  const enc = new TextEncoder(), out = [];
  let cur = '', n = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}
/** 30 minutos después de AAAAMMDDTHHMMSS (fin del aviso). */
const plus30 = s => { const d = new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(9, 11), +s.slice(11, 13) + 30);
  return `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`; };

/** Archivo .ics (CRLF) con los avisos de icsEvents; stamp: hora UTC de creación. */
export function toIcs(events, stamp = new Date()) {
  const st = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const alarm = (trigger, title) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:${trigger}`, 'END:VALARM'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_NAME}//ES`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(APP_NAME)}`,
    ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${e.uid}@xeito-overland`, `DTSTAMP:${st}`, `DTSTART:${e.start}`, `DTEND:${plus30(e.start)}`,
      `SUMMARY:${esc(e.title)}`, ...e.desc ? [`DESCRIPTION:${esc(e.desc)}`] : [],
      ...e.lead ? alarm(`-P${e.lead}D`, e.title) : [], ...alarm('PT0M', e.title), 'END:VEVENT']),
    'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}
