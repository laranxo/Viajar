// Qué zonas de los mapas detallados pisa la ruta: para ofrecer solo esas al descargar «las de mi ruta», en «¿Listo para
// desconectar?» y al entrar en Navegar, y no las de todo el país (de Algeciras a Tánger no hace falta Canarias).
import {cachedRoute, legLine, lineInBox} from './geo.js';

/** Margen en grados de un tramo sin km reales, como parte de su largo en línea recta: la carretera da rodeos. */
const DETOUR = 0.2;

/** Para la ruta R (compute()), función que dice si pasa por una zona de mapa {bbox} (sin bbox, sí). */
export function routeZoneTest(R) {
  // de un ferri, solo sus puertos
  const lines = R.legs.flatMap(r => r.l.terrain === 'ferry' ? [[[r.A], 0], [[r.B], 0]]
    : [[legLine(r.l), cachedRoute(r.l)?.geom?.length ? 0 : Math.max(0.3, Math.hypot(r.A.lat - r.B.lat, r.A.lon - r.B.lon) * DETOUR)]]);
  return m => !m.bbox || lines.some(([l, pad]) => lineInBox(l, m.bbox.map((x, i) => i < 2 ? x - pad : x + pad)));
}
