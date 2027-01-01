// Ruta del escenario para otras apps de mapas (D-07): GPX para OsmAnd y KML para Organic Maps, con el trazado de
// los tramos y, como puntos por tipo, las paradas, ferris, repostajes, noches de las etapas, ★ Mis sitios con su nota,
// lo que no vale para tu vehículo (gálibo, peso…) y las fronteras. Todo sale de lo guardado: funciona sin conexión.
import {S, startOf, withVehicle} from './model.js';
import {cname} from './countries.js';
import {t} from './i18n.js';
import {slug} from './util.js';
import {compute} from './calc.js';
import {cachedRoute} from './geo.js';
import {toGpx, toKml} from './gpx.js';
import {stages} from './stages.js';
import {stageKm} from './fitdays.js';
import {favs} from './sitesui.js';
import {siteName} from './sites.js';
import {limitsOf, issueText} from './limitsui.js';
import {crossings} from './formalities.js';
import {loadWorld, countryAt} from './mapsvg.js';

/** Tipos de punto, en el orden en que salen, con su color de Organic Maps (estilos placemark-*). */
const GEO_TYPES = {stop: 'blue', ferry: 'lightblue', fuel: 'orange', night: 'purple', fav: 'yellow', limit: 'red', border: 'green'}; // i18n: no (ids y colores)

/** Primer punto de la línea ya en el país «to» (búsqueda por mitades: pocas comprobaciones aunque la línea sea larga), o null. */
function borderPoint(line, to) {
  const c = ([lon, lat]) => countryAt(lat, lon);
  let a = 0, b = line.length - 1;
  if (b < 1 || c(line[b]) !== to) return null;
  while (b - a > 1) { const m = (a + b) >> 1; if (c(line[m]) === to) b = m; else a = m; }
  return {lon: line[b][0], lat: line[b][1]};
}

/** Trazado y puntos del escenario sc: {name, lines: [[[lon, lat]…]…], pts: [{lat, lon, name, desc, type, color}], route: las paradas en orden}. */
async function tripGeo(sc) {
  await loadWorld(); // fronteras de Natural Earth para situar los pasos de frontera
  const R = compute(sc), lines = [], seen = new Set(), geom = [], by = Object.fromEntries(Object.keys(GEO_TYPES).map(k => [k, []]));
  const add = (type, p, name, desc = '') => { if (Number.isFinite(p?.lat) && Number.isFinite(p?.lon)) by[type].push({lat: p.lat, lon: p.lon, name, desc, type: t(`geo.type.${type}`), color: GEO_TYPES[type]}); };
  R.legs.forEach((r, i) => {
    if (r.l.terrain === 'ferry') { add('ferry', r.A, t('map.gpx.ferry', {to: r.B.name}), r.ferry?.operators || ''); return; }
    lines.push(geom[i] = cachedRoute(r.l)?.geom || [[r.A.lon, r.A.lat], [r.B.lon, r.B.lat]]);
    [r.A, r.B].forEach(p => { if (!seen.has(p.id)) { seen.add(p.id); add('stop', p, p.name, p.type); } });
  });
  R.refuels.forEach(x => add('fuel', x.place, t('map.gpx.refuel', {l: Math.round(x.liters)}), x.place.name));
  for (const s of stages(R.legs, stageKm(sc), startOf(sc))) if (s.at && !s.rest) add('night', s.at, t('geo.night', {n: s.day, to: s.to}), s.sleep?.[0]?.name || '');
  for (const f of Object.values(favs())) add('fav', f.s, '★ ' + siteName(f.s), f.note || '');
  for (const x of withVehicle(sc, () => limitsOf(R.legs))) add('limit', x, x.issues.map(issueText).join(' · '), x.name);
  for (const x of crossings(R.legs)) {
    const at = x.via === 'ferri' ? x.B : borderPoint(geom[x.i] || [], x.to) || x.B;
    add('border', at, t('geo.border', {from: cname(x.from), to: cname(x.to)}), x.via === 'ferri' ? x.B.name : t('geo.borderAprox'));
  }
  // las paradas en orden, como ruta (rte) del GPX: las apps que recalculan el camino la siguen por ellas
  const route = R.legs.length ? [R.legs[0].A, ...R.legs.map(r => r.B)].filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lon)).map(p => ({lat: p.lat, lon: p.lon, name: p.name})) : [];
  return {name: sc.name, lines, pts: Object.values(by).flat(), route};
}

/** Archivo del escenario: {name, text, mime} en GPX ('gpx', OsmAnd) o KML ('kml', Organic Maps). */
export async function tripFile(sc, kind = 'gpx') {
  const g = await tripGeo(sc), base = slug(sc.name).slice(0, 60) || 'ruta'; // i18n: no (nombre de archivo)
  return kind === 'kml' ? {name: base + '.kml', text: toKml(g.name, g.lines, g.pts), mime: 'application/vnd.google-earth.kml+xml'}
    : {name: base + '.gpx', text: toGpx(g.name, g.lines, g.pts, g.route), mime: 'application/gpx+xml'};
}
