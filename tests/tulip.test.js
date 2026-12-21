// Dibujo del cruce de cada viñeta (js/tulip.js) y «Mis símbolos» (js/rbedit.js: cleanSyms, symAdd, symFields).
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {tulipOf, tulipSvg} from '../js/tulip.js';
import {cleanSyms, symAdd, symFields, SYMS_MAX, RB_MAX} from '../js/rbedit.js';

const KX = 1 / 85.39, KY = 1 / 111.03;
// 2 km al este y luego 1 km al norte (giro a la izquierda en el km 2)
const pts = [...Array.from({length: 21}, (_, i) => [i / 10, 0]), ...Array.from({length: 10}, (_, i) => [2, (i + 1) / 10])];
const T = prepare({name: 'P', lines: [pts.map(([x, y]) => [-4 + x * KX, 40 + y * KY])], pts: []});

test('el dibujo: giro por la pista; recto donde no gira; sin dibujo en la salida ni en la llegada', () => {
  const d = tulipOf(T, 2);
  assert.ok(Math.abs(d.t + 90) <= 3, `gira a la izquierda: ${d.t}`); assert.deepEqual(d.arms, []); assert.equal(d.round, false);
  assert.ok(Math.abs(tulipOf(T, 1).t) <= 2, 'recto');
  assert.equal(tulipOf(T, 0), null); assert.equal(tulipOf(T, T.total), null);
});

test('los otros caminos y la rotonda salen del cruce de OpenStreetMap más cercano (a menos de 40 m)', () => {
  const osm = {items: [{km: 1.98, kind: 'xturn', arms: [0, 90]}, {km: 2.01, kind: 'ford'}, {km: 1, kind: 'roundabout', arms: [-90, 'x']}]};
  assert.deepEqual(tulipOf(T, 2, osm).arms, [0, 90]);
  assert.deepEqual(tulipOf(T, 1, osm), {...tulipOf(T, 1, osm), arms: [-90], round: true}, 'solo ángulos válidos');
  assert.deepEqual(tulipOf(T, 1.5, osm).arms, [], 'lejos de un cruce, sin otros caminos');
  const paths = {items: [{km: 2, kind: 'straight', foot: true, arms: [-90, 90]}]};
  assert.deepEqual(tulipOf(T, 2, paths).arms, [], 'en vehículo, los senderos no son otros caminos');
  assert.deepEqual(tulipOf(T, 2, paths, true).arms, [-90, 90], 'a pie, sí');
});

test('el SVG: flecha, otros caminos y rotonda, solo con números, y oculto al lector de pantalla', () => {
  const svg = tulipSvg({t: -90, arms: [0, 90], round: true}, 50);
  assert.match(svg, /^<svg class="rb-tulip" viewBox="-30 -30 60 60" width="50" height="50" aria-hidden="true"/);
  assert.equal((svg.match(/class="arm"/g) || []).length, 2); assert.match(svg, /<circle r="7" class="ring"\/>/); assert.match(svg, /class="head"/);
  assert.match(svg, /x2="-22" y2="0"/, 'la flecha va a la izquierda');
  assert.doesNotMatch(svg.replace(/<\/?(svg|line|circle|polygon)\b|class="(rb-tulip|arm|ring|go|dot|head)"|[a-z0-9-]+="[-\d. ,]+"|aria-hidden="true"|focusable="false"|[\s/>]/gi, ''), /./);
  assert.equal(tulipSvg(null), '');
});

test('Mis símbolos: limpios (de otro móvil o a mano), sin repetir, el último primero y con tope', () => {
  assert.deepEqual(cleanSyms([{icon: '⚠', text: 'Piedras', danger: 2, note: 'x'}, {icon: '<b>', text: 'x'}, {icon: '⛽', text: '  '}, null, 'a']),
    [{id: cleanSyms([{icon: '⚠', text: 'piedras ', danger: 2}])[0].id, icon: '⚠', text: 'Piedras', danger: 2, note: 'x'}]);
  assert.deepEqual(cleanSyms('nada'), []);
  let L = symAdd([], {icon: '⚠', text: 'Piedras', danger: 2, note: 'no va'});
  assert.deepEqual(L.map(({id: _, ...x}) => x), [{icon: '⚠', text: 'Piedras', danger: 2}]);
  assert.match(L[0].id, /^sy_/, 'con id (sincronizar junta los de dos móviles uno a uno)');
  assert.equal(symAdd([], {icon: '⚠', text: 'Piedras', danger: 2})[0].id, L[0].id, 'el mismo símbolo, el mismo id en otro móvil');
  L = symAdd(L, {icon: '🌊', text: 'Vado'}); L = symAdd(L, {icon: '⚠', text: 'piedras ', danger: 2});
  assert.deepEqual(L.map(x => x.icon), ['⚠', '🌊'], 'el mismo no se repite y sube arriba');
  assert.equal(symAdd(L, {icon: '⚠', text: ''}), null);
  assert.equal(symAdd([], {icon: '⚠', text: 'x'.repeat(500)})[0].text.length, RB_MAX.text);
  const many = Array.from({length: SYMS_MAX + 5}, (_, i) => ({icon: '📍', text: `P${i}`}));
  assert.equal(symAdd(many, {icon: '⛽', text: 'Gasolina'}).length, SYMS_MAX);
  assert.deepEqual(symFields({icon: '🌊', text: 'Vado'}), {icon: '🌊', text: 'Vado', danger: 0});
});

test('Mis símbolos de dos móviles se juntan al sincronizar (uno a uno, por su id)', async () => {
  const {fresh} = await import('./helpers.mjs'), {pack, mergeSync, syncInfo} = await import('../js/sync.js');
  const phone = (name, syms) => { const st = structuredClone(fresh()); syncInfo(st).name = name; st.settings.rbSyms = syms; return st; };
  const A = phone('A', symAdd([], {icon: '⚠', text: 'Piedras'})), B = phone('B', symAdd([], {icon: '🌊', text: 'Vado'}));
  const got = mergeSync(A, pack(B, {}).pkg, {}).state.settings.rbSyms.map(x => x.text).sort();
  assert.deepEqual(got, ['Piedras', 'Vado']);
});
