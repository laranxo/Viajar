// «Compartir el plan» (js/share.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, scenario} from './helpers.mjs';
import {S, place} from '../js/model.js';
import {cname} from '../js/countries.js';
import {compute} from '../js/calc.js';
import {planText} from '../js/share.js';

test('el plan lleva fechas, km, paradas sin repetir, países con sus días y presupuesto', () => {
  fresh();
  S.settings.start = '2027-01-10';
  const sc = scenario([['MRS', 'TNM', 'ferry'], ['TNM', 'FEZ'], ['FEZ', 'TNM'], ['TNM', 'MRS', 'ferry']], {MA: 12});
  const R = compute(sc), txt = planText(sc, R, S.vehicle, {place, cname, url: 'https://ejemplo/'});
  assert.match(txt, /^🧭 Prueba\n/);
  assert.match(txt, /Del 10 ene 2027 al /);
  assert.match(txt, /\n1\. Marsella\n2\. Tánger Med\n3\. Fez\n4\. Tánger Med\n5\. Marsella\n/);
  assert.match(txt, /• Marruecos: .* \(12 días\)/);
  assert.match(txt, /Presupuesto probable: .* por persona, 2 personas\)/);
  assert.match(txt, /Plan hecho con Xeito Overland: https:\/\/ejemplo\/$/);
  assert.doesNotMatch(txt, /\n\n\n/, 'sin huecos dobles');
  assert.doesNotMatch(txt, /undefined|NaN|\{/);
});
