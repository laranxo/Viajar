// Drones por país (js/drones.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {droneRule, dronePlan, DRONE_SRC} from '../js/drones.js';

test('UE en verde, prohibidos en rojo con su fuente, norma propia en ámbar y el resto dudoso', () => {
  assert.deepEqual(droneRule('ES'), {k: 'eu', lvl: 0, src: ['easa'], doubt: false});
  assert.deepEqual(droneRule('MA'), {k: 'ban', lvl: 2, src: ['ma'], doubt: false});
  assert.deepEqual(droneRule('EG'), {k: 'banEg', lvl: 2, src: ['eg'], doubt: false}, 'Egipto, con cárcel: texto propio');
  assert.deepEqual(droneRule('US'), {k: 'us', lvl: 1, src: ['faa', 'nps'], doubt: false}, 'FAA y parques nacionales');
  assert.equal(droneRule('TR').doubt, true, 'Turquía: las fuentes oficiales no aclaran el vuelo para turistas');
  assert.deepEqual(droneRule('AL'), {k: 'ask', lvl: 1, src: [], doubt: true});
});

test('plan de la ruta: lo prohibido primero y un grupo junta las fuentes de sus países', () => {
  const p = dronePlan(['ES', 'MA', 'TN', 'ES', 'AL']);
  assert.deepEqual(p.map(x => [x.k, x.cc, x.src]), [['ban', ['MA', 'TN'], ['ma', 'tn']], ['ask', ['AL'], []], ['eu', ['ES'], ['easa']]]);
  assert.deepEqual(dronePlan([]), []);
  assert.deepEqual(droneRule('MA').src, ['ma'], 'agrupar no cambia la regla de cada país');
});

test('cada país de la app en su grupo; fuentes oficiales con URL y fecha; textos en los cinco idiomas', () => {
  const db = JSON.parse(fs.readFileSync(new URL('../data/db.json', import.meta.url)));
  const by = k => Object.keys(db.countries).filter(c => droneRule(c).k === k).sort();
  assert.deepEqual(by('eu'), ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT',
    'RO', 'SE', 'SI', 'SK']);
  assert.deepEqual(by('ban'), ['AZ', 'DZ', 'IN', 'MA', 'RU', 'TN', 'UZ']);
  assert.deepEqual(by('banEg'), ['EG']);
  assert.deepEqual(by('banIr'), ['IR'], 'Irán, con cárcel: texto propio');
  assert.deepEqual(by('banOm'), ['OM'], 'Omán, sin permiso cárcel: texto propio');
  assert.deepEqual(by('jo'), ['JO'], 'Jordania: permiso previo');
  assert.deepEqual(by('lb'), ['LB'], 'Líbano: permiso previo del Ministerio de Defensa');
  assert.deepEqual(by('ae'), ['AE'], 'Emiratos: registro en la GCAA');
  assert.deepEqual(by('banPk'), ['PK'], 'Pakistán: prohibidos en todo el país desde 2026');
  assert.deepEqual(by('np'), ['NP'], 'Nepal: registro en la CAAN');
  assert.deepEqual(by('th'), ['TH'], 'Tailandia: registro en la CAAT');
  assert.deepEqual(by('vn'), ['VN'], 'Vietnam: permiso previo');
  assert.deepEqual(by('cn'), ['CN'], 'China: registro con nombre real');
  assert.deepEqual(by('jp'), ['JP'], 'Japón: registro desde 100 g');
  assert.deepEqual(by('ask'), ['AD', 'AL', 'AM', 'BA', 'BH', 'BY', 'GE', 'ID', 'IL', 'IQ', 'KG', 'KH', 'KR', 'KW', 'KZ', 'LA', 'LI', 'LY', 'MC', 'MD', 'ME', 'MK', 'MN', 'MR', 'MY', 'QA', 'SA', 'SM', 'SY', 'TJ', 'TM', 'UA', 'XK', 'YE'], 'sin norma oficial clara para viajeros: Dato dudoso');
  const used = new Set(Object.keys(db.countries).flatMap(c => droneRule(c).src));
  assert.deepEqual([...used].sort(), Object.keys(DRONE_SRC).sort(), 'toda fuente se usa y toda regla tiene la suya');
  for (const s of Object.values(DRONE_SRC)) { assert.match(s.url, /^https:\/\//); assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/); }
  const keys = ['title', 'zones', ...new Set(Object.keys(db.countries).map(c => droneRule(c).k))];
  for (const l of ['es', 'en', 'fr', 'de', 'it']) {
    const L = JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url)));
    for (const k of keys) assert.ok(L[`drone.${k}`], `${l} drone.${k}`);
  }
});
