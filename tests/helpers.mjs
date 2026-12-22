// Utilidades comunes de las pruebas sin navegador (node --test): un DOM mínimo, la base real y un estado limpio.
// Las pantallas (js/views) devuelven HTML como texto, así que se pueden pintar y comprobar aquí mismo.
import {readFileSync} from 'node:fs';

/** Elementos falsos por selector (#id): lo que leen los manejadores con $(…). El #toast guarda el último aviso. */
export const els = new Map();
export const toasts = [];
const toastEl = {style: {}, set textContent(t) { toasts.push(t); }, get textContent() { return toasts.at(-1) || ''; }};
const mem = new Map();
globalThis.localStorage ??= {getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }};
globalThis.matchMedia ??= () => ({matches: false, addEventListener() {}, removeEventListener() {}});
globalThis.document ??= {querySelector: s => s === '#toast' ? toastEl : els.get(s) || null, getElementById: id => els.get('#' + id) || null, documentElement: {dataset: {}}};

// el mapa de fronteras sin conexión (js/mapsvg.js) se lee con fetch('data/map.json'), como en el navegador
const realFetch = globalThis.fetch;
globalThis.fetch = (url, ...a) => url === 'data/map.json' ? Promise.resolve({json: async () => JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url)))}) : realFetch(url, ...a);

const M = await import('../js/model.js');
const I = await import('../js/i18n.js');
export const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
/** La base entera lleva todas las regiones: sus textos se cargan todos al cambiar de idioma (js/regions.js). */
const ALL_REGIONS = [...new Set(Object.values(db.countries).map(c => c.region))];

/** Estado nuevo (como el de alguien que acaba de instalar la app) sobre la base real, con un escenario de la primera ruta. */
export function fresh(state = null) {
  M.setState(state === null ? null : structuredClone(state));
  M.setBaseDB(db);
  I.setDbRegions(ALL_REGIONS).catch(() => {}); // en español no carga nada: queda puesto al momento
  if (!M.S.scenarios.length) { M.S.scenarios.push(M.newScenario()); M.S.active = M.S.scenarios[0].id; }
  toasts.length = 0; els.clear();
  return M.S;
}

/** Campo de formulario falso para llamar a un manejador data-ch / data-act. */
export const input = (value, {type = 'number', label = 'Campo', ...dataset} = {}) => ({value: String(value), type, dataset, labels: [{textContent: label}], closest: () => null});

/** Apunte de gasto o ingreso en un diario. */
let n = 0;
export const entry = (o = {}) => ({id: 'e' + ++n, journal: M.S.journalId, kind: 'gasto', date: '2027-01-10', country: 'MA', cat: 'vida', amount: o.eur ?? 10, cur: 'EUR', eur: 10, ...o});

/** Ruta de prueba entre lugares de la base: [[desde, hasta, terreno], …]. */
export function scenario(legs, days = {}) {
  const sc = M.newScenario(null);
  sc.legs = legs.map(([a, b, terrain = 'convencional']) => ({a, b, terrain, km: null, toll: null, ferryEur: null}));
  sc.days = days; sc.name = 'Prueba';
  M.S.scenarios = [sc]; M.S.active = sc.id;
  return sc;
}
