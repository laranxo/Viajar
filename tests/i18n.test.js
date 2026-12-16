// Idiomas: los textos de las pantallas salen de locales/<idioma>.json (js/i18n.js), no del código.
// - Archivos ya pasados a claves (DONE): ningún texto a la vista escrito en español dentro del código.
// - Cada clave usada existe en es.json y cada clave de es.json se usa.
// - Los demás idiomas tienen las mismas claves y los mismos {valores} que el español.
// - Seudolocalización: con todos los textos marcados ⟦…⟧, las pantallas pasadas no enseñan claves ni {valores} sueltos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {literals} from './jsscan.mjs';
import {fresh} from './helpers.mjs';
import {t, useDict, LANGS, systemLang, findKeys, labels} from '../js/i18n.js';
import {fmt, fdate, month, toNum, parseValue, curName} from '../js/util.js';
import {feedbackContent} from '../js/feedback.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ES = JSON.parse(read('locales/es.json'));
const JS = [...readdirSync(new URL('../js', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'js/' + f),
  ...readdirSync(new URL('../js/views', import.meta.url)).map(f => 'js/views/' + f)];

/** Archivos cuyos textos ya están en locales/. Cada PR de la fase 0 añade los suyos; al final, todos. */
const DONE = ['js/nav.js', 'js/menu.js', 'js/main.js', 'js/views/calendario.js', 'js/climate.js', 'js/i18n.js', 'js/html.js', 'js/feedback.js', 'js/components.js', 'js/views/panel.js', 'js/views/escenarios.js', 'js/views/ruta.js', 'js/views/mapa.js', 'js/views/fronteras.js', 'js/views/papeles.js', 'js/docs.js', 'js/formalities.js', 'js/journal.js', 'js/views/hoy.js', 'js/views/enruta.js', 'js/meteo.js', 'js/views/diario.js', 'js/track.js', 'js/views/presupuesto.js', 'js/money.js', 'js/views/gastos.js', 'js/fxcalc.js', 'js/vehicles.js', 'js/views/vehiculo.js', 'js/views/combustible.js', 'js/views/mantenimiento.js', 'js/maint.js', 'js/workshops.js', 'js/views/paises.js', 'js/safety.js', 'js/newcountry.js', 'js/views/datos.js', 'js/twofinger.js', 'js/profiles.js', 'js/sync.js', 'js/relief.js', 'js/cats.js', 'js/catsui.js', 'js/changelog.js', 'js/views/ajustes.js', 'js/theme.js', 'js/netlog.js', 'js/fold.js', 'js/scrollnav.js', 'js/apoyo.js', 'js/apoyoui.js', 'js/basemap.js', 'js/calc.js', 'js/consumo.js', 'js/errors.js', 'js/events.js', 'js/forum.js', 'js/geo.js', 'js/gpx.js', 'js/install.js', 'js/mapsvg.js', 'js/migrate.js', 'js/model.js', 'js/offline.js', 'js/panel.js', 'js/photos.js', 'js/route.js', 'js/stopsui.js', 'js/store.js', 'js/supplies.js', 'js/trip.js', 'js/util.js', 'js/valid.js', 'js/xlsx.js', 'js/rules.js', 'js/stages.js', 'js/sites.js', 'js/sitesui.js', 'js/importer.js', 'js/online.js', 'js/tour.js', 'js/views/foro.js'];
/** Unidades y símbolos que se escriben igual en todos los idiomas de la app. */
const UNITS = new Set(['km', 'm', 'mm', 'cm', 'h', 'min', 'W', 'Wh', 'kWh', 'kg', 't', 'l', 'L', 'C', 'km/h', 'l/100', 'Wh/100', 'GPX', 'PWA', 'OSRM', 'OSM', 'ORS']);
/** Atributos que se leen o se oyen (lectores de pantalla). */
const SEEN_ATTR = /\b(title|aria-label|placeholder|alt)="([^"]*)"/g;

/** Texto a la vista de un trozo literal: sin etiquetas (ni trozos de etiqueta), entidades ni unidades. */
function visible(x) {
  let s = x.text;
  const attrs = [...s.matchAll(SEEN_ATTR)].map(m => m[2]);
  if (x.tag === 'html' || /<\/?[a-z]/.test(s)) {
    s = s.replace(/<[^>]*>/g, ' ').replace(/^[^<]*?>/, ' ').replace(/<[^>]*$/, ' ').replace(/&[#\w]+;/g, ' ')
      .replace(/[\w-]+="[^"]*("|$)/g, ' ').replace(/^[^"<>]*"/, ' '); // trozos de atributos entre ${…}
  } else if (/^"|="/.test(s)) { // trozo de atributos de una plantilla sin html`` (ventanas de Leaflet)
    s = s.replace(/[\w-]+="[^"]*("|$)/g, ' ').replace(/^[^"<>]*"/, ' ');
  } else if (!/\s/.test(s.trim()) && !/^[A-ZÁÉÍÓÚÑ¿¡][a-záéíóúñü]/.test(s.trim()) && !/[áéíóúñ¿¡]/i.test(s)) return attrs; // clave, clase, código
  return [s, ...attrs].filter(v => v.split(/[^\p{L}/0-9]+/u).some(w => /\p{L}/u.test(w) && !UNITS.has(w)));
}

test('los archivos pasados a claves no tienen textos en español en el código', () => {
  const bad = [];
  for (const f of DONE) {
    const lines = read(f).split('\n');
    for (const x of literals(read(f))) {
      if (/i18n: no/.test(lines[x.line - 1])) continue; // texto que no se traduce a propósito (con motivo en el comentario)
      for (const v of visible(x)) bad.push(`${f}:${x.line} «${v.trim().slice(0, 60)}»`);
    }
  }
  assert.deepEqual(bad, []);
});

/** Claves usadas en el código: t('…'), th('…'), hq no (va a la ayuda), data-i18n…="…" de index.html y prefijos dinámicos t(`x.${…}`). */
function usedKeys() {
  const keys = new Set(), prefixes = new Set();
  for (const f of [...JS, 'index.html']) {
    const src = read(f);
    for (const m of src.matchAll(/\bth?\(\s*'([\w.-]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\bth?\(\s*`([\w.-]+)\$\{/g)) prefixes.add(m[1]);
    for (const m of src.matchAll(/data-i18n[\w-]*="([\w.-]+)"/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\/\/ i18n: claves ([\w.-]+)\*/g)) prefixes.add(m[1]); // claves que se arman en el código
  }
  return {keys, prefixes};
}

test('cada clave usada está en es.json y cada clave de es.json se usa', () => {
  const {keys, prefixes} = usedKeys();
  assert.deepEqual([...keys].filter(k => !(k in ES)), [], 'claves sin texto en locales/es.json');
  assert.deepEqual(Object.keys(ES).filter(k => !keys.has(k) && ![...prefixes].some(p => k.startsWith(p))), [], 'claves de es.json sin usar');
});

const holes = s => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();

test('los demás idiomas tienen las mismas claves y {valores} que el español', () => {
  for (const code of Object.keys(LANGS).filter(c => c !== 'es')) {
    const L = JSON.parse(read(`locales/${code}.json`));
    assert.deepEqual(Object.keys(ES).filter(k => !(k in L)), [], `${code}: claves sin traducir`);
    assert.deepEqual(Object.keys(L).filter(k => !(k in ES)), [], `${code}: claves que ya no existen`);
    assert.deepEqual(Object.keys(L).filter(k => holes(L[k]) !== holes(ES[k])), [], `${code}: {valores} distintos del español`);
  }
});

test('los textos con plural traen la forma «other» (la de reserva en todos los idiomas)', () => {
  const bad = Object.entries(ES).filter(([, v]) => typeof v === 'object' && typeof v.other !== 'string');
  assert.deepEqual(bad.map(([k]) => k), []);
});

test('seudolocalización: las pantallas pasadas no enseñan claves ni {valores} sin rellenar', async () => {
  const mark = v => typeof v === 'string' ? `⟦${v}⟧` : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mark(x)]));
  useDict('qps', Object.fromEntries(Object.entries(ES).map(([k, v]) => [k, mark(v)])));
  try {
    fresh();
    assert.equal(t('nav.sec.ruta'), '⟦Ruta⟧');
    const {renderNav} = await import('../js/nav.js');
    const screens = ['calendario', 'panel', 'escenarios', 'ruta', 'mapa', 'fronteras', 'papeles', 'hoy', 'enruta', 'diario', 'presupuesto', 'gastos', 'vehiculo', 'combustible', 'mantenimiento', 'paises', 'datos', 'ajustes'];
    const views = {...Object.fromEntries(await Promise.all(screens.map(async n => [n, await import(`../js/views/${n}.js`)]))), sugerir: {view: () => feedbackContent('traduccion')}};
    const nav = renderNav('calendario', {calendario: 1, panel: 1, hoy: 1});
    const pages = {nav: nav.tabs + nav.secs, ...Object.fromEntries(Object.entries(views).map(([k, v]) => [k, String(v.view())]))};
    for (const [name, out] of Object.entries(pages)) {
      assert.ok(out.includes('⟦'), `${name}: sin textos traducidos`);
      assert.doesNotMatch(out, /\{\w+\}/, `${name}: {valor} sin rellenar`);
      const stray = Object.keys(ES).filter(k => /\./.test(k) && new RegExp(`(?<![\\w.])${k.replace(/\./g, '\\.')}(?![\\w.])`).test(out));
      assert.deepEqual(stray, [], `${name}: claves a la vista`);
    }
  } finally { useDict('es', ES); }
});

test('«N días» siempre con util.days(): la cifra va en {num} con el formato del idioma', () => {
  assert.deepEqual(JS.filter(f => f !== 'js/util.js' && /t\('u\.days'/.test(read(f))), []);
});

test('curName(): nombre de la moneda del navegador; si no lo sabe, el código', () => {
  assert.equal(curName('MAD'), 'dírham marroquí');
  assert.equal(curName('XYZ'), 'XYZ');
});

test('labels(): nombres de una lista fija en el idioma de cada momento, con los identificadores guardados', () => {
  const L = labels('cat', ['vida', 'peajes']);
  assert.deepEqual(Object.entries(L), [['vida', 'Gastos de vida'], ['peajes', 'Peajes']]);
  assert.deepEqual({...L, x: 'Mía'}, {vida: 'Gastos de vida', peajes: 'Peajes', x: 'Mía'}, 'se mezcla con las partidas propias');
  useDict('en', {'cat.vida': 'Living costs'});
  assert.equal(L.vida, 'Living costs', 'cambia con el idioma sin volver a crearla');
  assert.equal(L.peajes, 'Peajes', 'lo que falta sale en español');
  useDict('es', ES);
});

test('t(): valores, plurales y reserva en español', () => {
  useDict('es', ES);
  assert.equal(t('no.existe'), 'no.existe');
  useDict('qps', {});
  assert.equal(t('nav.sec.ruta'), ES['nav.sec.ruta'], 'sin traducción, sale el español');
  useDict('es', ES);
});

test('formatos con Intl según el idioma: números, fechas, meses y números escritos', () => {
  useDict('es', ES);
  assert.equal(fmt(1234.5, 1), '1234,5'); // en español, los números de 4 cifras van sin punto de miles
  assert.equal(fmt(12345), '12.345');
  assert.equal(fmt(-0.001, 2), '0,00', 'sin «-0»');
  assert.equal(fdate('2026-12-13'), '13 dic 2026');
  assert.equal(fdate('2026-12-13', 'num'), '13/12/2026');
  assert.equal(fdate(Date.UTC(2026, 5, 1, 12), 'time', 'Africa/Casablanca'), '13:00');
  assert.equal(fdate(null), '—');
  assert.equal(month(0), 'ene');
  assert.equal(toNum('1,5'), 1.5);
  assert.equal(toNum('1.5'), 1.5, 'también con punto');
  assert.ok(Number.isNaN(toNum('')));
  assert.equal(parseValue('sí'), true);
  LANGS.en = 'English';
  try {
    useDict('en', {});
    assert.equal(fmt(1234.5, 1), '1,234.5');
    assert.equal(fdate('2026-12-13'), 'Dec 13, 2026');
    assert.equal(month(0), 'Jan');
    assert.equal(toNum('1,500'), 1500, 'en inglés la coma es de miles');
    assert.equal(toNum('1.5'), 1.5);
    assert.equal(systemLang(['en-GB', 'es-ES']), 'en');
  } finally { delete LANGS.en; useDict('es', ES); }
  assert.equal(systemLang(['de-DE']), 'es', 'sin ese idioma, español');
});

test('findKeys: encuentra qué texto quiere corregir quien sugiere una traducción', () => {
  useDict('es', ES);
  assert.deepEqual(findKeys('Fecha de salida'), ['cal.start']);
  assert.deepEqual(findKeys('x'), []);
  assert.ok(findKeys('bochorno').includes('cal.muggy'));
});
