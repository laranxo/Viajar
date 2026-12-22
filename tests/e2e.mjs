// Pruebas de pantalla en un navegador real (Playwright) a tamaño de móvil.
// Ejecutar: npm run e2e (Chromium, como Android) o npm run e2e:webkit (WebKit, el motor de Safari en iPhone).
// Necesita el paquete «playwright» instalado y el navegador correspondiente.
// Comprueba que todas las pantallas se pintan sin errores y los flujos principales: menú, En ruta,
// consumo real desde Gastos, alta de un país, validación de números y que cada paso de los tutoriales encuentra su elemento.
// Las pruebas están en tests/e2e/, un grupo por pantalla o tema. Cada grupo corre en su propio proceso, con su navegador
// y sus datos, y van varios a la vez (JOBS=1 para ir de uno en uno).
// Solo algunos grupos: node tests/e2e.mjs ruta mapas. Solo algunas pruebas: ONLY=texto (varios, separados por |).
import {spawn} from 'node:child_process';
import {readdir, readFile} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {inOrder, pool} from './e2epool.mjs';

const SELF = fileURLToPath(import.meta.url), DIR = new URL('./e2e/', import.meta.url);

/** Corre un grupo en este proceso: abre la app, pasa sus pruebas y comprueba que no quedó ningún error suelto. */
async function runGroup(name) {
  const {browser, server, hf, ok, go, errors, gc, assert} = await import('./e2e/comun.mjs');
  try {
    const {default: group} = await import(`./e2e/${name}.mjs`);
    await go('panel');
    await group();
    await ok(`sin errores de JavaScript ni avisos al contador en todo el grupo «${name}»`, async () => { assert.deepEqual(errors, []); assert.equal(gc.length, 0); }, true);
  } finally {
    await browser.close();
    server.close(); hf.close();
  }
}

/** Corre un grupo en un proceso aparte y enseña lo que dice con su nombre delante; devuelve sus fallos. */
function spawnGroup(name) {
  return new Promise(done => {
    const t0 = Date.now(), bad = [];
    const p = spawn(process.execPath, [SELF], {env: {...process.env, E2E_GROUP: name}, stdio: ['ignore', 'pipe', 'pipe']});
    for (const out of [p.stdout, p.stderr]) createInterface({input: out}).on('line', l => {
      console.log(`[${name}] ${l}`);
      if (l.startsWith('✗')) bad.push(`[${name}] ${l}`);
    });
    p.on('error', e => bad.push(`[${name}] ${e.message}`));
    p.on('close', (code, signal) => {
      if (code !== 0 && !bad.length) bad.push(`[${name}] se cortó antes de acabar (${signal || `código ${code}`})`);
      console.log(`[${name}] terminado en ${Math.round((Date.now() - t0) / 1000)} s`);
      done(bad);
    });
  });
}

/** Reparte los grupos pedidos (todos, si no se dice cuáles) y resume al final lo que ha fallado. */
async function main() {
  const all = (await readdir(DIR)).filter(f => f.endsWith('.mjs') && f !== 'comun.mjs').map(f => f.slice(0, -4));
  const asked = process.argv.slice(2), unknown = asked.filter(g => !all.includes(g));
  if (unknown.length) throw new Error(`No existe el grupo ${unknown.join(', ')}. Hay: ${all.join(', ')}`);
  let names = inOrder(asked.length ? asked : all);
  if (process.env.ONLY) { // sin abrir un navegador para los grupos que no tienen ninguna de esas pruebas
    const words = process.env.ONLY.split('|'), src = await Promise.all(names.map(g => readFile(new URL(`${g}.mjs`, DIR), 'utf8')));
    names = names.filter((g, i) => words.some(w => src[i].includes(w)));
    if (!names.length) throw new Error(`Ninguna prueba lleva «${process.env.ONLY}» en el nombre`);
  }
  const jobs = +process.env.JOBS || Math.max(1, Math.min(3, availableParallelism() - 1)); // un núcleo libre: sin él, las esperas fallan a ratos
  const bad = (await pool(names, jobs, spawnGroup)).flat();
  console.log(bad.length ? `\n${bad.length} fallos:\n${bad.join('\n')}` : `\n✓ ${names.length} grupos sin fallos`);
  if (bad.length) process.exitCode = 1;
}

await (process.env.E2E_GROUP ? runGroup(process.env.E2E_GROUP) : main());
