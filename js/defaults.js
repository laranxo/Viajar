// Valores de serie del estado: partidas y terrenos, el vehículo de ejemplo (el Xeito), los ajustes y el estado vacío.
// Sin estado ni base: model.js los usa para completar lo guardado (normalize) y las pantallas para crear vehículos.
import {labels} from './i18n.js';
import {today} from './util.js';
import {defaultMaint, genericMaint} from './maint.js';
import {typePreset, estKeys} from './vehicles.js';
import {STATE_VERSION} from './migrate.js';

// Nombres en locales/ («terrain.*», «cat.*»); las claves de los objetos son los identificadores que se guardan.
export const TERRAINS = labels('terrain', ['autopista', 'convencional', 'montana', 'pista', 'arena', 'barro', 'ferry']); // i18n: claves terrain.*
export const CATS = labels('cat', ['combustible', 'peajes', 'ferris', 'visados', 'aduanas', 'seguros', 'vida', 'mantenimiento', 'generales', 'imprevistos']); // i18n: claves cat.*
export const RECURRENT = ['combustible', 'peajes', 'vida', 'mantenimiento', 'generales'];

/** Vehículo nuevo de un tipo (js/vehicles.js) con sus valores típicos (marcados como estimados, est), sin marca ni datos del de ejemplo, y su plan de mantenimiento genérico. */
export const typedVehicle = (k, name) => ({...defaultVehicle(), make: '', year: null, engine: '', power: null, tyres: '', weight: null, scale: null,
  maint: genericMaint(k), ...typePreset(k), est: estKeys(k), name});
/** Vehículo de ejemplo (el Xeito): valores con los que empieza quien aún no ha creado el suyo. */
export const defaultVehicle = () => ({ // i18n: no (vehículo de ejemplo: datos del usuario, que los cambia)
  id: 'v1', type: 'camion', awd: null, name: 'Iveco Xeito', make: 'Iveco Eurocargo 95E21W 4x4', year: 1999, engine: 'Diésel mecánico 5,88 l (8060.45)', power: 207, // i18n: no
  length: 7.5, width: 2.5, height: 3.5, weight: 9000, scale: null, mma: 10000, axles: 2, fuel: 'gasoleo',
  cons: 22, tanks: [300, 100, 100], reserve: 50, speed: 60, occupants: 2, tyres: '365/80R20 / 13R20', // i18n: no
  water: null, waterPP: null, foodDays: null, tollClass: null, rental: false, trailer: null, ford: null,
  // multiplicadores del consumo de referencia: supuestos iniciales para ajustar con consumos reales
  factors: {autopista: 1.0, convencional: 1.0, montana: 1.15, pista: 1.25, arena: 1.6, barro: 1.5},
  load: 1.0,
  maint: defaultMaint()
});
/** Ajustes de serie: lo que falte en un estado guardado se completa con esto (normalize). */
export const defaultSettings = () => ({
  nationality: 'ES', homeCur: 'EUR', start: today(), fxMode: 'oficial', initialFuel: 500, budget: null,
  fuelMode: 'barato', fuelNear: 10, fuelMinStop: 10, fuelMin: null, fuelMargin: 0, fuelSkip: [], // cómo repostar (js/fuelplan.js); fuelMin null = según el depósito
  defFood: 12, defCamp: 10, defHotel: 50, defOther: 5, defFuelEur: 1.4, maintKm: 0, healthDay: 0, bankPct: 0, contingency: 0,
  dzEscort: true, usAlerts: true, autoUpdate: false, autoTrace: false, customCats: {}, customInc: {}, catNames: {}, hiddenCats: [], charts: null, greenCard: [], offlineZones: [], regions: [], orsKey: '', mapsUrl: '', reliefUrl: '', mapBase: null, mapLayers: null, mapFull: false, driveMap: true, phase: null,
  siteCats: ['pernocta', 'agua', 'vaciado'], siteKm: 10, nights: {camping: 100, libre: 0, hotel: 0}, hiddenTabs: [], hiddenBlocks: [], drive: null, voice: false,
  hyp: {opt: {fuel: 0.95, life: 0.9, km: 1.0, extra: 0}, pro: {fuel: 1, life: 1, km: 1, extra: 0}, des: {fuel: 1.15, life: 1.15, km: 1.1, extra: 1500}}
});
/** Estado vacío de la versión actual, con los ajustes de serie (model.js lo completa con normalize). */
export const emptyState = () => ({
  v: STATE_VERSION, vehicles: [], vehicleId: null, settings: defaultSettings(), scenarios: [], active: null, expenses: [],
  overrides: {}, edit: {ferries: {}, borders: {}, places: {}, safety: {}, workshops: {}}, safetySeen: {}, secSeen: {}, customData: [], customCountries: {}, customFerries: [], customBorders: [], customPlaces: [], customWorkshops: [],
  layers: [], checks: {}, trip: {}, ret: {}, siteMarks: {}, siteFavs: {}, ioSites: null, journals: [], journalId: null, days: [], docs: null, packing: null, live: {fx: {}, fxHistory: [], osrm: {}, track: {}, lastUpdate: null}, dbHistory: [],
  groupAlerts: []
});
