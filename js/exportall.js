// «Llevarme todo» (oportunidad 7 de la entrega 1): un ZIP con todo lo tuyo en formatos abiertos, de una vez. Dentro: la
// copia de seguridad (JSON, sin fotos; también la de cada uno de los demás perfiles), cada ruta en GPX (OsmAnd, Garmin) y KML (Organic Maps), cada diario con sus
// gastos (el CSV que la app vuelve a importar), sus días (CSV) y su recorrido (GPX), y tus pistas grabadas o importadas
// (GPX). Todo sale de lo guardado: funciona sin conexión. Sin DOM: se prueba con node --test.
import {S, jName} from './model.js';
import {t} from './i18n.js';
import {slug, today} from './util.js';
import {cname} from './countries.js';
import {zip} from './xlsx.js';
import {layerGpx} from './gpx.js';
import {backupJson, backupName} from './backup.js';
import {tripFile} from './tripexport.js';
import {entriesOf, daysOf, daysWithKm, SLEEP} from './journal.js';
import {ownCsv, csvCell} from './importer.js';
import {journalGpx} from './track.js';
import {otherStates} from './profiles.js';

const enc = new TextEncoder();
/** Nombre del ZIP. */
export const allName = () => `xeito-overland-todo-${today()}.zip`; // i18n: no (nombre de archivo)
/** Días de un diario en CSV (las mismas columnas que la hoja «Días» del Excel del Diario). */
export const daysCsv = days => [[t('hoy.date'), t('hoy.odo'), t('j.th.kmDay'), t('hoy.country'), t('j.x.night'), t('hoy.site'), t('j.x.lat'), t('j.x.lon'), t('j.th.note')],
  ...daysWithKm(days).map(d => [d.date, d.odo, d.km, cname(d.country), SLEEP[d.place?.kind] || '', d.place?.name || '', d.place?.lat, d.place?.lon, d.notes || ''])]
  .map(r => r.map(csvCell).join(';')).join('\n');

/**
 * Archivos del ZIP: [[ruta, texto]], sin repetir nombres (dos rutas o pistas con el mismo nombre llevan _2, _3…).
 * others: los demás perfiles del móvil ([{name, state}]); van como copia, cada uno con su nombre, en la misma carpeta.
 */
export async function allFiles(st = S, others = []) {
  const out = [], used = new Set();
  const add = (dir, base, ext, text) => {
    if (!text) return;
    const b = slug(base).slice(0, 60) || dir;
    let name = `${dir}/${b}.${ext}`;
    for (let i = 2; used.has(name); i++) name = `${dir}/${b}_${i}.${ext}`;
    used.add(name); out.push([name, text]);
  };
  out.push([t('all.readmeFile'), t('all.readme', {date: today()})]);
  out.push([`${t('all.dir.backup')}/${backupName(false)}`, backupJson()]);
  for (const o of others) add(t('all.dir.backup'), `${t('all.profile')}_${o.name}`, 'json', backupJson(undefined, o.state));
  for (const sc of st.scenarios) for (const kind of ['gpx', 'kml']) add(t('all.dir.routes'), sc.name, kind, (await tripFile(sc, kind)).text);
  for (const J of st.journals) {
    const E = entriesOf(J.id), D = daysOf(J.id), name = jName(J);
    if (E.length) add(t('all.dir.journals'), `${name}_${t('all.expenses')}`, 'csv', ownCsv(E));
    if (D.length) add(t('all.dir.journals'), `${name}_${t('all.days')}`, 'csv', daysCsv(D));
    add(t('all.dir.journals'), name, 'gpx', journalGpx(name, E, D, st.settings, st.live.track));
  }
  for (const ly of st.layers || []) if (ly.lines.length || ly.pts.length)
    add(t('all.dir.tracks'), ly.name, 'gpx', layerGpx(ly));
  return out;
}

/** El ZIP con todo (Uint8Array), con los demás perfiles de este móvil. */
export const allZip = async () => zip((await allFiles(S, await otherStates())).map(([n, text]) => [n, enc.encode(text)]));
