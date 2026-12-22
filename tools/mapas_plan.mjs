// Qué zonas del mapa propio hay que recortar y cómo queda el índice publicado (lo usa .github/workflows/mapas.yml). Antes se
// rehacían todas cada vez que se añadía un país, y a quien ya tenía mapas bajados le salía «Actualizar» en todos (España
// son 515 MB). Ahora solo se recortan las zonas nuevas o cambiadas; el resto sigue con su archivo hasta la renovación.
//   node tools/mapas_plan.mjs plan <plan.json>                   → qué hacer (variables TODAS, ZONAS y PUBLICAR)
//   node tools/mapas_plan.mjs indice <plan.json> <hechas.json> <index.json>
import {readFileSync, writeFileSync} from 'node:fs';

const HF = 'https://huggingface.co/';
/** Días tras los que una zona se rehace aunque no haya cambiado: solo cuenta si se perdió la renovación trimestral (en la
 *  cola de Actions, un push nuevo sustituye a la que esperaba); la recoge la siguiente publicación. */
const MAX_DAYS = 100;
/** Días desde una copia del mapa base (AAAAMMDD) hasta now. */
const daysOld = (build, now) => (now - Date.parse(String(build).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'))) / 864e5;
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
 * drop = archivos de zonas que ya no existen. all: todas otra vez (renovación); zones: además, estas (un código entero, o
 * el principio de varios: «US-»); measure: solo medir las elegidas (o todas), sin contar con lo publicado.
 */
export function planMaps(cfg, pub, files, {all = false, zones = [], measure = false, now = new Date()} = {}) {
  const make = [], keep = {}, picked = c => zones.some(p => cfg.countries[p] ? c === p : c.startsWith(p)); // «ES-N» no es también «ES-NO»
  for (const [code, z] of Object.entries(cfg.countries)) {
    const p = pub?.countries?.[code], build = p?.build || pub?.build;
    const redo = measure ? !zones.length || picked(code) : all || picked(code) || !valid(cfg, z, p) || !files.includes(p.file) || daysOld(build, now) > MAX_DAYS;
    if (redo) make.push({code, bbox: z.bbox, ...limits(cfg, z)});
    else if (!measure) keep[code] = {...p, build};
  }
  return {make, keep, generated: pub?.generated, drop: measure ? [] : files.filter(f => f.endsWith('.pmtiles') && !cfg.countries[f.slice(0, -8)])};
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

/**
 * JSON de una dirección de Hugging Face; null si no existe. Con HF_TOKEN: sin él, el límite va por IP y las de Actions son
 * compartidas. Si está saturado se reintenta; si sigue fallando, para el workflow: sin índice se reharía todo.
 */
export async function getJson(url, {wait = 20000, tries = 5} = {}) {
  const token = process.env.HF_TOKEN;
  for (let i = 1; ; i++) {
    const r = await fetch(url, {headers: token ? {authorization: `Bearer ${token}`} : {}}).catch(e => ({status: 0, why: e.message}));
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (i >= tries || r.status && r.status !== 429 && r.status < 500) throw new Error(`${url}: ${r.why || 'HTTP ' + r.status}`);
    await new Promise(res => setTimeout(res, wait * i));
  }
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
    const plan = read(planFile), made = read(madeFile);
    const generated = !Object.keys(made).length && plan.generated || new Date().toISOString().slice(0, 10); // sin mapas nuevos, la fecha de antes
    writeFileSync(indexFile, JSON.stringify(mapsIndex(cfg, plan.keep, made, env.BUILD, generated), null, 2) + '\n');
  } else { console.error('Uso: node tools/mapas_plan.mjs plan|indice …'); process.exit(1); }
}
