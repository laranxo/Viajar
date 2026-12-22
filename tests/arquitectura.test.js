// Reglas de capas de docs/ARQUITECTURA.md, para que el orden del código no se pierda con el tiempo:
// - los módulos de «Motor de cálculo y lógica (sin DOM)» de docs/MODULOS.md no tocan la página, la red ni el
//   almacenamiento, ni importan piezas de interfaz o pantallas;
// - solo el modelo, el guardado y las cachés de la red escriben en store.js: las pantallas y la lógica, no;
// - las pantallas (js/views/) solo las carga main.js (o otra pantalla);
// - no hay importaciones en círculo.
// Si una regla falla, se arregla el código (o, si el módulo cambió de papel, su sección en docs/MODULOS.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const url = f => new URL('../' + f, import.meta.url);
const read = f => readFileSync(url(f), 'utf8');
const FILES = ['js/', 'js/views/'].flatMap(d => readdirSync(url(d)).filter(f => f.endsWith('.js')).map(f => d + f));
const SRC = Object.fromEntries(FILES.map(f => [f, read(f)]));

/** Código sin comentarios ni textos entre comillas (las URL y los textos no cuentan como uso). */
const code = f => SRC[f].replace(/\/\*[\s\S]*?\*\//g, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''")
  .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
/** Módulos que importa f (rutas desde la raíz), solo los estáticos. */
const IMPORTS = Object.fromEntries(FILES.map(f => [f,
  [...SRC[f].matchAll(/^import\s[^;]*?from\s+'(\.{1,2}\/[^']+\.js)'/gms)].map(m => join(f, '..', m[1]))]));

/** Módulos de una sección de docs/MODULOS.md (por el principio de su título). */
const SECTIONS = read('docs/MODULOS.md').split(/^## /m);
function section(title) {
  const s = SECTIONS.find(x => x.startsWith(title));
  assert.ok(s, `docs/MODULOS.md no tiene la sección «${title}»`);
  return [...new Set([...s.matchAll(/`(js\/[\w/]+\.js)`/g)].map(m => m[1]))];
}
const LOGIC = section('Motor de cálculo'), UI = new Set([...section('Piezas de interfaz'), ...section('Pantallas')]);
/** El almacenamiento: la lógica lo recibe ya leído (model.js) y no escribe. */
const STORAGE = ['js/store.js', 'js/local.js'];

/** Módulos que incumplen cada regla: [archivo, detalle]. */
const G = /\b(document|window|navigator|localStorage|sessionStorage|location|matchMedia|fetch|XMLHttpRequest|indexedDB|addEventListener|requestAnimationFrame)\b/g;
const RULES = {
  'la lógica sin DOM no toca la página, la red ni el almacenamiento': () =>
    LOGIC.map(f => [f, [...new Set(code(f).match(G) || [])]]),
  'la lógica sin DOM no importa piezas de interfaz, pantallas ni el almacenamiento': () =>
    LOGIC.map(f => [f, IMPORTS[f].filter(x => UI.has(x) || STORAGE.includes(x))]),
  'las pantallas no importan store.js': () =>
    FILES.filter(f => f.startsWith('js/views/')).map(f => [f, IMPORTS[f].filter(x => x === 'js/store.js')]),
  'las pantallas solo las importan main.js y otras pantallas': () =>
    FILES.filter(f => !f.startsWith('js/views/') && f !== 'js/main.js').map(f => [f, IMPORTS[f].filter(x => x.startsWith('js/views/'))]),
  'no hay importaciones en círculo': () => cycles().map(c => [c[0], [c.join(' → ')]]),
};

/** Ciclos de importación: cada uno como lista de módulos que vuelve al primero. */
function cycles() {
  const out = [], state = {}, stack = [];
  const visit = f => {
    state[f] = 1; stack.push(f);
    for (const g of IMPORTS[f] || []) {
      if (state[g] === 1) out.push(stack.slice(stack.indexOf(g)).concat(g));
      else if (!state[g]) visit(g);
    }
    stack.pop(); state[f] = 2;
  };
  FILES.forEach(f => state[f] || visit(f));
  return out;
}

for (const [name, rule] of Object.entries(RULES)) test(name, () => assert.deepEqual(rule().filter(([, x]) => x.length), []));

// Playwright recibe la promesa, que siempre vale, y da la espera por cumplida al instante: la prueba seguía sin esperar (PR 276)
test('las pruebas de pantalla esperan con until(), no con waitForFunction de una función asíncrona', () => {
  const bad = readdirSync(url('tests/e2e/')).flatMap(f => read('tests/e2e/' + f).split('\n')
    .flatMap((l, i) => /waitForFunction\((async\b|[^,]*=>\s*import\()/.test(l) ? [`${f}:${i + 1}`] : []));
  assert.deepEqual(bad, []);
});
