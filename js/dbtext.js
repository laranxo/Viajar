// Textos de la base de datos (data/db.json) en otros idiomas. La base se escribe en español; cada idioma tiene su
// diccionario data/db.<idioma>.json {texto en español: traducción}, que carga js/i18n.js con los textos de la app.
// Se traduce la copia en uso de la base (model.applyUserEdits), nunca la original: los identificadores, las cifras,
// las unidades (calc.js lee «/30 días») y las URL no se tocan. Un texto que cambia en español y aún no tiene
// traducción sale en español: mejor el dato al día que una traducción vieja. tests/dbtext.test.js exige que todos
// los textos tengan su traducción en cada idioma, y tools/db_textos.mjs lista los que faltan.

/** Campos con texto para leer, por colección de la base («a.b» = campo b dentro de a). Lo demás no se traduce. */
export const DB_FIELDS = {
  meta: ['region', 'notes'],
  data: ['label', 'value', 'notes'],
  sources: ['name'],
  safety: ['summary', 'source_name', 'avoid.text'],
  fuel_points: ['name', 'notes', 'source_name'],
  climate: ['name', 'period', 'source_name', 'power.source_name'],
  seasons: ['name', 'text', 'source_name'],
  places: ['name'],
  borders: ['name', 'notes', 'source_name'],
  ferries: ['frequency', 'season', 'price_basis', 'notes', 'source_name', 'car_source', 'high_source', 'high_basis', 'freight.note'],
  tolls: ['notes'],
  routes: ['name'],
  workshops: ['name', 'city', 'notes', 'warning'],
  brands: ['notes']
};

/** Campos que se traducen solo al enseñarlos (i18n.dbText), porque el código los usa en español: las unidades (calc.js
 *  lee «/30 días») y las etiquetas del foro (van en las direcciones). «a.*» = todos los valores del objeto a. */
export const DB_SHOWN = {data: ['unit'], forum: ['tags.*']};

/** Registros de una colección: lista, objeto por código ({MA: {…}}) o un solo objeto (meta). */
const items = (db, col) => { const c = db?.[col]; return !c ? [] : Array.isArray(c) ? c : ['meta', 'forum'].includes(col) ? [c] : Object.values(c); };

/** Llama a fn(objeto, campo) en cada campo de texto de la base con esos campos ({colección: [campos]}). */
function eachField(db, fn, spec = DB_FIELDS) {
  for (const [col, fields] of Object.entries(spec)) {
    for (const it of items(db, col)) {
      for (const f of fields) {
        const path = f.split('.'), key = path.pop(), obj = path.reduce((o, k) => o?.[k], it);
        if (!obj || typeof obj !== 'object') continue;
        for (const k of key === '*' ? Object.keys(obj) : [key]) if (obj[k] != null) fn(obj, k);
      }
    }
  }
}
/** Texto con letras (no un número, una fecha ni un símbolo suelto): los que hay que traducir. */
const wordy = s => typeof s === 'string' && /\p{L}{2}/u.test(s);

/** Todos los textos traducibles de la base, sin repetir (para las pruebas y tools/db_textos.mjs). */
export function dbTexts(db) {
  const out = new Set(), add = (o, k) => (Array.isArray(o[k]) ? o[k] : [o[k]]).filter(wordy).forEach(s => out.add(s));
  eachField(db, add);
  eachField(db, add, DB_SHOWN);
  return [...out];
}

/** Traduce en su sitio una copia de la base con el diccionario {español: traducción}. Lo que no esté, igual. */
export function translateDb(db, dict) {
  if (!dict || !Object.keys(dict).length) return db;
  const tr = s => (typeof s === 'string' && Object.hasOwn(dict, s) && dict[s]) || s;
  eachField(db, (o, k) => { o[k] = Array.isArray(o[k]) ? o[k].map(tr) : tr(o[k]); });
  return db;
}
