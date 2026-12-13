// Tiempo en ruta (js/meteo.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {meteoUrl, parseMeteo, meteoWarnings, meteoIcon} from '../js/meteo.js';

const day = (d, max, min, rain, wind, code) => ({d, max, min, rain, wind, code});
const resp = n => ({daily: {time: ['2027-01-10', '2027-01-11'], temperature_2m_max: [18, 42], temperature_2m_min: [5, -1], precipitation_sum: [0, 25], wind_speed_10m_max: [10, 70], weather_code: [0, 95]}, n});

test('una sola petición para todas las paradas', () => {
  const u = meteoUrl([{lat: 31.6295, lon: -7.9811}, {lat: 30.42, lon: -9.6}]);
  assert.match(u, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=31\.630,30\.420&longitude=-7\.981,-9\.600&daily=/);
  assert.match(u, /timezone=auto/);
});

test('lee una parada (objeto) o varias (lista), y avisa de viento, lluvia, calor y helada', () => {
  const pts = [{name: 'Marrakech'}, {name: 'Agadir'}];
  assert.equal(parseMeteo(resp(), pts.slice(0, 1)).length, 1);
  const P = parseMeteo([resp(), resp()], pts);
  assert.deepEqual(P[1].days[0], day('2027-01-10', 18, 5, 0, 10, 0));
  const w = meteoWarnings(P.slice(0, 1));
  assert.equal(w.length, 4);
  assert.match(w.join(), /Marrakech, 11\/01: viento de 70 km\/h/);
  assert.equal(meteoIcon(0), '☀️');
  assert.equal(meteoIcon(95), '⛈️');
});
