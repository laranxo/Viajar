// Inyección de código (XSS, cross-site scripting): lo que llega de fuera (una copia, una sincronización, un GPX,
// un diario recibido) no puede convertirse en HTML que se ejecute. Hallazgo A-05 de la auditoría.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {safeIds} from '../js/valid.js';

const files = ['js', 'js/views'].flatMap(d => readdirSync(new URL(`../${d}/`, import.meta.url)).filter(f => f.endsWith('.js')).map(f => `${d}/${f}`));

// Leaflet pinta como HTML el texto de bindTooltip y bindPopup: tiene que pasar por esc(), por la plantilla html``
// (que escapa) o por una función de ficha que escapa (popupPlace, sitePopup, gaPopup), o ser una plantilla cuyos huecos
// vayan todos escapados.
const SAFE = /^(esc\(|html`|String\(html`|popupPlace\(|sitePopup\(|gaPopup\()/;
test('los textos de los mapas (bindTooltip, bindPopup) van siempre escapados', () => {
  const bad = [];
  for (const f of files) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/\.bind(?:Tooltip|Popup)\(/g)) {
      const rest = src.slice(m.index + m[0].length, m.index + m[0].length + 300);
      if (SAFE.test(rest)) continue;
      const tpl = /^`([^`]*)`/.exec(rest); // plantilla: cada ${…} escapado, una ficha que escapa, índices o los botones `del` (texto escapado)
      if (tpl && [...tpl[1].matchAll(/\$\{([^}]*)\}/g)].every(h => /^(esc\(|popupPlace\(|ii\[0\]$|ii\.join\(|del$)/.test(h[1].trim()))) continue;
      bad.push(`${f}:${src.slice(0, m.index).split('\n').length}`);
    }
  }
  assert.deepEqual(bad, [], 'escapa con esc() el texto de estos bindTooltip/bindPopup');
});

test('el id de un escenario va escapado en el selector de la cabecera', () => {
  assert.match(readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), /option value="\$\{esc\(s\.id\)\}"/);
});

test('los ids que llegan de fuera pierden los caracteres de HTML, sin romper quién los nombra', () => {
  const evil = 'x"><img src=x onerror=alert(1)>', clean = 'x___img src=x onerror=alert(1)_';
  const s = safeIds({active: evil, vehicleId: evil, scenarios: [{id: evil, name: evil}], journals: [{id: evil, scenario: evil}],
    expenses: [{id: 'a1', journal: evil, note: evil}], legs: [{a: evil, b: 'p2'}], photo: new Uint8Array([1]),
    live: {osrm: {'p1>p2': {km: 5}}, track: {'35,-5>36,-6': 1}}, dbHistory: [{id: 'x', from: '"antes"', to: '<b>'}]});
  assert.equal(s.active, s.scenarios[0].id, 'el activo sigue siendo ese escenario');
  assert.equal(s.expenses[0].journal, s.journals[0].id, 'el apunte sigue en su diario');
  assert.equal(s.legs[0].a, s.scenarios[0].id, 'los tramos siguen apuntando a sus lugares');
  assert.doesNotMatch(JSON.stringify([s.active, s.vehicleId, s.scenarios[0].id, s.journals[0], s.expenses[0].journal]), /[<>'`&]|\\"/);
  assert.deepEqual(Object.keys(s.live.osrm), ['p1>p2'], 'las cachés de rutas (claves «a>b») no se tocan');
  assert.deepEqual(s.dbHistory[0], {id: 'x', from: '"antes"', to: '<b>'}, 'ni el historial de la base');
  assert.deepEqual(safeIds({scenarios: [{id: [evil], stops: ['p1', evil]}]}).scenarios[0], {id: [clean], stops: ['p1', clean]}, 'también en listas de ids');
  assert.equal(s.scenarios[0].name, evil, 'los textos no se tocan: se escapan al pintarlos');
  assert.equal(s.expenses[0].note, evil);
  assert.ok(s.photo instanceof Uint8Array);
  const ok = {active: 'k3j2h1x', scenarios: [{id: 'k3j2h1x'}], places: [{id: 'B_MA_DZ_Marruecos–Ar'}, {id: 'IO_31.5_-4.2'}]};
  assert.deepEqual(safeIds(structuredClone(ok)), ok, 'los ids normales no cambian');
});
