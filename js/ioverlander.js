// Sitios de iOverlander importados por el usuario desde el CSV que descarga él mismo en su web (uso personal, como
// permiten sus condiciones). Se guardan solo en su móvil (S.ioSites), nunca en data/db.json, y salen junto a los de
// OpenStreetMap en Mapa, En ruta y las etapas. Sin DOM: se prueba con node --test.
import {parseCsv} from './importer.js';

/** Categorías de iOverlander → categoría de los sitios útiles (js/sites.js). Las demás van a «otros». */
const IO_CATS = {
  'wild camping': 'pernocta', 'informal campsite': 'pernocta', 'established campground': 'pernocta', 'campground': 'pernocta', // i18n: no (nombres del archivo de iOverlander)
  'water': 'agua', 'sanitation dump station': 'vaciado', 'showers': 'ducha', 'laundromat': 'lavanderia', 'propane': 'gas', // i18n: no (nombres del archivo de iOverlander)
  'financial': 'dinero', 'hotel': 'hotel', 'hostel': 'hotel', 'mechanic and parts': 'taller' // i18n: no (nombres del archivo de iOverlander)
};
/** Servicios que ofrece un sitio según sus columnas (Yes/No/Unknown) → categoría. */
const IO_SVC = {water: 'agua', showers: 'ducha', 'sanitation dump station': 'vaciado'}; // i18n: no (nombres del archivo de iOverlander)
/** Cabeceras del CSV de iOverlander que se usan (en minúsculas). */
const COLS = {name: ['name'], cat: ['category'], desc: ['description'], lat: ['latitude', 'lat'], lon: ['longitude', 'lon', 'lng'],
  date: ['date verified', 'last verified', 'verified'], open: ['open'], bigrig: ['big rig friendly']}; // i18n: no (nombres del archivo de iOverlander)

const norm = s => String(s ?? '').trim().toLowerCase();
const yes = v => /^(yes|true|1)\b/i.test(String(v ?? '').trim());
const no = v => /^(no|false|0)\b/i.test(String(v ?? '').trim());

/**
 * Coordenada en grados decimales («31.6234», «-8,05») o en grados y minutos («N 31° 37.404'», «W 8°3.012'», el formato
 * «hdm» de iOverlander), con o sin segundos. null si no se entiende.
 */
export function parseCoord(v) {
  const s = String(v ?? '').trim().toUpperCase().replace(',', '.');
  if (/^[-+]?\d+(\.\d+)?$/.test(s)) return +s;
  const m = /^([NSEWO])?\s*(-?\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|″|'')\s*)?([NSEWO])?$/.exec(s);
  if (!m) return null;
  const val = Math.abs(+m[2]) + (+m[3] || 0) / 60 + (+m[4] || 0) / 3600, h = m[1] || m[5];
  return +(h === 'S' || h === 'W' || h === 'O' || +m[2] < 0 ? -val : val).toFixed(6);
}

/** Id estable de un sitio importado (su posición): al volver a importar el mismo país no se repite y conserva ★ y ✕. */
export const ioId = (lat, lon) => `IO_${lat.toFixed(5)}_${lon.toFixed(5)}`;
/** ¿Es un sitio de iOverlander? */
export const isIo = s => s.id.startsWith('IO_');

/**
 * Tabla del CSV de iOverlander → sitios con la forma de los de OpenStreetMap (sin campos vacíos).
 * Devuelve {items, skipped, closed}: skipped, filas sin posición; closed, los que iOverlander da por cerrados (Open: No),
 * que no se importan. Si no es un CSV de iOverlander (sin Name, Category, Latitude y Longitude), items es null.
 */
export function parseIo(table) {
  const H = (table[0] || []).map(norm), col = {};
  for (const [k, names] of Object.entries(COLS)) { const i = H.findIndex(h => names.includes(h)); if (i >= 0) col[k] = i; }
  if (col.name == null || col.cat == null || col.lat == null || col.lon == null) return {items: null, skipped: 0, closed: 0};
  const svcCols = Object.entries(IO_SVC).map(([h, c]) => [H.indexOf(h), c]).filter(([i]) => i >= 0);
  const seen = new Set(), items = [];
  let skipped = 0, closed = 0;
  for (const r of table.slice(1)) {
    const get = k => col[k] == null ? '' : String(r[col[k]] ?? '').trim();
    const lat = parseCoord(get('lat')), lon = parseCoord(get('lon'));
    if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) { skipped++; continue; }
    if (no(get('open'))) { closed++; continue; }
    const id = ioId(lat, lon);
    if (seen.has(id)) continue;
    seen.add(id);
    const kind = get('cat'), cat = IO_CATS[norm(kind)] || 'otros', d = /^(\d{4})-(\d{2})/.exec(get('date')) || /(\d{4})$/.exec(get('date'));
    const s = {id, cat, svc: svcCols.filter(([i, c]) => c !== cat && yes(r[i])).map(([, c]) => c), name: get('name'), lat: +lat.toFixed(5), lon: +lon.toFixed(5),
      kind, desc: get('desc').replace(/\s+/g, ' ').slice(0, 400), chk: d ? (d[2] ? `${d[1]}-${d[2]}` : d[1] + '-01') : '', bigrig: no(get('bigrig')) ? 'no' : ''};
    items.push(Object.fromEntries(Object.entries(s).filter(([, v]) => v !== ''))); // svc ([]) se queda: lo usan los filtros
  }
  return {items, skipped, closed};
}

/** Lee el archivo (texto del CSV). */
export const readIo = text => parseIo(parseCsv(text));

/**
 * Junta lo importado con lo que ya había ({files, items} o null): un sitio con el mismo id se sustituye por el nuevo.
 * file: {name, date}. Devuelve el nuevo S.ioSites y cuántos son nuevos.
 */
export function mergeIo(old, file, items) {
  const byId = new Map((old?.items || []).map(s => [s.id, s]));
  const added = items.filter(s => !byId.has(s.id)).length;
  for (const s of items) byId.set(s.id, s);
  const files = (old?.files || []).filter(f => f.name !== file.name).concat({...file, n: items.length});
  return {next: {files, items: [...byId.values()]}, added};
}
