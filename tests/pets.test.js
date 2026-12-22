// Viajar con perro, gato o hurón (js/pets.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {petPlan, PET_SRC, PET_EU, PET_LISTED, PET_TAPEWORM, PET_QUARANTINE} from '../js/pets.js';

const keys = p => p.map(x => x.k);

test('ruta por la UE: solo las normas de la UE', () => {
  assert.deepEqual(keys(petPlan(['ES', 'FR', 'IT'])), ['eu']);
  assert.deepEqual(keys(petPlan([])), ['eu'], 'sin ruta, lo básico');
});

test('Marruecos y Túnez: en rojo y lo primero, el análisis de anticuerpos para volver; y confirmar su entrada', () => {
  const p = petPlan(['ES', 'MA', 'TN', 'MA']);
  assert.deepEqual(keys(p), ['titer', 'eu', 'entry']);
  assert.equal(p[0].lvl, 2); assert.deepEqual(p[0].cc, ['MA', 'TN']); assert.equal(p[0].src, 'eu');
  assert.deepEqual(p[2].cc, ['MA', 'TN']); assert.equal(p[2].src, '');
});

test('Balcanes de la lista y EE. UU.: vuelta sin análisis; EE. UU. con las normas de los CDC', () => {
  const p = petPlan(['HR', 'BA', 'ME', 'AL', 'US']);
  assert.deepEqual(keys(p), ['titer', 'eu', 'listed', 'us', 'entry']);
  assert.deepEqual(p[0].cc, ['AL'], 'Albania no está en la lista');
  assert.deepEqual(p.find(x => x.k === 'listed').cc, ['BA', 'ME', 'US']);
  assert.deepEqual(p.find(x => x.k === 'entry').cc, ['BA', 'ME', 'AL'], 'EE. UU. ya tiene su aviso');
});

test('Irlanda, Reino Unido, Finlandia, Malta y Noruega: perros con tratamiento contra la tenia de 1 a 5 días antes', () => {
  const p = petPlan(['ES', 'FR', 'IE', 'GB']);
  assert.deepEqual(keys(p), ['eu', 'listed', 'tapeworm', 'entry']);
  const tp = p.find(x => x.k === 'tapeworm');
  assert.deepEqual(tp.cc, ['IE', 'GB']); assert.equal(tp.lvl, 1); assert.equal(tp.src, 'tape');
  assert.ok(PET_EU.includes('IE') && !keys(petPlan(['DE', 'DK'])).includes('tapeworm'), 'Alemania y Dinamarca no lo piden');
  assert.deepEqual([...PET_TAPEWORM].sort(), ['FI', 'GB', 'IE', 'MT', 'NO']);
});

test('Islandia: en rojo, permiso y cuarentena para entrar; Noruega, como la UE', () => {
  const p = petPlan(['DK', 'NO', 'IS']);
  assert.deepEqual(keys(p), ['quarantine', 'eu', 'tapeworm']);
  assert.deepEqual(p[0].cc, ['IS']); assert.equal(p[0].lvl, 2); assert.equal(p[0].src, 'is');
  assert.deepEqual(PET_QUARANTINE, ['IS']);
  assert.ok(PET_EU.includes('NO') && PET_EU.includes('IS'), 'se vuelve a la UE sin análisis');
});

test('todos los países de la app están clasificados; fuentes con URL y textos en los cinco idiomas', () => {
  const db = JSON.parse(fs.readFileSync(new URL('../data/db.json', import.meta.url)));
  const titer = Object.keys(db.countries).filter(c => petPlan([c]).some(x => x.k === 'titer')).sort();
  assert.deepEqual(titer, ['AL', 'AM', 'AZ', 'BH', 'CN', 'DZ', 'EG', 'GE', 'ID', 'IL', 'IN', 'IQ', 'IR', 'JO', 'KG', 'KH', 'KR', 'KW', 'KZ', 'LA', 'LB', 'LY', 'MA', 'MD', 'MN', 'MR', 'NP', 'OM', 'PK', 'QA', 'SA', 'SY', 'TH', 'TJ', 'TM', 'TN', 'TR', 'UZ', 'VN', 'XK', 'YE'], 'solo los que no están en la lista de la UE piden el análisis');
  for (const c of Object.keys(db.countries)) assert.ok(PET_EU.includes(c) || PET_LISTED.includes(c) || titer.includes(c), c);
  assert.ok(['GB', 'CH', 'CA', 'MX'].every(c => PET_LISTED.includes(c)) && PET_EU.includes('AT'), 'Reino Unido, Suiza, Canadá y México en la lista; Austria en la UE');
  for (const s of Object.values(PET_SRC)) assert.match(s.url, /^https:\/\//);
  for (const l of ['es', 'en', 'fr', 'de', 'it']) {
    const L = JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url)));
    for (const k of ['eu', 'titer', 'quarantine', 'listed', 'tapeworm', 'us', 'jp', 'entry']) assert.ok(L[`pet.${k}`], `${l} pet.${k}`);
  }
});
