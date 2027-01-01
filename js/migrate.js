// Versiones del estado guardado (S.v) y migraciones para pasar de una a la siguiente.
// Regla: si cambia la FORMA de algo ya guardado (renombrar, mover, partir un campo), se sube STATE_VERSION
// y se añade aquí la migración de la versión anterior, con su prueba en tests/migrate.test.js usando un
// estado antiguo real. Un campo NUEVO con valor por defecto no necesita migración: lo pone normalize() en model.js.
// Las migraciones trabajan sobre el objeto tal como se guardó (antes de rellenar valores por defecto).

import {fuelKey} from './vehicles.js';
import {uid, today} from './util.js';

/** Versión del estado que escribe esta versión de la app. */
export const STATE_VERSION = 10;

const MIGRATIONS = {
  /** 1 → 2: un único vehículo en «vehicle» pasa a la lista «vehicles»; cada apunte con diario y tipo. */
  2(s) {
    if (!s.vehicles?.length && s.vehicle) s.vehicles = [s.vehicle];
    delete s.vehicle;
    if (s.expenses?.length) {
      if (!s.journals?.length) s.journals = [{id: 'j1', name: '', scenario: null, created: s.expenses[0].date || null}];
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
  },
  /**
   * 4 → 5: una sola ruta, la del escenario. La «ruta planificada» del Mapa (s.plan) pasa a un escenario nuevo, con sus
   * trazados, motor y «evitar», y desaparece su capa. Los tramos de cada escenario quedan seguidos: un hueco entre la
   * llegada de uno y la salida del siguiente se cierra con un tramo que los une.
   */
  5(s) {
    for (const sc of s.scenarios || []) {
      const L = sc.legs || [], out = [];
      L.forEach((l, i) => { if (i && L[i - 1].b !== l.a) out.push({a: L[i - 1].b, b: l.a, terrain: 'convencional', km: null, toll: null, ferryEur: null}); out.push(l); });
      sc.legs = out;
    }
    const P = s.plan;
    if (P?.stops?.length >= 2) {
      s.customPlaces ||= [];
      const ids = P.stops.map(x => {
        let p = s.customPlaces.find(c => Math.abs(c.lat - x.lat) < 0.01 && Math.abs(c.lon - x.lon) < 0.01);
        if (!p) { p = {id: 'U_' + uid(), name: x.name, country: x.country, lat: x.lat, lon: x.lon, type: 'usuario', region: ''}; s.customPlaces.push(p); }
        return p.id;
      });
      s.live ||= {}; s.live.osrm ||= {};
      const legs = ids.slice(1).map((b, i) => {
        const g = P.legs?.[i];
        if (g) s.live.osrm[`${ids[i]}>${b}`] ??= {...g, ...P.avoid && {avoid: P.avoid}, date: today()};
        return {a: ids[i], b, terrain: 'convencional', km: null, toll: null, ferryEur: null};
      });
      (s.scenarios ||= []).push({id: uid(), name: `${P.stops[0].name} → ${P.stops.at(-1).name}`, notes: '', legs, days: {}, engine: P.engine || 'osrm', avoid: P.avoid || ''});
    }
    delete s.plan;
    const st = s.settings;
    if (st) for (const k of ['mapLayers', 'mapLayersAll']) if (Array.isArray(st[k])) st[k] = st[k].filter(n => n !== 'plan');
  },
  /**
   * 5 → 6: «Actualizar al abrir» y «Dibujar mi recorrido real» pasan a venir apagados (Manu, 2026-12-18). Hasta ahora
   * se guardaban encendidos de serie: un true guardado era el valor por defecto, no una elección, y se quita (queda
   * apagado). Un false que eligió alguien se respeta.
   */
  6(s) {
    for (const k of ['autoUpdate', 'autoTrace']) if (s.settings?.[k] === true) delete s.settings[k];
  },
  /**
   * 6 → 7: cada pista o capa de puntos de Mapa con su id, para que al sincronizar se junten una a una (dos móviles
   * que graban o marcan a la vez conservan lo de los dos).
   */
  7(s) {
    // el id sale de lo que tiene (no al azar): la misma pista en dos móviles, o en un envío de una versión anterior,
    // lleva el mismo id y se junta en vez de duplicarse; dos iguales en la misma lista, con _2, _3…
    const seen = {};
    if (Array.isArray(s.layers)) s.layers.forEach(l => { if (!l || typeof l !== 'object' || l.id != null) return;
      const h = 'ly_' + hash(JSON.stringify([l.name, l.lines?.[0]?.[0], l.pts?.[0], l.lines?.length, l.pts?.length])); // i18n: no (id)
      seen[h] = (seen[h] || 0) + 1; l.id = seen[h] > 1 ? `${h}_${seen[h]}` : h; });
  },
  /**
   * 7 → 8: el reparto de noches (camping, libre, hotel) deja de ser del vehículo y pasa a Presupuesto › Parámetros
   * (S.settings.nights), porque depende de cómo se viaja (Manu, 2026-12-21). Se queda el del vehículo activo; si no
   * tenía, el de serie (todo camping, como calculaba antes).
   */
  8(s) {
    const V = Array.isArray(s.vehicles) ? s.vehicles : [], act = V.find(v => v?.id === s.vehicleId) || V[0];
    if (act?.nights && typeof act.nights === 'object') (s.settings ||= {}).nights ??= {...act.nights};
    V.forEach(v => { if (v && typeof v === 'object') delete v.nights; });
  },
  /**
   * 8 → 9: de serie, el combustible se calcula con las gasolineras más baratas cerca de la ruta (Manu, 2026-12-26). El 0
   * (media del país) que guardó la 2.357.0 era el valor de serie, no una elección, y el 15 ya no existe: se quitan.
   */
  9(s) { if (s.settings && s.settings.fuelNear !== 5) delete s.settings.fuelNear; },
  /**
   * 9 → 10: cada ruta pasa a llevar su diario, presupuesto, noches y vehículo (model.js, useRoute). No se mueve ningún
   * apunte: el diario sin ruta, o unido a una que ya borraste, espera a que digas de cuál es (looseJournal). Si el que está en
   * uso ya era de la ruta en uso, el presupuesto y las noches, que eran para todas, pasan a ella; si era de otra («Comparar
   * con»), también se pregunta, para que no desaparezca de la vista al abrir. Subir de versión guarda antes una
   * copia entera (state:v9).
   */
  10(s) {
    const js = Array.isArray(s.journals) ? s.journals.filter(Boolean) : [], of = new Map();
    for (const J of js) {
      const sc = J.scenario && Array.isArray(s.scenarios) ? s.scenarios.find(x => x?.id === J.scenario) : null;
      J.scenario = sc ? sc.trip || sc.id : null;
      if (sc) of.set(J.id, sc);
    }
    const sc = of.get(s.journalId), st = s.settings;
    const log = [s.expenses, s.days].some(l => Array.isArray(l) && l.some(x => x?.journal === s.journalId));
    if (sc && sc.id !== s.active) { if (log) js.find(J => J.id === s.journalId).scenario = null; return; }
    if (!sc || !st) return;
    if (st.budget != null) { sc.budget ??= st.budget; st.budget = null; }
    if (st.nights) sc.nights ??= {...st.nights};
  }
};
/** Resumen corto de un texto (FNV-1a de 32 bits, en base 36). */
/** Huella corta (FNV-1a en base 36) de un texto: ids que salen iguales en dos móviles con los mismos datos. */
export const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
/** Id nuevo de una pista o capa de puntos de Mapa. */
export const layerId = () => 'ly_' + uid(); // i18n: no (prefijo de id)

/** Nombres antiguos (hasta la versión 3 del estado) de los fondos y capas del mapa → su identificador. */
const OLD_BASES = {'Callejero (OpenStreetMap)': 'osm', 'Relieve (OpenTopoMap)': 'topo', 'Satélite (Esri World Imagery)': 'sat', // i18n: no (nombres que guardaban versiones antiguas: solo para reconocerlos)
  'Mapa propio (OpenStreetMap, sin conexión)': 'own', 'Sin conexión (solo fronteras)': 'offline'}; // i18n: no
const OLD_LAYERS = {'Ruta del escenario': 'route', 'Ruta planificada': 'plan', 'Lugares (ciudades, puertos, fronteras)': 'places', // i18n: no
  'Ferris': 'ferries', 'Estado de fronteras': 'borders', 'Precio del combustible por país': 'fuel', 'Repostajes simulados': 'refuels', // i18n: no
  'Capas importadas (GPX/KML)': 'imported', 'Gasolineras conocidas (Sáhara, Mauritania)': 'stations', // i18n: no
  'Carreteras y poblaciones (zonas guardadas)': 'zones', 'Ruta recorrida (ubicaciones guardadas)': 'real', // i18n: no
  'Viaje real (pernoctas del diario)': 'real', 'Sitios útiles (OpenStreetMap)': 'sites'}; // i18n: no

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
