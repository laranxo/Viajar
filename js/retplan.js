// «Plan de regreso» (si no vuelvo): antes de un tramo sin cobertura, dejas a alguien por dónde vas, con qué vehículo
// y hasta cuándo esperar noticias tuyas; al volver a tener cobertura, «Estoy bien». Consejos si te quedas tirado.
// Recomendación de los parques nacionales de EE. UU. (NPS) en zonas remotas. Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {fmt, fdate} from './util.js';
import {EU_MEMBERS} from './countries.js';

/**
 * Teléfonos de emergencia de cada país, con su fuente: g general (112, 911), p policía, a ambulancia, f bomberos,
 * gd gendarmería o guardia nacional, pc protección civil, tp policía turística, m rescate de montaña.
 * 112 en toda la UE (Comisión Europea), 911 en EE. UU. (FCC) y Canadá (CRTC), 999 en el Reino Unido (GOV.UK; el 112 también vale)
 * y los de Suiza (ch.ch); Noruega e Islandia, 112 (MAEC); Mónaco y San Marino, de GOV.UK (el MAEC no los da); el resto, de las recomendaciones de viaje
 * del Ministerio de Asuntos Exteriores (MAEC), salvo Kosovo (GOV.UK, el MAEC no tiene ficha propia).
 */
const MAEC = c => ({name: 'MAEC, recomendaciones de viaje', url: `https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=${c}`}); // i18n: no
const EU = {name: 'Comisión Europea, 112', url: 'https://digital-strategy.ec.europa.eu/en/policies/112'}; // i18n: no
export const EMERGENCY = {
  ...Object.fromEntries(EU_MEMBERS.map(c => [c, {g: '112', src: EU}])),
  US: {g: '911', src: {name: 'FCC, The Nation’s 911 System', url: 'https://www.fcc.gov/node/25869'}}, // i18n: no
  CA: {g: '911', src: {name: 'CRTC, 9-1-1 services', url: 'https://crtc.gc.ca/eng/phone/911/'}}, // i18n: no
  MX: {g: '911', gd: '088', src: MAEC('Mexico')}, // i18n: no (nombre del país en la URL del MAEC)
  AD: {p: '110', a: '116', f: '118', m: '112', src: MAEC('Andorra')}, // i18n: no (nombre del país en la URL del MAEC)
  MA: {p: '190', f: '150', gd: '177', src: MAEC('Marruecos')}, // i18n: no (nombre del país en la URL del MAEC)
  MR: {p: '117', a: '101', f: '118', gd: '116', src: MAEC('Mauritania')}, // i18n: no (nombre del país en la URL del MAEC)
  DZ: {p: '17', a: '115', f: '14', gd: '1055', src: MAEC('Argelia')}, // i18n: no (nombre del país en la URL del MAEC)
  TN: {p: '197', a: '190', pc: '198', gd: '193', src: MAEC('Tunez')}, // i18n: no (nombre del país en la URL del MAEC)
  LY: {p: '193', src: MAEC('Libia')}, // i18n: no (nombre del país en la URL del MAEC)
  EG: {p: '122', a: '123', f: '180', tp: '126', src: MAEC('Egipto')}, // i18n: no (nombre del país en la URL del MAEC)
  BA: {p: '122', a: '124', f: '123', src: {name: 'Embajada de España en Sarajevo', url: 'https://www.exteriores.gob.es/Embajadas/Sarajevo/es/ViajarA/Paginas/Recomendaciones-de-viaje.aspx'}}, // i18n: no
  RS: {g: '112', p: '192', f: '193', a: '194', src: MAEC('Serbia')}, // i18n: no (nombre del país en la URL del MAEC)
  ME: {g: '112', p: '122', f: '123', a: '124', src: MAEC('Montenegro')}, // i18n: no (nombre del país en la URL del MAEC)
  XK: {g: '112', p: '192', f: '193', a: '194', src: {name: 'GOV.UK, Kosovo: getting help', url: 'https://www.gov.uk/foreign-travel-advice/kosovo/getting-help'}}, // i18n: no
  AL: {g: '112', a: '127', f: '128', src: MAEC('Albania')}, // i18n: no (nombre del país en la URL del MAEC)
  MK: {g: '112', p: '192', f: '193', a: '194', src: MAEC('Macedonia-del-Norte')}, // i18n: no (nombre del país en la URL del MAEC)
  TR: {g: '112', src: MAEC('Turquia')}, // i18n: no (nombre del país en la URL del MAEC)
  GB: {g: '999', src: {name: 'GOV.UK, 999 and 112: the UK’s national emergency numbers', url: 'https://gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers'}}, // i18n: no
  CH: {g: '112', p: '117', f: '118', a: '144', src: {name: 'ch.ch, Emergencies and danger', url: 'https://www.ch.ch/en/safety-and-justice/emergencies-and-danger'}}, // i18n: no
  NO: {g: '112', a: '113', src: MAEC('Noruega')}, // i18n: no (nombre del país en la URL del MAEC)
  IS: {g: '112', src: MAEC('Islandia')}, // i18n: no (nombre del país en la URL del MAEC)
  MD: {p: '902', f: '901', a: '903', src: MAEC('Moldavia')}, // i18n: no (nombre del país en la URL del MAEC)
  RU: {g: '112', p: '102', a: '103', f: '101', src: {name: 'Wikipedia, List of emergency telephone numbers', url: 'https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers'}}, // i18n: no
  BY: {p: '102', a: '103', f: '101', src: {name: 'Wikipedia, List of emergency telephone numbers', url: 'https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers'}}, // i18n: no
  UA: {g: '112', p: '102', a: '103', f: '101', src: MAEC('Ucrania')}, // i18n: no (nombre del país en la URL del MAEC)
  LI: {g: '112', p: '117', f: '118', a: '144', src: MAEC('Liechtenstein')}, // i18n: no (nombre del país en la URL del MAEC)
  MC: {g: '112', src: {name: 'GOV.UK, Monaco: getting help', url: 'https://www.gov.uk/foreign-travel-advice/monaco/getting-help'}}, // i18n: no
  SM: {g: '112', p: '113', a: '118', f: '115', src: {name: 'GOV.UK, San Marino: getting help', url: 'https://www.gov.uk/foreign-travel-advice/san-marino/getting-help'}}, // i18n: no
  JP: {p: '110', a: '119', f: '119', src: MAEC('Japon')}, // i18n: no (nombre del país en la URL del MAEC)
  KR: {p: '112', a: '119', f: '119', src: MAEC('Corea')}, // i18n: no (nombre del país en la URL del MAEC)
  GE: {g: '112', src: MAEC('Georgia')}, // i18n: no (nombre del país en la URL del MAEC)
  AM: {g: '112', p: '102', a: '103', f: '101', src: MAEC('Armenia')}, // i18n: no (nombre del país en la URL del MAEC)
  AZ: {p: '102', a: '103', f: '101', src: MAEC('Azerbaiyan')}, // i18n: no (nombre del país en la URL del MAEC)
  KZ: {g: '112', p: '102', a: '103', f: '101', src: MAEC('Kazajstan')}, // i18n: no (nombre del país en la URL del MAEC)
  UZ: {g: '112', src: MAEC('Uzbekistan')}, // i18n: no (nombre del país en la URL del MAEC)
  KG: {g: '112', p: '102', a: '103', f: '101', src: MAEC('Kirguistan')}, // i18n: no (nombre del país en la URL del MAEC)
  TJ: {g: '112', p: '102', a: '103', f: '101', src: MAEC('Tayikistan')}, // i18n: no (nombre del país en la URL del MAEC)
  TM: {p: '02', a: '03', f: '01', src: MAEC('Turkmenistan')}, // i18n: no (nombre del país en la URL del MAEC)
  MN: {p: '102', a: '103', f: '101', src: MAEC('Mongolia')}, // i18n: no (nombre del país en la URL del MAEC)
  IR: {p: '110', a: '115', f: '125', src: MAEC('Iran')}, // i18n: no (nombre del país en la URL del MAEC)
  JO: {g: '911', p: '191', f: '193', tp: '190', src: MAEC('jordania')}, // i18n: no (nombre del país en la URL del MAEC)
  SA: {p: '999', src: MAEC('Arabia%20Saudi')}, // i18n: no (nombre del país en la URL del MAEC)
  AE: {p: '999', a: '998', f: '997', src: MAEC('Emiratos%20Arabes%20Unidos')}, // i18n: no (nombre del país en la URL del MAEC)
  OM: {g: '9999', src: MAEC('oman')}, // i18n: no (nombre del país en la URL del MAEC)
  IN: {g: '112', p: '100', f: '101', a: '102', src: MAEC('India')}, // i18n: no (nombre del país en la URL del MAEC)
  NP: {p: '100', f: '101', src: MAEC('nepal')}, // i18n: no (nombre del país en la URL del MAEC)
  PK: {p: '15', src: MAEC('Pakistan')}, // i18n: no (nombre del país en la URL del MAEC)
  TH: {g: '191', a: '1669', f: '199', tp: '1155', src: {name: 'GOV.UK, Thailand: getting help', url: 'https://www.gov.uk/foreign-travel-advice/thailand/getting-help'}}, // i18n: no
  MY: {p: '999', a: '999', f: '994', src: {name: 'GOV.UK, Malaysia: getting help', url: 'https://www.gov.uk/foreign-travel-advice/malaysia/getting-help'}}, // i18n: no
  LA: {p: '1191', a: '1195', f: '1190', src: {name: 'GOV.UK, Laos: getting help', url: 'https://www.gov.uk/foreign-travel-advice/laos/getting-help'}}, // i18n: no
  KH: {p: '117', a: '119', f: '118', src: {name: 'GOV.UK, Cambodia: getting help', url: 'https://www.gov.uk/foreign-travel-advice/cambodia/getting-help'}}, // i18n: no
  VN: {p: '113', f: '114', a: '115', src: MAEC('Vietnam')}, // i18n: no (nombre del país en la URL del MAEC)
  ID: {p: '110', f: '113', a: '118', src: MAEC('Indonesia')}, // i18n: no (nombre del país en la URL del MAEC)
  CN: {p: '110', a: '120', f: '119', src: MAEC('China')}, // i18n: no (nombre del país en la URL del MAEC)
  KW: {g: '112', src: MAEC('Kuwait')}, // i18n: no (nombre del país en la URL del MAEC)
  QA: {g: '999', src: MAEC('Catar')}, // i18n: no (nombre del país en la URL del MAEC)
  BH: {g: '999', src: MAEC('Bahrein')}, // i18n: no (nombre del país en la URL del MAEC)
  LB: {g: '112', f: '175', src: MAEC('Libano')}, // i18n: no (nombre del país en la URL del MAEC)
  IL: {p: '100', a: '101', f: '102', src: MAEC('Israel')}, // i18n: no (nombre del país en la URL del MAEC)
  IQ: {p: '104', a: '150', f: '115', src: MAEC('Irak')}, // i18n: no (nombre del país en la URL del MAEC)
  SY: {p: '112', a: '110', f: '113', src: {name: 'Wikipedia, List of emergency telephone numbers', url: 'https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers'}}, // i18n: no
  YE: {p: '194', a: '191', f: '191', src: {name: 'GOV.UK, Yemen: getting help', url: 'https://www.gov.uk/foreign-travel-advice/yemen/getting-help'}} // i18n: no
};
const KINDS = ['g', 'p', 'a', 'f', 'gd', 'pc', 'tp', 'm'];
/** {num (el general o, si no hay, la policía), list: [{k, num}], src} del país, o null si la app no lo sabe. */
export function emergency(cc) {
  const E = EMERGENCY[cc];
  if (!E) return null;
  const list = KINDS.filter(k => E[k]).map(k => ({k, num: E[k]}));
  return {num: E.g || E.p, list, src: E.src};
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
