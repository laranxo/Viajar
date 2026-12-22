// Huellas de los archivos de la app en sw.js (A-07): con ellas, una versión nueva solo descarga lo que cambió y copia
// el resto de la caché de la anterior. Uso: npm run huellas (lo comprueba npm test). Las de los datos que baja la app van
// aparte, en data/huellas.json: cambian sin versión nueva y sw.js las consulta al abrir para bajar solo los que cambiaron.
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Lista CORE de sw.js. */
export const coreOf = sw => JSON.parse(sw.match(/const CORE = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
/** Idiomas que sw.js guarda solo si se usan. */
export const langsOf = sw => JSON.parse(sw.match(/const LANGS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
/** Huella corta de un contenido (la misma cuenta que stamped() en sw.js). */
export const shortHash = body => createHash('sha256').update(body).digest('hex').slice(0, 12);
const hash = f => shortHash(readFileSync(ROOT + f));
/** Huellas {archivo: sha-256 corto} de los archivos de la app que no son datos: los de CORE y los textos de cada idioma. */
export const hashes = sw => Object.fromEntries([...coreOf(sw).filter(u => !u.startsWith('data/')), ...langsOf(sw).map(l => `locales/${l}.json`)]
  .map(u => [u, hash(u === './' ? 'index.html' : u)]));
/** data/huellas.json: las de los datos que baja la app (no data/db.json ni sus
 *  traducciones enteras, que son para las herramientas; ni data/pro.json, que se edita a mano en GitHub y se pide siempre). */
export const dataHashes = () => JSON.stringify(Object.fromEntries([...['map.json', 'rutas.json'],
  ...['db', 'offline'].flatMap(d => readdirSync(ROOT + 'data/' + d).filter(f => f.endsWith('.json')).map(f => `${d}/${f}`))]
  .sort().map(f => ['data/' + f, hash('data/' + f)])), null, 1) + '\n';
/** sw.js con la línea de huellas al día. */
export const withHashes = sw => sw.replace(/const H = \{[^}]*\};/, `const H = ${JSON.stringify(hashes(sw), null, 1).replace(/\n /g, "\n  ")};`);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = ROOT + 'sw.js', sw = readFileSync(f, 'utf8'), out = withHashes(sw);
  if (out !== sw) writeFileSync(f, out);
  console.log(out === sw ? 'huellas al día' : 'huellas actualizadas en sw.js');
  writeFileSync(ROOT + 'data/huellas.json', dataHashes());
}
