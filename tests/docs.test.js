// La documentación para quien cambia el código (docs/ y CONTRIBUTING.md) no puede quedarse atrás:
// - cada módulo de js/ sale en docs/MODULOS.md (y ninguno de los que nombra ha desaparecido);
// - cada workflow de .github/workflows/ y cada sección de data/db.json salen en docs/;
// - los enlaces entre documentos apuntan a archivos que existen;
// - cada función exportada de js/ lleva su comentario.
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

test('cada función exportada de js/ lleva encima un comentario que dice qué hace', () => {
  const FN = /^\s*export (?:async )?function|^\s*export const \w+ = (?:\(|async\b|\w+ =>)/;
  const missing = [];
  for (const f of [...list('js/', '.js'), ...list('js/views/', '.js')]) {
    const lines = read(f).split('\n');
    lines.forEach((l, i) => {
      const prev = (lines[i - 1] || '').trim();
      if (FN.test(l) && !(prev.endsWith('*/') || prev.startsWith('//') || prev.startsWith('*'))) missing.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(missing, [], 'añade /** … */ encima de estas funciones');
});

// Líneas de más de LINE_MAX caracteres en js/: no se añaden más (A-23). Había LONG_LINES; al partir alguna, bájalo.
const LINE_MAX = 200, LONG_LINES = 297;
test(`no hay más líneas de ${LINE_MAX} caracteres en js/ que las que ya había`, () => {
  const long = ['js/', 'js/views/'].flatMap(d => readdirSync(url(d)).filter(f => f.endsWith('.js'))
    .flatMap(f => readFileSync(url(d + f), 'utf8').split('\n').map((l, i) => [...l].length > LINE_MAX ? `${d}${f}:${i + 1}` : null).filter(Boolean)));
  assert.ok(long.length <= LONG_LINES, `${long.length} líneas largas (máximo ${LONG_LINES}): parte las nuevas en varias líneas`);
});
