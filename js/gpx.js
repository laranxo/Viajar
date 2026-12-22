// Exportar e importar GPX/KML (intercambio con OsmAnd y otras apps de mapas).
import {esc, APP_NAME} from './util.js';
import {simplify} from './follow.js';
import {lineTimes} from './outings.js';

/** Colores de las pistas (importadas y grabadas): distintos de los de la ruta (COLORS de Mapa). */
export const TRACK_COLORS = ['#7b4fc4', '#0891b2', '#be185d', '#4d7c0f', '#a16207', '#1d4ed8'];
/** Hora ISO de un punto de pista grabado ([lon, lat, segundos]); '' si no la tiene. */
const when = s => Number.isFinite(s) ? new Date(s * 1000).toISOString().replace('.000Z', 'Z') : '';

/**
 * GPX 1.1 con puntos (wpt; type: su grupo en OsmAnd), la ruta planificada (rte: route, las paradas en orden, para las
 * apps que recalculan el camino, como OsmAnd, Garmin o Kurviger) y una pista con varios segmentos.
 * lines: [[[lon,lat(,s)],...],...]; route: [{lat, lon, name}] o nada.
 */
export function toGpx(name, lines, points, route = null) {
  const wpt = points.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${esc(p.name)}</name>${p.desc ? `<desc>${esc(p.desc)}</desc>` : ''}${p.type ? `<type>${esc(p.type)}</type>` : ''}</wpt>`).join('\n');
  const pt = ([lon, lat, s]) => when(s) ? `<trkpt lat="${lat}" lon="${lon}"><time>${when(s)}</time></trkpt>` : `<trkpt lat="${lat}" lon="${lon}"/>`;
  const segs = lines.map(l => '<trkseg>' + l.map(pt).join('') + '</trkseg>').join('');
  return ['<?xml version="1.0" encoding="UTF-8"?>', `<gpx version="1.1" creator="${esc(APP_NAME)}" xmlns="http://www.topografix.com/GPX/1/1">`, // i18n: no (formato GPX)
    `<metadata><name>${esc(name)}</name></metadata>`, wpt, rteXml(name, route), `<trk><name>${esc(name)}</name>${segs}</trk>`, '</gpx>'].join('\n');
}
/** La ruta (rte) de un GPX: sus puntos en orden, con nombre si lo tienen; '' sin ruta. */
const rteXml = (name, route) => route?.length > 1 ? `<rte><name>${esc(name)}</name>${route.map(p => // i18n: no (formato GPX)
  `<rtept lat="${p.lat}" lon="${p.lon}">${p.name ? `<name>${esc(p.name)}</name>` : ''}</rtept>`).join('')}</rte>` : '';
/** Tope de puntos de la ruta (rte) de un GPX importado: las paradas o puntos de paso que se planificaron. */
const MAX_RTE_PTS = 500;
/** Largo máximo del nombre de un punto importado. */
const NAME_MAX = 120;
/** ¿Coordenadas válidas (y no el 0,0 de un punto sin posición)? */
const okPt = p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !(p.lat === 0 && p.lon === 0);
/** Ruta (rte) limpia: puntos {lat, lon, name?} con coordenadas válidas y nombre corto, hasta MAX_RTE_PTS; [] si no queda una ruta (dos puntos o más). */
export function cleanRte(list) {
  const r = (Array.isArray(list) ? list : []).filter(p => p && okPt(p)).slice(0, MAX_RTE_PTS)
    .map(p => { const name = typeof p.name === 'string' ? p.name.trim().slice(0, NAME_MAX) : ''; return name ? {lat: p.lat, lon: p.lon, name} : {lat: p.lat, lon: p.lon}; });
  return r.length > 1 ? r : [];
}
/**
 * De la ruta de un GPX importado, los puntos que se hacen paradas: los que tienen nombre, con el primero y el último;
 * si ninguno lo tiene (puntos de forma de Kurviger o Calimoto), todos.
 */
export function rteStops(rte) {
  const named = (rte || []).filter((p, i) => p.name || i === 0 || i === rte.length - 1);
  return named.length > 2 ? named : rte || [];
}

/** GPX de una pista de Mapas y pistas (grabada o importada): sus líneas y sus puntos, con el nombre de la pista si no tienen. */
export const layerGpx = ly => toGpx(ly.name, ly.lines, ly.pts.map(p => ({lat: p.lat, lon: p.lon, name: p.name || ly.name})), ly.rte);
/**
 * KML 2.2 para Organic Maps (y Google Earth): la ruta como líneas y los puntos en carpetas por tipo, cada uno con el
 * color de Organic Maps que traiga (p.color: estilo placemark-<color>, que la app reconoce por su nombre).
 */
export function toKml(name, lines, points) {
  const colors = [...new Set(points.map(p => p.color).filter(Boolean))], types = [...new Set(points.map(p => p.type || ''))];
  const pm = p => `<Placemark><name>${esc(p.name)}</name>${p.desc ? `<description>${esc(p.desc)}</description>` : ''}${p.color ? `<styleUrl>#placemark-${p.color}</styleUrl>` : ''}<Point><coordinates>${p.lon},${p.lat}</coordinates></Point></Placemark>`; // i18n: no (formato KML)
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>', `<name>${esc(name)}</name>`, // i18n: no (formato KML)
    ...colors.map(c => `<Style id="placemark-${c}"><IconStyle><Icon><href>https://omaps.app/placemarks/placemark-${c}.png</href></Icon></IconStyle></Style>`), // i18n: no
    `<Style id="route"><LineStyle><color>ff2e8bff</color><width>5</width></LineStyle></Style>`, // i18n: no
    ...lines.map(l => `<Placemark><name>${esc(name)}</name><styleUrl>#route</styleUrl><LineString><coordinates>${l.map(([lon, lat]) => `${lon},${lat}`).join(' ')}</coordinates></LineString></Placemark>`), // i18n: no
    ...types.map(ty => `<Folder><name>${esc(ty)}</name>${points.filter(p => (p.type || '') === ty).map(pm).join('')}</Folder>`), // i18n: no
    '</Document></kml>'].join('\n');
}

/** Puntos de la traza grabada de un GPX (trkpt, o rtept si no hay) en orden: [{lat, lon, time}] (time ISO o ''). */
export function parseTrack(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  let els = doc.querySelectorAll('trkpt'); // i18n: no (etiqueta GPX)
  if (!els.length) els = doc.querySelectorAll('rtept'); // i18n: no
  return [...els].map(p => ({lat: +p.getAttribute('lat'), lon: +p.getAttribute('lon'), time: p.querySelector('time')?.textContent.trim() || ''}))
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && !(p.lat === 0 && p.lon === 0));
}

/** Tope de puntos de una pista importada, entre todas sus líneas (se guarda con tus datos y viaja al sincronizar). */
export const MAX_TRACK_PTS = 20000;
/** Si las líneas pasan del tope, cada una se aclara en la misma proporción (siempre con su principio y su final). */
export function budget(lines, max = MAX_TRACK_PTS) {
  const n = lines.reduce((s, l) => s + l.length, 0);
  if (n <= max) return lines;
  const step = Math.ceil(n / max);
  return lines.map(l => l.filter((_, i) => i % step === 0 || i === l.length - 1)).filter(l => l.length > 1);
}

/**
 * Lee puntos y líneas de un GPX o KML. Si los puntos traen hora, times = lineTimes (duración, km en movimiento y fecha),
 * medido antes de aclarar las líneas, que se guardan sin horas. La ruta planificada de un GPX (rte), aparte, en orden:
 * rte = [{lat, lon, name}] (hasta MAX_RTE_PTS), para hacerla paradas; si no hay pista (trk), también es la línea.
 */
export function parseGeo(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const pts = [], lines = [], timed = [];
  const name = el => el.querySelector('name')?.textContent || '';
  doc.querySelectorAll('wpt').forEach(w => pts.push({lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon'), name: name(w)}));
  // la traza (trk) y, si no hay, la ruta (rte): muchas apps guardan el mismo camino de las dos formas
  const segs = doc.querySelectorAll('trkseg').length ? doc.querySelectorAll('trkseg') : doc.querySelectorAll('rte'); // i18n: no (etiquetas de GPX)
  segs.forEach(s => {
    const l = [...s.querySelectorAll('trkpt, rtept')].map(p => { // i18n: no
      const s = Date.parse(p.querySelector('time')?.textContent.trim() || '') / 1000, xy = [+p.getAttribute('lon'), +p.getAttribute('lat')];
      return Number.isFinite(s) ? [...xy, Math.round(s)] : xy;
    });
    if (l.some(p => p.length > 2)) timed.push(l);
    if (l.length > 1) lines.push(simplify(l));
  });
  doc.querySelectorAll('Placemark').forEach(pm => { // i18n: no
    pm.querySelectorAll('Point coordinates').forEach(c => { const [lon, lat] = c.textContent.trim().split(',').map(Number); pts.push({lat, lon, name: name(pm)}); }); // i18n: no
    pm.querySelectorAll('LineString coordinates').forEach(c => { // i18n: no
      const l = c.textContent.trim().split(/\s+/).map(t => t.split(',').map(Number)).map(([lon, lat]) => [lon, lat]);
      if (l.length > 1) lines.push(simplify(l));
    });
  });
  const times = timed.length ? lineTimes(timed) : null;
  const rte = cleanRte([...doc.querySelectorAll('rtept')].map(p => ({lat: +p.getAttribute('lat'), lon: +p.getAttribute('lon'), name: name(p)}))); // i18n: no
  return {pts: pts.filter(p => !isNaN(p.lat) && !isNaN(p.lon)).slice(0, 3000), lines: budget(lines), ...(times?.total ? {times} : {}), ...(rte.length ? {rte} : {})};
}

/** La pista al revés (para recorrerla en el otro sentido): el orden de las líneas y el de sus puntos, sin tocar la entrada. */
export const flipLines = lines => [...lines].reverse().map(l => [...l].reverse());
