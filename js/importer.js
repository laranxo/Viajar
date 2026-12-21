// Importar gastos antiguos (Excel .xlsx o CSV, por ejemplo exportados de TripCoin) a un diario.
// Sin DOM: se prueba con node --test. Las columnas se adivinan por su cabecera y el usuario puede corregirlas.
import {t, labels} from './i18n.js';

/** Campos de un apunte y palabras de cabecera que los delatan (español, inglés, francés, alemán e italiano). */
export const FIELDS = { // i18n: no (palabras que se buscan en las cabeceras)
  date: ['fecha', 'date', 'día', 'dia', 'jour', 'datum', 'data'], // i18n: no
  amount: ['importe', 'cantidad', 'amount', 'monto', 'valor', 'value', 'montant', 'precio', 'price', 'gasto', 'expense', 'betrag', 'ausgabe', 'importo', 'spesa'], // i18n: no
  cur: ['moneda', 'divisa', 'currency', 'devise', 'curr', 'währung', 'valuta'], // i18n: no
  rate: ['cambio', 'tipo de cambio', 'exchange rate', 'rate', 'taux', 'wechselkurs', 'kurs', 'tasso di cambio', 'tasso'], // i18n: no
  eur: ['eur', 'euros', 'en euros', 'amount in home currency', 'home currency', 'converted'], // i18n: no
  cat: ['categoría', 'categoria', 'category', 'partida', 'tipo de gasto', 'catégorie', 'kategorie', 'posten', 'voce'], // i18n: no
  kind: ['tipo', 'type', 'ingreso/gasto', 'income/expense', 'art', 'entrata/uscita'], // i18n: no
  country: ['país', 'pais', 'country', 'pays', 'land', 'paese'], // i18n: no
  city: ['ciudad', 'lugar', 'city', 'place', 'location', 'ville', 'ort', 'stadt', 'città', 'luogo'], // i18n: no
  notes: ['nota', 'notas', 'note', 'notes', 'descripción', 'descripcion', 'description', 'concepto', 'observaciones', 'comment', 'memo', 'notiz', 'bemerkung', 'beschreibung', 'descrizione'], // i18n: no
  pay: ['pago', 'forma de pago', 'payment', 'payment method', 'método', 'metodo', 'cuenta', 'account', 'wallet', 'zahlung', 'zahlungsart', 'pagamento', 'metodo di pagamento'], // i18n: no
};
/** Campos que se pueden leer de un archivo, con su nombre en locales/ (imp.f.*). */
export const FIELD_NAMES = labels('imp.f', ['date', 'amount', 'cur', 'rate', 'eur', 'cat', 'kind', 'country', 'city', 'notes', 'pay']); // i18n: claves imp.f.*

/** Forma de pago reconocida en el texto (efectivo, tarjeta...). */
const PAY_WORDS = [['efectivo', /efect|cash|liquide|metal|contant|^bar(geld|zahlung)?$/], ['tarjeta', /tarj|card|cart[ae]|karte|visa|master/], ['transferencia', /transf|bank|banco|wire|uberweis|bonific/]];
const payOf = s => !s ? null : PAY_WORDS.find(([, re]) => re.test(norm(s)))?.[0] || 'otro';

const norm = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** CSV con separador ; , o tabulador (el que más aparezca en la cabecera) y comillas dobles. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const head = text.split(/\r?\n/, 1)[0];
  const sep = [';', ',', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

/* ---------- .xlsx: ZIP + XML de la primera hoja ---------- */
async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/** Archivos de un ZIP leyendo su directorio central (store o deflate). */
async function unzip(buf, want) {
  const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), out = {};
  let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error(t('imp.badXlsx'));
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n--;) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true);
    const extra = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (want(name)) {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), data = u.subarray(start, start + size);
      out[name] = new TextDecoder().decode(method === 8 ? await inflate(data) : data);
    }
    p += 46 + nl + extra + cl;
  }
  return out;
}
const xmlText = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&');
const colIndex = ref => [...ref.replace(/\d+/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Filas de la primera hoja de un .xlsx (texto o número tal cual). */
export async function readXlsx(buf) {
  const f = await unzip(buf, n => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const sheet = f['xl/worksheets/sheet1.xml'] || Object.entries(f).find(([n]) => n.includes('worksheets'))?.[1];
  if (!sheet) throw new Error(t('imp.noSheets'));
  const shared = [...(f['xl/sharedStrings.xml'] || '').matchAll(/<si>([^]*?)<\/si>/g)].map(m => xmlText(m[1]));
  const rows = [];
  for (const [, body] of sheet.matchAll(/<row[^>]*>([^]*?)<\/row>/g)) {
    const r = [];
    for (const [, attrs, inner] of body.matchAll(/<c ([^>]*?)(?:\/>|>([^]*?)<\/c>)/g)) {
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1], t = attrs.match(/t="(\w+)"/)?.[1];
      const v = inner?.match(/<v>([^]*?)<\/v>/)?.[1];
      const val = t === 's' ? shared[+v] : t === 'inlineStr' ? xmlText(inner.match(/<is>([^]*?)<\/is>/)?.[1] || '') : t === 'str' || t === 'b' ? xmlText(v || '') : v == null ? '' : +v;
      r[ref ? colIndex(ref) : r.length] = val;
    }
    rows.push(Array.from(r, x => x ?? ''));
  }
  return rows.filter(r => r.some(c => String(c).trim()));
}

/** Lee un archivo (nombre + contenido) como tabla. */
export const readTable = async (name, buf) => /\.xlsx$/i.test(name) ? readXlsx(buf) : parseCsv(new TextDecoder().decode(buf));

/** Columnas del CSV que exporta la propia app (versiones antiguas sin cabecera). */
export const OWN_COLUMNS = ['Fecha', 'País', 'Ciudad', 'Partida', 'Importe', 'Moneda', 'Cambio', 'Observaciones', 'Tipo', 'Pago']; // i18n: no (formato del archivo)
/**
 * Celda de CSV (RFC 4180): entre comillas si lleva «;», comillas o saltos de línea; un texto que empieza por = + - @
 * lleva delante «'» para que Excel no lo abra como fórmula (A-21). Los números van tal cual.
 */
export function csvCell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** Gastos e ingresos en el CSV propio de la app (OWN_COLUMNS, separado por «;»): el mismo que se vuelve a importar. */
export const ownCsv = entries => [OWN_COLUMNS.join(';'), ...entries.map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, e.notes || '', e.kind, e.pay || ''].map(csvCell).join(';'))].join('\n');

/**
 * Prepara una tabla para importar: si la primera fila no parece cabecera (CSV antiguo de la app), usa las columnas propias.
 * Devuelve {header, rows, map}.
 */
export function prepare(table) {
  const map = guessMap(table[0] || []);
  if (map.date != null && map.amount != null) return {header: table[0], rows: table.slice(1), map};
  return {header: OWN_COLUMNS, rows: table, map: guessMap(OWN_COLUMNS)};
}

/** Adivina qué columna es cada campo mirando la cabecera. */
export function guessMap(header) {
  const H = header.map(norm), map = {}, taken = new Set();
  const pick = test => { for (const [k, words] of Object.entries(FIELDS)) {
    if (map[k] != null) continue;
    const i = H.findIndex((h, j) => !taken.has(j) && words.map(norm).some(w => test(h, w)));
    if (i >= 0) { map[k] = i; taken.add(i); }
  } };
  pick((h, w) => h === w);                       // primero cabeceras exactas
  pick((h, w) => w.length > 3 && h.includes(w)); // luego las que contienen la palabra
  return map;
}

/** Fecha ISO desde 2026-03-05, 05/03/2026, 5-3-26 o un número de serie de Excel. */
export function parseDate(v) {
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(v)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5).toISOString().slice(0, 10);
  const s = String(v).trim(); let m;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return realDay(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) {
    let [, d, mo, y] = m;
    if (+mo > 12 && +d <= 12) [d, mo] = [mo, d]; // formato de EE. UU. (mes/día) cuando no cabe duda
    return realDay(`${y.length === 2 ? '20' + y : y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`);
  }
  return null;
}
/** La fecha ISO si existe (ni 31 de abril ni mes 13: B-11), o null. */
const realDay = iso => { const d = new Date(iso + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().startsWith(iso) ? iso : null; };
/**
 * Separador decimal de una columna de importes, por mayoría de los valores que lo dejan claro (1 o 2 cifras tras él):
 * ',' o '.'; null si ninguno lo deja claro. Así «1.200» es mil doscientos en una hoja con «12,50» (B-11).
 */
export function decimalSep(values) {
  let dot = 0, comma = 0;
  for (const v of values) { const m = typeof v === 'string' && v.match(/\d([.,])\d{1,2}(?!\d)/); if (m) m[1] === '.' ? dot++ : comma++; }
  return dot === comma ? null : comma > dot ? ',' : '.';
}
/**
 * Número desde «1.234,56», «1,234.56», «-12,5 €», «(25,00)» (negativo, como en contabilidad). dec: separador decimal
 * de su columna, que solo decide en los dudosos («1.200»).
 */
export function parseAmount(v, dec = null) {
  if (typeof v === 'number') return v;
  const neg = /^\s*\(.*\)\s*$/.test(String(v));
  let s = String(v).replace(/[^\d,.\-]/g, '');
  const seps = s.match(/[.,]/g) || [];
  // con los dos, el último es el decimal; uno repetido son miles; uno solo con 3 cifras detrás («1.200») es dudoso:
  // decide el separador de su columna (dec); si no, es el decimal
  if (new Set(seps).size === 2) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (seps.length > 1 || (dec && dec !== seps[0] && /[.,]\d{3}$/.test(s))) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return s === '' || isNaN(+s) ? null : neg ? -Math.abs(+s) : +s;
}

/**
 * Convierte filas en apuntes. ctx: {countries: {código: {name, cur}}, cats: {clave: nombre}, income: {clave: nombre}, defCur}.
 * Partidas desconocidas se devuelven en newCats (nombre) para crearlas como propias; nada se descarta en silencio: skipped cuenta las filas sin fecha o importe.
 */
export function toEntries(rows, map, ctx) {
  const get = (r, k) => map[k] == null ? '' : r[map[k]] ?? '';
  const byName = (dict, s) => Object.keys(dict).find(k => norm(k) === norm(s) || norm(dict[k]?.name ?? dict[k]) === norm(s));
  // separador decimal de cada columna de cifras; si una no lo deja claro, el de los importes
  const decs = Object.fromEntries(['amount', 'eur', 'rate'].map(k => [k, decimalSep(rows.map(r => get(r, k)))]));
  const num = (r, k) => parseAmount(get(r, k), decs[k] || decs.amount);
  const anyNeg = rows.some(r => num(r, 'amount') < 0);
  const out = [], newCats = new Set(); let skipped = 0;
  for (const r of rows) {
    const date = parseDate(get(r, 'date')), a = num(r, 'amount');
    if (!date || a == null || a === 0) { skipped++; continue; }
    const t = norm(get(r, 'kind'));
    const income = /ingreso|income|revenu|entrada|einnahme|entrata/.test(t) || (!t && anyNeg && a > 0);
    const country = byName(ctx.countries, get(r, 'country')) || '';
    const cur = String(get(r, 'cur')).trim().toUpperCase().slice(0, 3) || ctx.countries[country]?.cur || ctx.defCur;
    const eur = num(r, 'eur'), amount = Math.abs(a), rate = num(r, 'rate');
    const catRaw = String(get(r, 'cat')).trim(), dict = income ? ctx.income : ctx.cats;
    let cat = catRaw ? byName(dict, catRaw) : null;
    if (catRaw && !cat && !income) { cat = catRaw; newCats.add(catRaw); } // ingresos desconocidos van a «Otros ingresos» con el nombre en la nota
    out.push({date, amount, cur, rate: rate || (eur ? amount / Math.abs(eur) : null), cat: cat || '', catName: catRaw, kind: income ? 'ingreso' : 'gasto',
      country, city: String(get(r, 'city')).trim(), notes: String(get(r, 'notes')).trim(), pay: payOf(String(get(r, 'pay')))});
  }
  return {entries: out, newCats: [...newCats], skipped};
}
