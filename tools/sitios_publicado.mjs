// Lee los sitios publicados en Hugging Face con el mismo código que la app (js/sitefiles.js): que se puedan pedir desde la
// web, que la lista y los archivos encajen y que en unas zonas conocidas haya sitios. Lo corre el workflow «Sitios publicados».
// Uso: node tools/sitios_publicado.mjs
import {fresh} from '../tests/helpers.mjs';
import {sitesFromFiles, SITES_INDEX} from '../js/sitefiles.js';
import {OPT_CATS} from '../js/sites.js';

/** Zonas [sur, oeste, norte, este] y cuántos sitios tiene que haber, muy por debajo de los que hay. */
const ZONES = {
  'Costa de Almería': [[36.6, -3, 37.3, -1.8], 100],
  'Marrakech y el Atlas': [[31, -8.5, 32, -7], 50],
  'Nuakchot': [[17.9, -16.2, 18.3, -15.8], 5],
  'Pirineos, los dos lados': [[42.3, -0.5, 43.2, 1.5], 300],
  'Utah': [[37, -111, 39, -109], 100]
};
const WEB = 'https://laranxo.github.io';
fresh(); // la app anota cada conexión en su estado

const r = await fetch(SITES_INDEX, {headers: {Origin: WEB}}), cors = r.headers.get('access-control-allow-origin');
console.log(`Lista: HTTP ${r.status}, ${(await r.arrayBuffer()).byteLength} bytes, permiso para la web: ${cors}`);
let bad = !r.ok || ![WEB, '*'].includes(cors);
for (const [name, [box, min]] of Object.entries(ZONES)) {
  let bytes = 0;
  const t0 = Date.now(), {date, items} = await sitesFromFiles([box], OPT_CATS, {ask: b => { bytes = b; return true; }}), by = {};
  for (const s of items) by[s.cat] = (by[s.cat] || 0) + 1;
  console.log(`${name}: ${items.length} sitios del ${date}, ${(bytes / 1e6).toFixed(1)} MB en ${Date.now() - t0} ms · ${Object.entries(by).map(x => x.join(' ')).join(', ')}`);
  if (items.length < min) { console.log(`  Faltan: al menos ${min}`); bad = true; }
}
if (bad) process.exitCode = 1;
