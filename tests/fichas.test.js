// La descripción de los mapas y del relieve en Hugging Face (tools/hf_fichas.py) nombra todos los países de
// tools/mapas.json, con el nombre de la app y sin la tabla «Dataset Viewer».
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const json = f => JSON.parse(readFileSync(join(root, f), 'utf8'));

test('las fichas de Hugging Face cuentan todos los países y zonas de tools/mapas.json', () => {
  const out = mkdtempSync(join(tmpdir(), 'fichas-'));
  execFileSync('python3', [join(root, 'tools/hf_fichas.py'), '--out', out]);
  const zones = json('tools/mapas.json').countries;
  const names = json('data/db.json').countries;
  const countries = [...new Set(Object.entries(zones).map(([k, z]) => z.country || k))];
  for (const name of ['mapas', 'relieve']) {
    const md = readFileSync(join(out, name, 'README.md'), 'utf8');
    assert.match(md, /^---\n[\s\S]*\nviewer: false\n[\s\S]*?\n---\n/, name + ': front matter con viewer: false');
    assert.match(md, /Xeito Overland/);
    assert.ok(md.includes(`**${countries.length} países en ${Object.keys(zones).length} zonas:**`), name + ': recuento');
    assert.deepEqual(countries.filter(c => !md.includes(names[c].name)), [], name + ': países que faltan');
  }
});
