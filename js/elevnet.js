// Alturas del relieve por la red: teselas Terrarium (AWS) y, si fallan, Open-Meteo, al ritmo que piden.
import {sleep} from './util.js';
import {t} from './i18n.js';
import {TERRAIN, tileOf, terrarium} from './relief.js';
import {net} from './net.js';

/** Error de una respuesta HTTP que no vale, con su código (429 = demasiadas peticiones). */
const httpError = status => Object.assign(new Error('HTTP ' + status), {status});

/** Lee un PNG a píxeles RGBA sin tocar el color (en el navegador; las pruebas con node lo cambian). */
export const png = {
  async pixels(blob) {
    const b = await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const c = new OffscreenCanvas(b.width, b.height).getContext('2d', {willReadFrequently: true});
    c.drawImage(b, 0, 0); b.close?.();
    return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
  }
};
const tiles = new Map(), TILE_CACHE = 40; // las últimas teselas de altura leídas (promesas de sus píxeles)
/** Píxeles de una tesela Terrarium; se guardan las últimas TILE_CACHE para los puntos siguientes del mismo tramo. */
function terrainTile(x, y) {
  const k = `${x}/${y}`;
  if (!tiles.has(k)) {
    const p = net('reliefAlt', TERRAIN.url(TERRAIN.z, x, y)).then(async r => { if (!r.ok) throw httpError(r.status); return png.pixels(await r.blob()); });
    p.catch(() => tiles.delete(k)); // una tesela que falló se vuelve a pedir la próxima vez
    tiles.set(k, p);
    if (tiles.size > TILE_CACHE) tiles.delete(tiles.keys().next().value);
  }
  return tiles.get(k);
}

/**
 * Fuentes de alturas, por orden: las teselas de AWS Terrain Tiles (sin límite ni clave, con CORS) y, si falla una tanda,
 * Open-Meteo (Copernicus DEM de 90 m, gratis sin clave para uso no comercial). Open-Meteo va de respaldo porque cuenta cada
 * punto como una llamada (5.000 por hora y 10.000 al día por conexión): el perfil de una ruta larga gastaba el cupo y el
 * tiempo en ruta, que sale del mismo sitio, se quedaba en «429». OpenTopoData no vale: no manda CORS y el navegador la bloquea.
 * get(puntos) devuelve una altura por punto o lanza un error (con status si es HTTP).
 */
/** Consulta de alturas de Open-Meteo para los puntos [{lat, lon}] (también la usa el comprobador de conexiones). */
export const meteoElevUrl = p => `https://api.open-meteo.com/v1/elevation?latitude=${p.map(x => x.lat).join(',')}&longitude=${p.map(x => x.lon).join(',')}`;
const ELEVATION = [
  {src: 'terrain', get: p => Promise.all(p.map(async q => { const T = tileOf(q); return terrarium(await terrainTile(T.x, T.y), T.px, T.py); }))},
  {src: 'open-meteo', paced: true, url: meteoElevUrl,
    async get(p) { const r = await net('relief', this.url(p)); if (!r.ok) throw httpError(r.status); return (await r.json()).elevation; }}
];
/** Límite propio de puntos por minuto con Open-Meteo, y cuánto se deja descansar tras un 429 (las pruebas lo acortan). */
export const ELEVATION_LIMIT = {perMin: 500, minute: 60000};
let spent = [], busyUntil = 0; // [hora, puntos] pedidos a Open-Meteo en el último minuto; hasta cuándo no se le pide nada
/** Espera lo justo para no pasar de perMin puntos por minuto (Open-Meteo cuenta cada punto como una llamada). */
async function pace(E, n, onWait) {
  if (!E.paced) return;
  const {perMin, minute} = ELEVATION_LIMIT, now = Date.now();
  spent = spent.filter(([at]) => now - at < minute);
  if (spent.length && spent.reduce((a, [, k]) => a + k, 0) + n > perMin) {
    const ms = minute - (now - spent[0][0]) + 500;
    onWait?.(Math.ceil(ms / 1000));
    await sleep(ms);
    spent = [];
  }
  spent.push([Date.now(), n]);
}
/**
 * Alturas (m) de los puntos [{lat, lon}], de 100 en 100, de la primera fuente de ELEVATION que conteste. Si Open-Meteo
 * dice «demasiadas peticiones» (429), no se le vuelve a pedir en un rato: insistir solo alarga el bloqueo.
 * Devuelve {z, src} (src: la fuente o las dos, separadas por «+»). Si una tanda falla en todas, el error lleva el motivo de cada una.
 */
export async function elevations(points, onWait) {
  const z = [], used = new Set();
  for (let i = 0; i < points.length; i += 100) {
    const part = points.slice(i, i + 100), why = {}; // motivo de cada fuente, para verlos todos si fallan las dos
    let got = null;
    for (const E of ELEVATION) {
      if (E.paced && Date.now() < busyUntil) { why[E.src] = 'HTTP 429'; continue; } // i18n: no
      await pace(E, part.length, onWait);
      try {
        const v = await E.get(part);
        if (v?.length === part.length) { got = v; used.add(E.src); break; }
        why[E.src] = t('net.incomplete');
      } catch (e) {
        why[E.src] = e.message || t('net.noResp');
        if (E.paced && e.status === 429) busyUntil = Date.now() + ELEVATION_LIMIT.minute;
      }
    }
    if (!got) throw new Error(Object.entries(why).map(([k, v]) => `${k}: ${v}`).join('; ') || t('net.noElev'));
    z.push(...got.map(v => v == null ? null : Math.round(v)));
  }
  return {z, src: [...used].join('+')};
}
