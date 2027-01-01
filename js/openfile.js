// «Abrir un archivo» (Guardar y compartir): mira qué es un archivo por lo que lleva dentro, no por su nombre, y qué trae, sin
// cambiar nada. Lo abre luego el mismo manejador que usa el botón de su pantalla (js/views/guardar.js).
import {parseCsv, readTable, prepare, guessMap, parseDate} from './importer.js';
import {parseIo} from './ioverlander.js';
import {parseGeo, parseTrack} from './gpx.js';
import {backupProblem} from './restore.js';
import {syncProblem, TYPE as SYNC_TYPE} from './sync.js';
import {PACK_TYPE, readTrip} from './trippack.js';
import {RB_FORMAT, readRbFile} from './rbedit.js';
import {backupCounts} from './backup.js';

/** Tamaño máximo de los archivos que no son copias (bytes): un GPX, un CSV o un viaje más grandes colgarían el móvil
 *  (una traza de varios meses grabando cada segundo ronda los 50 MB). También el de la traza del Diario. */
export const OPEN_MAX = 60e6;
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const count = x => Array.isArray(x) ? x.length : 0;

/** Un JSON de la app: copia, sincronización, diario, viaje o roadbook; why: por qué no se puede abrir. */
function inspectJson(text, st, prep) {
  let o; try { o = JSON.parse(text); } catch { return {kind: 'roto'}; }
  if (!isObj(o)) return {kind: 'otro'};
  if (o.type === SYNC_TYPE) return {kind: 'sync', why: syncProblem(o, st), name: String(o.name || '')};
  if (o.type === 'xeito-diario') return o.journal?.id ? {kind: 'diario', name: String(o.journal.name || ''), entries: count(o.entries), days: count(o.days)} : {kind: 'roto'}; // i18n: no (formato)
  if (o.type === PACK_TYPE) { const p = readTrip(text, prep); return p ? {kind: 'viaje', name: p.name, stops: p.stops.length, layers: p.layers.length} : {kind: 'roto'}; }
  if (o.format === RB_FORMAT) { const r = readRbFile(text, prep); return r ? {kind: 'roadbook', name: r.name, rows: r.rb.rows.length} : {kind: 'roto'}; }
  if (Array.isArray(o.scenarios)) return {kind: 'copia', why: backupProblem(o), date: o.live?.backup?.date || '', ...backupCounts(o), photos: isObj(o.photos) ? Object.keys(o.photos).length : 0};
  return {kind: 'otro'};
}

/** Un GPX o KML: pistas y puntos; track: lleva una traza que puede ser tu recorrido real (solo GPX). */
function inspectGeo(text) {
  const {pts, lines} = parseGeo(text);
  return pts.length || lines.length ? {kind: 'gpx', pts: pts.length, lines: lines.length, track: /<gpx[\s>]/i.test(text.slice(0, 4096)) && parseTrack(text).length > 1} : {kind: 'roto'};
}

/** Un CSV: sitios de iOverlander si trae sus columnas; gastos si se reconocen la fecha y el importe (o es el de la app, sin cabecera). */
function inspectTable(table) {
  const io = parseIo(table);
  if (io.items) return io.items.length ? {kind: 'sitios', n: io.items.length} : {kind: 'roto'};
  const m = guessMap(table[0] || []), first = table[0]?.[0] ?? '', serial = typeof first === 'number';
  const own = table[0]?.length >= 5 && (serial ? first > 3e4 && first < 8e4 : /\D/.test(first) && !!parseDate(first)); // sin cabecera: la fecha, delante (en Excel, un número de serie)
  return (m.date != null && m.amount != null) || own ? {kind: 'gastos', n: prepare(table).rows.length} : {kind: 'otro'};
}

/**
 * Qué es un archivo y qué trae: {kind, …}. kind: copia, sync, diario, viaje, roadbook, gpx, gastos, sitios, o lo que no se
 * abre: zip («Llevarme todo»), foto, grande, roto (del formato bueno, pero vacío o estropeado) y otro. st: el estado de
 * ahora; prep: follow.prepare (coloca las viñetas de un roadbook).
 */
export async function inspect(f, st, prep) {
  const b = new Uint8Array(await f.slice(0, 4096).arrayBuffer()), is = (...x) => x.every((v, i) => b[i] === v), at = (i, n) => String.fromCharCode(...b.slice(i, i + n));
  if (is(0x50, 0x4b)) {
    if (!/\.xlsx$/i.test(f.name)) return {kind: 'zip'};
    if (f.size > OPEN_MAX) return {kind: 'grande'};
    try { const t = inspectTable(await readTable(f.name, await f.arrayBuffer())); return t.kind === 'sitios' ? {kind: 'otro'} : t; } catch { return {kind: 'roto'}; }
  }
  if (is(0xff, 0xd8) || is(0x89, 0x50, 0x4e, 0x47) || is(0x25, 0x50, 0x44, 0x46)) return {kind: 'foto'}; // JPEG, PNG y PDF
  if (at(0, 4) === 'RIFF' && at(8, 4) === 'WEBP' || at(4, 4) === 'ftyp' && /^(hei|hev|mif|msf|avi)/.test(at(8, 4))) return {kind: 'foto'}; // WebP, HEIC (iPhone) y AVIF
  if (b.includes(0)) return {kind: 'otro'}; // vídeo, música…: no es texto, y leerlo entero colgaría el móvil
  const head = (await f.slice(0, 4096).text()).replace(/^\ufeff/, '').trimStart();
  if (!/^[{[]/.test(head) && f.size > OPEN_MAX) return {kind: 'grande'}; // una copia con fotos sí puede pesar
  const text = (await f.text()).replace(/^\ufeff/, '');
  if (/^[{[]/.test(head)) return inspectJson(text, st, prep);
  if (head[0] === '<') return /<(gpx|kml)[\s>]/i.test(head) ? inspectGeo(text) : {kind: 'otro'};
  return text.trim() ? inspectTable(parseCsv(text)) : {kind: 'roto'};
}
