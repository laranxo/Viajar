// Exportar e importar GPX/KML (intercambio con OsmAnd y otras apps de mapas).
import {esc, thin, APP_NAME} from './util.js';

/** GPX 1.1 con puntos (wpt) y una pista con varios segmentos. lines: [[[lon,lat],...],...] */
export function toGpx(name, lines, points) {
  const wpt = points.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${esc(p.name)}</name>${p.desc ? `<desc>${esc(p.desc)}</desc>` : ''}</wpt>`).join('\n');
  const segs = lines.map(l => '<trkseg>' + l.map(([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}"/>`).join('') + '</trkseg>').join('');
  return ['<?xml version="1.0" encoding="UTF-8"?>', `<gpx version="1.1" creator="${esc(APP_NAME)}" xmlns="http://www.topografix.com/GPX/1/1">`, // i18n: no (formato GPX)
    `<metadata><name>${esc(name)}</name></metadata>`, wpt, `<trk><name>${esc(name)}</name>${segs}</trk>`, '</gpx>'].join('\n');
}

/** Lee puntos y líneas de un GPX o KML. */
export function parseGeo(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const pts = [], lines = [];
  const name = el => el.querySelector('name')?.textContent || '';
  doc.querySelectorAll('wpt').forEach(w => pts.push({lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon'), name: name(w)}));
  doc.querySelectorAll('trkseg, rte').forEach(s => { // i18n: no (etiquetas de GPX/KML)
    const l = [...s.querySelectorAll('trkpt, rtept')].map(p => [+p.getAttribute('lon'), +p.getAttribute('lat')]); // i18n: no
    if (l.length > 1) lines.push(thin(l));
  });
  doc.querySelectorAll('Placemark').forEach(pm => { // i18n: no
    pm.querySelectorAll('Point coordinates').forEach(c => { const [lon, lat] = c.textContent.trim().split(',').map(Number); pts.push({lat, lon, name: name(pm)}); }); // i18n: no
    pm.querySelectorAll('LineString coordinates').forEach(c => { // i18n: no
      const l = c.textContent.trim().split(/\s+/).map(t => t.split(',').map(Number)).map(([lon, lat]) => [lon, lat]);
      if (l.length > 1) lines.push(thin(l));
    });
  });
  return {pts: pts.filter(p => !isNaN(p.lat) && !isNaN(p.lon)).slice(0, 3000), lines};
}
