// Walkies y emisoras por país (js/radio.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {radioRule, radioPlan, RADIO_SRC} from '../js/radio.js';

test('UE en verde, CEPT fuera de la UE en ámbar, EE. UU. con FCC y el resto a preguntar', () => {
  assert.deepEqual(radioRule('ES'), {k: 'eu', lvl: 0, src: ['cept']});
  assert.deepEqual(radioRule('TR'), {k: 'cept', lvl: 1, src: ['cept']});
  assert.deepEqual(radioRule('US'), {k: 'us', lvl: 1, src: ['frs', 'gmrs']});
  assert.deepEqual(radioRule('MA'), {k: 'ask', lvl: 1, src: []});
  assert.deepEqual(radioRule('XK'), {k: 'ask', lvl: 1, src: []}, 'Kosovo no es de la CEPT');
});

test('plan de la ruta: agrupa países y pone primero lo que pide cuidado', () => {
  const p = radioPlan(['ES', 'FR', 'MA', 'ES', 'AL']);
  assert.deepEqual(p.map(x => [x.k, x.cc]), [['ask', ['MA']], ['cept', ['AL']], ['eu', ['ES', 'FR']]]);
  assert.deepEqual(radioPlan([]), []);
});

test('cada país de la app en su grupo; fuentes con URL y textos en los cinco idiomas', () => {
  const db = JSON.parse(fs.readFileSync(new URL('../data/db.json', import.meta.url)));
  const by = k => Object.keys(db.countries).filter(c => radioRule(c).k === k).sort();
  assert.deepEqual(by('eu'), ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE',
    'SI', 'SK']);
  assert.deepEqual(by('cept'), ['AD', 'AL', 'BA', 'CH', 'GB', 'IS', 'LI', 'MC', 'MD', 'ME', 'MK', 'NO', 'RS', 'SM', 'TR']);
  assert.deepEqual(by('us'), ['US']);
  assert.deepEqual(by('jp'), ['JP'], 'Japón: solo radios con su marca técnica');
  assert.deepEqual(by('ask'), ['AE', 'AM', 'AZ', 'BH', 'BY', 'CA', 'CN', 'DZ', 'EG', 'GE', 'ID', 'IL', 'IN', 'IQ', 'IR', 'JO', 'KG', 'KH', 'KR', 'KW', 'KZ', 'LA', 'LB', 'LY', 'MA', 'MN', 'MR', 'MX', 'MY', 'NP', 'OM', 'PK', 'QA', 'RU', 'SA', 'SY', 'TH', 'TJ', 'TM', 'TN', 'UA', 'UZ', 'VN', 'XK', 'YE'], 'sin norma pública clara para viajeros: preguntar');
  for (const s of Object.values(RADIO_SRC)) { assert.match(s.url, /^https:\/\//); assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/); }
  for (const l of ['es', 'en', 'fr', 'de', 'it']) {
    const L = JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url)));
    for (const k of ['eu', 'cept', 'us', 'jp', 'ask']) assert.ok(L[`radio.${k}`], `${l} radio.${k}`);
  }
});
