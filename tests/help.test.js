// Ayuda: cada «?» del código tiene su texto y cada texto tiene su «?» (o sale solo en la Ayuda completa),
// y cada pantalla del menú tiene su ayuda. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {ITEMS, item, hq} from '../js/helpitems.js';
import {HELP} from '../js/help.js';
import {SECTIONS, HEADER, tabLabel} from '../js/nav.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sources = ['js/', 'js/views/'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js') && f !== 'helpitems.js').map(f => read(d + f)));
// hq('pantalla.clave') o la clave pasada a quien pinta el «?» (p. ej. sourcesTable(R, only, 'presupuesto.fuentes'))
// (los textos de la app, t('…') de i18n.js, usan claves del mismo estilo y no cuentan)
const key = new RegExp(`(?<!\\bth?\\(\\s*)'((?:${Object.keys(ITEMS).join('|')})\\.\\w+)'`, 'g');
const used = new Set(sources.flatMap(s => [...s.matchAll(key)].map(m => m[1])));
const all = Object.entries(ITEMS).flatMap(([s, list]) => list.map(x => `${s}.${x.key}`));
// sin «?» propio: lo de la cabecera y el menú (no caben más botones) solo está en la Ayuda completa
const ONLY_IN_DOC = new Set(ITEMS.app.map(x => 'app.' + x.key));

test('cada «?» del código tiene su texto', () => {
  assert.deepEqual([...used].filter(id => !item(id)), []);
});

test('cada texto de ayuda tiene su «?» en alguna pantalla', () => {
  assert.deepEqual(all.filter(id => !used.has(id) && !ONLY_IN_DOC.has(id)), []);
});

test('los textos están completos y las claves no se repiten', () => {
  assert.equal(new Set(all).size, all.length);
  for (const list of Object.values(ITEMS)) for (const x of list) {
    for (const f of ['t', 'what', 'use']) assert.ok(typeof x[f] === 'string' && x[f].trim().length > 1 && !x[f].startsWith('hq.'), `${x.key}: falta el texto ${f}`);
    assert.match(x.what + x.use, /[.!?…)]$/, `${x.key}: frase sin terminar`);
  }
});

test('cada pantalla del menú tiene ayuda de pantalla (o es la Guía o la Ayuda) y ayuda de sus bloques', () => {
  const tabs = [...SECTIONS.flatMap(s => s.tabs), ...HEADER.tabs];
  for (const t of tabs) {
    assert.notEqual(tabLabel(t), `nav.tab.${t}`, `${t} sin nombre`);
    assert.ok(t in HELP, `${t} sin ayuda de pantalla`);
    assert.ok(ITEMS[t]?.length, `${t} sin ayuda de bloques`);
  }
});

test('hq() pinta un botón accesible y falla con una clave sin texto', () => {
  assert.match(String(hq('panel.avisos')), /<button type="button" class="hq" data-hq="panel.avisos" aria-label="Ayuda: Avisos y datos pendientes"/);
  assert.match(String(hq('panel.cifras', true)), /class="hq corner"/);
  assert.throws(() => hq('panel.nada'), /Falta la ayuda de panel.nada/);
});
