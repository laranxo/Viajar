// Drones en la ruta: si se pueden llevar y volar en cada país. En muchos países de la app están prohibidos sin un permiso
// previo y la aduana los requisa (Marruecos, Argelia, Egipto, Túnez); en otros hay que registrarse o pedir permiso antes
// de volar. Sin DOM ni red: tabla con su fuente oficial y la fecha en que se consultó. Donde no hay una norma oficial
// clara para viajeros o las fuentes no dicen lo mismo, la regla lleva doubt y la app lo enseña como «Dato dudoso».
import {planBy} from './radio.js';
import {EU_MEMBERS} from './countries.js';

/** Fuentes oficiales con la fecha en que se consultaron. */
export const DRONE_SRC = {
  easa: {name: 'EASA, Reglamento (UE) 2019/947', url: 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones', date: '2026-12-21'}, // i18n: no
  bazl: {name: 'BAZL / OFAC (Suiza)', url: 'https://www.bazl.admin.ch/bazl/en/home/drohnen/open.html', date: '2026-12-21'}, // i18n: no
  caa: {name: 'UK CAA, The Drone Code', url: 'https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/', date: '2026-12-21'}, // i18n: no
  faa: {name: 'FAA, Recreational Flyers', url: 'https://www.faa.gov/uas/recreational_flyers', date: '2026-12-21'}, // i18n: no
  nps: {name: 'National Park Service', url: 'https://www.nps.gov/articles/uncrewed-aircraft-in-the-national-parks.htm', date: '2026-12-21'}, // i18n: no
  tc: {name: 'Transport Canada, foreign pilots', url: 'https://tc.canada.ca/en/aviation/drone-safety/drone-pilot-licensing/get-permission-special-drone-operations/get-permission-fly-drone-foreign-pilot', date: '2026-12-21'}, // i18n: no
  mx: {name: 'SRE, Embajada de México', url: 'https://embamex.sre.gob.mx/india/en/avisos/115-drones', date: '2026-12-21'}, // i18n: no
  rs: {name: 'CAD Serbia, foreign drone operations', url: 'https://cad.gov.rs/strana/36291/Frequently-Asked-Questions-FAQ-Regarding-Foreign-Drone-Operations-in-the-Republic-of-Serbia?lang=en', date: '2026-12-21'}, // i18n: no
  tr: {name: 'SHGM (Türkiye), importation of UAV', url: 'https://web.shgm.gov.tr/en/s/2227-importation-of-unmanned-aerial-vehicle', date: '2026-12-21'}, // i18n: no
  ma: {name: 'GOV.UK, Morocco', url: 'https://www.gov.uk/foreign-travel-advice/morocco/safety-and-security', date: '2026-12-21'}, // i18n: no
  az: {name: 'MAEC, Azerbaiyán: recomendaciones de viaje', date: '2026-12-21', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Azerbaiyan'}, // i18n: no
  uz: {name: 'MAEC, Uzbekistán: recomendaciones de viaje', date: '2026-12-21', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Uzbekistan'}, // i18n: no
  ir: {name: 'MAEC, Irán: recomendaciones de viaje', date: '2026-12-21', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Iran'}, // i18n: no
  jo: {name: 'MAEC, Jordania: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=jordania'}, // i18n: no
  ae: {name: 'MAEC, Emiratos Árabes Unidos: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Emiratos%20Arabes%20Unidos'}, // i18n: no
  om: {name: 'MAEC, Omán: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=oman'}, // i18n: no
  in: {name: 'MAEC, India: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=India'}, // i18n: no
  pk: {name: 'ProPakistani, prohibición de drones (28-02-2026)', date: '2026-12-22', // i18n: no
    url: 'https://propakistani.pk/2026/02/28/government-imposes-nationwide-ban-on-drones/'}, // i18n: no
  np: {name: 'CAAN (Nepal), drones', url: 'https://caanepal.gov.np/functions/general-aviation/drones', date: '2026-12-22'}, // i18n: no
  th: {name: 'MAEC, Tailandia: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Tailandia'}, // i18n: no
  vn: {name: 'MAEC, Vietnam: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Vietnam'}, // i18n: no
  cn: {name: 'Caixin, China obliga a registrar los drones con nombre real (12-12-2025)', date: '2026-12-22', // i18n: no
    url: 'https://www.caixinglobal.com/2025-12-12/china-mandates-real-name-registration-for-drones-to-curb-illegal-flights-102392419.html'}, // i18n: no
  ru: {name: 'MAEC, Rusia: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Rusia'}, // i18n: no
  lb: {name: 'MAEC, Líbano: recomendaciones de viaje', date: '2026-12-22', // i18n: no
    url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Libano'}, // i18n: no
  dz: {name: 'GOV.UK, Algeria', url: 'https://www.gov.uk/foreign-travel-advice/algeria/safety-and-security', date: '2026-12-21'}, // i18n: no
  eg: {name: 'GOV.UK, Egypt', url: 'https://www.gov.uk/foreign-travel-advice/egypt/safety-and-security', date: '2026-12-21'}, // i18n: no
  tn: {name: 'Idaraty (Tunisie)', url: 'https://idaraty.tn/fr/procedures/permission-de-piloter-un-drone-en-tunisie', date: '2026-12-21'}, // i18n: no
  jp: {name: 'MLIT (Japón), Unmanned Aircraft', url: 'https://www.mlit.go.jp/en/koku/uas.html', date: '2026-12-21'} // i18n: no
};

/** Países de la UE, Noruega e Islandia (EEE): normas comunes de la EASA (Agencia de la Unión Europea para la Seguridad Aérea). */
const EU = [...EU_MEMBERS, 'NO', 'IS'];
/** Prohibidos sin un permiso previo de las autoridades, con requisa en la aduana: rojo (Egipto, con cárcel, va en OWN). */
const BANNED = {MA: 'ma', DZ: 'dz', TN: 'tn', AZ: 'az', UZ: 'uz', IN: 'in', RU: 'ru'};
/** Con norma propia: clave de texto drone.<k>, nivel, fuentes y si es dudosa. */
const OWN = {
  EG: {k: 'banEg', lvl: 2, src: ['eg'], doubt: false}, // con cárcel: texto propio
  IR: {k: 'banIr', lvl: 2, src: ['ir'], doubt: false}, // con cárcel: texto propio
  OM: {k: 'banOm', lvl: 2, src: ['om'], doubt: false}, // sin permiso, cárcel: texto propio
  PK: {k: 'banPk', lvl: 2, src: ['pk'], doubt: false}, // prohibidos en todo el país desde 2026: texto propio
  NP: {k: 'np', lvl: 1, src: ['np'], doubt: false},
  TH: {k: 'th', lvl: 1, src: ['th'], doubt: false},
  VN: {k: 'vn', lvl: 2, src: ['vn'], doubt: false}, // sin permiso previo, no se vuela
  CN: {k: 'cn', lvl: 1, src: ['cn'], doubt: true}, // registro con nombre real desde 2026; para turistas, sin norma clara
  JO: {k: 'jo', lvl: 1, src: ['jo'], doubt: false},
  LB: {k: 'lb', lvl: 1, src: ['lb'], doubt: false}, // permiso previo del Ministerio de Defensa
  AE: {k: 'ae', lvl: 1, src: ['ae'], doubt: false},
  CH: {k: 'ch', lvl: 1, src: ['bazl'], doubt: false},
  GB: {k: 'gb', lvl: 1, src: ['caa'], doubt: false},
  US: {k: 'us', lvl: 1, src: ['faa', 'nps'], doubt: false},
  CA: {k: 'ca', lvl: 1, src: ['tc'], doubt: false},
  RS: {k: 'rs', lvl: 1, src: ['rs'], doubt: false},
  TR: {k: 'tr', lvl: 1, src: ['tr'], doubt: true},
  MX: {k: 'mx', lvl: 1, src: ['mx'], doubt: true},
  JP: {k: 'jp', lvl: 1, src: ['jp'], doubt: false}
};

/**
 * Regla de un país: {k: clave de texto drone.<k>, lvl 0 verde, 1 ámbar, 2 rojo, src: claves de DRONE_SRC,
 * doubt: true si no hay una norma oficial clara para viajeros (se enseña como «Dato dudoso»)}.
 * Sin norma clara (AD, AL, BA, ME, MK, XK, MR, LY, KR…): preguntar antes de llevarlo.
 */
export function droneRule(c) {
  if (EU.includes(c)) return {k: 'eu', lvl: 0, src: ['easa'], doubt: false};
  if (BANNED[c]) return {k: 'ban', lvl: 2, src: [BANNED[c]], doubt: false};
  return OWN[c] || {k: 'ask', lvl: 1, src: [], doubt: true};
}

/** Drones para los países de la ruta, agrupados y lo prohibido primero (ver planBy de js/radio.js). */
export const dronePlan = visited => planBy(droneRule, visited);
