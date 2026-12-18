// Huellas de los archivos de la app en sw.js (A-07): con ellas, una versión nueva solo descarga lo que cambió y copia
// el resto de la caché de la anterior. Uso: npm run huellas (lo comprueba npm test). Los datos (data/) no llevan huella:
// cambian sin versión nueva y se ponen al día solos (red primero).
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Lista CORE de sw.js. */
export const coreOf = sw => JSON.parse(sw.match(/const CORE = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
/** Huellas {archivo: sha-256 corto} de los archivos de CORE que no son datos. */
export const hashes = (sw, read = f => readFileSync(ROOT + f)) => Object.fromEntries(coreOf(sw).filter(u => !u.startsWith('data/'))
  .map(u => [u, createHash('sha256').update(read(u === './' ? 'index.html' : u)).digest('hex').slice(0, 12)]));
/** sw.js con la línea de huellas al día. */
export const withHashes = sw => sw.replace(/const H = \{[^}]*\};/, `const H = ${JSON.stringify(hashes(sw), null, 1).replace(/\n /g, "\n  ")};`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = ROOT + 'sw.js', sw = readFileSync(f, 'utf8'), out = withHashes(sw);
  if (out !== sw) writeFileSync(f, out);
  console.log(out === sw ? 'huellas al día' : 'huellas actualizadas en sw.js');
}
