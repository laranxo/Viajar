// La documentación para quien cambia el código (docs/ y CONTRIBUTING.md) no puede quedarse atrás:
// - cada módulo de js/ sale en docs/MODULOS.md (y ninguno de los que nombra ha desaparecido);
// - cada workflow de .github/workflows/ y cada sección de data/db.json salen en docs/;
// - los enlaces entre documentos apuntan a archivos que existen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';

const url = f => new URL('../' + f, import.meta.url);
const read = f => readFileSync(url(f), 'utf8');
const list = (dir, ext) => readdirSync(url(dir)).filter(f => f.endsWith(ext)).map(f => dir + f);
const DOCS = ['README.md', 'CONTRIBUTING.md', ...list('docs/', '.md')];
const ALL = DOCS.map(read).join('\n');

test('cada módulo de js/ está en docs/MODULOS.md, y lo que nombra existe', () => {
  const doc = read('docs/MODULOS.md');
  const files = [...list('js/', '.js'), ...list('js/views/', '.js')];
  assert.deepEqual(files.filter(f => !doc.includes('`' + f + '`')), [], 'módulos sin documentar en docs/MODULOS.md');
  const named = [...doc.matchAll(/`(js\/[\w/]+\.js)`/g)].map(m => m[1]);
  assert.deepEqual(named.filter(f => !existsSync(url(f))), [], 'docs/MODULOS.md nombra módulos que ya no existen');
});

test('cada workflow de GitHub Actions está documentado', () => {
  const missing = readdirSync(url('.github/workflows/')).filter(f => !ALL.includes('`' + f + '`'));
  assert.deepEqual(missing, []);
});

test('cada sección de data/db.json está en docs/DATOS.md', () => {
  const doc = read('docs/DATOS.md');
  const keys = Object.keys(JSON.parse(read('data/db.json')));
  assert.deepEqual(keys.filter(k => !doc.includes('`' + k + '`')), []);
});

test('los enlaces de la documentación llevan a archivos que existen', () => {
  const broken = [];
  for (const f of DOCS) {
    for (const [, target] of read(f).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(target)) continue; // https:, mailto:…
      const path = normalize(join(dirname(f), target));
      if (!existsSync(url(path))) broken.push(`${f} → ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});
