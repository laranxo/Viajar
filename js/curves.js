// Curvas de una carretera, para la «ruta con curvas» de la moto: metros en curva ponderados por lo cerrada que es, con el
// método de Adam Franco (roadcurvature.com): radio de cada tres puntos seguidos; recta (175 m o más) 0, curva amplia ×1,
// de menos de 100 m ×1,3, de menos de 60 m ×1,6 y cerrada (menos de 30 m) ×2. Sin DOM ni red: se prueba con node --test.

/** Niveles de curva [radio máximo en m, peso], de la más cerrada a la más amplia (valores por defecto del método). */
export const CURVE_LEVELS = [[30, 2], [60, 1.6], [100, 1.3], [175, 1]];
/** De dónde sale el método (se cita en la ayuda y en Fuentes). */
export const CURVE_SRC = {name: 'Adam Franco, curvature', url: 'https://github.com/adamfranco/curvature'}; // i18n: no (nombre propio)

const M_DEG = 111195, RAD = Math.PI / 180;

/** Radio (m) de la circunferencia que pasa por tres puntos [x, y] en metros; Infinity si están en línea. */
export function radius(a, b, c) {
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
  return area2 < 1e-6 ? Infinity : ab * bc * ca / (2 * area2);
}

/** Peso de un tramo según el radio de su curva (0 si es recta). */
export const curveWeight = r => CURVE_LEVELS.find(([max]) => r < max)?.[1] ?? 0;

/**
 * Curvas de una línea [[lon, lat], …] (como la geometría de OSRM): {km, m (metros de curva ponderada), perKm}.
 * El radio de cada tramo es el menor de los dos triángulos de los que forma parte.
 */
export function curviness(line = []) {
  const k = line.length ? Math.cos(line[0][1] * RAD) : 1;
  const p = line.map(([lon, lat]) => [lon * M_DEG * k, lat * M_DEG]).filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]);
  const tri = i => i > 0 && i < p.length - 1 ? radius(p[i - 1], p[i], p[i + 1]) : Infinity;
  let len = 0, m = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
    len += d;
    m += d * curveWeight(Math.min(tri(i), tri(i + 1)));
  }
  const km = len / 1000;
  return {km, m, perKm: km ? m / km : 0};
}

/** Índice de la ruta más revirada de una lista de líneas (por metros de curva por km); -1 si no hay. */
export function curviest(lines) {
  let best = -1, top = -1;
  lines.forEach((l, i) => { const c = curviness(l).perKm; if (c > top) { top = c; best = i; } });
  return best;
}
