// Unidades imperiales de EE. UU. (js/units.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setLang} from '../js/i18n.js';
import {toImperial, localizeHtml, imperial} from '../js/units.js';

test('cada unidad métrica a la de EE. UU., en español (1.988 / 3,5)', async () => {
  await setLang('es');
  assert.equal(toImperial('1.988 km · 12345 km'), '1235 mi · 7671 mi');
  assert.equal(toImperial('3,5 m de alto'), '11 ft 6 in de alto', 'los gálibos en pies y pulgadas');
  assert.equal(toImperial('gálibo 3,49 m (tú 3,5 m)'), 'gálibo 11 ft 5 in (tú 11 ft 6 in)', 'se distinguen (B-17)');
  assert.equal(toImperial('500 l · 7,5 l/100 km · 90 km/h'), '132 gal · 31,4 mpg · 56 mph');
  assert.equal(toImperial('1,45 €/l'), '5,49 €/gal');
  assert.equal(toImperial('35 °C · -1,0 °C'), '95 °F · 30 °F');
  assert.equal(toImperial('10.000 kg · 7,5 t · 809 ha · 12 mm'), '22.046 lb · 16.535 lb · 1999 ac · 0,5 in');
  assert.equal(toImperial('7,5×2,5×3,5 m'), '24,6×8,2×11,5 ft');
  assert.equal(toImperial('20–40 km · 500 → 50 l'), '12–25 mi · 132 → 13 gal');
  assert.equal(toImperial('5–10 l/100 km'), '23,5–47 mpg', 'en consumo el rango se da la vuelta');
  assert.equal(toImperial('0 km/día'), '0 mi/día');
});

test('no toca lo que no es número + unidad', async () => {
  await setLang('es');
  for (const s of ['5 min', 'v2.183.0', 'N-340', 'consumo (l/100 km)', 'A-7 km', '3 kWh', '150 µg/m³', '5 l’eau', 'km 12']) assert.equal(toImperial(s), s, s);
});

test('en inglés y francés, con sus separadores', async () => {
  await setLang('en');
  assert.equal(toImperial('1,988 km · 3.5 m · 7.5 l/100 km'), '1,235 mi · 11 ft 6 in · 31.4 mpg');
  await setLang('fr');
  assert.equal(toImperial('12\u202f345 km · 3,5 m'), '7\u202f671 mi · 11 ft 6 in');
  await setLang('es');
});

test('en HTML solo cambia el texto (no atributos, valores ni <textarea>) y solo con imperiales', () => {
  const h = '<input value="500 l" placeholder="3 km"><b title="3 km">500 l</b><textarea>3 km</textarea> 3 km';
  assert.equal(localizeHtml(h, {units: 'imperial'}), '<input value="500 l" placeholder="3 km"><b title="3 km">132 gal</b><textarea>3 km</textarea> 1,9 mi');
  assert.equal(localizeHtml(h, {units: 'metric'}), h);
  assert.equal(localizeHtml(h, {}), h, 'de serie, métricas');
  assert.ok(imperial({units: 'imperial'}) && !imperial({}) && !imperial(null));
});
