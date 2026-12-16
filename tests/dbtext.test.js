// Textos de la base de datos en otros idiomas (js/dbtext.js, data/db.<idioma>.json):
// - Cada texto de data/db.json tiene su traducción en cada idioma, y no sobran traducciones de textos que ya no están.
// - Una traducción lleva las mismas cifras que el original (un dato mal copiado sería peor que uno sin traducir).
// - Al cambiar de idioma cambian los textos, nunca los identificadores, unidades ni cálculos.
// Si falla porque falta un texto: node tools/db_textos.mjs faltan, y añadirlo con node tools/db_textos.mjs añadir.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {db, fresh} from './helpers.mjs';
import {dbTexts, translateDb} from '../js/dbtext.js';
import {LANGS, setLang, dbText} from '../js/i18n.js';
import * as M from '../js/model.js';
import {insuranceCost, compute} from '../js/calc.js';

const OTHER = Object.keys(LANGS).filter(l => l !== 'es');
const dict = l => JSON.parse(readFileSync(new URL(`../data/db.${l}.json`, import.meta.url), 'utf8'));
const texts = dbTexts(db);

test('cada texto de la base tiene su traducción en cada idioma, y no sobra ninguna', () => {
  for (const l of OTHER) {
    const d = dict(l);
    assert.deepEqual(texts.filter(s => !d[s]?.trim()), [], `faltan en data/db.${l}.json (node tools/db_textos.mjs faltan)`);
    assert.deepEqual(Object.keys(d).filter(s => !texts.includes(s)), [], `sobran en data/db.${l}.json (node tools/db_textos.mjs añadir {} los quita)`);
  }
});

/** Cifras de un texto, sin separadores de miles ni decimales (10.000 = 10,000 = 10 000; 1,5 = 1.5) y en orden. */
const digits = s => (s.replace(/(\d)[\s  ](?=\d{3}(\D|$))/g, '$1').replace(/(\d)[.,](?=\d)/g, '$1').match(/\d+/g) || []).sort();

test('cada traducción lleva las mismas cifras que el original', () => {
  for (const l of OTHER) {
    const d = dict(l);
    const bad = texts.filter(s => d[s] && digits(s).join() !== digits(d[s]).join()).map(s => `${s} → ${d[s]}`);
    assert.deepEqual(bad, [], l);
  }
});

test('la base sale en el idioma elegido sin tocar identificadores, unidades ni cálculos', async () => {
  fresh();
  const pick = () => {
    const x = M.datum('MA.seguros.coste');
    return {x, eur: insuranceCost('MA', 45).eur, total: compute(M.scn()).total, place: M.DB.places[0], border: M.DB.borders[0]};
  };
  const es = pick();
  try {
    await setLang('en');
    const en = pick(), d = dict('en');
    assert.equal(en.x.notes, d[es.x.notes], 'nota traducida');
    assert.equal(en.x.label, d[es.x.label]);
    assert.equal(en.x.unit, es.x.unit, 'la unidad de la base sigue en español: calc.js la lee');
    assert.equal(dbText(en.x.unit), d[es.x.unit], 'y se enseña traducida');
    for (const k of ['id', 'value', 'currency', 'status', 'reliability', 'source', 'url', 'consulted']) assert.equal(en.x[k], es.x[k], k);
    assert.equal(en.eur, es.eur, 'el seguro cuesta lo mismo en todos los idiomas');
    assert.equal(en.total, es.total, 'y el presupuesto también');
    assert.equal(en.place.id, es.place.id);
    assert.equal(en.border.status, es.border.status);
    assert.equal(M.DB.meta.version, db.meta.version);
  } finally { await setLang('es'); }
  assert.equal(M.datum('MA.seguros.coste').notes, es.x.notes, 'de vuelta al español, el original');
});

test('translateDb no toca la base original y deja tal cual lo que no tiene traducción', () => {
  const copy = structuredClone(db), d = {[db.data[0].label]: 'X'};
  translateDb(copy, d);
  assert.equal(copy.data[0].label, 'X');
  assert.equal(copy.data[1].notes, db.data[1].notes);
  assert.notEqual(db.data[0].label, 'X');
  assert.equal(translateDb(copy, {}), copy);
});
