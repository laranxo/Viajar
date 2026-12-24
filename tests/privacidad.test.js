// Política de privacidad (privacidad/): una página por idioma, con los mismos apartados, y enlazada desde Ajustes. Ejecutar: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {fresh} from './helpers.mjs';
import {LANGS, setLang} from '../js/i18n.js';
import * as ajustes from '../js/views/ajustes.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const file = l => `${l === 'es' ? 'index' : l}.html`;
const pages = Object.fromEntries(Object.keys(LANGS).map(l => [l, read('privacidad/' + file(l))]));

test('hay una página por idioma de la app, con su idioma y enlaces a las demás', () => {
  assert.deepEqual(readdirSync(new URL('../privacidad/', import.meta.url)).sort(), Object.keys(LANGS).map(file).sort());
  for (const [l, p] of Object.entries(pages)) {
    assert.match(p, new RegExp(`<html lang="${l}">`));
    for (const o of Object.keys(LANGS)) if (o !== l) assert.ok(p.includes(`<a href="${file(o)}" hreflang="${o}"`), `${l}: falta el enlace a ${o}`);
  }
});

test('todas dicen lo mismo: mismos apartados, puntos y enlaces', () => {
  const shape = p => p.split('<h2>').map(s => (s.match(/<li>/g) || []).length);
  const links = p => [...p.matchAll(/href="((?:https|mailto):[^"]+)"/g)].map(m => m[1]);
  for (const [l, p] of Object.entries(pages)) {
    assert.deepEqual(shape(p), shape(pages.es), l);
    assert.deepEqual(links(p), links(pages.es), l);
  }
});

test('nombran cada servicio que recibe algo y el correo de contacto de la app', () => {
  const mail = JSON.parse(read('data/db.json')).feedback.email;
  for (const [l, p] of Object.entries(pages)) {
    for (const s of ['OSRM', 'OpenRouteService', 'Open-Meteo', 'NWS', 'Environment Canada|Environnement Canada', 'NIFC', 'Overpass', 'PAD-US', 'Nominatim', 'OpenTopoMap',
      'Hugging Face', 'AWS', 'ExchangeRate-API', 'currency-api', 'jsDelivr', 'Cloudflare', 'GitHub', 'GoatCounter', 'Discourse', 'Ko-fi', 'Gmail'])
      assert.match(p, new RegExp(s), `${l}: falta ${s}`);
    assert.ok(p.includes(`mailto:${mail}`), l);
  }
});

test('Ajustes enlaza la del idioma de la app, en Privacidad y en Acerca de', async () => {
  fresh();
  try {
    for (const l of Object.keys(LANGS)) {
      await setLang(l);
      assert.equal(String(ajustes.view()).split(`href="privacidad/${file(l)}"`).length - 1, 2, l);
    }
  } finally { await setLang('es'); }
});
