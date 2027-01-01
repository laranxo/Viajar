// Etapas por días: parte la ruta según tus km al día y propone dónde dormir al final de cada etapa entre los
// sitios de OpenStreetMap ya descargados, con la salida y puesta de sol. No toca el DOM (se prueba con node --test).
import {legLine} from './geo.js';
import {haversine, fdate} from './util.js';

/** Si el final de etapa cae a menos de esta fracción de tus km diarios del final del tramo, se alarga hasta el lugar. */
const SNAP = 0.15;
/** Un ferri de estas horas o más se pasa de noche a bordo: es una etapa. */
export const FERRY_NIGHT_H = 8;
/** Horas al volante de un día de serie (tus km al día, si no los cambias, son estas horas a la velocidad del vehículo). */
export const DRIVE_H = 5;
/** Una hora de visita no quita más km que una hora de carretera a esta velocidad, aunque el día sea de muchos km. */
const VISIT_KMH = 100;
/** Horas de visita que se pueden apuntar en una parada (más es quedarse: noches). */
export const VISIT_MAX = 12;
/** Pernoctas que se buscan alrededor del final de etapa: hasta BACK km antes y AHEAD km después. */
export const STAGE_BACK = 40, STAGE_AHEAD = 15;

/** Zona horaria de cada país (para la hora del sol, con el horario de verano del navegador). */
const TZ = {ES: 'Europe/Madrid', FR: 'Europe/Paris', IT: 'Europe/Rome', PT: 'Europe/Lisbon', AD: 'Europe/Andorra', MA: 'Africa/Casablanca', MR: 'Africa/Nouakchott', // i18n: no (zonas horarias IANA)
  DZ: 'Africa/Algiers', TN: 'Africa/Tunis', LY: 'Africa/Tripoli', EG: 'Africa/Cairo', SI: 'Europe/Ljubljana', HR: 'Europe/Zagreb', BA: 'Europe/Sarajevo', // i18n: no
  RS: 'Europe/Belgrade', ME: 'Europe/Podgorica', XK: 'Europe/Belgrade', AL: 'Europe/Tirane', MK: 'Europe/Skopje', BG: 'Europe/Sofia', GR: 'Europe/Athens', TR: 'Europe/Istanbul', // i18n: no
  GB: 'Europe/London', CH: 'Europe/Zurich', AT: 'Europe/Vienna', DE: 'Europe/Berlin', BE: 'Europe/Brussels', NL: 'Europe/Amsterdam', // i18n: no
  LU: 'Europe/Luxembourg', DK: 'Europe/Copenhagen', IE: 'Europe/Dublin', SE: 'Europe/Stockholm', FI: 'Europe/Helsinki', NO: 'Europe/Oslo', // i18n: no
  IS: 'Atlantic/Reykjavik', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SK: 'Europe/Bratislava', HU: 'Europe/Budapest', LT: 'Europe/Vilnius', // i18n: no
  LV: 'Europe/Riga', EE: 'Europe/Tallinn', RO: 'Europe/Bucharest', MD: 'Europe/Chisinau', RU: 'Europe/Moscow', BY: 'Europe/Minsk', UA: 'Europe/Kyiv', CY: 'Asia/Nicosia', MT: 'Europe/Malta', // i18n: no
  LI: 'Europe/Vaduz', MC: 'Europe/Monaco', SM: 'Europe/San_Marino', JP: 'Asia/Tokyo', KR: 'Asia/Seoul', // i18n: no
  GE: 'Asia/Tbilisi', AM: 'Asia/Yerevan', AZ: 'Asia/Baku', // i18n: no
  KZ: 'Asia/Almaty', UZ: 'Asia/Tashkent', KG: 'Asia/Bishkek', TJ: 'Asia/Dushanbe', TM: 'Asia/Ashgabat', // i18n: no
  MN: 'Asia/Ulaanbaatar', IR: 'Asia/Tehran', JO: 'Asia/Amman', SA: 'Asia/Riyadh', AE: 'Asia/Dubai', OM: 'Asia/Muscat', IN: 'Asia/Kolkata', NP: 'Asia/Kathmandu', PK: 'Asia/Karachi', TH: 'Asia/Bangkok', MY: 'Asia/Kuala_Lumpur', LA: 'Asia/Vientiane', KH: 'Asia/Phnom_Penh', VN: 'Asia/Ho_Chi_Minh', ID: 'Asia/Jakarta', CN: 'Asia/Shanghai', KW: 'Asia/Kuwait', QA: 'Asia/Qatar', BH: 'Asia/Bahrain', LB: 'Asia/Beirut', IL: 'Asia/Jerusalem', IQ: 'Asia/Baghdad', SY: 'Asia/Damascus', YE: 'Asia/Aden'}; // i18n: no

// Rusia de oeste a este: [longitud a la que acaba la zona, zona IANA]
const RU_TZ = [[49.5, 'Europe/Moscow'], [54, 'Europe/Samara'], [73, 'Asia/Yekaterinburg'], [82, 'Asia/Omsk'], [98, 'Asia/Novosibirsk'], // i18n: no (zonas IANA)
  [112, 'Asia/Irkutsk'], [130, 'Asia/Yakutsk'], [147, 'Asia/Vladivostok'], [160, 'Asia/Magadan']]; // i18n: no (zonas IANA)

/**
 * Zona horaria IANA de un punto en los países con varias (EE. UU., Canadá, México, Rusia): por longitud y unas pocas cajas
 * (Arizona sin horario de verano, Saskatchewan, Quintana Roo, Sonora, Baja California…). Aproximado cerca de las
 * fronteras entre zonas: la hora del sol puede ir una hora desviada ahí. Los cambios de hora los pone el navegador
 * (su copia de la base de zonas horarias IANA, tz database). Hallazgo B-08: antes salía en UTC.
 */
export function tzAt(country, lat, lon) {
  const box = (la1, la2, lo1, lo2) => lat >= la1 && lat <= la2 && lon >= lo1 && lon <= lo2;
  if (country === 'US') {
    if (lat < 23 && lon < -154) return 'Pacific/Honolulu'; // i18n: no (zona IANA)
    if (lon < -141) return 'America/Anchorage'; // i18n: no (zona IANA)
    if (box(31.3, 37, -114.8, -109)) return 'America/Phoenix'; // i18n: no (zona IANA)
    return lon < -114.5 ? 'America/Los_Angeles' : lon < -101 ? 'America/Denver' : lon < -87.5 ? 'America/Chicago' : 'America/New_York'; // i18n: no (zona IANA)
  }
  if (country === 'CA') {
    if (lon > -59.5 && lat < 52) return 'America/St_Johns'; // i18n: no (zona IANA)
    if (lon > -64.5 || (lon > -67.5 && lat < 48.1)) return 'America/Halifax'; // i18n: no (zona IANA)
    if (lat > 60 && lon < -124) return 'America/Whitehorse'; // i18n: no (zona IANA)
    if (box(49, 60, -110, -101.5)) return 'America/Regina'; // i18n: no (zona IANA)
    return lon < -120 ? 'America/Vancouver' : lon < -110 ? 'America/Edmonton' : lon < -90 ? 'America/Winnipeg' : 'America/Toronto'; // i18n: no (zona IANA)
  }
  if (country === 'MX') {
    if (box(17.8, 21.7, -89.3, -86)) return 'America/Cancun'; // i18n: no (zona IANA)
    if (box(28, 33, -118, -112.6)) return 'America/Tijuana'; // i18n: no (zona IANA)
    if (box(26.3, 32.5, -115, -108.4)) return 'America/Hermosillo'; // i18n: no (zona IANA)
    if (lon < -105.5 && lat > 20.5 && lat < 28) return 'America/Mazatlan'; // i18n: no (zona IANA)
    return 'America/Mexico_City'; // i18n: no (zona IANA)
  }
  if (country === 'RU') {
    if (box(54, 55.4, 19.5, 23)) return 'Europe/Kaliningrad'; // i18n: no (zona IANA)
    return RU_TZ.find(([w]) => lon < w)?.[1] || 'Asia/Kamchatka'; // i18n: no (zona IANA)
  }
  return TZ[country] || 'UTC';
}

const tzFmt = new Map(); // un formateador por zona: crearlo cuesta más que usarlo
/** Minutos de diferencia de una zona horaria con UTC ahora mismo (con el horario de verano que toque). */
export function tzOffset(tz, now = new Date()) {
  if (!tzFmt.has(tz)) tzFmt.set(tz, new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'})); // i18n: no (solo para leer números)
  const p = Object.fromEntries(tzFmt.get(tz).formatToParts(now).map(x => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now.getTime()) / 6e4);
}

/** Punto a km del inicio de un tramo, sobre su trazado (o la recta entre lugares), escalado a sus km de carretera. */
export function pointAtKm(l, km, legKmTotal) {
  const line = legLine(l);
  if (line.length < 2) return line[0] || null;
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + haversine(line[i - 1], line[i]));
  const target = Math.max(0, Math.min(1, km / (legKmTotal || 1))) * cum.at(-1);
  const i = Math.max(1, cum.findIndex(c => c >= target));
  const a = line[i - 1], b = line[i], t = cum[i] > cum[i - 1] ? (target - cum[i - 1]) / (cum[i] - cum[i - 1]) : 0;
  return {lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t};
}

/**
 * Salida y puesta de sol del día de date (algoritmo de la NOAA simplificado, error de un par de minutos) como
 * instantes (ms desde 1970, UTC): {rise, set}, o {polar: true} si ese día el sol no sale o no se pone.
 */
export function sunAt(date, lat, lon) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
  const n = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const r = lat * Math.PI / 180, cosH = Math.cos(90.833 * Math.PI / 180) / (Math.cos(r) * Math.cos(decl)) - Math.tan(r) * Math.tan(decl);
  if (Math.abs(cosH) > 1) return {polar: true};
  const ha = Math.acos(cosH) * 180 / Math.PI, noon = 720 - 4 * lon - eq, at = min => d.getTime() - 12 * 36e5 + min * 6e4;
  return {rise: at(noon - 4 * ha), set: at(noon + 4 * ha)};
}

/** Salida y puesta de sol en hora local del país: {rise, set} como «HH:MM», o {polar: true}. */
export function sunTimes(date, lat, lon, country) {
  const s = sunAt(date, lat, lon);
  if (s.polar) return s;
  const tz = tzAt(country, lat, lon);
  return {rise: fdate(s.rise, 'time', tz), set: fdate(s.set, 'time', tz)};
}

/**
 * Etapas de la ruta. legs: R.legs (con km, A, B y l.terrain); kmDay: máximo de km al día; start: fecha de salida;
 * byLeg: sitesByLeg() con las categorías de pernocta (una lista por tramo, con «along» en km desde su inicio).
 * Un ferri de noche es una etapa propia. Las noches de un tramo (l.nights) son días de descanso en su destino, sin conducir
 * (rest: true). Las horas de visita en su destino (l.visit) gastan día: cada hora, la parte de tus km al día de una hora al
 * volante (kmDay / DRIVE_H, como mucho VISIT_KMH). Lo que no cabe el día de llegada, el día acaba allí y la visita sigue en sus noches, en días
 * enteros en la parada y, lo último, la mañana del día siguiente, antes de salir de ella.
 * Cada etapa: {day, date, km, up, from, to, at: {lat, lon, country}, sleep: [sitios], sun, rest?, visit? (horas)}.
 * up: metros de subida del día, de los perfiles de relieve de sus tramos (r.relief); 0 si aún no hay perfil.
 */
export function stages(legs, kmDay, start, byLeg = []) {
  const out = [];
  if (!legs.length || !(kmDay > 0)) return out;
  // carry: lo que queda de una visita para la mañana siguiente en su parada ({km, P, sleep})
  let cur = null, date = new Date((start || new Date().toISOString().slice(0, 10)) + 'T12:00:00Z'), carry = null;
  const kmH = Math.min(kmDay / DRIVE_H, VISIT_KMH);
  // busy: km del día que se van en visitas
  const open = name => { cur = {day: out.length + 1, date: new Date(date), km: 0, up: 0, from: name, busy: 0}; };
  const close = (to, at, near) => {
    const {busy: _b, ...day} = cur;
    out.push(Object.assign(day, {to, at, sleep: near, sun: at ? sunTimes(cur.date, at.lat, at.lon, at.country) : null}));
    date = new Date(date.getTime() + 864e5); cur = null;
  };
  /** Mete km de visita en el día en curso (y sus horas, para enseñarlas). */
  const spend = km => { if (km > 0) { cur.busy += km; cur.visit = (cur.visit || 0) + km / kmH; } };
  /** La mañana de visita que quedaba: empieza el día en su parada (antes de salir de ella). */
  const morning = () => { if (!carry) return; if (!cur) open(carry.P.name); spend(carry.km); carry = null; };
  /** Pernoctas cerca del km «pos» del tramo i (y, si es su final, al principio del siguiente), las más cercanas primero. */
  const near = (i, pos) => {
    const list = (byLeg[i] || []).map(x => ({...x, d: x.along - pos}))
      .concat(pos >= (+legs[i]?.km || 0) - 1 ? (byLeg[i + 1] || []).map(x => ({...x, d: x.along})) : [])
      .filter(x => x.d >= -STAGE_BACK && x.d <= STAGE_AHEAD);
    return list.sort((a, b) => Math.abs(a.d) + a.off - (Math.abs(b.d) + b.off)).slice(0, 3);
  };
  const place = P => ({lat: P.lat, lon: P.lon, country: P.country});
  const mid = (r, pos) => `km ${Math.round(pos)} entre ${r.A.name} y ${r.B.name}`;
  /**
   * Llegada al destino del tramo i: su visita (lo que cabe en el día; si no cabe, o el día ya está casi lleno, el día acaba
   * allí) y sus noches, días de descanso que siguen la visita; lo que aún sobra llena días enteros en la parada y lo
   * último queda para la mañana siguiente (carry).
   */
  const arrive = (i, r) => {
    const n = Math.max(0, Math.round(+r.l.nights || 0)), sleep = r.l.terrain === 'ferry' ? [] : near(i, +r.km || 0), B = r.B;
    let vk = r.l.terrain === 'ferry' ? 0 : Math.min(Math.max(+r.l.visit || 0, 0), VISIT_MAX) * kmH; // en un ferri no se apunta visita
    if (cur) { const take = Math.min(vk, Math.max(0, kmDay - cur.km - cur.busy)); spend(take); vk -= take; }
    if (cur && (n || vk > 0 || cur.km + cur.busy >= (1 - SNAP) * kmDay)) close(B.name, place(B), sleep);
    for (let k = 0; k < n; k++) { open(B.name); cur.rest = true; const v = Math.min(vk, kmDay); spend(v); vk -= v; close(B.name, place(B), sleep); }
    for (; vk >= (1 - SNAP) * kmDay; vk -= kmDay) { open(B.name); spend(Math.min(vk, kmDay)); close(B.name, place(B), sleep); }
    if (vk > 0) carry = {km: vk, P: B, sleep};
  };
  legs.forEach((r, i) => {
    if (r.l.terrain === 'ferry') {
      // un ferri de noche (8 h o más) es una etapa; uno corto se cruza dentro de la etapa del día
      if (!(+r.ferry?.hours >= FERRY_NIGHT_H)) {
        // recién cerrado el día en el puerto: se cruza al final de ese mismo día
        morning(); // la visita que quedaba en el puerto, antes de cruzar
        const day = cur || out.at(-1) || (open(r.A.name), cur);
        day.ferries = (day.ferries || 0) + 1;
        if (day !== cur) day.to = r.B.name;
        arrive(i, r);
        return;
      }
      if (cur?.km || cur?.busy) close(r.A.name, place(r.A), near(i - 1, legs[i - 1]?.km || 0));
      morning(); // la visita que quedaba en el puerto, el día de embarcar
      if (!cur) open(r.A.name);
      cur.ferry = true;
      close(r.B.name, place(r.B), []);
      arrive(i, r);
      return;
    }
    let pos = 0;
    const km = +r.km || 0;
    const here = () => { const p = pointAtKm(r.l, pos, km); return p && {...p, country: pos < km / 2 ? r.A.country : r.B.country}; };
    morning(); // la visita que quedaba en la salida del tramo, antes de salir
    while (true) {
      if (!cur) open(pos ? mid(r, pos) : r.A.name);
      const room = kmDay - cur.km - cur.busy, left = km - pos;
      // el final del tramo cabe en el día (o se pasa poco): se llega hasta el lugar, se visita y, si el día ya está casi
      // lleno, se duerme allí (lo que no cupo de la visita, a los días siguientes)
      if (left <= room + SNAP * kmDay) {
        cur.km += left; cur.up += climbIn(r, pos, km);
        arrive(i, r);
        break;
      }
      // el día ya se fue en la visita: se duerme donde se está
      if (room <= 0) { close(pos ? mid(r, pos) : r.A.name, pos ? here() : place(r.A), near(i, pos)); continue; }
      cur.up += climbIn(r, pos, pos + room);
      pos += room; cur.km += room;
      close(mid(r, pos), here(), near(i, pos));
    }
  });
  if (carry) { const {P, sleep} = carry; morning(); close(P.name, place(P), sleep); } // la última mañana de visita
  if (cur) {
    const i = legs.findLastIndex(r => r.l.terrain !== 'ferry'), r = legs.at(-1);
    close(r.B.name, place(r.B), i === legs.length - 1 ? near(i, legs[i].km) : []);
  }
  return out;
}

/**
 * Metros de subida del tramo r entre sus km a y b: lo que suben los trozos de 1 km de su perfil (r.relief.segs) que caen
 * dentro, en proporción. El perfil puede medir algo distinto que el tramo: se escala.
 */
export function climbIn(r, a, b) {
  const st = r.relief;
  if (!st?.segs) return 0;
  const k = (st.km || r.km) / (+r.km || st.km || 1);
  return st.segs.reduce((s, g) => { const o = Math.min(b * k, g.at + g.km) - Math.max(a * k, g.at); return o > 0 && g.dh > 0 ? s + g.dh * o / g.km : s; }, 0);
}

/** Días de cada país según las etapas (donde acaba cada día; un día de descanso cuenta en su lugar). */
export const stageDays = stg => stg.reduce((a, s) => { const c = s.at?.country; if (c) a[c] = (a[c] || 0) + 1; return a; }, {});

/** Los elementos de a en un orden que los reparte: el del medio, luego el medio de cada mitad, y así. */
const spread = a => {
  const out = [], q = [[0, a.length - 1]];
  while (q.length) { const [l, h] = q.shift(); if (l > h) continue; const m = (l + h) >> 1; out.push(a[m]); q.push([l, m - 1], [m + 1, h]); }
  return out;
};

/**
 * Noches en las paradas para que las etapas duren lo que dicen los días por país (want: {país: días}).
 * Una noche en una parada hace dormir allí, y eso puede partir un día de conducción: por eso se abre una parada
 * (repartidas a lo largo de la ruta) solo si con ella no se pasa de los días del país, y los días que aún falten se reparten,
 * uno a uno, entre las paradas ya abiertas, que suman justo un día cada uno. Un país que no se puede cuadrar (hay que
 * conducir más días de los que tiene, o no tiene paradas) y uno de paso que no está en want se quedan con los de las etapas.
 * Devuelve {nights: [noches de cada tramo], days: {país: días}}, que siempre cuadran con las etapas.
 */
export function fitNights(legs, kmDay, start, want) {
  const nights = legs.map(() => 0);
  if (!(kmDay > 0)) return {nights, days: {...want}};
  const count = () => stageDays(stages(legs.map((r, i) => ({...r, l: {...r.l, nights: nights[i]}})), kmDay, start));
  let D = count();
  // abrir paradas en un país puede mover un final de etapa al de al lado: una segunda vuelta lo corrige
  for (let pass = 0; pass < 3 && Object.entries(want).some(([c, w]) => (D[c] || 0) !== w); pass++) {
    for (const [c, w] of Object.entries(want)) {
      const stops = legs.map((r, i) => r.B?.country === c ? i : -1).filter(i => i >= 0);
      for (const i of spread(stops)) {
        if ((D[c] || 0) >= w) break;
        if (nights[i]) continue;
        nights[i] = 1;
        const N = count();
        if ((N[c] || 0) > w) nights[i] = 0; else D = N;
      }
      // con la parada ya abierta, cada noche de más o de menos es justo un día
      const open = stops.filter(i => nights[i]);
      let gap = w - (D[c] || 0);
      for (let k = 0; gap > 0 && open.length; gap--, k++) nights[open[k % open.length]]++;
      for (let k = 0; gap < 0 && open.some(i => nights[i] > 1); k++) { const i = open[k % open.length]; if (nights[i] > 1) { nights[i]--; gap++; } }
      D = count();
    }
  }
  const days = Object.fromEntries([...new Set([...Object.keys(want), ...Object.keys(D)])].map(c => [c, D[c] || 0]));
  return {nights, days};
}
