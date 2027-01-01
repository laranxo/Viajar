// Idiomas: los textos de las pantallas salen de locales/<idioma>.json (js/i18n.js), no del código.
// - Ningún archivo de js/ tiene textos a la vista escritos en español dentro del código.
// - Cada clave usada existe en es.json y cada clave de es.json se usa.
// - Los demás idiomas tienen las mismas claves y los mismos {valores} que el español.
// - Seudolocalización: con todos los textos marcados ⟦…⟧, las pantallas pasadas no enseñan claves ni {valores} sueltos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {literals} from './jsscan.mjs';
import {fresh} from './helpers.mjs';
import {t, useDict, LANGS, systemLang, findKeys, labels} from '../js/i18n.js';
import {fmt, fdate, DATE, month, toNum, inputNum, parseValue, curName} from '../js/util.js';
import {feedbackContent} from '../js/feedback.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ES = JSON.parse(read('locales/es.json'));
const JS = [...readdirSync(new URL('../js', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'js/' + f),
  ...readdirSync(new URL('../js/views', import.meta.url)).map(f => 'js/views/' + f)];

/** Todos los archivos tienen ya sus textos en locales/ (fase 0 terminada): ninguno puede volver a escribirlos en el código. */
const DONE = JS;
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
    for (const m of src.matchAll(/\b(?:th?|tmd)\(\s*'([\w.-]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\b(?:th?|tmd)\(\s*`([\w.-]+)\$\{/g)) prefixes.add(m[1]);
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

test('siempre «ruta», nunca «escenario», en los cinco idiomas (Manu 2027-01-01)', () => {
  const word = {es: /escenario/i, en: /scenario/i, fr: /scénario/i, de: /szenari/i, it: /scenari/i};
  const money = ['tour.inicio.7', 'hq.panel.dinero.use']; // «three budget scenarios»: optimista, probable y desfavorable
  for (const [l, re] of Object.entries(word)) {
    const bad = Object.entries(JSON.parse(readFileSync(new URL(`../locales/${l}.json`, import.meta.url)))).filter(([k, v]) => re.test(JSON.stringify(v)) && !money.includes(k));
    assert.deepEqual(bad.map(x => x[0]), [], l);
  }
});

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
    const screens = ['calendario', 'panel', 'escenarios', 'ruta', 'mapa', 'fronteras', 'papeles', 'hoy', 'enruta', 'diario', 'presupuesto', 'gastos', 'vehiculo', 'combustible', 'mantenimiento', 'paises', 'datos', 'ajustes', 'ayuda'];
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

/** Números que pasan por un campo y vuelven: consumos, cambios, coordenadas y cifras de miles. */
const ROUND = [0, 1.15, 7.5, 1.234, 10.946, 1200.5, 95000, 1234567, -9.123456, 42.881, 0.05];
test('formatos con Intl según el idioma: números, fechas, meses y números escritos', () => {
  useDict('es', ES);
  assert.equal(fmt(1234.5, 1), '1234,5'); // en español, los números de 4 cifras van sin punto de miles
  assert.equal(fmt(12345), '12.345');
  assert.equal(fmt(-0.001, 2), '0,00', 'sin «-0»');
  assert.equal(fdate('2026-12-13'), '13 dic 2026');
  assert.equal(fdate('2026-12-13', 'stamp').replace(/\d\d:\d\d/, 'hh:mm'), '13 dic 2026, hh:mm', 'con hora: la misma fecha y la hora detrás');
  assert.equal(fdate('primavera 2025'), 'primavera 2025', 'un texto que no es fecha sale tal cual');
  assert.ok(!Object.keys(DATE).some(k => DATE[k].month === 'numeric'), 'una sola forma: el mes siempre con letras (Manu 2026-12-20)');
  assert.equal(fdate(Date.UTC(2026, 5, 1, 12), 'time', 'Africa/Casablanca'), '13:00');
  assert.equal(fdate(null), '—');
  assert.equal(month(0), 'ene');
  assert.equal(toNum('1,5'), 1.5);
  assert.equal(toNum('1.5'), 1.5, 'también con punto');
  assert.ok(Number.isNaN(toNum('')));
  assert.equal(toNum('1.200,50'), 1200.5, 'con los dos, el último es el decimal'); assert.equal(toNum('1.500.000'), 1500000);
  assert.ok(Number.isNaN(toNum('aprox 300')));
  assert.equal(inputNum(1.15), '1,15', 'un campo enseña el decimal del idioma'); assert.equal(inputNum(1234567.5), '1234567,5', 'sin puntos de miles');
  assert.equal(inputNum(null), ''); assert.equal(inputNum(undefined), ''); assert.equal(inputNum('abc'), 'abc'); assert.equal(inputNum(0), '0');
  for (const n of ROUND) assert.equal(toNum(inputNum(n)), n, `al guardar sin tocarlo, ${n} sigue igual`);
  assert.equal(parseValue('sí'), true);
  try {
    useDict('en', {});
    assert.equal(fmt(1234.5, 1), '1,234.5');
    assert.equal(fdate('2026-12-13'), 'Dec 13, 2026');
    assert.equal(month(0), 'Jan');
    assert.equal(inputNum(1.15), '1.15');
    for (const n of ROUND) assert.equal(toNum(inputNum(n)), n, `en inglés, ${n} sigue igual`);
    assert.equal(toNum('1,500'), 1500, 'en inglés la coma seguida de 3 cifras es de miles');
    assert.equal(toNum('12,5'), 12.5, 'con el teclado en español y la app en inglés, «12,5» no es 125');
    assert.equal(toNum('12,50'), 12.5); assert.equal(toNum('1,200.50'), 1200.5); assert.ok(Number.isNaN(toNum('1,2,3')));
    assert.equal(toNum('1.5'), 1.5);
    assert.equal(systemLang(['en-GB', 'es-ES']), 'en');
    assert.equal(systemLang(['fr-CA', 'en-GB']), 'fr');
    useDict('de', {});
    assert.equal(fmt(1234.5, 1), '1.234,5', 'en alemán, punto de miles también con 4 cifras');
    assert.equal(fdate('2026-12-13'), '13. Dez. 2026');
    assert.equal(month(0), 'Jan');
    for (const n of ROUND) assert.equal(toNum(inputNum(n)), n, `en alemán, ${n} sigue igual`);
    assert.equal(toNum('1,5'), 1.5, 'en alemán la coma es decimal');
    assert.equal(systemLang(['de-AT', 'en-GB']), 'de');
    useDict('it', {});
    assert.equal(fmt(12345.5, 1), '12.345,5', 'en italiano, punto de miles y coma decimal');
    assert.equal(fdate('2026-12-13'), '13 dic 2026');
    assert.equal(toNum('1,5'), 1.5, 'en italiano la coma es decimal');
    assert.equal(systemLang(['it-CH', 'en-GB']), 'it');
  } finally { useDict('es', ES); }
  assert.equal(systemLang(['pt-PT']), 'es', 'sin ese idioma, español');
});

test('findKeys: encuentra qué texto quiere corregir quien sugiere una traducción', () => {
  useDict('es', ES);
  assert.deepEqual(findKeys('Fecha de salida'), ['cal.start', 'hq.calendario.salida.t'], 'todas las claves con ese texto');
  assert.deepEqual(findKeys('x'), []);
  assert.ok(findKeys('bochorno').includes('cal.muggy'));
});

test('el diario por defecto sale en el idioma de la app, aunque se guardara en español (C-05)', async () => {
  const M = await import('../js/model.js'), {jName, journal} = M;
  const old = JSON.parse(JSON.stringify(fresh())); // un estado guardado por una versión anterior
  old.journals = [{id: 'j1', name: 'Mi viaje', scenario: null, created: '2026-01-01'}, {id: 'j2', name: 'Cabo Norte', scenario: null, created: '2026-01-01'}]; old.journalId = 'j1';
  fresh(old);
  assert.deepEqual(M.S.journals.map(j => j.name), ['', 'Cabo Norte'], 'el nombre por defecto no se guarda escrito');
  const EN = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url)));
  try {
    useDict('en', EN);
    assert.equal(jName(journal()), 'My trip'); assert.equal(jName(M.S.journals[1]), 'Cabo Norte');
  } finally { useDict('es', ES); }
  assert.equal(jName(journal()), 'Mi viaje');
  fresh(); assert.equal(journal().name, '', 'uno nuevo nace sin nombre');
});

test('las tareas de mantenimiento del ejemplo guardadas en español salen traducidas; las tuyas, tal cual (C-06)', async () => {
  const {defaultMaint, genericMaint, shownTask} = await import('../js/maint.js');
  const iveco = defaultMaint().tasks[0], coche = genericMaint('coche').tasks[0], mine = {...iveco, name: 'Aceite Motul', parts: 'filtro X'};
  const EN = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url)));
  try {
    useDict('en', EN);
    const a = shownTask(iveco), b = shownTask(coche), c = shownTask(mine);
    assert.equal(a.name, EN[`maint.task.${iveco.id}`]); assert.equal(a.src, t('maint.src', {page: iveco.page}));
    assert.equal(b.name, EN[`maint.gen.${coche.id}`]); assert.equal(b.src, EN['maint.genSrc']);
    assert.deepEqual([c.name, c.parts], ['Aceite Motul', 'filtro X']);
  } finally { useDict('es', ES); }
});

test('«Mi viaje» por defecto se reconoce en todos los idiomas de la app (ownName)', async () => {
  const {ownName} = await import('../js/model.js');
  for (const l of Object.keys(LANGS)) {
    const d = JSON.parse(read(`locales/${l}.json`))['j.default'];
    assert.equal(ownName(d), '', `${l}: «${d}» debe estar en DEFAULT_JOURNAL de js/model.js`); // i18n: no
  }
});
