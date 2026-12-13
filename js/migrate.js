// Versiones del estado guardado (S.v) y migraciones para pasar de una a la siguiente.
// Regla: si cambia la FORMA de algo ya guardado (renombrar, mover, partir un campo), se sube STATE_VERSION
// y se añade aquí la migración de la versión anterior, con su prueba en tests/migrate.test.js usando un
// estado antiguo real. Un campo NUEVO con valor por defecto no necesita migración: lo pone normalize() en model.js.
// Las migraciones trabajan sobre el objeto tal como se guardó (antes de rellenar valores por defecto).

import {fuelKey} from './vehicles.js';

/** Versión del estado que escribe esta versión de la app. */
export const STATE_VERSION = 4;

const MIGRATIONS = {
  /** 1 → 2: un único vehículo en «vehicle» pasa a la lista «vehicles»; cada apunte con diario y tipo. */
  2(s) {
    if (!s.vehicles?.length && s.vehicle) s.vehicles = [s.vehicle];
    delete s.vehicle;
    if (s.expenses?.length) {
      if (!s.journals?.length) s.journals = [{id: 'j1', name: 'Mi viaje', scenario: null, created: s.expenses[0].date || null}];
      s.expenses.forEach(e => { e.journal ??= s.journals[0].id; e.kind ??= 'gasto'; });
    }
  },
  /**
   * 2 → 3: el combustible deja de ser texto libre («gasóleo», «Diesel»…) y pasa a ser una clave de FUELS;
   * cada vehículo tiene tipo: hasta ahora todos se trataban como el camión 4x4, así que se quedan como camión.
   */
  3(s) {
    s.vehicles?.forEach(v => { v.fuel = fuelKey(v.fuel); v.type ??= 'camion'; });
  },
  /**
   * 3 → 4: el fondo y las capas del mapa elegidos se guardaban con su nombre en español; ahora con un identificador
   * (el nombre se traduce). Lo que no se reconoce se descarta: el mapa vuelve a sus capas por defecto.
   */
  4(s) {
    const st = s.settings;
    if (!st) return;
    const layer = n => OLD_LAYERS[n], base = n => OLD_BASES[n];
    if (st.mapBase != null) st.mapBase = base(st.mapBase) || null;
    for (const k of ['mapLayers', 'mapLayersAll']) if (Array.isArray(st[k])) st[k] = [...new Set(st[k].map(layer).filter(Boolean))];
  }
};

/** Nombres antiguos (hasta la versión 3 del estado) de los fondos y capas del mapa → su identificador. */
const OLD_BASES = {'Callejero (OpenStreetMap)': 'osm', 'Relieve (OpenTopoMap)': 'topo', 'Satélite (Esri World Imagery)': 'sat',
  'Mapa propio (OpenStreetMap, sin conexión)': 'own', 'Sin conexión (solo fronteras)': 'offline'};
const OLD_LAYERS = {'Ruta del escenario': 'route', 'Ruta planificada': 'plan', 'Lugares (ciudades, puertos, fronteras)': 'places',
  'Ferris': 'ferries', 'Estado de fronteras': 'borders', 'Precio del combustible por país': 'fuel', 'Repostajes simulados': 'refuels',
  'Capas importadas (GPX/KML)': 'imported', 'Gasolineras conocidas (Sáhara, Mauritania)': 'stations',
  'Carreteras y poblaciones (zonas guardadas)': 'zones', 'Ruta recorrida (ubicaciones guardadas)': 'real',
  'Viaje real (pernoctas del diario)': 'real', 'Sitios útiles (OpenStreetMap)': 'sites'};

/** Versión de un estado guardado; los anteriores a que existiera el número cuentan como 1. */
export const versionOf = s => Number.isInteger(s?.v) && s.v > 0 ? s.v : 1;

/** Lleva un estado guardado a STATE_VERSION (lo modifica y lo devuelve). Uno de una versión más nueva se deja como está. */
export function migrate(s) {
  if (!s || typeof s !== 'object') return s;
  for (let v = versionOf(s); v < STATE_VERSION; v++) MIGRATIONS[v + 1](s);
  s.v = Math.max(versionOf(s), STATE_VERSION);
  return s;
}

/** Para las pruebas: hay una migración por cada versión desde la 2 hasta STATE_VERSION. */
export const migrationVersions = () => Object.keys(MIGRATIONS).map(Number);
