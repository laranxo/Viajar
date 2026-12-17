// «Plan de regreso» (si no vuelvo): antes de un tramo sin cobertura, dejas a alguien por dónde vas, con qué vehículo
// y hasta cuándo esperar noticias tuyas; al volver a tener cobertura, «Estoy bien». Consejos si te quedas tirado.
// Recomendación de los parques nacionales de EE. UU. (NPS) en zonas remotas. Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {fmt, fdate} from './util.js';

/** Número de emergencias: 112 en toda la UE (Comisión Europea) y 911 en EE. UU. (FCC) y Canadá (CRTC). */
const EU112 = ['ES', 'FR', 'PT', 'IT', 'SI', 'HR', 'BG', 'GR'];
export const EMERGENCY_SRC = { // i18n: no (nombres propios)
  eu: {name: 'Comisión Europea, 112', url: 'https://digital-strategy.ec.europa.eu/en/policies/112'}, // i18n: no
  US: {name: 'FCC, The Nation’s 911 System', url: 'https://www.fcc.gov/node/25869'}, // i18n: no
  CA: {name: 'CRTC, 9-1-1 services', url: 'https://crtc.gc.ca/eng/phone/911/'} // i18n: no
};
/** {num, src} del país, o null si la app no lo sabe con fuente (mira la ficha del país o el consulado). */
export function emergency(cc) {
  if (cc === 'US' || cc === 'CA') return {num: '911', src: EMERGENCY_SRC[cc]};
  if (EU112.includes(cc)) return {num: '112', src: EMERGENCY_SRC.eu};
  return null;
}

/** Consejos si te quedas tirado, con su fuente (claves ret.tip.N en locales/). */
export const TIPS_SRC = [ // i18n: no (nombres propios)
  {name: 'NPS, Big Bend: Be Safe on Backcountry Roads', url: 'https://www.nps.gov/bibe/planyourvisit/bc_road-safety.htm'}, // i18n: no
  {name: 'NPS, Desert Driving Safety', url: 'https://www.nps.gov/articles/000/desertdrivingsafety.htm'}, // i18n: no
  {name: 'NPS, Death Valley: Safety', url: 'https://www.nps.gov/deva/planyourvisit/safety.htm'} // i18n: no
];
export const TIPS = 5;

/** Horas que faltan hasta la hora límite (negativas si ya pasó); null sin hora. */
export const hoursLeft = (P, now = new Date()) => P?.due ? (new Date(P.due) - now) / 36e5 : null;

/**
 * Texto del plan para mandarlo por WhatsApp, SMS o correo. P: {due, via, plate}; c: {from, to, veh, occ, pos, cc, cname}.
 * Una línea por dato, sin formato.
 */
export function retText(P, c) {
  const E = emergency(c.cc), when = P.due ? fdate(P.due, 'when') : '';
  return [
    `🆘 ${t('ret.msg.title')}`,
    c.from && c.to ? t('ret.msg.leg', {from: c.from, to: c.to}) : '',
    P.via ? t('ret.msg.via', {via: P.via}) : '',
    t('ret.msg.veh', {veh: [c.veh, P.plate].filter(Boolean).join(' · '), n: c.occ}),
    c.pos ? t('ret.msg.pos', {lat: c.pos.lat, lon: c.pos.lon, url: `https://www.openstreetmap.org/?mlat=${c.pos.lat}&mlon=${c.pos.lon}#map=12/${c.pos.lat}/${c.pos.lon}`}) : '',
    when ? t('ret.msg.due', {when}) : '',
    when ? t('ret.msg.call', {num: E ? E.num : t('ret.msg.local'), country: c.cname?.(c.cc) || c.cc || ''}) : ''
  ].filter(Boolean).join('\n');
}

/** Aviso de «Estoy bien» que cierra el plan. */
export const okText = c => `✅ ${t('ret.msg.ok', {place: c.place || ''})}`.trim();

/** Línea de estado del plan: {lvl: 0 en plazo | 1 queda menos de 1 h | 2 pasó la hora, text} o null sin plan enviado. */
export function retStatus(P, now = new Date()) {
  const h = hoursLeft(P, now);
  if (h == null || !P.sent) return null;
  const when = fdate(P.due, 'when');
  return h < 0 ? {lvl: 2, text: t('ret.late', {when})} : {lvl: h < 1 ? 1 : 0, text: t('ret.left', {when, h: fmt(h, h < 1 ? 1 : 0)})};
}
