// Ayuda: cada «?» del código tiene su texto y cada texto tiene su «?» (o sale solo en la Ayuda completa),
// y cada pantalla del menú tiene su ayuda. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {ITEMS, item, hq} from '../js/helpitems.js';
import {HELP} from '../js/help.js';
import {SECTIONS, HEADER, tabLabel} from '../js/nav.js';
import {md, hasList} from '../js/html.js';
import {itemBody} from '../js/helpitems.js';
import {LANGS, KEYS, NOTES, toList, sentences} from '../tools/listas.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sources = ['js/', 'js/views/'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js') && f !== 'helpitems.js').map(f => read(d + f)));
// hq('pantalla.clave') o la clave pasada a quien pinta el «?» (p. ej. sourcesTable(R, only, 'presupuesto.fuentes'))
// (los textos de la app, t('…') de i18n.js, usan claves del mismo estilo y no cuentan)
const key = new RegExp(`(?<!\\b(?:th?|tmd)\\(\\s*)'((?:${Object.keys(ITEMS).join('|')})\\.\\w+)'`, 'g');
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

// Textos largos en viñetas, no en párrafos largos (pedido por Manu 2026-12-18)
test('md() pinta párrafos, viñetas, listas numeradas y negritas, y lo escapa todo', () => {
  assert.equal(String(md('Entrada:\n- uno **dos**\n- <b>tres</b>\n\n1. a\n2. b\n\nFin.')),
    '<p>Entrada:</p>\n<ul class="md"><li>uno <b>dos</b></li>\n<li>&lt;b&gt;tres&lt;/b&gt;</li></ul>\n<ol class="md"><li>a</li>\n<li>b</li></ol>\n<p>Fin.</p>');
  assert.equal(String(md('Una frase. Otra.')), '<p>Una frase. Otra.</p>');
  assert.ok(hasList('a\n- b') && !hasList('a - b'));
});

test('«Cómo se usa:» va delante de su texto o encima de su lista', () => {
  const one = String(itemBody({what: 'Qué es.', use: 'Toca aquí.'})), many = String(itemBody({what: 'Qué es.', use: '- Uno.\n- Dos.'}));
  assert.match(one, /<p><b>[^<]+<\/b> Toca aquí\.<\/p>/);
  assert.match(many, /<p><b>[^<]+<\/b><\/p>\n<ul class="md"><li>Uno\.<\/li>\n<li>Dos\.<\/li><\/ul>/);
});

test('las frases se parten bien (abreviaturas, comillas y paréntesis no cortan)', () => {
  assert.deepEqual(sentences('Va en EE. UU. y p. ej. aquí. «Una. Dos.» Sigue (ver. Esto). Fin.', 'es'), ['Va en EE. UU. y p. ej. aquí.', '«Una. Dos.» Sigue (ver. Esto).', 'Fin.']);
  assert.deepEqual(sentences('Siehe z. B. hier. „Eins. Zwei.“ Ende.', 'de'), ['Siehe z. B. hier.', '„Eins. Zwei.“ Ende.']);
});

test('ningún texto largo de la ayuda, la Guía o las notas queda en un párrafo largo, en ningún idioma', () => {
  for (const lang of LANGS) {
    const d = JSON.parse(read(`locales/${lang}.json`)), left = Object.keys(d).filter(k => KEYS(k) && toList(k, d[k], lang) !== d[k]);
    assert.deepEqual(left, [], `${lang}: pásalos a lista con «node tools/listas.mjs aplicar»`);
    for (const k of NOTES) assert.ok(k in d, `${lang}: falta ${k}`);
  }
});

test('las notas con lista se pintan con tmd() (si no, las viñetas saldrían como «- » en una sola línea)', () => {
  const es = JSON.parse(read('locales/es.json'));
  for (const k of NOTES.filter(k => hasList(es[k]))) {
    assert.ok(sources.some(s => s.includes(`tmd('${k}'`)), `${k} lleva viñetas y no se pinta con tmd()`);
    assert.ok(!sources.some(s => new RegExp(`\\bth?\\('${k.replace(/\./g, '\\.')}'`).test(s)), `${k} se pinta en algún sitio con t()/th()`);
  }
});
