// Lector mínimo de JavaScript para las pruebas de idiomas: saca los textos literales ('…', "…" y los trozos fijos de
// las plantillas `…${}…`) con su línea y, en las plantillas, la etiqueta (html`…`). Salta comentarios y expresiones
// regulares. No es un analizador completo, pero basta para el código de js/ (las pruebas fallan si se pierde).

const REGEX_BEFORE = new Set([...'(,=:[!&|?{};+-*%<>~^', undefined]);
const KEYWORDS = new Set(['return', 'typeof', 'case', 'of', 'in', 'do', 'else', 'void', 'yield', 'await']);

/** Textos literales de un archivo: [{text, line, tpl, tag}]. tag: identificador pegado al ` (html, raw…) o ''. */
export function literals(src) {
  const out = [], stack = []; // stack: profundidad de llaves de cada ${ abierto
  let i = 0, line = 1, prev; // prev: último carácter significativo fuera de textos
  const take = (text, l, tpl = false, tag = '') => out.push({text, line: l, tpl, tag});
  const tagBefore = () => (/([A-Za-z_$][\w$]*)\s*$/.exec(src.slice(Math.max(0, i - 40), i)) || [])[1] || '';
  function template(tag) { // i apunta después de ` o de } que cierra un ${
    let s = '', l = line;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { s += src.slice(i, i + 2); i += 2; continue; }
      if (c === '\n') line++;
      if (c === '`') { i++; take(s, l, true, tag); return false; }
      if (c === '$' && src[i + 1] === '{') { i += 2; take(s, l, true, tag); stack.push({depth: 0, tag}); return true; }
      s += c; i++;
    }
    return false;
  }
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); line += (src.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue; }
    if (c === '"' || c === "'") {
      let s = '', l = line; i++;
      while (i < src.length && src[i] !== c) { if (src[i] === '\\') { s += src[i + 1]; i += 2; } else s += src[i++]; }
      i++; take(s, l); prev = 'x'; continue;
    }
    if (c === '`') { const tag = tagBefore(); i++; template(tag); prev = 'x'; continue; }
    if (c === '/' && REGEX_BEFORE.has(prev)) {
      i++; let cls = false;
      while (i < src.length) {
        const d = src[i];
        if (d === '\\') { i += 2; continue; }
        if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break;
        i++;
      }
      i++; while (/[a-z]/.test(src[i] || '')) i++;
      prev = 'x'; continue;
    }
    if (stack.length) {
      const top = stack.at(-1);
      if (c === '{') top.depth++;
      else if (c === '}') {
        if (top.depth === 0) { stack.pop(); i++; template(top.tag); prev = 'x'; continue; }
        top.depth--;
      }
    }
    if (/[\w$]/.test(c)) { // palabra o número: tras return, typeof… puede venir una expresión regular
      const w = /^[\w$.]+/.exec(src.slice(i))[0];
      i += w.length; prev = KEYWORDS.has(w) ? undefined : 'x'; continue;
    }
    prev = c; i++;
  }
  return out;
}
