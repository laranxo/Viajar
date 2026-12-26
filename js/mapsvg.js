// Mapa esquemático en SVG que funciona sin conexión (fronteras de Natural Earth).
import {cachedRoute, legsToDraw} from './geo.js';
import {esc} from './util.js';
import {t} from './i18n.js';

let world = null;
/** Carga una vez las fronteras de data/map.json (lista vacía si no se pueden leer). */
export async function loadWorld() {
  if (world) return world;
  try { world = await (await fetch('data/map.json')).json(); } catch { world = []; }
  return world;
}
/** Fronteras ya cargadas (lista vacía si aún no). */
export const getWorld = () => world || [];
/** País (código ISO) en el que cae un punto según las fronteras de Natural Earth, o null (mar, fuera del mapa, sin cargar). */
export function countryAt(lat, lon) {
  const inside = poly => { let c = false; for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [poly[i], poly[i + 1], poly[j], poly[j + 1]];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c; } return c; };
  return getWorld().find(c => c.p.some(inside))?.iso || null;
}

let watched = null;
/** Dibuja la ruta del cálculo R (y marks, como en drawRoute) en el <svg> de la pantalla (Panel, Cuaderno, Combustible) y la redibuja cuando cambia de
 *  tamaño, con el mismo R (sin rehacer el cálculo). Solo un mapa a la vez: el de la pantalla anterior deja de vigilarse. */
export async function routeMap(svg, R, marks) {
  watched?.disconnect(); watched = null;
  await loadWorld();
  if (!svg?.isConnected) return;
  watched = new ResizeObserver(() => drawRoute(svg, R, marks)); // al empezar a vigilar ya pinta una vez
  watched.observe(svg);
}

/** Encuadre Mercator de unos puntos {lat, lon} en W×H px, con margen: P(lon, lat) → [x, y] y path(coords) → «d» de SVG. */
function frame(pts, W, H) {
  // con un bucle: un viaje largo trazado por carretera tiene decenas de miles de puntos (Math.min(...x) desborda en Safari)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.lon); y0 = Math.min(y0, p.lat); x1 = Math.max(x1, p.lon); y1 = Math.max(y1, p.lat); }
  if (!pts.length) [x0, y0, x1, y1] = [-18, 15, 36, 45];
  const px = Math.max(1.5, (x1 - x0) * .12), py = Math.max(1.5, (y1 - y0) * .12);
  x0 -= px; x1 += px; y0 -= py; y1 += py;
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI;
  const top = merc(y1), s = Math.min(W / (x1 - x0), H / (top - merc(y0)));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (top - merc(y0)) * s) / 2;
  const P = (lon, lat) => [(ox + (lon - x0) * s).toFixed(1), (oy + (top - merc(lat)) * s).toFixed(1)];
  return {P, path: coords => coords.map(([lon, lat], i) => (i ? 'L' : 'M') + P(lon, lat).join(',')).join('')};
}

/** Países de Natural Earth como <path>, los visitados resaltados. */
function land(path, visited) {
  const out = [];
  getWorld().forEach(c => c.p.forEach(poly => {
    const coords = []; for (let i = 0; i < poly.length; i += 2) coords.push([poly[i], poly[i + 1]]);
    out.push(`<path d="${path(coords)}Z" fill="var(${visited.has(c.iso) ? '--vis' : '--land'})" stroke="var(--line)" stroke-width="0.7"><title>${esc(c.n)}</title></path>`);
  }));
  return out;
}

/**
 * Dibuja la ruta del cálculo R en el <svg>, encuadrada en sus puntos (proyección Mercator). Con marks ([{places, color}],
 * p. ej. los repostajes de varios planes) solo se nombran esos lugares; el que está en varios lleva un anillo de cada color.
 */
export function drawRoute(svg, R, marks) {
  const W = svg.clientWidth || 600, H = svg.clientHeight || 400;
  const pts = R.legs.flatMap(r => [r.A, r.B]);
  const {P, path} = frame(pts, W, H);
  const out = land(path, new Set(R.visited));
  legsToDraw(R.legs).forEach(r => {
    const o = cachedRoute(r.l), ferry = r.l.terrain === 'ferry';
    const d = o?.geom ? path(o.geom) : path([[r.A.lon, r.A.lat], [r.B.lon, r.B.lat]]);
    out.push(`<path d="${d}" fill="none" stroke="${ferry ? '#2b6cb0' : '#c4621d'}" stroke-width="${ferry ? 2 : 3}" ${ferry || !o ? 'stroke-dasharray="6 4"' : ''} stroke-linecap="round"/>`);
  });
  new Map([...pts, ...(marks || []).flatMap(m => m.places)].map(p => [p.id, p])).forEach(p => {
    const [x, y] = P(p.lon, p.lat), on = marks?.filter(m => m.places.some(q => q.id === p.id)).map(m => m.color) || ['#2b2a26'];
    if (!on.length) return out.push(`<circle cx="${x}" cy="${y}" r="2.5" fill="var(--mut)"/>`);
    on.forEach((c, i) => out.push(`<circle cx="${x}" cy="${y}" r="${(marks ? 5 : 4) + 3 * (on.length - 1 - i)}" fill="${c}" stroke="#fff" stroke-width="1.5"/>`));
    // las gasolineras de carretera (road) no se nombran: sus direcciones taparían el mapa
    if (!p.road) out.push(`<text x="${+x + 6}" y="${+y - 5}" font-size="11" fill="var(--ink)" paint-order="stroke" stroke="var(--bg)" stroke-width="3">${esc(p.name)}</text>`);
  });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = out.join('');
}

/**
 * Recorrido real del diario (Libro del viaje) como <svg> en texto, sin conexión: los países visitados, las líneas
 * recorridas (lines = [[[lon, lat], …], …], de track.trackLines) y un punto en cada noche con ubicación (nights =
 * [{lat, lon, name}]). Las fronteras tienen que estar cargadas (loadWorld). label: texto para lectores de pantalla.
 */
export function trackSvg(lines, nights, visited, label, W = 800, H = 520) {
  const pts = [...lines.flat().map(([lon, lat]) => ({lon, lat})), ...nights].filter(p => Number.isFinite(+p.lat) && Number.isFinite(+p.lon));
  const {P, path} = frame(pts, W, H);
  const out = land(path, new Set(visited));
  lines.forEach(l => out.push(`<path d="${path(l)}" fill="none" stroke="#c4621d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`));
  nights.forEach(p => { const [x, y] = P(+p.lon, +p.lat); out.push(`<circle cx="${x}" cy="${y}" r="3.5" fill="#2b2a26" stroke="#fff" stroke-width="1.2"><title>${esc(p.name || '')}</title></circle>`); });
  return `<svg class="lb-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out.join('')}</svg>`;
}

/**
 * Perfil de altura de un tramo (st = relief.profileStats) como <svg> en texto: área de la altura suavizada a lo largo
 * de los km, con el techo y el punto más bajo, y la cima de cada subida larga marcada. label: texto para lectores de pantalla.
 */
export function profileSvg(st, label) {
  const W = 600, H = 130, top = 16, bottom = 4, lo = st.low, hi = Math.max(st.top, lo + 50);
  const X = x => (x / (st.km || 1) * W).toFixed(1), Y = z => (H - bottom - (z - lo) / (hi - lo) * (H - top - bottom)).toFixed(1);
  const every = Math.max(1, Math.ceil(st.x.length / W)); // como mucho un punto por unidad de ancho
  const pts = st.x.map((x, i) => i % every && i !== st.x.length - 1 ? null : `${X(x)},${Y(st.s[i])}`).filter(Boolean);
  const mark = (x, z, anchor) => `<text x="${X(x)}" y="${+Y(z) - 4}" font-size="11" text-anchor="${anchor}" fill="var(--ink)" paint-order="stroke" stroke="var(--card)" stroke-width="3">${Math.round(z)} m</text>`;
  const side = x => x < st.km * .15 ? 'start' : x > st.km * .85 ? 'end' : 'middle';
  const tops = st.climbs.map(c => `<circle cx="${X(c.to)}" cy="${Y(c.top)}" r="3" fill="var(--acc2)"/>${mark(c.to, c.top, side(c.to))}`);
  if (!st.climbs.some(c => Math.abs(c.top - st.top) < 1)) tops.push(mark(st.topAt, st.top, side(st.topAt)));
  // la cota mínima va arriba, en la esquina donde el perfil queda más bajo, para que la línea no la tape
  const edge = f => Math.max(...st.s.filter((_, i) => f(st.x[i])), lo), left = edge(x => x <= st.km * .15) <= edge(x => x >= st.km * .85);
  return `<svg class="profile" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`
    + `<path d="M0,${H} L${pts.join(' L')} L${W},${H} Z" fill="var(--vis)" stroke="var(--acc)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`
    + `<text x="${left ? 4 : W - 4}" y="12" font-size="11" text-anchor="${left ? 'start' : 'end'}" fill="var(--mut)">${esc(t('relief.low', {m: Math.round(lo)}))}</text>${tops.join('')}</svg>`;
}
