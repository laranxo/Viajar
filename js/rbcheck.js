// Asistente de revisión del roadbook (fase 8 del editor de roadbooks, Manu 2026-12-21): antes de salir, lo que
// conviene mirar en tus viñetas. Giros fuertes de la pista sin viñeta, viñetas cuya flecha dice lo contrario que la
// pista, viñetas casi encima de otra, tramos largos sin ninguna, propuestas sin revisar y viñetas sin texto. Sin DOM.
import {findTurns, turnKind, isCurve, TURN_NEAR} from './rbgen.js';
import {tulipOf} from './tulip.js';

/** Flechas de giro y hacia qué lado giran (L izquierda, R derecha): una viñeta así debe girar como la pista. */
const SIDE = {'⬅': 'L', '↖': 'L', '↙': 'L', '↩': 'L', '➡': 'R', '↗': 'R', '↘': 'R', '↪': 'R'};
/** Iconos que ya lo dicen todo sin texto: flechas, salida y llegada, rotonda, recto. */
const SAYS = new Set([...Object.keys(SIDE), '⬆', '🏁', '🔄', '🛣']);
/**
 * Umbrales: giro de la pista que pide viñeta (grados, el doble que el del perfil Overland: los que de verdad se notan)
 * y lo cerca que debe estar (km); dos viñetas casi encima (km); y el giro contrario que se avisa (grados).
 */
export const CHECK = {turn: 70, near: 0.08, close: 0.03, against: 30};

/**
 * Lo que conviene revisar en las viñetas rows (rbedit.rbRowsOf, en orden de km) de la pista T: [{k, km, id?, …}] en
 * orden de km. maxGap: km sin viñetas que se avisan (Infinity: nunca); osm: los cruces descargados; no: lo descartado.
 * k: 'turn' (giro sin viñeta: kind, side, icon), 'side' (la flecha dice lo contrario), 'close' (casi encima de la
 * anterior), 'gap' (más de maxGap km sin viñetas: to), 'auto' (propuesta sin revisar) y 'empty' (sin texto).
 */
export function rbCheck(rows, T, {maxGap = Infinity, osm = null, no = []} = {}) {
  if (!T?.total) return [];
  const out = [], near = list => x => list.some(r => Math.abs(r.km - x.km) <= TURN_NEAR); // una viñeta en el sitio del giro lo cubre
  // los giros que ya descartaste (✕) o que el mapa dice que son curvas (sin cruce) no se vuelven a pedir
  for (const x of findTurns(T, {angle: CHECK.turn, minGap: CHECK.near * 2})) {
    if (x.km < CHECK.near || x.km > T.total - CHECK.near || near(rows)(x) || near(no || [])(x) || isCurve(osm, x.km)) continue;
    out.push({k: 'turn', km: x.km, kind: x.kind, side: x.side, icon: x.icon});
  }
  // tramos largos sin viñetas, también desde la salida y hasta la llegada
  [0, ...rows.map(r => r.km), T.total].forEach((km, i, a) => { if (i && km - a[i - 1] > maxGap) out.push({k: 'gap', km: a[i - 1], to: km}); });
  rows.forEach((r, i) => {
    const side = SIDE[r.icon], d = side && tulipOf(T, r.km, osm);
    if (d && Math.abs(d.t) >= CHECK.against && turnKind(d.t).side !== side) out.push({k: 'side', km: r.km, id: r.id, t: d.t});
    if (i && r.km - rows[i - 1].km < CHECK.close) out.push({k: 'close', km: r.km, id: r.id});
    if (r.auto) out.push({k: 'auto', km: r.km, id: r.id});
    else if (!SAYS.has(r.icon) && !String(r.text ?? r.name ?? '').trim()) out.push({k: 'empty', km: r.km, id: r.id});
  });
  return out.sort((a, b) => a.km - b.km);
}
