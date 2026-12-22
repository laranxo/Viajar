// Roadbook editable (js/rbedit.js): viñetas aparte de la pista, edición, deshacer, recolocar y archivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../js/follow.js';
import {flipLines} from '../js/gpx.js';
import {trackRows} from '../js/roadbook.js';
import {rbSig, rbStale, pointAt, newRow, rbFrom, setRow, addAfter, delRow, dupRow, resnap, rbRowsOf, history, remember, undo, redo,
  dangerMark, capText, rbWaypoints, rbFile, readRbFile, RB_FORMAT, RB_MAX} from '../js/rbedit.js';

// pista en L: unos 10 km al este y luego unos 5 km al norte
const LINES = [[[-5, 36], [-4.95, 36], [-4.9, 36], [-4.8885, 36]], [[-4.8885, 36], [-4.8885, 36.045]]];
const layer = () => ({id: 'ly_1', name: 'L', lines: structuredClone(LINES), pts: [{lat: 36, lon: -4.95, name: 'Pozo'}], fine: true});
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('firma de la pista: cambia al darle la vuelta o recortarla, no al copiarla', () => {
  const ly = layer();
  assert.equal(rbSig(ly.lines), rbSig(structuredClone(LINES)));
  assert.notEqual(rbSig(flipLines(ly.lines)), rbSig(ly.lines));
  assert.notEqual(rbSig([ly.lines[0]]), rbSig(ly.lines));
  assert.equal(rbStale(ly), false, 'sin roadbook, nada que revisar');
});

test('punto de la pista a unos km: en la línea, entre sus puntos; fuera, en los extremos', () => {
  const T = prepare(layer());
  assert.deepEqual(pointAt(T, 0), {lat: 36, lon: -5});
  const p = pointAt(T, T.cum[1] / 2);
  near(p.lon, -4.975, 1e-4); near(p.lat, 36, 1e-6);
  assert.deepEqual(pointAt(T, 999), {lat: 36.045, lon: -4.8885});
  assert.equal(pointAt({line: [], cum: [], dir: []}, 1), null);
});

test('hacer editable: las casillas de la pista pasan a viñetas con su posición; la pista no cambia', () => {
  const ly = layer(), T = prepare(ly), before = structuredClone(ly.lines);
  const rb = rbFrom(ly, T, trackRows(T));
  assert.deepEqual(rb.rows.map(r => [r.icon, r.text]), [['🏁', 'L'], ['📍', 'Pozo'], ['🏁', 'L']]);
  assert.equal(rb.sig, rbSig(ly.lines));
  near(rb.rows[1].lon, -4.95, 1e-4);
  assert.ok(rb.rows.every(r => r.id.startsWith('rb_') && r.danger === 0 && r.note === ''));
  assert.deepEqual(ly.lines, before);
});

test('editar una viñeta: texto, nota, peligro e icono limpios; km dentro de la pista y la posición con ellos', () => {
  const ly = layer(), T = prepare(ly), rb = rbFrom(ly, T, trackRows(T)), id = rb.rows[1].id;
  let x = setRow(rb, T, id, {text: 'Cruce a la izquierda', note: 'x'.repeat(900), danger: 7, icon: '⬅'});
  const r = x.rows[1];
  assert.equal(r.text, 'Cruce a la izquierda'); assert.equal(r.note.length, RB_MAX.note); assert.equal(r.danger, 3); assert.equal(r.icon, '⬅');
  assert.equal(setRow(x, T, id, {icon: '<script>'}).rows[1].icon, '⬅', 'un icono que no está en la lista no vale');
  assert.equal(setRow(x, T, id, {danger: -2}).rows[1].danger, 0);
  x = setRow(x, T, id, {km: 12});
  const moved = x.rows.find(r => r.id === id);
  assert.equal(moved.km, 12); near(moved.lon, -4.8885, 1e-4); assert.ok(moved.lat > 36);
  assert.equal(x.rows[1].id, id, 'sigue entre la salida y la llegada');
  assert.equal(setRow(x, T, id, {km: 0}).rows[0].id, x.rows[0].id, 'en el mismo km, en el orden que estaban');
  assert.equal(setRow(x, T, id, {km: -5}).rows[0].km, 0, 'no antes de la salida');
  assert.equal(rb.rows[1].text, 'Pozo', 'el roadbook de antes no cambia (para deshacer)');
});

test('añadir detrás (a medio camino o 100 m tras la última), duplicar y borrar', () => {
  const ly = layer(), T = prepare(ly), rb = rbFrom(ly, T, trackRows(T)), [a, b, c] = rb.rows;
  let x = addAfter(rb, T, a.id);
  assert.equal(x.rows.length, 4); near(x.rows[1].km, b.km / 2, 1e-3);
  x = addAfter(rb, T, c.id);
  assert.equal(x.rows.at(-1).km, c.km, 'tras la llegada, no se sale de la pista');
  x = dupRow(rb, b.id);
  assert.equal(x.rows.length, 4); assert.equal(x.rows[2].text, 'Pozo'); assert.notEqual(x.rows[2].id, b.id);
  assert.equal(dupRow(rb, 'nada'), rb);
  assert.deepEqual(delRow(rb, b.id).rows.map(r => r.id), [a.id, c.id]);
});

test('deshacer y rehacer', () => {
  const h = history(), r0 = {rows: [0]}, r1 = {rows: [1]}, r2 = {rows: [2]};
  remember(h, r0); remember(h, r1);
  assert.equal(undo(h, r2), r1); assert.equal(undo(h, r1), r0); assert.equal(undo(h, r0), null);
  assert.equal(redo(h, r0), r1); assert.equal(redo(h, r1), r2); assert.equal(redo(h, r2), null);
  remember(h, r2); assert.equal(redo(h, r2), null, 'un cambio nuevo borra lo que se podía rehacer');
  const m = history(); for (let i = 0; i < 60; i++) remember(m, {i}, 50);
  assert.equal(m.past.length, 50);
});

test('al dar la vuelta a la pista: aviso, casillas por su posición y recolocar las guarda', () => {
  const ly = layer(), T = prepare(ly); ly.rb = rbFrom(ly, T, trackRows(T));
  const pozo = ly.rb.rows[1].km;
  ly.lines = flipLines(ly.lines);
  assert.equal(rbStale(ly), true);
  const T2 = prepare(ly), shown = rbRowsOf(ly.rb, T2, true);
  near(shown.find(r => r.text === 'Pozo').km, T2.total - pozo);
  assert.equal(shown[0].km, 0);
  ly.rb = resnap(ly.rb, T2, ly.lines);
  assert.equal(rbStale(ly), false);
  near(ly.rb.rows.find(r => r.text === 'Pozo').km, T2.total - pozo);
});

test('casillas para enseñar: km desde la anterior, CAP al salir y la llegada sin CAP', () => {
  const ly = layer(), T = prepare(ly), rows = rbRowsOf(rbFrom(ly, T, trackRows(T)), T);
  assert.deepEqual(rows.map(r => r.kind), ['rb', 'rb', 'rb']);
  assert.equal(rows[0].d, 0); near(rows[1].d, rows[1].km);
  assert.equal(rows[0].cap, 90); assert.equal(rows.at(-1).cap, null);
  assert.equal(rows[1].name, 'Pozo');
});

test('peligro y CAP como en un roadbook de rally', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(dangerMark), ['', '!', '!!', '!!!', '!!!']);
  assert.equal(capText(5), '005°'); assert.equal(capText(null), '');
});

test('GPX: cada viñeta como punto con número, icono y texto; km, CAP, peligro y nota en la descripción', () => {
  const W = rbWaypoints([{lat: 1, lon: 2, km: 3.456, cap: 45, icon: '⬅', text: 'Cruce', danger: 2, note: 'barro'}, {lat: 1, lon: 2, km: 4, icon: '📍', text: '', danger: 0, note: ''}], 'Sin nombre');
  assert.deepEqual(W[0], {lat: 1, lon: 2, type: 'roadbook', name: '1 ⬅ Cruce', desc: 'km 3.46 · CAP 045° · !! · barro'});
  assert.equal(W[1].name, '2 📍 Sin nombre'); assert.equal(W[1].desc, 'km 4.00');
});

test('archivo de roadbook: ida y vuelta con la pista y sus viñetas; lo raro se limpia y lo que no es, null', () => {
  const ly = layer(), T = prepare(ly); ly.rb = setRow(rbFrom(ly, T, trackRows(T)), T, null, {});
  ly.rb = setRow(ly.rb, T, ly.rb.rows[1].id, {text: 'Vado', danger: 2, icon: '🌊', note: 'bajo'});
  const back = readRbFile(rbFile(ly, 'App'), prepare);
  assert.deepEqual(back.lines, ly.lines); assert.equal(back.name, 'L'); assert.equal(back.pts[0].name, 'Pozo');
  assert.deepEqual(back.rb.rows.map(r => [r.icon, r.text, r.danger, r.note]), ly.rb.rows.map(r => [r.icon, r.text, r.danger, r.note]));
  back.rb.rows.forEach((r, i) => near(r.km, ly.rb.rows[i].km));
  assert.equal(back.rb.sig, rbSig(back.lines));
  // lo que no es un roadbook
  for (const bad of ['no', '{}', JSON.stringify({format: 'otro', lines: LINES}), JSON.stringify({format: RB_FORMAT, lines: [[[999, 0], [1, 1]]]})]) assert.equal(readRbFile(bad, prepare), null);
  // campos raros: fuera; textos con tope; icono desconocido, el de serie; km del archivo, por la posición
  const evil = readRbFile(JSON.stringify({format: RB_FORMAT, name: 'x'.repeat(500), lines: [...LINES, 'no', [[1, 2]]], pts: [{lat: 'a'}, {lat: 36, lon: -5, name: 7, extra: 1}],
    rb: {rows: [{lat: 36, lon: -4.95, km: 9999, icon: '<img>', text: 'ok', danger: '2', note: null, evil: true}, {lat: 'x', lon: 1}]}}), prepare);
  assert.equal(evil.name.length, RB_MAX.text); assert.equal(evil.lines.length, 2);
  assert.deepEqual(evil.pts, [{lat: 36, lon: -5, name: '7'}]);
  assert.equal(evil.rb.rows.length, 1);
  const r = evil.rb.rows[0];
  assert.equal(r.icon, '📍'); assert.equal(r.danger, 2); assert.equal(r.note, ''); assert.equal(r.evil, undefined); near(r.km, prepare(evil).cum[1]);
});

test('una viñeta nueva cae dentro de la pista; una pista con miles de puntos se lee con su tope', () => {
  const T = prepare(layer());
  assert.equal(newRow(T, 1e9).km, +T.total.toFixed(3));
  const long = Array.from({length: 30000}, (_, i) => [-5 + i * 1e-4, 36 + (i % 2) * 1e-4]);
  const big = readRbFile(JSON.stringify({format: RB_FORMAT, lines: [long], rb: {rows: []}}), prepare);
  assert.ok(big.lines[0].length <= 20000);
});

// circular: un cuadrado que empieza y acaba en el mismo sitio
const LOOP = [[[-5, 36], [-4.99, 36], [-4.99, 36.01], [-5, 36.01], [-5, 36]]];
const loopLayer = () => ({id: 'ly_o', name: 'O', lines: structuredClone(LOOP), pts: [], fine: true});

test('circular: darle la vuelta cambia la firma y cada viñeta vuelve a su sitio, contada desde el otro lado', () => {
  const ly = loopLayer(), T = prepare(ly);
  assert.notEqual(rbSig(flipLines(ly.lines)), rbSig(ly.lines));
  ly.rb = rbFrom(ly, T, trackRows(T));
  ly.rb = setRow(addAfter(ly.rb, T, ly.rb.rows[0].id), T, null, {});
  const mid = ly.rb.rows[1]; // a medio camino, en el segundo lado
  ly.lines = flipLines(ly.lines);
  assert.equal(rbStale(ly), true);
  const T2 = prepare(ly), rb = resnap(ly.rb, T2, ly.lines);
  near(rb.rows.find(r => r.id === mid.id).km, T2.total - mid.km);
  assert.deepEqual(rb.rows.map(r => r.km).filter((k, i, a) => i && k < a[i - 1]), [], 'en orden');
  near(rb.rows.at(-1).km, T2.total, 1e-3); assert.equal(rb.rows[0].km, 0, 'salida y llegada no se juntan en el km 0');
});

test('circular: el archivo vuelve con la llegada al final, no en el km 0', () => {
  const ly = loopLayer(), T = prepare(ly); ly.rb = rbFrom(ly, T, trackRows(T));
  const back = readRbFile(rbFile(ly, 'App'), prepare);
  assert.deepEqual(back.rb.rows.map(r => +r.km.toFixed(3)), ly.rb.rows.map(r => r.km));
});

test('los mismos datos dan las mismas viñetas en dos móviles (al sincronizar no se repiten); en un roadbook vacío se añade en el km 0', () => {
  const ly = layer(), T = prepare(ly);
  assert.deepEqual(rbFrom(ly, T, trackRows(T)).rows.map(r => r.id), rbFrom(layer(), prepare(layer()), trackRows(T)).rows.map(r => r.id));
  const empty = {v: 1, sig: rbSig(ly.lines), rows: []};
  assert.deepEqual(addAfter(empty, T, undefined).rows.map(r => r.km), [0]);
  // tras juntar dos móviles las viñetas pueden venir desordenadas: añadir detrás usa el orden de los km
  const rb = rbFrom(ly, T, trackRows(T)), mixed = {...rb, rows: [rb.rows[2], rb.rows[0], rb.rows[1]]};
  near(addAfter(mixed, T, rb.rows[0].id).rows[1].km, rb.rows[1].km / 2, 1e-3);
});

test('lleno (RB_MAX.rows): añadir, duplicar o añadir en un km no hace nada (no se pierde la llegada)', async () => {
  const {addAt, addAfter, dupRow, rbFull} = await import('../js/rbedit.js');
  const ly = {id: 'ly_f', name: 'F', lines: LINES, pts: [], fine: true}, T = prepare(ly);
  const rb = {v: 1, sig: 'x', rows: Array.from({length: RB_MAX.rows}, (_, i) => ({id: 'r' + i, km: i * T.total / RB_MAX.rows, icon: '📍', text: '', danger: 0, note: ''}))};
  assert.ok(rbFull(rb));
  assert.equal(addAt(rb, T, 1, {icon: '⬅'}), rb); assert.equal(addAfter(rb, T, 'r0'), rb); assert.equal(dupRow(rb, 'r0'), rb);
});

test('✔ comprobada por mí: se pone con su día y se quita; solo días válidos; no sale en el GPX ni en el archivo', async () => {
  const {rbCheck} = await import('../js/rbedit.js'), {isDay} = await import('../js/util.js');
  const ly = layer(), T = prepare(ly), rb = rbFrom(ly, T, trackRows(T)), id = rb.rows[1].id;
  const on = rbCheck(rb, id, '2026-12-21');
  assert.equal(on.rows[1].ok, '2026-12-21'); assert.equal(on.rows[0].ok, undefined);
  assert.ok(!('ok' in rbCheck(on, id, '').rows[1]), 'otra vez: se quita');
  assert.ok(!('ok' in rbCheck(rb, id, '21/12/2026').rows[1]), 'un día raro no se guarda');
  assert.ok(!isDay('2026-1-2') && isDay('2026-01-02'));
  assert.equal(setRow(rb, T, id, {ok: '<b>'}).rows[1].ok, undefined, 'editar no mete cualquier cosa');
  assert.doesNotMatch(rbWaypoints(rbRowsOf(on, T))[1].desc, /✔|2026/);
  assert.doesNotMatch(rbFile({...ly, rb: on}, 'App'), /"ok"/);
});

test('flecha del cruce a tu gusto (Manu 2026-12-22): se limpia, se guarda en la viñeta, viaja en el archivo y vuelve a la automática', async () => {
  const {cleanTul, symAdd, symFields, cleanSyms} = await import('../js/rbedit.js');
  assert.deepEqual(cleanTul({t: 97, arms: [-91, 180, 97, 'x', -90], round: 1}), {t: 90, arms: [-90], round: true}, 'de 15 en 15°, sin repetir ni por donde llegas');
  assert.equal(cleanTul({t: 180}).t, 165, 'la salida no puede ser por donde llegas');
  assert.equal(cleanTul({t: 'a'}), null); assert.equal(cleanTul(null), null);
  const ly = layer(), T = prepare(ly), rb = rbFrom(ly, T, trackRows(T)), id = rb.rows[1].id;
  const mine = setRow(rb, T, id, {tul: {t: -45, arms: [90]}});
  assert.deepEqual(mine.rows[1].tul, {t: -45, arms: [90], round: false});
  assert.deepEqual(setRow(mine, T, id, {text: 'Cruce'}).rows[1].tul, mine.rows[1].tul, 'cambiar otra cosa no la toca');
  assert.equal('tul' in setRow(mine, T, id, {tul: null}).rows[1], false, 'tul: null vuelve a la automática');
  assert.equal('tul' in setRow(rb, T, id, {tul: {t: 'mal'}}).rows[1], false, 'una flecha que no vale no se guarda');
  // en el archivo del roadbook, con su flecha
  ly.rb = mine;
  const back = readRbFile(rbFile(ly, 'App'), prepare);
  assert.deepEqual(back.rb.rows.find(r => r.km === mine.rows[1].km)?.tul, mine.rows[1].tul);
  // Mis símbolos: una flecha sola (sin texto) vale; ponerla no borra el texto de la viñeta
  const syms = symAdd([], {icon: '↗', text: '', danger: 0, tul: mine.rows[1].tul});
  assert.equal(syms.length, 1); assert.deepEqual(syms[0].tul, mine.rows[1].tul);
  assert.equal(symAdd([], {icon: '↗', text: ' ', danger: 0}), null, 'sin texto ni flecha, no');
  assert.deepEqual(symFields(syms[0]), {icon: '↗', danger: 0, tul: mine.rows[1].tul});
  const conTexto = symAdd(syms, {icon: '↗', text: 'Pozo', danger: 1});
  assert.equal(conTexto.length, 2, 'con texto y sin flecha es otro símbolo'); assert.equal('tul' in symFields(conTexto[0]), false);
  assert.equal(cleanSyms([{icon: '⬆', text: 'Recto', danger: 0}])[0].id, cleanSyms([{icon: '⬆', text: 'Recto', danger: 0}])[0].id);
  assert.equal(cleanSyms([{icon: '⬆', text: 'Recto', danger: 0}])[0].id, cleanSyms([{icon: '⬆', text: 'Recto', danger: 0, tul: null}])[0].id,
    'los símbolos de antes conservan su id (sincronizar no los duplica)');
});

test('tu flecha al dar la vuelta a la pista: gira al otro lado y los otros caminos van con ella', async () => {
  const {flipTul} = await import('../js/rbedit.js');
  assert.deepEqual(flipTul({t: 90, arms: [0], round: false}), {t: -90, arms: [90], round: false}, 'a la derecha con un camino recto: al revés, a la izquierda y ese camino a la derecha');
  assert.deepEqual(flipTul(flipTul({t: 45, arms: [-90, 135], round: true})), {t: 45, arms: [-90, 135], round: true}, 'dos vueltas, como estaba');
  const ly = layer(), T = prepare(ly); ly.rb = rbFrom(ly, T, trackRows(T));
  const id = ly.rb.rows[1].id; ly.rb = setRow(ly.rb, T, id, {tul: {t: 90, arms: [0]}});
  ly.lines = flipLines(ly.lines); const T2 = prepare(ly);
  assert.deepEqual(resnap(ly.rb, T2, ly.lines).rows.find(r => r.id === id).tul, {t: -90, arms: [90], round: false});
});
