// Viaje de ejemplo (js/ejemplo.js y js/ejemploui.js): llena cada función, vive en un perfil aparte sin tocar tus datos,
// se vuelve a tu perfil con un toque y «Empezar de nuevo» lo deja como al principio.
// Ejecutar: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {fresh, entry} from './helpers.mjs';
import * as M from '../js/model.js';
import * as store from '../js/store.js';
import * as P from '../js/profiles.js';
import {handler, setRenderer} from '../js/events.js';
import {fillExample, missingPlaces, EXAMPLE_ROUTE, EXAMPLE_LEG, EXAMPLE_DAYS, PEOPLE, EXAMPLE_V} from '../js/ejemplo.js';
import {exampleBar, exampleBtn, freshenExample} from '../js/ejemploui.js';
import {convoyOthers} from '../js/convoy.js';
import {liveAlerts} from '../js/groupalerts.js';
import {tripNumbers} from '../js/tripnow.js';
import {balances} from '../js/split.js';
import {logRows} from '../js/maint.js';
import {docStatus} from '../js/docs.js';
import {localDay} from '../js/util.js';
import {backupDue} from '../js/backup.js';
import {rbStale, pending} from '../js/rbedit.js';
import {outingStats, outingDay} from '../js/outings.js';
import {prepare} from '../js/follow.js';
import {setLang, LANGS} from '../js/i18n.js';

setRenderer(() => {});
globalThis.confirm = () => true;
globalThis.location ??= {hash: '', origin: 'https://x', pathname: '/'};

const NOW = Date.now(); // los avisos del grupo se validan con la hora real al abrir
const NAMES = readdirSync(new URL('../js/views', import.meta.url)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
const VIEWS = Object.fromEntries(await Promise.all(NAMES.map(async n => [n, await import(`../js/views/${n}.js`)])));
/** Fecha a n días del calendario de hoy (como js/ejemplo.js, sin bloques de 24 h). */
const shift = n => { const d = new Date(NOW); d.setDate(d.getDate() + n); return localDay(d); };
const BROKEN = /NaN|Infinity|undefined|\[object |null €/;

/** Estado de alguien recién instalado (un escenario por ruta base) con el ejemplo dentro. */
function example() {
  fresh(); M.S.scenarios = []; M.ensureScenario();
  fillExample(NOW);
  M.useState(JSON.parse(JSON.stringify(M.S))); // como al guardarlo y volver a abrirlo
  return M.S;
}

test('los lugares del ejemplo siguen en la base y su ruta también', () => {
  fresh();
  assert.deepEqual(missingPlaces(), []);
  assert.ok(M.DB.routes.some(r => r.id === EXAMPLE_ROUTE));
});

test('el ejemplo es un viaje a Marruecos en marcha, con fechas desde hoy', () => {
  const S = example(), sc = M.scn();
  assert.equal(sc.base, EXAMPLE_ROUTE);
  assert.equal(S.settings.start, shift(-EXAMPLE_DAYS));
  assert.equal(S.trip[sc.id].i, EXAMPLE_LEG);
  const T = tripNumbers();
  assert.ok(T && T.i === EXAMPLE_LEG, 'En ruta va por Merzouga → Uarzazat');
  assert.ok(S.scenarios.some(x => x.id !== sc.id && x.base === EXAMPLE_ROUTE), 'otro escenario para comparar');
  assert.ok(sc.notes, 'notas para el Cuaderno de ruta');
});

test('diario con gastos en euros y dírhams, repostajes de lleno a lleno, noches y un ingreso', () => {
  const S = example(), J = M.journal();
  const E = S.expenses.filter(e => e.journal === J.id), D = S.days.filter(d => d.journal === J.id);
  assert.equal(D.length, EXAMPLE_DAYS, 'un día por cada día de viaje');
  assert.ok(D.every(d => d.notes), 'cada día con su nota');
  assert.ok(new Set(E.map(e => e.cur)).size === 2);
  const fuel = E.filter(e => e.cat === 'combustible' && e.full && e.odo && e.liters).sort((a, b) => a.odo - b.odo);
  assert.ok(fuel.length >= 3);
  const l100 = 100 * (fuel.at(-1).liters + fuel.at(-2).liters) / (fuel.at(-1).odo - fuel[0].odo);
  assert.ok(l100 > 20 && l100 < 30, `consumo creíble para el Xeito: ${l100} l/100 km`);
  assert.ok(E.some(e => e.kind === 'ingreso'));
  assert.ok(E.every(e => Number.isFinite(e.eur) && e.eur > 0));
  assert.ok(D.filter(d => d.place?.kind).length >= 6, 'noches apuntadas');
  const dates = E.map(e => e.date).sort();
  assert.ok(dates.at(-1) < localDay(new Date(NOW)), 'hoy queda libre para practicar en Hoy');
});

test('gastos repartidos entre cuatro, convoy, mantenimiento, papeles, fronteras y avisos del grupo', () => {
  const S = example(), J = M.journal(), V = S.vehicle;
  const B = balances(S.expenses.filter(e => e.journal === J.id), PEOPLE);
  assert.equal(B.unassigned, 0); assert.ok(B.transfers.length > 0);
  assert.ok(!V.example, 'el Xeito es el del perfil');
  assert.equal(convoyOthers().length, 1);
  assert.ok(V.maint.odo > 153000);
  const L = logRows(V.maint, S.expenses);
  assert.deepEqual(L.map(x => x.kind).sort(), ['arreglo', 'averia', 'revision']);
  assert.ok(L.find(x => x.kind === 'arreglo').cost > 0, 'el arreglo enlaza con su gasto');
  const st = S.docs.map(d => docStatus(d, new Date(NOW + 30 * 864e5), new Date(NOW)).st);
  assert.ok(st.includes('ok') && st.some(s => s === 'pronto' || s === 'viaje'), st.join(', '));
  assert.ok(Object.keys(S.checks[M.scn().id]).length > 0, 'la frontera de entrada marcada');
  assert.equal(liveAlerts(S.groupAlerts, NOW).length, 3);
  assert.ok(S.ret.due && S.ret.via);
});

test('mapa: pista de las dunas con roadbook a medio revisar, puntos marcados y un paseo a pie del diario', () => {
  const S = example(), [dunes, marks, walk] = S.layers;
  assert.equal(S.layers.length, 3);
  assert.ok(dunes.follow, 'la pista que sigues: Roadbook y Navegar la enseñan ya');
  const T = prepare(dunes);
  assert.ok(T.total > 20 && T.total < 40, `${T.total} km`);
  assert.equal(T.pts.length, 3, 'sus puntos con nombre caen en la pista');
  assert.ok(!rbStale(dunes), 'el roadbook es de esta pista');
  const R = dunes.rb.rows, mine = R.filter(r => !r.auto);
  assert.ok(pending(dunes.rb) >= 2, 'propuestas por revisar (✓ Vale o ✕ Descartar)');
  assert.ok(mine.some(r => r.danger === 3 && r.note) && mine.some(r => r.danger === 2 && r.note), 'viñetas con peligro y nota');
  assert.ok(mine.every(r => r.text || r.km > T.total - 0.1), 'cada viñeta revisada con su texto (salvo la llegada)');
  assert.ok(R.every((r, i) => !i || r.km >= R[i - 1].km), 'en orden de km');
  assert.equal(new Set(R.map(r => r.id)).size, R.length, 'ids sin repetir');
  assert.ok(marks.marks && marks.pts.length === 3 && marks.pts.every(p => p.icon && p.name && p.at));
  const W = outingStats(walk);
  assert.ok(outingDay(walk, S), 'el paseo cuelga de un día del diario');
  assert.equal(walk.mode, 'pie');
  assert.ok(W.km > 1 && W.h > 0 && W.km / W.h < 6, JSON.stringify(W));
});

test('todas las pantallas con el ejemplo, en los 5 idiomas: sin NaN, Infinity ni undefined', async () => {
  for (const lang of Object.keys(LANGS)) {
    await setLang(lang);
    example();
    for (const n of NAMES) {
      const h = String(VIEWS[n].view()), bad = BROKEN.exec(h);
      assert.ok(!bad, `${lang} · ${n}: «${bad?.[0]}» en …${h.slice(Math.max(0, (bad?.index || 0) - 80), (bad?.index || 0) + 40)}…`);
    }
  }
  await setLang('es');
});

test('abrir el ejemplo crea un perfil aparte; volver deja tus datos como estaban; «Empezar de nuevo» lo rehace', async () => {
  for (const k of ['state', 'state:antes', 'profiles']) await store.del(k);
  await P.loadProfiles();
  const S = fresh();
  S.vehicles[0].name = 'Mío'; delete S.vehicles[0].example;
  S.expenses.push(entry({id: 'mio'}));
  await M.save();
  assert.match(String(exampleBtn()), /exOpen/);
  assert.equal(String(exampleBar()), '');

  await handler('click', 'exOpen')();
  assert.ok(P.inExample());
  assert.equal(P.profiles().list.length, 2);
  assert.equal(String((await import('../js/views/guardar.js')).view()).match(/La copia es solo del perfil/g)?.length, 2, 'Guardar y compartir avisa de que la copia lleva solo un perfil');
  assert.ok(M.S.expenses.length > 10 && !M.S.expenses.some(e => e.id === 'mio'));
  assert.match(String(exampleBar()), /exLeave/);
  assert.equal(String(exampleBtn()), '', 'dentro del ejemplo no se ofrece abrirlo');
  assert.ok(M.S.settings.welcomed && M.S.settings.noticeOk, 'sin el primer uso: ya lo viste en tu perfil');
  assert.equal(backupDue(M.S), null, 'sin recordatorio de copia por los datos inventados');

  M.S.expenses = []; // lo que pruebes dentro
  const before = M.S.layers.map(l => l.id);
  await handler('click', 'exReset')();
  assert.ok(M.S.layers.every(l => !before.includes(l.id)), 'pistas con ids nuevos: el ↶ del roadbook no trae lo de antes');
  assert.ok(M.S.expenses.length > 10, 'vuelve como al principio');
  assert.equal(P.profiles().list.length, 2);

  await handler('click', 'exLeave')();
  assert.ok(!P.inExample());
  assert.equal(M.S.vehicle.name, 'Mío');
  assert.deepEqual(M.S.expenses.map(e => e.id), ['mio']);
  assert.match(String(exampleBtn()), /exOpen/, 'ya creado: «Ir al viaje de ejemplo»');

  await handler('click', 'exOpen')(); // vuelve al mismo, sin crear otro
  assert.ok(P.inExample());
  assert.equal(P.profiles().list.length, 2);
  M.S.expenses.push(entry({id: 'probado'}));
  await handler('click', 'exLeave')();

  // desde otro perfil: «Volver» lleva a ese; y otro día, el ejemplo se rehace con las fechas de hoy
  await M.save();
  const mine = P.activeProfile().id;
  M.useState(await P.create('Otro', M.S)); await M.save();
  P.exampleProfile().day = '2000-01-01';
  await handler('click', 'exOpen')();
  assert.ok(!M.S.expenses.some(e => e.id === 'probado'), 'rehecho');
  assert.equal(M.S.settings.start, shift(-EXAMPLE_DAYS));
  await handler('click', 'exLeave')();
  assert.equal(P.profName(P.activeProfile()), 'Otro');
  assert.notEqual(P.activeProfile().id, mine);

  // con la app cerrada dentro del ejemplo y una versión nueva del contenido: al abrirla se rehace solo (lo de antes se va)
  await handler('click', 'exOpen')();
  M.S.expenses.push(entry({id: 'viejo'}));
  await freshenExample();
  assert.ok(M.S.expenses.some(e => e.id === 'viejo'), 'al día: no se toca');
  P.exampleProfile().v = EXAMPLE_V - 1;
  await freshenExample();
  assert.ok(!M.S.expenses.some(e => e.id === 'viejo') && M.S.expenses.length > 10, 'versión anterior: rehecho');
  assert.equal(P.exampleProfile().v, EXAMPLE_V);
  await handler('click', 'exLeave')();
});

test('dos toques seguidos en «Ver un viaje de ejemplo» crean un solo perfil', async () => {
  for (const k of ['state', 'state:antes', 'profiles']) await store.del(k);
  await P.loadProfiles(); fresh(); await M.save();
  const go = handler('click', 'exOpen');
  await Promise.all([go(), go()]);
  assert.equal(P.profiles().list.filter(p => p.example).length, 1);
  assert.equal(P.profiles().list.length, 2);
});

test('el escenario «sin prisa» conserva sus días al guardar (no se recuadra con la ruta base)', async () => {
  const S = example(), slow = S.scenarios.find(x => x.id === 'ej_scn2');
  const {fitAll} = await import('../js/fitdays.js');
  fitAll();
  assert.deepEqual(slow.days, {MA: 40});
});
