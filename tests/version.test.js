// La versión de la app está en tres sitios que deben coincidir: package.json, js/install.js (la que ve el usuario)
// y sw.js (la que el service worker anuncia en el aviso «Hay una versión nueva»). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pick = (f, re) => { const m = re.exec(read(f)); assert.ok(m, `sin versión en ${f}`); return m[1]; };

test('package.json, install.js y sw.js tienen la misma versión', () => {
  const pkg = JSON.parse(read('package.json')).version;
  assert.equal(pick('js/install.js', /export const VERSION = '([^']+)'/), pkg);
  assert.equal(pick('sw.js', /const VERSION = '([^']+)'/), pkg);
});

test('el service worker encuentra la caché de la versión anterior (PREFIX sin número; se rompió al subir la caché en v2.266.0)', () => {
  const C = pick('sw.js', /const C = '([^']+)'/), P = pick('sw.js', /PREFIX = '([^']+)'/);
  assert.equal(P, 'xeito-overland-v');
  assert.match(C.slice(P.length), /^\d+$/, 'C = PREFIX + número: al ordenar, la más nueva primero');
});

test('el service worker no se activa solo: espera a que el usuario acepte', () => {
  const sw = read('sw.js');
  assert.equal((sw.match(/skipWaiting\(\)/g) || []).length, 1, 'un único skipWaiting()');
  assert.match(sw, /e\.data === 'skipWaiting'\) self\.skipWaiting\(\)/, 'y solo al recibir el mensaje');
});

test('todos los módulos de js/ están en la lista CORE de sw.js (para funcionar sin conexión)', () => {
  const sw = read('sw.js');
  const files = ['js/', 'js/views/'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => f.endsWith('.js')).map(f => d + f));
  assert.deepEqual(files.filter(f => !sw.includes(`'${f}'`)), []);
});

test('todo lo que carga index.html está en CORE de sw.js (iconos, estilos y scripts sin conexión)', () => {
  const sw = read('sw.js');
  const refs = [...read('index.html').matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m => m[1]);
  assert.ok(refs.includes('apple-touch-icon.png'));
  assert.deepEqual(refs.filter(f => !sw.includes(`'${f}'`)), []);
});

test('el nombre de la app es el mismo en todo lo que ve el usuario (cabecera, icono, instalación, textos)', async () => {
  const {APP_NAME} = await import('../js/util.js');
  const man = JSON.parse(read('manifest.webmanifest')), es = JSON.parse(read('locales/es.json'));
  assert.equal(man.name, APP_NAME);
  assert.equal(man.short_name, APP_NAME, 'nombre bajo el icono');
  assert.equal(es['app.name'], APP_NAME);
  assert.equal(pick('index.html', /<title[^>]*>([^<]+)</), APP_NAME);
  assert.equal(pick('index.html', /class="brand"[^>]*>([^<]+)</), APP_NAME);
  assert.equal(pick('index.html', /apple-mobile-web-app-title" content="([^"]+)"/), APP_NAME);
  // «Viajar» solo queda en la dirección web y el repositorio (laranxo.github.io/Viajar)
  for (const f of ['index.html', 'manifest.webmanifest', 'locales/es.json']) assert.doesNotMatch(read(f).replace(/github\.io\/Viajar/g, ''), /\bViajar\b/, f);
});

test('CHANGELOG.md: la versión actual tiene su apartado arriba, con fecha, cambios y sin repetir versiones', async () => {
  const {parseChangelog, cmpVersion} = await import('../js/changelog.js');
  const list = parseChangelog(read('CHANGELOG.md')), pkg = JSON.parse(read('package.json')).version;
  assert.equal(list[0]?.v, pkg, `falta «## ${pkg} · AAAA-MM-DD» arriba del todo en CHANGELOG.md`);
  for (const [i, e] of list.entries()) {
    assert.ok(e.items.length, `${e.v} sin cambios`);
    assert.ok(!isNaN(new Date(e.date)), `${e.v}: fecha ${e.date}`);
    if (i) assert.ok(cmpVersion(list[i - 1].v, e.v) > 0, `${list[i - 1].v} debe ir antes que ${e.v} y no repetirse`);
    if (i) assert.ok(list[i - 1].date >= e.date, `${e.v}: fechas fuera de orden`);
  }
  assert.ok(read('sw.js').includes("'CHANGELOG.md'"), 'CHANGELOG.md en CORE de sw.js (para verlo sin conexión)');
});

test('novedades: ordena versiones como números, quita «(PR n)» y filtra lo que trae una versión nueva', async () => {
  const {parseChangelog, cmpVersion, newerThan} = await import('../js/changelog.js');
  assert.ok(cmpVersion('2.100.0', '2.99.0') > 0);
  assert.equal(cmpVersion('2.30.1', '2.30.1'), 0);
  const list = parseChangelog('# Novedades\n- fuera de versión\n\n## 2.131.0 · 2026-12-14\n- Uno. (PR 70)\n- Dos (PR 71, PR 72)\n\n## 2.130.0 · 2026-12-13\n- Tres.\n');
  assert.deepEqual(list, [{v: '2.131.0', date: '2026-12-14', items: ['Uno.', 'Dos']}, {v: '2.130.0', date: '2026-12-13', items: ['Tres.']}]);
  assert.deepEqual(newerThan(list, '2.130.0').map(e => e.v), ['2.131.0']);
  const {changelogContent} = await import('../js/changelog.js');
  const box = String(changelogContent(list, 'Novedades'));
  assert.match(box, /<h3>2\.131\.0 .*<li>Uno\.<\/li><li>Dos<\/li>/s);
  assert.doesNotMatch(box, /PR 7/);
});

test('las huellas de sw.js están al día (una versión nueva solo descarga lo que cambia; A-07): npm run huellas', async () => {
  const {withHashes, hashes} = await import('../tools/huellas.mjs');
  const sw = read('sw.js');
  assert.ok(Object.keys(hashes(sw)).length > 100 && !Object.keys(hashes(sw)).some(u => u.startsWith('data/')), 'huellas de todo menos data/');
  assert.ok(withHashes(sw) === sw, 'huellas desactualizadas: ejecuta npm run huellas');
});

test('las huellas de los datos (data/huellas.json) están al día: con ellas la app solo baja los que cambiaron: npm run huellas', async () => {
  const {dataHashes} = await import('../tools/huellas.mjs');
  assert.ok(read('data/huellas.json') === dataHashes(), 'huellas desactualizadas: ejecuta npm run huellas');
  const h = JSON.parse(dataHashes());
  for (const f of ['data/db/core.json', 'data/db/europa.de.json', 'data/offline/ES.json', 'data/map.json', 'data/rutas.json']) assert.match(h[f], /^[0-9a-f]{12}$/, f);
  assert.ok(!h['data/pro.json'], 'lo publica el administrador a mano en GitHub: sin huella, se pide siempre');
  assert.ok(!h['data/db.json'], 'la base entera no la baja la app');
  const dir = new URL('../.github/workflows/', import.meta.url), writers = readdirSync(dir).filter(f => /git add .*\bdata\//.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.ok(writers.includes('mapa-ligero.yml'));
  for (const f of writers) assert.match(readFileSync(new URL(f, dir), 'utf8'), /tools\/huellas\.mjs[\s\S]*git add .*data\/huellas\.json/, `${f} cambia datos sin versión nueva: tiene que rehacer las huellas`);
});

test('sw.js no lleva en CORE los textos de los demás idiomas (cada uno baja el suyo), pero sí su lista y sus huellas', async () => {
  const {coreOf, langsOf, hashes} = await import('../tools/huellas.mjs'), {LANGS} = await import('../js/i18n.js');
  const sw = read('sw.js'), other = Object.keys(LANGS).filter(l => l !== 'es');
  assert.deepEqual(langsOf(sw), other);
  assert.deepEqual(coreOf(sw).filter(u => other.some(l => u.endsWith(`${l}.json`))), []);
  assert.ok(coreOf(sw).includes('locales/es.json'));
  for (const l of other) assert.ok(hashes(sw)[`locales/${l}.json`], l);
  assert.equal(pick('sw.js', /LANG_CACHE = '([^']+)'/), pick('js/i18n.js', /caches\?\.open\('([^']+)'/), 'la misma caché en los dos');
});

test('la caché nueva encuentra la anterior: PREFIX es el nombre sin número (si no, cada versión lo baja todo; A-07)', () => {
  const sw = read('sw.js'), c = pick('sw.js', /const C = '([^']+)'/), prefix = pick('sw.js', /PREFIX = '([^']+)'/);
  assert.match(c, /^xeito-overland-v\d+$/);
  assert.equal(prefix, 'xeito-overland-v', 'al subir la caché, cambia solo la línea de C');
  assert.ok(sw.includes('k.startsWith(PREFIX)'));
});
