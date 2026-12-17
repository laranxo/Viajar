// Avisos oficiales e incendios (js/alerts.js): EE. UU. y Canadá, y EFFIS en el resto. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nwsUrl, nwsPoint, ecccUrl, firesUrl, bboxOf, inNorthAmerica, parseNws, parseEccc, parseFires, parseEffis, mergeAlerts, alertsSummary, ALERT_SRC, EFFIS_DAYS,
  inGeometry, alertKind, FIRE_KM, FIRE_STEPS} from '../js/alerts.js';
import {officialWarnings} from '../js/meteo.js';

const DENVER = {lat: 39.74, lon: -104.99, km: 0, to: 'Moab'}, CALGARY = {lat: 51.05, lon: -114.07, km: 50, to: 'Banff'};

test('solo se pregunta en Norteamérica, y al NWS fuera de Canadá (Alaska sí)', () => {
  assert.ok(inNorthAmerica(DENVER) && inNorthAmerica(CALGARY) && inNorthAmerica({lat: 21.3, lon: -157.8}));
  assert.ok(!inNorthAmerica({lat: 40.4, lon: -3.7}) && !inNorthAmerica({lat: 31.6, lon: -8}) && !inNorthAmerica(null));
  assert.ok(nwsPoint(DENVER) && nwsPoint({lat: 64.8, lon: -147.7}), 'EE. UU. y Alaska');
  assert.ok(!nwsPoint(CALGARY), 'Canadá al norte del 49 no');
  assert.equal(nwsUrl(DENVER), 'https://api.weather.gov/alerts/active?status=actual&point=39.7400,-104.9900');
  assert.match(ecccUrl([CALGARY, {lat: 51.18, lon: -115.57}]), /^https:\/\/api\.weather\.gc\.ca\/collections\/weather-alerts\/items\?f=json&limit=200&bbox=-115\.57,51\.05,-114\.07,51\.18$/);
  const u = firesUrl([DENVER]);
  assert.match(u, /WFIGS_Incident_Locations_Current\/FeatureServer\/0\/query\?where=IncidentTypeCategory%3D'WF'/);
  const [w, s, e, n] = bboxOf([DENVER], FIRE_KM);
  assert.ok(w < -105.5 && e > -104.5 && s < 39.3 && n > 40.1, 'el rectángulo lleva el margen de los incendios');
  assert.ok(u.includes(`geometry=${w},${s},${e},${n}`) && u.endsWith('f=json'));
  assert.equal(FIRE_STEPS.at(-1), 300);
});

test('NWS: nivel por gravedad o «Warning», icono por tipo, sin anulaciones', () => {
  const j = {features: [
    {properties: {id: 'a1', event: 'Red Flag Warning', severity: 'Severe', areaDesc: 'Grand  Junction', ends: '2027-07-01T20:00:00-06:00', messageType: 'Alert'}},
    {properties: {id: 'a2', event: 'Heat Advisory', severity: 'Moderate', areaDesc: 'Moab', expires: '2027-07-01T18:00:00-06:00'}},
    {properties: {id: 'a3', event: 'Flash Flood Warning', severity: 'Unknown', areaDesc: 'X'}},
    {properties: {id: 'a4', event: 'Winter Storm Watch', severity: 'Moderate', messageType: 'Cancel'}}, {properties: {}}]};
  const A = parseNws(j, DENVER);
  assert.deepEqual(A.map(a => [a.id, a.lvl, a.kind]), [['a1', 2, 'fire'], ['a2', 1, 'heat'], ['a3', 2, 'flood']]);
  assert.equal(A[0].area, 'Grand Junction');
  assert.equal(A[1].ends, '2027-07-01T18:00:00-06:00', 'sin «ends», la caducidad');
  assert.deepEqual(parseNws(null), []);
  assert.equal(alertKind('Avertissement de poudrerie'), 'winter');
  assert.equal(alertKind('Special Weather Statement'), 'other');
});

test('Environment Canada: solo los avisos cuyo polígono cae en algún punto, en francés si toca', () => {
  const sq = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
  const f = (code, type, geometry, extra = {}) => ({geometry, properties: {alert_code: code, alert_type: type, alert_name_en: code === 'h' ? 'heat warning' : 'snowfall warning',
    alert_name_fr: code === 'h' ? 'avertissement de chaleur' : 'avertissement de neige', feature_name_en: 'Calgary', feature_name_fr: 'Calgary', status_en: 'active', ...extra}});
  const j = {features: [
    f('h', 'warning', {type: 'Polygon', coordinates: sq(-115, 50.5, -113, 51.5)}),
    f('h', 'warning', {type: 'Polygon', coordinates: sq(-115, 50.5, -113, 51.5)}), // repetido
    f('s', 'watch', {type: 'MultiPolygon', coordinates: [sq(-120, 49, -119, 50)]}), // lejos
    f('s', 'warning', {type: 'Polygon', coordinates: sq(-115, 50.5, -113, 51.5)}, {status_en: 'ended'})]};
  const A = parseEccc(j, [CALGARY], 'en');
  assert.equal(A.length, 1);
  assert.deepEqual([A[0].name, A[0].lvl, A[0].kind, A[0].km, A[0].to], ['heat warning', 2, 'heat', 50, 'Banff']);
  assert.equal(parseEccc(j, [CALGARY], 'fr')[0].name, 'avertissement de chaleur');
  // con hueco: el punto dentro del hueco no cuenta
  assert.ok(!inGeometry(CALGARY, {type: 'Polygon', coordinates: [sq(-115, 50.5, -113, 51.5)[0], sq(-114.5, 50.8, -113.5, 51.3)[0]]}));
  assert.ok(inGeometry(CALGARY, {type: 'Polygon', coordinates: sq(-115, 50.5, -113, 51.5)}));
});

test('incendios: sin contener del todo, a menos de 50 km, del más cercano por delante', () => {
  const fire = (name, x, y, acres, pct) => ({attributes: {IncidentName: name, IncidentSize: acres, PercentContained: pct}, geometry: {x, y}});
  const pts = [DENVER, {lat: 39.07, lon: -108.55, km: 300, to: 'Moab'}];
  const F = parseFires({features: [fire('Lejos', -100, 45, 10, 0), fire('Cerca', -105.2, 39.9, 1000, 20), fire('Contenido', -105, 39.8, 50, 100),
    fire('Moab', -108.6, 39.1, null, null), {attributes: {}, geometry: {}}]}, pts);
  assert.deepEqual(F.map(f => [f.name, f.km]), [['Cerca', 0], ['Moab', 300]]);
  assert.equal(F[0].ha, 405, '1.000 acres = 405 ha');
  assert.ok(F[0].off > 15 && F[0].off < 30);
  assert.equal(F[1].ha, null);
});

test('resumen: sin repetir avisos (el más cercano) y lo grave primero; incendio a menos de 10 km = peligro', () => {
  const a = (id, lvl, km) => ({id, src: 'nws', lvl, kind: 'fire', name: id, km, to: 'Moab'});
  const M = mergeAlerts([[a('x', 1, 100)], [a('x', 1, 50), a('y', 2, 150)]]);
  assert.deepEqual(M.map(x => [x.id, x.km]), [['y', 150], ['x', 50]]);
  const S = alertsSummary({alerts: M, fires: [{name: 'Pine', off: 6, km: 0, to: 'Moab', ha: 12, pct: 5}]});
  assert.equal(S.lvl, 2);
  assert.equal(S.items.length, 3);
  assert.match(S.items.map(x => x.text).join('|'), /Pine: incendio a 6 km de la ruta, aquí · 12 ha · contenido al 5 %/);
  assert.deepEqual(alertsSummary({alerts: [], fires: []}), {lvl: 0, items: []});
  assert.deepEqual(alertsSummary(undefined), {lvl: 0, items: []});
});

test('los avisos oficiales de EE. UU., Canadá y México enlazan a su servicio', () => {
  assert.equal(officialWarnings('US')[0], 'NWS');
  assert.equal(officialWarnings('CA')[1], 'https://weather.gc.ca/');
  assert.equal(officialWarnings('MX')[1], 'https://smn.conagua.gob.mx/');
});

test('EFFIS: incendios de los últimos 7 días a menos de 50 km, con fecha y siempre en ámbar (pueden estar apagados)', () => {
  const now = new Date('2027-07-10T12:00:00Z'), CUENCA = {lat: 40.07, lon: -2.13, km: 0, to: 'Teruel'}, TERUEL = {lat: 40.34, lon: -1.1, km: 100, to: 'Teruel'};
  const json = {fires: [[40.1, -2.1, 320, '2027-07-09', 'ES', 'Cuenca, Cuenca'], [40.35, -1.12, 12, '2027-07-08', 'ES', ''],
    [40.1, -2.1, 50, '2027-07-01', 'ES', 'Viejo'], [43.3, -8.4, 5, '2027-07-09', 'ES', 'Lejos'], [null, 1, 1, '2027-07-09', 'ES', 'Roto']]};
  const f = parseEffis(json, [CUENCA, TERUEL], now);
  assert.deepEqual(f.map(x => x.name), ['Cuenca, Cuenca', '—'], 'sin el de hace más de 7 días, el lejano ni el roto');
  assert.equal(f[0].ha, 320); assert.equal(f[0].date, '2027-07-09'); assert.equal(f[0].pct, null); assert.ok(f[0].off <= 10);
  assert.equal(f[1].km, 100);
  const sum = alertsSummary({alerts: [], fires: f});
  assert.equal(sum.lvl, 1, 'un área quemada cerca no es peligro rojo: puede estar apagada');
  assert.match(sum.items[0].text, /^🔥 Cuenca, Cuenca: incendio del .*9.* a \d+ km de la ruta, aquí · 320 ha$/);
  assert.equal(EFFIS_DAYS, 7);
  assert.match(ALERT_SRC.effis.api, /^https:\/\/huggingface\.co\/datasets\/Laranxo\/viajar-avisos\/resolve\/main\/incendios\.json$/);
  assert.deepEqual(parseEffis({}, [CUENCA], now), []);
});
