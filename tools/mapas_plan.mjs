// Qué zonas del mapa propio hay que recortar y cómo queda el índice publicado (lo usa .github/workflows/mapas.yml). Antes se
// rehacían todas cada vez que se añadía un país, y a quien ya tenía mapas bajados le salía «Actualizar» en todos (España
// son 515 MB). Ahora solo se recortan las zonas nuevas o cambiadas; el resto sigue con su archivo hasta la renovación.
//   node tools/mapas_plan.mjs plan <plan.json>                   → qué hacer (variables TODAS, ZONAS y PUBLICAR)
//   node tools/mapas_plan.mjs indice <plan.json> <hechas.json> <index.json>
import {readFileSync, writeFileSync} from 'node:fs';

const HF = 'https://huggingface.co/';
/** Zoom y tamaño máximos (bytes) que pide la configuración para una zona. */
const limits = (cfg, z) => ({top: z.maxzoom ?? cfg.maxzoom, lim: (z.maxMB ?? cfg.maxMB) * 1e6});
/** ¿Vale para la zona z lo ya publicado p? (el mismo recorte, zoom y tope; las de antes de apuntar «top» y «lim», si caben) */
function valid(cfg, z, p) {
  const {top, lim} = limits(cfg, z);
  return !!p && String(p.bbox) === String(z.bbox) && p.maxzoom <= top && p.bytes <= lim && (p.top ?? top) === top && (p.lim ?? lim) === lim;
}

/**
 * Reparte las zonas de tools/mapas.json (cfg) según el índice publicado (pub, o null) y los archivos que hay de verdad en
 * el repositorio de datos (files): make = [{code, bbox, top, lim}] por recortar, keep = {código: ficha} que se quedan y
 * drop = archivos de zonas que ya no existen. all: todas otra vez (renovación); zones: además, estas (vale el principio
 * del código); measure: solo medir las elegidas (o todas), sin contar con lo publicado.
 */
export function planMaps(cfg, pub, files, {all = false, zones = [], measure = false} = {}) {
  const make = [], keep = {}, picked = c => zones.some(p => c.startsWith(p));
  for (const [code, z] of Object.entries(cfg.countries)) {
    const p = pub?.countries?.[code], redo = measure ? !zones.length || picked(code) : all || picked(code) || !valid(cfg, z, p) || !files.includes(p.file);
    if (redo) make.push({code, bbox: z.bbox, ...limits(cfg, z)});
    else if (!measure) keep[code] = {...p, build: p.build || pub.build};
  }
  return {make, keep, drop: measure ? [] : files.filter(f => f.endsWith('.pmtiles') && !cfg.countries[f.slice(0, -8)])};
}

/**
 * Índice que lee la app: las zonas que se quedan (keep) y las recién hechas (made: {código: {bytes, maxzoom}}) en el orden
 * de la configuración, con los nombres de ahora. «build» arriba es la copia más antigua que queda, para no decir en la app
 * que un mapa es más nuevo de lo que es; cada zona lleva además la suya.
 */
export function mapsIndex(cfg, keep, made, build, generated) {
  const countries = {};
  for (const [code, z] of Object.entries(cfg.countries)) {
    const m = made[code], k = keep[code];
    if (!m && !k) continue;
    const {bytes, maxzoom} = m || k;
    countries[code] = {name: z.name, country: z.country || code, file: `${code}.pmtiles`, bytes, maxzoom, bbox: z.bbox, build: m ? build : k.build, ...limits(cfg, z)};
  }
  return {build: Object.values(countries).map(x => x.build).sort()[0] || build, generated, source: 'Protomaps, mapa base diario a partir de OpenStreetMap',
    url: 'https://docs.protomaps.com/basemaps/downloads', license: 'ODbL · © colaboradores de OpenStreetMap', countries};
}

/** JSON de una dirección de Hugging Face; null si no existe. Otro fallo para el workflow: sin índice se reharía todo. */
async function getJson(url) {
  const r = await fetch(url);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , cmd, planFile, madeFile, indexFile] = process.argv, read = f => JSON.parse(readFileSync(f, 'utf8'));
  const cfg = read(new URL('mapas.json', import.meta.url)), env = process.env;
  if (cmd === 'plan') {
    const zones = (env.ZONAS || '').split(',').map(s => s.trim()).filter(Boolean), measure = env.PUBLICAR !== 'true';
    const [pub, info] = measure ? [] : await Promise.all([getJson(`${HF}datasets/${cfg.repo}/resolve/main/index.json`), getJson(`${HF}api/datasets/${cfg.repo}`)]);
    const plan = planMaps(cfg, pub, (info?.siblings || []).map(s => s.rfilename), {all: env.TODAS === 'true', zones, measure});
    writeFileSync(planFile, JSON.stringify(plan));
    console.log(`Por recortar: ${plan.make.map(z => z.code).join(', ') || 'nada'} · se quedan ${Object.keys(plan.keep).length} · se borran: ${plan.drop.join(', ') || 'ninguna'}`);
  } else if (cmd === 'indice') {
    writeFileSync(indexFile, JSON.stringify(mapsIndex(cfg, read(planFile).keep, read(madeFile), env.BUILD, new Date().toISOString().slice(0, 10)), null, 2) + '\n');
  } else { console.error('Uso: node tools/mapas_plan.mjs plan|indice …'); process.exit(1); }
}
