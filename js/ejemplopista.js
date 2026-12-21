// Mapa y roadbook del viaje de ejemplo (fase 2, Manu 2026-12-21: «por ejemplo la edición de roadbooks»): una pista
// inventada por el erg de Merzouga con su roadbook a medio revisar (viñetas tuyas con texto, peligro y nota, y otras
// propuestas por el generador esperando ✓ o ✕), puntos marcados por el camino y un paseo a pie grabado, colgado de un
// día del diario. La pista es la que sigues: Mapa › Roadbook y Navegar la enseñan desde el primer momento.
// Todo inventado (no es una pista real para seguir). Sin DOM: lo usa js/ejemplo.js.
import {S} from './model.js';
import {uid} from './util.js';
import {t} from './i18n.js';
import {TRACK_COLORS} from './gpx.js';
import {prepare} from './follow.js';
import {RB_PROFILES, suggest, genText} from './rbgen.js';
import {rbMerge, acceptSure, setRow, newRow} from './rbedit.js';

/** Esquinas de la pista de las dunas [lat, lon]: sale de Merzouga, rodea el erg por el norte y vuelve por el sur. */
const DUNES = [[31.080, -4.012], [31.100, -4.018], [31.118, -4.010], [31.135, -4.022], [31.150, -4.008], [31.163, -3.985],
  [31.150, -3.962], [31.128, -3.955], [31.110, -3.968], [31.090, -3.958], [31.072, -3.975], [31.065, -3.998], [31.080, -4.012]];
/** Paseo a pie a la duna grande, ida y vuelta desde el campamento. */
const WALK = [[31.081, -4.010], [31.088, -3.999], [31.094, -3.990], [31.088, -3.999], [31.081, -4.010]];
/** Puntos con nombre de la pista [índice de esquina, clave del nombre]. */
const NAMED = [[3, 'well'], [6, 'auberge'], [10, 'oasis']];
/** Puntos marcados por el camino: [lat, lon, icono, clave]. */
const MARKS = [[31.137, -4.020, '⛺', 'camp'], [31.149, -3.963, '💧', 'water'], [31.098, -3.962, '⚠️', 'soft']]; // i18n: no (iconos)
/** Lo que se escribe en algunas viñetas revisadas: [km aproximado, icono, clave del texto, peligro, con nota]. */
const NOTES = [[0, '🏁', 'start', 0, false], [4.2, '⚠', 'sand', 2, true], [8.5, '🌊', 'ford', 3, true], [15, '📷', 'view', 0, false]]; // i18n: no (iconos)

/** Puntos cada ~100 m entre dos esquinas [lat, lon] → [[lon, lat]], con un vaivén suave (no hace giros). */
function densify(list) {
  const out = [];
  list.forEach((b, i) => {
    if (!i) return out.push([b[1], b[0]]);
    const a = list[i - 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], (b[1] - a[1]) * 0.86) / 0.0009));
    for (let k = 1; k <= n; k++) {
      const f = k / n, w = k < n ? Math.sin(k * 0.9) * 0.00008 : 0;
      out.push([+(a[1] + (b[1] - a[1]) * f + w).toFixed(5), +(a[0] + (b[0] - a[0]) * f + w).toFixed(5)]);
    }
  });
  return out;
}

/** Pista de las dunas con su roadbook, puntos marcados y el paseo a pie del día walkDay. day(k): fecha del día k. */
export function fillLayers(walkDay, day) {
  const color = i => TRACK_COLORS[i % TRACK_COLORS.length];
  // ids nuevos en cada relleno: el deshacer del editor de roadbooks va por id y no debe traer lo de antes de «Empezar de nuevo»
  const lid = k => `ly_ej_${k}_${uid()}`; // i18n: no (id)
  const line = densify(DUNES);
  const pts = NAMED.map(([i, k]) => ({lat: DUNES[i][0], lon: DUNES[i][1], name: t(`ej.pt.${k}`)}));
  const dunes = {id: lid('dunas'), name: t('ej.ly.dunes'), pts, lines: [line], fine: true, color: color(0), follow: true}; // i18n: no (id)
  dunes.rb = roadbook(dunes);
  const marks = {id: lid('marcas'), name: t('mark.layer'), lines: [], fine: true, color: color(1), marks: true, // i18n: no (id)
    pts: MARKS.map(([lat, lon, icon, k], i) => ({id: `pt_ej${i}`, lat, lon, icon, name: `${icon} ${t(`ej.mark.${k}`)}`, at: Date.parse(`${day(5)}T${10 + 2 * i}:00:00`)}))};
  const start = Date.parse(`${day(6)}T17:30:00`) / 1000, walk = densify(WALK);
  const timed = walk.map((p, i) => [...p, start + i * 75]); // ~5 km/h a pie
  const outing = {id: lid('paseo'), name: t('ej.ly.walk'), pts: [], lines: [timed], fine: true, color: color(2), day: walkDay, mode: 'pie'}; // i18n: no (id)
  S.layers = [dunes, marks, outing];
}

/**
 * Roadbook de la pista como lo dejaría alguien a medio revisar: lo que propone el generador (perfil Overland), con lo
 * seguro aceptado y algunas viñetas con su texto, peligro y nota; lo dudoso queda por revisar (✓ Vale o ✕ Descartar).
 */
function roadbook(ly) {
  const T = prepare(ly), P = RB_PROFILES.overland;
  const rows = suggest(T, P).map(x => ({km: x.km, icon: x.icon, text: genText(x, ly), auto: {k: x.kind, c: x.conf}}));
  let rb = acceptSure(rbMerge(null, ly, T, rows, P.minGap / 2), 0.9);
  for (const [km, icon, k, danger, note] of NOTES) {
    const near = rb.rows.filter(r => !r.auto).sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km))[0];
    const x = {icon, text: t(`ej.rb.${k}`), danger, ...(note ? {note: t(`ej.rb.${k}.note`)} : {})};
    rb = near && Math.abs(near.km - km) < 0.5 ? setRow(rb, T, near.id, x) : {...rb, rows: [...rb.rows, newRow(T, km, x, `rb_ej${k}`)].sort((a, b) => a.km - b.km)};
  }
  return rb;
}
