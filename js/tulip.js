// Dibujo del cruce de cada viñeta (fase 5 del editor de roadbooks, Manu 2026-12-21), como en los roadbooks de rally
// (el «tulip»): llegas desde abajo, la flecha gruesa es por dónde sigues y las líneas finas, los otros caminos del cruce.
// El giro sale de la pista; los otros caminos, de los cruces de OpenStreetMap descargados (js/rbosm.js). Sin DOM.
import {bearing} from './util.js';
import {pointAt} from './rbedit.js';
import {turn} from './rbgen.js';

/** Metros (en km) antes y después de la viñeta con los que se mide por dónde llegas y por dónde sigues. */
const SPAN = 0.03;
/** Un cruce de OpenStreetMap vale para la viñeta si está a menos de esto (km). */
const NEAR = 0.04;
/** Lo que se dibuja como cruce (lo demás de OSM, vados o puentes, no tiene ramales). */
const JUNCTION = new Set(['straight', 'fork', 'xturn', 'roundabout']);

/**
 * Dibujo de la viñeta en km de la pista T (follow.prepare): {t: giro en grados (0 recto, + derecha), arms: los otros
 * caminos (grados respecto a por dónde llegas), round: rotonda}, o null en la salida y la llegada (no hay cruce).
 * osm: los cruces descargados ({items}) o null; foot: a pie (cuentan los cruces con senderos, que en vehículo no lo son).
 */
export function tulipOf(T, km, osm = null, foot = false) {
  if (!T?.total || !(km > 2 * SPAN) || !(km < T.total - 2 * SPAN)) return null;
  // por dónde llegas y por dónde sigues, sin el trozo de junto a la viñeta (puede estar unos metros antes o después del vértice)
  const a = pointAt(T, km - 2 * SPAN), b = pointAt(T, km - SPAN / 2), c = pointAt(T, km + SPAN / 2), d = pointAt(T, km + 2 * SPAN);
  if (!a || !b || !c || !d) return null;
  let x = null;
  for (const it of osm?.items || []) if (JUNCTION.has(it.kind) && (foot || !it.foot) && Math.abs(it.km - km) < NEAR && (!x || Math.abs(it.km - km) < Math.abs(x.km - km))) x = it;
  return {t: Math.round(turn(bearing(a, b), bearing(c, d))), arms: (x?.arms || []).filter(Number.isFinite), round: x?.kind === 'roundabout'};
}

/** Punto a len del centro en la dirección deg (0 arriba, + a la derecha), con dos decimales. */
const at = (deg, len) => { const r = deg * Math.PI / 180; return [+(Math.sin(r) * len).toFixed(2), +(-Math.cos(r) * len).toFixed(2)]; };

/**
 * SVG del dibujo (solo números: nada del usuario entra en él). size: lado en px. Es un adorno del icono y del texto,
 * que ya dicen lo mismo: el lector de pantalla lo salta.
 */
export function tulipSvg(d, size = 44) {
  if (!d) return '';
  const r0 = d.round ? 7 : 0, line = (deg, len, w, cls) => { const [x0, y0] = at(deg, r0), [x, y] = at(deg, len);
    return `<line x1="${x0}" y1="${y0}" x2="${x}" y2="${y}" stroke-width="${w}" class="${cls}"/>`; };
  const [hx, hy] = at(d.t, 24), [lx, ly] = at(d.t - 150, 8), [rx, ry] = at(d.t + 150, 8);
  return `<svg class="rb-tulip" viewBox="-30 -30 60 60" width="${size}" height="${size}" aria-hidden="true" focusable="false">`
    + d.arms.map(a => line(a, 22, 2.5, 'arm')).join('')
    + (d.round ? `<circle r="${r0}" class="ring"/>` : '')
    + `<line x1="0" y1="27" x2="0" y2="${r0}" stroke-width="4" class="go"/><circle cx="0" cy="27" r="3.5" class="dot"/>`
    + line(d.t, 22, 4, 'go')
    + `<polygon points="${hx},${hy} ${+(hx + lx).toFixed(2)},${+(hy + ly).toFixed(2)} ${+(hx + rx).toFixed(2)},${+(hy + ry).toFixed(2)}" class="head"/></svg>`;
}
