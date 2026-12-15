// Tiempo en ruta (js/meteo.js) y puntos por delante para el viento (routeAhead de js/geo.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meteoUrl, windUrl, dustUrl, parseMeteo, parseWind, meteoWarnings, meteoIcon, windSide, sideName, compass, hourRisks, windSummary,
  gustLimits, exposed, officialWarnings, WIND_HOURS} from '../js/meteo.js';
import {routeAhead} from '../js/geo.js';
import {bearing} from '../js/util.js';

const day = (d, max, min, rain, wind, gust, code, dust) => ({d, max, min, rain, wind, gust, code, dust});
const resp = () => ({daily: {time: ['2027-01-10', '2027-01-11'], temperature_2m_max: [18, 42], temperature_2m_min: [5, -1], precipitation_sum: [0, 25],
  wind_speed_10m_max: [10, 50], wind_gusts_10m_max: [20, 95], weather_code: [0, 95]}});
const dust = v => ({hourly: {time: ['2027-01-10T10:00', '2027-01-10T11:00', '2027-01-11T10:00'], dust: v}});
const BUS = {type: 'camion', height: 3.5}, CAR = {type: 'coche', height: 1.5};

test('una sola petición para todas las paradas o puntos, y el polvo aparte', () => {
  const pts = [{lat: 31.6295, lon: -7.9811}, {lat: 30.42, lon: -9.6}];
  assert.match(meteoUrl(pts), /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=31\.630,30\.420&longitude=-7\.981,-9\.600&daily=.*wind_gusts_10m_max/);
  assert.match(meteoUrl(pts), /timezone=auto/);
  assert.match(windUrl(pts), /current=wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&hourly=.*cape/);
  assert.match(windUrl(pts), new RegExp(`forecast_hours=${WIND_HOURS}`));
  assert.match(dustUrl(pts), /^https:\/\/air-quality-api\.open-meteo\.com\/v1\/air-quality\?latitude=31\.630,30\.420.*hourly=dust&forecast_hours=12/);
  assert.match(dustUrl(pts, 5), /forecast_days=5/);
});

test('lee una parada (objeto) o varias (lista) con el polvo máximo del día, y avisa de rachas, tormenta, lluvia, calor y helada', () => {
  const pts = [{name: 'Marrakech'}, {name: 'Agadir'}];
  assert.equal(parseMeteo(resp(), pts.slice(0, 1)).length, 1);
  const P = parseMeteo([resp(), resp()], pts, [dust([80, 200, null]), dust([null, null, null])]);
  assert.deepEqual(P[0].days[0], day('2027-01-10', 18, 5, 0, 10, 20, 0, 200));
  assert.equal(P[0].days[1].dust, null, 'sin dato de polvo ese día');
  assert.equal(P[1].days[0].dust, null);
  const w = meteoWarnings(P.slice(0, 1), CAR);
  assert.match(w.join(), /Marrakech, 10\/01: calima/);
  assert.match(w.join(), /Marrakech, 11\/01: rachas de 95 km\/h/);
  assert.match(w.join(), /11\/01: tormenta/);
  assert.match(w.join(), /25 mm de lluvia.*42 °C.*helada/);
  // previsión guardada antes de pedir rachas: se usa el viento
  assert.match(meteoWarnings([{name: 'X', days: [{d: '2027-01-10', max: 20, min: 5, rain: 0, wind: 75, code: 0}]}], CAR).join(), /rachas de 75/);
  assert.equal(meteoIcon(0), '☀️');
  assert.equal(meteoIcon(95), '⛈️');
});

test('viento de cara, de cola o de costado según el rumbo, y de dónde viene', () => {
  assert.equal(windSide(0, 0), 'head'); // viene del norte y vas al norte
  assert.equal(windSide(180, 0), 'tail');
  assert.equal(windSide(270, 0), 'side');
  assert.equal(windSide(350, 20), 'head');
  assert.equal(sideName('side'), 'de costado');
  assert.equal(windSide(90, null), '');
  assert.equal(compass(0), 'norte');
  assert.equal(compass(250), 'oeste');
  assert.equal(compass(-45), 'noroeste');
  assert.ok(Math.abs(bearing({lat: 0, lon: 0}, {lat: 0, lon: 1}) - 90) < 0.01);
});

test('las rachas avisan antes en vehículos altos, motos y caravanas, solo con viento de costado', () => {
  assert.ok(exposed(BUS) && exposed({type: 'moto'}) && exposed({type: 'bici', height: 1.2}) && exposed({type: 'caravana', height: 2.6}) && !exposed(CAR));
  assert.deepEqual(gustLimits(BUS), [50, 70]);
  assert.deepEqual(gustLimits(BUS, false), [70, 90]);
  assert.deepEqual(gustLimits(CAR), [70, 90]);
  const x = {t: '2027-01-10T14:00', gust: 60, dir: 270, code: 0};
  assert.deepEqual(hourRisks(x, 0, BUS).map(r => [r.lvl, r.text]), [[1, 'rachas de 60 km/h de costado']]);
  assert.deepEqual(hourRisks(x, 270, BUS), [], 'de cara no cuenta como lateral');
  assert.deepEqual(hourRisks(x, 0, CAR), []);
  assert.equal(hourRisks({...x, gust: 75}, 0, BUS)[0].lvl, 2);
  assert.deepEqual(hourRisks({gust: 10, code: 99}, 0, CAR).map(r => [r.lvl, r.text]), [[2, 'tormenta con granizo']]);
  assert.deepEqual(hourRisks({gust: 10, code: 3, cape: 1500}, 0, CAR).map(r => r.text), ['ambiente de tormenta']);
  assert.deepEqual(hourRisks({gust: 10, code: 3, dust: 600}, 0, CAR).map(r => [r.lvl, r.kind]), [[2, 'polvo']]);
});

test('lee el viento de ahora y por horas, con el polvo de cada hora, y resume lo peor y lo primero', () => {
  const one = (g, code) => ({current: {time: '2027-01-10T10:00', wind_speed_10m: 30, wind_gusts_10m: 45, wind_direction_10m: 270, weather_code: 1},
    hourly: {time: ['2027-01-10T10:00', '2027-01-10T11:00'], wind_speed_10m: [30, 40], wind_gusts_10m: g, wind_direction_10m: [270, 270], weather_code: code, cape: [0, 0]}});
  const pts = [{lat: 32, lon: -5, km: 0, bearing: 0, to: 'Midelt'}, {lat: 32.4, lon: -4.9, km: 50, bearing: 0, to: 'Midelt'}];
  const P = parseWind([one([45, 55], [1, 1]), one([40, 80], [1, 95])], pts, [dust([null, 700, null]), null]);
  assert.deepEqual(P[0].now, {t: '2027-01-10T10:00', wind: 30, gust: 45, dir: 270, code: 1});
  assert.equal(P[0].hours[1].dust, 700);
  assert.equal(P[1].hours[1].dust, null, 'sin polvo de ese punto');
  assert.equal(P[0].to, 'Midelt');
  const S = windSummary(P, BUS);
  assert.equal(S.lvl, 2);
  assert.deepEqual(S.items.map(r => r.text), [
    'rachas de 80 km/h de costado a 50 km (hacia Midelt) a las 11 h', 'tormenta de polvo aquí a las 11 h', 'tormenta a 50 km (hacia Midelt) a las 11 h']);
  assert.deepEqual(windSummary(P.map(p => ({...p, hours: p.hours.map(h => ({...h, gust: 20, code: 1, dust: null}))})), BUS), {lvl: 0, items: []});
  assert.equal(parseWind({hourly: {}}, [{lat: 1, lon: 1}])[0].now, undefined, 'sin «current» no se inventa');
});

test('puntos por delante a lo largo de los tramos, sin ferris, con el rumbo de la carretera', () => {
  const leg = (A, B, km, terrain = 'convencional') => ({l: {terrain}, A, B, km});
  const a = {name: 'A', lat: 0, lon: 0}, b = {name: 'B', lat: 0, lon: 1}, c = {name: 'C', lat: 1, lon: 1}, d = {name: 'D', lat: 1, lon: 2};
  const legs = [leg(a, b, 100), leg(b, c, 0, 'ferry'), leg(c, d, 100)];
  const P = routeAhead(legs, 0, 20, [0, 50, 100, 150], r => [r.A, r.B]);
  assert.deepEqual(P.map(p => [p.km, p.to, p.bearing]), [[0, 'B', 90], [50, 'B', 90], [100, 'D', 90], [150, 'D', 90]]);
  assert.ok(Math.abs(P[0].lon - 0.2) < 0.001 && Math.abs(P[2].lon - 1.2) < 0.001, 'a 20 km y, tras el ferri, a 20 km del puerto');
  assert.equal(routeAhead(legs, 2, 90, [0, 50], r => [r.A, r.B]).length, 1, 'no pasa del final de la ruta');
  assert.deepEqual(routeAhead([leg(a, b, 100)], 0, 0, [0], () => []), [], 'sin trazado no hay puntos');
});

test('avisos oficiales: el servicio del país, Meteoalarm en Europa o el centro de la OMM', () => {
  assert.equal(officialWarnings('ES', 'europa')[0], 'AEMET');
  assert.equal(officialWarnings('MA', 'norte_africa')[0], 'Maroc Météo (DGM)');
  assert.equal(officialWarnings('HR', 'ue')[0], 'Meteoalarm');
  assert.equal(officialWarnings('DZ', 'norte_africa')[1], 'https://severeweather.wmo.int/');
});
