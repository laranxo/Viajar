// La base por regiones (pedido por Manu el 2026-12-21: que la app descargue solo los datos de las regiones que uses).
// tools/split_db.mjs parte data/db.json en data/db/core.json (lo común) y un archivo por región con los datos de sus
// países (el clima y los talleres, poco pesados, van en el núcleo: la estación o el taller más cercano no depende de
// qué regiones haya); model.loadDB junta el núcleo con las regiones que hacen falta. Sin dependencias de la
// app: lo usan también las herramientas y las pruebas.

/** Colecciones que se parten por país (cada registro lleva «country»): lo que más pesa de la base. */
export const REGION_COLS = ['data'];
/** Región que siempre se baja: la de casa (España, Portugal, Francia y Andorra). */
export const HOME_REGION = 'europa';
/** Carpeta de los archivos partidos. */
export const DB_DIR = 'data/db/';

/** Orden de las regiones en las listas (Países, Ajustes); «usuario» = países que añadiste tú. */
export const REGION_ORDER = ['europa', 'norte_africa', 'ue', 'resto_europa', 'este', 'balcanes', 'turquia', 'ruta_seda', 'oriente_medio', 'subcontinente', 'sudeste_asiatico', 'asia', 'america', 'usuario'];

/** Región de un país según la base (vacío si no tiene, p. ej. un país tuyo). */
export const regionOf = (db, c) => db?.countries?.[c]?.region || '';

/** Parte la base: {core: lo común, parts: {región: {region, data, climate, workshops}}}. Lo que no es de ninguna región, al núcleo. */
export function splitDb(db) {
  const core = {...db}, parts = {};
  for (const col of REGION_COLS) {
    core[col] = [];
    for (const x of db[col] || []) {
      const r = regionOf(db, x.country);
      if (!r) { core[col].push(x); continue; }
      (parts[r] ||= {region: r, ...Object.fromEntries(REGION_COLS.map(c => [c, []]))})[col].push(x);
    }
  }
  core.meta = {...db.meta, regions: Object.keys(parts).sort()};
  return {core, parts};
}

/** Junta el núcleo con las partes descargadas: la base que usa la app, con meta.loaded = regiones que lleva. */
export function mergeDb(core, parts) {
  const db = {...core, meta: {...core.meta, loaded: parts.map(p => p.region).sort()}};
  for (const col of REGION_COLS) db[col] = (core[col] || []).concat(...parts.map(p => p[col] || []));
  return db;
}

/** Saca de una base ya junta la parte de una región (para no perderla si no se puede volver a bajar). */
export function partOf(db, region) {
  if (!db || (db.meta?.loaded && !db.meta.loaded.includes(region))) return null; // sin «loaded»: una base entera de antes
  return {region, ...Object.fromEntries(REGION_COLS.map(c => [c, (db[c] || []).filter(x => regionOf(db, x.country) === region)]))};
}

/** ¿Faltan en la base en uso los datos de esa región? (una base entera de antes, sin «loaded», lo tiene todo) */
export const regionMissing = (db, r) => !!r && !!db?.meta?.loaded && !db.meta.loaded.includes(r);

/**
 * Regiones que hacen falta: la de casa, las que elegiste en Ajustes y las de los países de las rutas de todos tus
 * escenarios (countriesOf(sc) da sus países). Solo las que existen en la base.
 */
export function neededRegions(db, S, countriesOf) {
  const all = new Set(db?.meta?.regions || []), mine = S?.settings?.regions, out = new Set([HOME_REGION, ...(Array.isArray(mine) ? mine : [])]);
  for (const sc of S?.scenarios || []) for (const c of countriesOf(sc)) { const r = regionOf(db, c); if (r) out.add(r); }
  return [...out].filter(r => all.has(r)).sort();
}
