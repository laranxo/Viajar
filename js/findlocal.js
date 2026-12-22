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
 * que el resto (categoría, nota, pista). Con folded: true, name y extra ya vienen sin tildes ni mayúsculas.
 */
export function findScore(words, name, extra = '', folded = false) {
  if (!words.length) return 0;
  const n = folded ? name : fold(name), x = folded ? extra : fold(extra);
  if (!words.every(w => n.includes(w) || x.includes(w))) return 0;
  return 1 + words.filter(w => n.includes(w)).length + (n.startsWith(words[0]) ? 1 : 0) + (n === words.join(' ') ? 2 : 0);
}

const ok = x => Number.isFinite(x?.lat) && Number.isFinite(x?.lon);

/**
 * Busca en lo guardado. src: {places: [{name, country, lat, lon}], favs: [{s, note}], sites: [listas de {id, cat, name, lat, lon}],
 * layers: [{name, pts, rb}]}; cat(k) da {icon, label} de una categoría de sitio y cname(cc) el nombre de un país.
 * Devuelve hasta max resultados {name, short, lat, lon, country, icon, kind: place|fav|site|point|rb}, primero los que
 * mejor encajan y, a igualdad, en el orden de las fuentes (lugares, mis sitios, sitios, puntos y viñetas). Un sitio que es
 * de Mis sitios sale una vez.
 */
export function findSaved(q, src, {cat = () => ({}), cname = c => c, max = FIND_MAX} = {}) {
  const words = findWords(q);
  if (!words.length) return [];
  const out = [], seen = new Set(), memo = new Map();
  // las categorías y los nombres de pista se repiten en miles de sitios: se pasan a minúsculas sin tildes una vez
  const once = v => { const k = v || ''; if (!memo.has(k)) memo.set(k, fold(k)); return memo.get(k); };
  // el resultado solo se arma si encaja (casi nada encaja: no se crean miles de objetos para tirarlos)
  const add = (score, make) => { if (!score) return; const r = make(); if (ok(r)) out.push({country: '', ...r, score, order: out.length}); };
  for (const p of src.places || []) {
    const c = cname(p.country);
    add(findScore(words, p.name, c),
      () => ({name: p.country ? `${p.name}, ${c}` : p.name, short: p.name, lat: p.lat, lon: p.lon, country: p.country || '', icon: '📍', kind: 'place'}));
  }
  for (const f of src.favs || []) {
    const s = f.s || {}, c = cat(s.cat), name = s.name || c.label || '';
    seen.add(s.id);
    add(findScore(words, name, `${c.label || ''} ${f.note || ''}`),
      () => ({name: `★ ${name}${f.note ? ' · ' + f.note : ''}`, short: name, lat: s.lat, lon: s.lon, icon: c.icon || '★', kind: 'fav'}));
  }
  for (const list of src.sites || []) for (const s of list) {
    if (seen.has(s.id)) continue;
    const c = cat(s.cat), name = s.name || c.label || '';
    add(findScore(words, fold(s.name), once(c.label), true),
      () => ({name: s.name && c.label ? `${name} · ${c.label}` : name, short: name, lat: s.lat, lon: s.lon, icon: c.icon || '📌', kind: 'site'}));
  }
  for (const ly of src.layers || []) {
    for (const p of ly.pts || []) {
      add(findScore(words, fold(p.name), once(ly.name), true), () => ({name: `${p.name || ''} · ${ly.name}`, short: p.name || ly.name, lat: p.lat, lon: p.lon, icon: '📌', kind: 'point'}));
    }
    for (const r of ly.rb?.rows || []) {
      add(findScore(words, r.text || '', `${r.note || ''} ${ly.name}`),
        () => ({name: `${r.icon || ''} ${r.text || ''} · ${ly.name}`.trim(), short: r.text || ly.name, lat: r.lat, lon: r.lon, icon: '📋', kind: 'rb'}));
    }
  }
  return out.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, max).map(({score: _s, order: _o, ...r}) => r);
}
