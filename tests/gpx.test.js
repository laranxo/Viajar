// GPX y KML de la ruta (js/gpx.js): formato, grupos, colores de Organic Maps y escapado.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toGpx, toKml, budget} from '../js/gpx.js';

const lines = [[[-5.6, 36.1], [-5.5, 35.9]]];
const pts = [{lat: 36.1, lon: -5.6, name: 'A & B', desc: '<nota>', type: 'Paradas', color: 'blue'}, {lat: 35.9, lon: -5.5, name: 'Noche 1', type: 'Noches', color: 'purple'}];

test('GPX: puntos con su grupo (type) y escapados, y la pista en segmentos', () => {
  const g = toGpx('Viaje', lines, pts);
  assert.match(g, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<gpx version="1\.1"/);
  assert.match(g, /<wpt lat="36\.1" lon="-5\.6"><name>A &amp; B<\/name><desc>&lt;nota&gt;<\/desc><type>Paradas<\/type><\/wpt>/);
  assert.match(g, /<trkseg><trkpt lat="36\.1" lon="-5\.6"\/><trkpt lat="35\.9" lon="-5\.5"\/><\/trkseg>/);
  assert.doesNotMatch(toGpx('x', [], [{lat: 1, lon: 2, name: 'n'}]), /<type>/, 'sin grupo, sin <type>');
});

test('KML: carpetas por grupo, estilos placemark-<color> de Organic Maps y la ruta como línea (lon,lat)', () => {
  const k = toKml('Viaje', lines, pts);
  assert.match(k, /<kml xmlns="http:\/\/www\.opengis\.net\/kml\/2\.2"><Document>/);
  assert.match(k, /<Style id="placemark-blue"><IconStyle><Icon><href>https:\/\/omaps\.app\/placemarks\/placemark-blue\.png<\/href>/);
  assert.match(k, /<Style id="placemark-purple">/);
  assert.match(k, /<Folder><name>Paradas<\/name><Placemark><name>A &amp; B<\/name><description>&lt;nota&gt;<\/description><styleUrl>#placemark-blue<\/styleUrl><Point><coordinates>-5\.6,36\.1<\/coordinates><\/Point><\/Placemark><\/Folder>/);
  assert.match(k, /<Folder><name>Noches<\/name><Placemark><name>Noche 1<\/name><styleUrl>#placemark-purple<\/styleUrl>/);
  assert.match(k, /<LineString><coordinates>-5\.6,36\.1 -5\.5,35\.9<\/coordinates><\/LineString>/);
  assert.match(k, /<\/Document><\/kml>$/);
});

test('traza importada por días y países (D-09): km por día local, saltos imposibles fuera, país cada pocos km', async () => {
  const {traceDays} = await import('../js/track.js');
  const at = (lat, lon) => lon < -5.4 ? 'ES' : 'MA'; // raya de mentira en la longitud -5,4
  const P = (lat, lon, time) => ({lat, lon, time});
  const pts = [P(36, -5.6, '2026-03-01T10:00:00'), P(36, -5.5, '2026-03-01T11:00:00'), P(36, -5.3, '2026-03-01T12:00:00'),
    P(40, 3, '2026-03-01T12:01:00'), // salto imposible (≈ 900 km en un minuto): no cuenta
    P(36, -5.2, '2026-03-02T09:00:00'), P(36, -5.1, '2026-03-02T10:00:00')];
  const r = traceDays(pts, at);
  assert.deepEqual(r.days.map(d => d.date), ['2026-03-01', '2026-03-02']);
  const d1 = r.days[0];
  assert.ok(Math.abs(d1.km - 27) < 1, `día 1 ≈ 27 km (${d1.km})`);
  assert.deepEqual(Object.keys(d1.countries).sort(), ['ES', 'MA']);
  assert.ok(r.days[1].km < 20, `día 2 sin la vuelta del punto loco (${r.days[1].km})`);
  assert.ok(Math.abs(r.km - r.days.reduce((s, d) => s + d.km, 0)) < 1e-9);
  // primer punto loco (GPS en frío a 500 km): tras unos puntos seguidos lejos de él, se cuenta el resto
  const cold = [P(40, 3, '2026-03-01T09:59:00'), ...[0, 1, 2, 3, 4, 5].map(i => P(36, -5.6 + i * 0.05, `2026-03-01T1${i}:00:00`))];
  assert.ok(traceDays(cold, at).km > 10, `cuenta tras el primer punto loco (${traceDays(cold, at).km})`);
  // sin hora: un solo grupo con date null
  assert.deepEqual(traceDays([P(36, -5.6, ''), P(36, -5.5, '')], at).days.map(d => d.date), [null]);
});

test('pista al revés: el orden de las líneas y el de sus puntos, sin tocar la original', async () => {
  const {flipLines} = await import('../js/gpx.js');
  const lines = [[[1, 1], [2, 2]], [[3, 3], [4, 4], [5, 5]]];
  assert.deepEqual(flipLines(lines), [[[5, 5], [4, 4], [3, 3]], [[2, 2], [1, 1]]]);
  assert.deepEqual(lines[0], [[1, 1], [2, 2]], 'la entrada no cambia');
  assert.deepEqual(flipLines(flipLines(lines)), lines, 'dos vueltas: como estaba');
  assert.deepEqual(flipLines([]), []);
});

test('budget: una pista con muchos puntos se aclara por igual en todas sus líneas, con su principio y su final', () => {
  const l = n => Array.from({length: n}, (_, i) => [i, 0]);
  const out = budget([l(30000), l(10000)], 20000);
  assert.ok(out.reduce((s, x) => s + x.length, 0) <= 20002);
  assert.deepEqual(out[0].at(-1), [29999, 0]); assert.deepEqual(out[1][0], [0, 0]);
  const small = [l(5)];
  assert.equal(budget(small), small, 'por debajo del tope, igual');
});

test('ruta (rte): las paradas en orden entre los puntos y la pista, con su nombre escapado; sin ruta, nada', async () => {
  const {rteStops} = await import('../js/gpx.js');
  const g = toGpx('Viaje', [[[1, 2], [3, 4]]], [], [{lat: 2, lon: 1, name: 'A & B'}, {lat: 4, lon: 3}]);
  assert.match(g, /<rte><name>Viaje<\/name><rtept lat="2" lon="1"><name>A &amp; B<\/name><\/rtept><rtept lat="4" lon="3"><\/rtept><\/rte>\n<trk>/);
  assert.doesNotMatch(toGpx('x', [], [], [{lat: 1, lon: 1}]), /<rte>/, 'un solo punto no es una ruta');
  assert.doesNotMatch(toGpx('x', [], []), /<rte>/);
  assert.deepEqual(rteStops([{name: 'A'}, {}, {name: 'B'}, {}, {}]), [{name: 'A'}, {name: 'B'}, {}], 'con nombre y los extremos');
  assert.equal(rteStops([{}, {}, {}, {}]).length, 4, 'sin nombres, todos');
  assert.deepEqual(rteStops(undefined), []);
});
