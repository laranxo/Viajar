// Buscar sin conexión en lo que ya tienes en el móvil: lugares (de la app y tuyos), ★ Mis sitios (también por su nota),
// sitios útiles descargados e importados de iOverlander (también por su categoría: «agua», «taller»), puntos de tus pistas
// y viñetas de tus roadbooks. Sin DOM ni red: se prueba con node --test.
import {fold} from './util.js';

/** Resultados como mucho (los mejores primero): sin conexión, una lista corta que se lee de un vistazo. */
export const FIND_MAX = 20;

/** Palabras de la búsqueda, sin tildes ni mayúsculas («Fuente Dé» = «fuente de»). */
export const findWords = q => fold(q).split(/[\s,;]+/).filter(Boolean);

/**
 * Puntuación de un texto para esas palabras: 0 si falta alguna. Pesa más el nombre (y que empiece por la primera palabra)
 * que el resto (categoría, nota, pista).
 */
export function findScore(words, name, extra = '') {
  if (!words.length) return 0;
  const n = fold(name), all = n + ' ' + fold(extra);
  if (!words.every(w => all.includes(w))) return 0;
  return 1 + words.filter(w => n.includes(w)).length + (n.startsWith(words[0]) ? 1 : 0) + (n === words.join(' ') ? 2 : 0);
}

const ok = x => Number.isFinite(x?.lat) && Number.isFinite(x?.lon);

/**
 * Busca en lo guardado. src: {places: [{name, country, lat, lon}], favs: [{s, note}], sites: [{id, cat, name, lat, lon}],
 * layers: [{name, pts, rb}]}; cat(k) da {icon, label} de una categoría de sitio y cname(cc) el nombre de un país.
 * Devuelve hasta max resultados {name, short, lat, lon, country, icon}, primero los que mejor encajan y, a igualdad,
 * en el orden de las fuentes (lugares, mis sitios, sitios, puntos y viñetas). Un sitio que es de Mis sitios sale una vez.
 */
export function findSaved(q, src, {cat = () => ({}), cname = c => c, max = FIND_MAX} = {}) {
  const words = findWords(q);
  if (!words.length) return [];
  const out = [], seen = new Set();
  const add = (score, r) => { if (score && ok(r)) out.push({country: '', ...r, score, order: out.length}); };
  for (const p of src.places || []) {
    const c = cname(p.country);
    add(findScore(words, p.name, c), {name: p.country ? `${p.name}, ${c}` : p.name, short: p.name, lat: p.lat, lon: p.lon, country: p.country || '', icon: '📍'});
  }
  for (const f of src.favs || []) {
    const s = f.s || {}, c = cat(s.cat), name = s.name || c.label || '';
    seen.add(s.id);
    add(findScore(words, name, `${c.label || ''} ${f.note || ''}`), {name: `★ ${name}${f.note ? ' · ' + f.note : ''}`, short: name, lat: s.lat, lon: s.lon, icon: c.icon || '★'});
  }
  for (const s of src.sites || []) {
    if (seen.has(s.id)) continue;
    const c = cat(s.cat), name = s.name || c.label || '';
    add(findScore(words, s.name || '', c.label || ''), {name: s.name && c.label ? `${name} · ${c.label}` : name, short: name, lat: s.lat, lon: s.lon, icon: c.icon || '📌'});
  }
  for (const ly of src.layers || []) {
    for (const p of ly.pts || []) add(findScore(words, p.name || '', ly.name), {name: `${p.name || ''} · ${ly.name}`, short: p.name || ly.name, lat: p.lat, lon: p.lon, icon: '📌'});
    for (const r of ly.rb?.rows || []) {
      add(findScore(words, r.text || '', `${r.note || ''} ${ly.name}`), {name: `${r.icon || ''} ${r.text || ''} · ${ly.name}`.trim(), short: r.text || ly.name, lat: r.lat, lon: r.lon, icon: '📋'});
    }
  }
  return out.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, max).map(({score: _s, order: _o, ...r}) => r);
}
