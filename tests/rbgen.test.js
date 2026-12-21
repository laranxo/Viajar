// Generador de roadbooks (js/rbgen.js) y propuestas por revisar (js/rbedit.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {RB_PROFILES, profileFor, suggest, findTurns, turn, turnKind, confLevel} from '../js/rbgen.js';
import {rbMerge, pending, accept, acceptSure, setRow, rbFile, readRbFile} from '../js/rbedit.js';

// pistas en km locales (x al este, y al norte) cerca de 40° N, con un punto cada 10 m
const KX = 1 / 85.39, KY = 1 / 111.03;
const track = (pts, extra = {}) => ({id: 'ly_g', name: 'G', lines: [pts.map(([x, y]) => [+(-4 + x * KX).toFixed(6), +(40 + y * KY).toFixed(6)])], pts: [], fine: true, ...extra});
const seg = (a, b, step = 0.01) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({length: n}, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
const P = RB_PROFILES.overland;

test('giro con signo y su icono', () => {
  assert.equal(turn(350, 10), 20); assert.equal(turn(10, 350), -20); assert.equal(turn(90, 270), -180);
  assert.deepEqual(turnKind(30), {kind: 'slight', side: 'R', icon: '↗'});
  assert.deepEqual(turnKind(-90), {kind: 'turn', side: 'L', icon: '⬅'});
  assert.deepEqual(turnKind(150), {kind: 'sharp', side: 'R', icon: '↪'});
  assert.equal(confLevel(1), 'sure'); assert.equal(confLevel(0.7), 'likely'); assert.equal(confLevel(0.4), 'doubt');
});

test('un giro brusco de 90° (cruce) sale con confianza alta; recto, nada', () => {
  // 2 km al este y luego 2 km al norte: gira a la izquierda en el km 2
  const T = prepare(track([...seg([0, 0], [2, 0]), ...seg([2, 0], [2, 2]), [2, 2]]));
  const R = findTurns(T, P);
  assert.equal(R.length, 1);
  assert.ok(Math.abs(R[0].km - 2) < 0.02, `km ${R[0].km}`);
  assert.equal(R[0].icon, '⬅'); assert.ok(R[0].conf >= 0.8, `conf ${R[0].conf}`);
  assert.deepEqual(findTurns(prepare(track([...seg([0, 0], [4, 0]), [4, 0]])), P), []);
});

test('la viñeta va en la esquina aunque la pista vaya con ruido: el texto y el dibujo del cruce dicen lo mismo (Manu 2026-12-21)', async () => {
  const {tulipOf} = await import('../js/tulip.js');
  // un punto cada 100 m con un vaivén de ~9 m (como un GPS o el ejemplo de Merzouga): 2 km al este, gira 60° a la derecha
  const wob = (a, b) => seg(a, b, 0.1).map(([x, y], i) => i ? [x + 0.009 * Math.sin(i * 0.9), y + 0.009 * Math.sin(i * 0.9)] : [x, y]);
  const T = prepare(track([...wob([0, 0], [2, 0]), ...wob([2, 0], [2 + 2 * Math.cos(-Math.PI / 3), 2 * Math.sin(-Math.PI / 3)]), [3, -1.732]]));
  const [x] = findTurns(T, P);
  assert.ok(Math.abs(x.km - 2) < 0.02, `en la esquina, no 100 m antes o después (km ${x.km})`);
  assert.equal(x.side, 'R');
  const d = tulipOf(T, x.km).t;
  assert.ok(d > 30 && Math.sign(d) === Math.sign(x.angle), `el dibujo gira como el texto (${d}° frente a ${x.angle}°)`);
});

test('en una pista limpia, la viñeta va en el vértice; dos giros seguidos, cada uno en su esquina', async () => {
  const {tulipOf} = await import('../js/tulip.js');
  const leg = (a, deg, km) => [a[0] + km * Math.cos(deg * Math.PI / 180), a[1] + km * Math.sin(deg * Math.PI / 180)];
  // 2 km al este y gira 50° a la derecha
  const T = prepare(track([...seg([0, 0], [2, 0]), ...seg([2, 0], leg([2, 0], -50, 2)), leg([2, 0], -50, 2)]));
  const [x] = findTurns(T, RB_PROFILES.rally);
  assert.ok(Math.abs(x.km - 2) < 0.011, `en el vértice (km ${x.km})`);
  assert.ok(Math.abs(tulipOf(T, x.km).t - 50) < 5, 'el dibujo, los mismos 50°');
  // 50° a la derecha en el km 2 y 90° a la derecha 160 m después: dos viñetas, cada una en su sitio
  const c = leg([2, 0], -50, 0.16), d = leg(c, -140, 2);
  const R = findTurns(prepare(track([...seg([0, 0], [2, 0]), ...seg([2, 0], c), ...seg(c, d), d])), RB_PROFILES.rally);
  assert.equal(R.length, 2, JSON.stringify(R));
  assert.ok(Math.abs(R[0].km - 2) < 0.011 && Math.abs(R[1].km - 2.16) < 0.011, JSON.stringify(R));
});

test('un giro descartado antes no vuelve aunque ahora caiga hasta 150 m más allá (en su esquina)', () => {
  const ly = track([...seg([0, 0], [3, 0]), [3, 0]]), T = prepare(ly);
  const rb = {v: 1, rows: [], no: [{km: 1.3, k: 'turn'}]};
  const at = km => rbMerge(rb, ly, T, [{km, icon: '➡', text: 'x', auto: {k: 'turn', c: 0.5}}], 0.05).rows.length;
  assert.equal(at(1.42), 0); assert.equal(at(1.6), 1);
});

test('una curva suave y larga (la carretera) no es un cruce: confianza baja o nada; en zigzag suave, nada', () => {
  // arco de 90° con 400 m de radio (~630 m de curva)
  const arc = Array.from({length: 64}, (_, i) => { const a = i / 63 * Math.PI / 2; return [1 + 0.4 * Math.sin(a), 0.4 - 0.4 * Math.cos(a)]; });
  const T = prepare(track([...seg([0, 0], [1, 0]), ...arc, ...seg([1.4, 0.4], [1.4, 1.4]), [1.4, 1.4]]));
  const R = findTurns(T, P);
  assert.ok(R.every(x => x.conf < 0.6), JSON.stringify(R));
  assert.deepEqual(findTurns(T, RB_PROFILES.touring), [], 'en carretera, ni la propone');
  const zig = Array.from({length: 400}, (_, i) => [i * 0.01, 0.01 * Math.sin(i / 20)]);
  assert.deepEqual(findTurns(prepare(track(zig)), P), []);
});

test('propuestas: salida, puntos, gasolineras según el perfil, giros y «Sigue» cuando pasan muchos km sin nada', () => {
  const ly = track([...seg([0, 0], [12, 0]), ...seg([12, 0], [12, 1]), [12, 1]], {pts: [{lat: 40, lon: -4 + 6 * KX, name: 'Pozo'}]});
  const T = prepare(ly, [{lat: 40, lon: -4 + 3 * KX, name: 'Gasolinera'}]);
  const S = suggest(T, P);
  assert.deepEqual(S.map(x => x.kind), ['start', 'fuel', 'pt', 'turn', 'end']);
  assert.deepEqual(suggest(T, RB_PROFILES.adventure).map(x => x.kind), ['start', 'fuel', 'pt', 'go', 'turn', 'end'], 'aventura: «Sigue» si pasan más de 5 km');
  assert.equal(S[2].name, 'Pozo'); assert.ok(S.filter(x => x.kind !== 'turn').every(x => x.conf === 1));
  assert.ok(!suggest(T, RB_PROFILES.rally).some(x => x.kind === 'fuel'), 'en rally, sin gasolineras');
  assert.ok(!suggest(T, RB_PROFILES.touring).some(x => x.kind === 'go'), 'en carretera, sin «Sigue»');
  const rally = suggest(T, RB_PROFILES.rally), gaps = rally.slice(1).map((x, i) => x.km - rally[i].km);
  assert.ok(Math.max(...gaps) <= 2 + 1e-9, 'en rally, nunca más de 2 km sin viñeta');
  assert.deepEqual(suggest({total: 0}, P), []);
});

test('perfil de serie por vehículo: moto aventura, 4x4 overland, a pie senderismo, el resto carretera', () => {
  assert.equal(profileFor('moto'), 'adventure'); assert.equal(profileFor('awd'), 'overland'); assert.equal(profileFor('foot'), 'hiking');
  assert.equal(profileFor('truck'), 'touring'); assert.equal(profileFor(undefined), 'touring');
});

test('juntar con el roadbook: lo revisado se queda, lo propuesto antes se cambia, y revisar', () => {
  const ly = track([...seg([0, 0], [2, 0]), ...seg([2, 0], [2, 2]), [2, 2]]), T = prepare(ly);
  const rows = suggest(T, P).map(x => ({km: x.km, icon: x.icon, text: x.kind, auto: {k: x.kind, c: x.conf}}));
  let rb = rbMerge(null, ly, T, rows, P.minGap / 2);
  assert.equal(pending(rb), 3);
  const turnId = rb.rows.find(r => r.auto.k === 'turn').id;
  assert.equal(rbMerge(null, ly, T, rows, 0.15).rows[1].id, turnId, 'mismo sitio, mismo id (dos móviles no las repiten)');
  rb = acceptSure(rb, 0.9);
  assert.equal(pending(rb), 1, 'salida y llegada (datos) aceptadas; el giro, por revisar');
  rb = setRow(rb, T, turnId, {text: 'Cruce: izquierda'});
  assert.equal(pending(rb), 0, 'al cambiarla queda revisada');
  // otra vez, con otro texto: lo revisado no cambia ni se repite
  const again = rbMerge(rb, ly, T, rows.map(r => ({...r, text: 'nuevo'})), 0.15);
  assert.equal(again.rows.length, 3); assert.equal(again.rows[1].text, 'Cruce: izquierda');
  // lo propuesto antes se cambia por lo nuevo
  const a1 = rbMerge(null, ly, T, rows, 0.15), a2 = rbMerge(a1, ly, T, rows.slice(0, 2), 0.15);
  assert.equal(a2.rows.length, 2);
  assert.equal(accept(a1, a1.rows[1].id).rows[1].auto, undefined);
});

test('archivo: la marca de propuesta viaja limpia', () => {
  const ly = track([...seg([0, 0], [2, 0]), [2, 0]]), T = prepare(ly);
  ly.rb = rbMerge(null, ly, T, [{km: 1, icon: '⬅', text: 'x', auto: {k: 'turn', c: 0.5}}], 0.1);
  const back = readRbFile(rbFile(ly, 'App'), prepare);
  assert.deepEqual(back.rb.rows[0].auto, {k: 'turn', c: 0.5});
  const bad = JSON.parse(rbFile(ly, 'App')); bad.rb.rows[0].auto = {k: 'x'.repeat(99), c: 7};
  assert.equal(readRbFile(JSON.stringify(bad), prepare).rb.rows[0].auto, undefined);
});

test('pista simplificada al importarla (gpx.parseGeo): una curva de carretera sigue siendo dudosa y un cruce, seguro', async () => {
  const {simplify} = await import('../js/follow.js');
  const simp = ly => ({...ly, lines: ly.lines.map(l => simplify(l))});
  // curva de 100 m de radio (90°) entre dos rectas
  const arc = Array.from({length: 17}, (_, i) => { const a = i / 16 * Math.PI / 2; return [1 + 0.1 * Math.sin(a), 0.1 - 0.1 * Math.cos(a)]; });
  const curve = prepare(simp(track([...seg([0, 0], [1, 0]), ...arc, ...seg([1.1, 0.1], [1.1, 1.1]), [1.1, 1.1]])));
  const C = findTurns(curve, P);
  assert.equal(C.length, 1); assert.ok(C[0].conf < 0.6, `curva: ${C[0].conf}`);
  const L = findTurns(prepare(simp(track([...seg([0, 0], [1, 0]), ...seg([1, 0], [1, 1]), [1, 1]]))), P);
  assert.equal(L.length, 1); assert.ok(L[0].conf >= 0.8, `cruce: ${L[0].conf}`);
});

test('el salto entre dos líneas de la pista (se cortó la señal) no es un giro', () => {
  const ly = track(seg([0, 0], [1, 0]));
  ly.lines.push(track([...seg([1.3, 0.3], [2.3, 0.3]), [2.3, 0.3]]).lines[0]);
  assert.deepEqual(findTurns(prepare(ly), RB_PROFILES.rally), []);
});

test('juntar: ids sin repetir aunque dos propuestas caigan en el mismo sitio; lo descartado no vuelve; con tope, primero salida, llegada y lo seguro', async () => {
  const {discard, RB_MAX} = await import('../js/rbedit.js');
  const ly = track([...seg([0, 0], [2, 0]), [2, 0]]), T = prepare(ly);
  const two = [{km: 1, icon: '📍', text: 'A', auto: {k: 'pt', c: 1}}, {km: 1, icon: '📍', text: 'B', auto: {k: 'pt', c: 1}}];
  const rb = rbMerge(null, ly, T, two, 0.01);
  assert.equal(new Set(rb.rows.map(r => r.id)).size, 2);
  const d = discard(rb, rb.rows[0].id);
  assert.equal(d.rows.length, 1); assert.deepEqual(d.no, [{km: 1, k: 'pt'}]);
  assert.equal(rbMerge(d, ly, T, two, 0.05).rows.length, 0, 'las dos propuestas del sitio descartado no vuelven');
  assert.equal(rbMerge(d, ly, T, [{km: 1, icon: '⬅', text: 'x', auto: {k: 'turn', c: 0.5}}], 0.05).rows.length, 1, 'otra cosa en el mismo sitio, sí');
  // el archivo recuerda lo descartado
  ly.rb = d; assert.deepEqual(readRbFile(rbFile(ly, 'App'), prepare).rb.no, [{km: 1, k: 'pt'}]);
  // tope
  const many = Array.from({length: RB_MAX.rows + 50}, (_, i) => ({km: i * 0.0009, icon: '⬆', text: '', auto: {k: 'go', c: i % 2 ? 0.9 : 0.5}}));
  many.push({km: 2, icon: '🏁', text: 'fin', auto: {k: 'end', c: 1}});
  const big = rbMerge(null, ly, T, many, 0);
  assert.equal(big.rows.length, RB_MAX.rows); assert.equal(big.rows.at(-1).auto.k, 'end');
  // mínimos del generador: una distancia diminuta no da miles de viñetas
  assert.ok(suggest(T, {...RB_PROFILES.rally, maxGap: 0.000001}).length <= 2 / 0.1 + 3);
});
