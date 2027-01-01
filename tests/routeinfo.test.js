// Fichas de las rutas base (data/rutas.json, js/routeinfo.js): una por ruta, completa en cada idioma, con fuentes, y
// pintada en Ruta y en el Cuaderno con las cifras que calcula la app. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fresh, db} from './helpers.mjs';
import {S, scn, newScenario, place} from '../js/model.js';
import {compute} from '../js/calc.js';
import {applyRoute} from '../js/route.js';
import {LANGS, setLang} from '../js/i18n.js';
import {setRouteInfo, sheetOf, baseRoute, routeFacts} from '../js/routeinfo.js';
import {routeSheet} from '../js/routeinfoui.js';
import {list, month} from '../js/util.js';
import * as ruta from '../js/views/ruta.js';
import * as calendario from '../js/views/calendario.js';
import {fitDays, stageKm, ownKm} from '../js/fitdays.js';
import {packTrip, readTrip} from '../js/trippack.js';
import {prepare} from '../js/follow.js';
import {stages} from '../js/stages.js';
import * as cuaderno from '../js/views/cuaderno.js';

const INFO = JSON.parse(readFileSync(new URL('../data/rutas.json', import.meta.url)));
const use = r => { const sc = newScenario(r); S.scenarios.push(sc); S.active = sc.id; return sc; };

test('cada ruta base tiene su ficha, y cada ficha su ruta, con textos en los 5 idiomas y fuentes completas', () => {
  fresh();
  const ids = db.routes.map(r => r.id);
  assert.deepEqual(Object.keys(INFO.routes).sort(), [...ids].sort());
  for (const [id, f] of Object.entries(INFO.routes)) {
    const r = db.routes.find(x => x.id === id), stops = new Set(r.legs.flatMap(l => l.slice(0, 2)));
    for (const l of Object.keys(LANGS)) {
      assert.ok(f.summary[l]?.length > 60 && /[.!]$/.test(f.summary[l]), `${id}: resumen en ${l}`);
      for (const x of f.see) assert.ok(x.what[l]?.length > 3, `${id} · ${x.place}: «qué ver» en ${l}`);
    }
    assert.ok(f.see.length >= 3, `${id}: al menos 3 lugares que ver`);
    for (const x of f.see) assert.ok(stops.has(x.place) && place(x.place), `${id}: ${x.place} no es parada de la ruta`);
    assert.ok(f.sources.length, `${id}: sin fuentes`);
    for (const s of f.sources) {
      assert.match(s.url, /^https:\/\//, `${id}: fuente sin dirección`);
      assert.ok(s.source_name && /^[A-FU]$/.test(s.source_type) && s.reliability && /^\d{4}-\d{2}-\d{2}$/.test(s.consulted), `${id}: fuente incompleta`);
    }
    assert.doesNotMatch(JSON.stringify(f.summary), /\d+(,\d+)? ?(€|km|l)\b/, `${id}: las cifras las calcula la app, no la ficha`);
  }
});

test('la ruta base de un escenario sale de sc.base (js/fitdays.js) o, en los de antes, de su nombre en el idioma de la app o en español', async () => {
  fresh(); setRouteInfo(INFO);
  const sc = use(db.routes.find(r => r.id === 'R_TN'));
  assert.equal(baseRoute(sc).id, 'R_TN');
  assert.equal(baseRoute({name: sc.name}).id, 'R_TN', 'un escenario de antes, sin sc.base, por su nombre');
  assert.equal(baseRoute({name: 'Mi viaje'}), null);
  applyRoute(scn(), db.routes.find(r => r.id === 'R_GB'));
  assert.equal(sheetOf(scn()).r.id, 'R_GB', 'cargar otra ruta base cambia la ficha');
  try {
    await setLang('en');
    assert.notEqual(S.scenarios[0].name, (await import('../js/model.js')).DB.routes.find(r => r.id === 'R_GB').name, 'en inglés la base tiene otro nombre');
    assert.equal(baseRoute(scn()).id, 'R_GB', 'creado en español, sigue con su ficha en inglés');
  } finally { await setLang('es'); }
  scn().name = 'Mi Reino Unido';
  assert.equal(sheetOf(scn()).r.id, 'R_GB', 'con otro nombre sigue su ficha (sc.base)');
  assert.equal(sheetOf({name: 'Mi Reino Unido'}), null, 'sin sc.base y con otro nombre, sin ficha');
  setRouteInfo(null);
  assert.equal(sheetOf(scn()), null, 'sin fichas leídas, no hay ficha');
  assert.equal(baseRoute({base: 'R_NO'}), null, 'una base que ya no existe, sin ficha');
});

test('lo calculado: km por tipo de vía, fronteras por tierra, ferris y meses con menos avisos de clima', () => {
  fresh();
  const R = compute(use(db.routes.find(r => r.id === 'R_TN'))), F = routeFacts(R, '2027-01-01');
  assert.ok(F.km.pista > 0 && F.km.convencional > 0, 'pista y carretera');
  assert.equal(F.ferries, 2);
  assert.equal(F.borders, 0, 'Génova–Túnez es por ferri');
  assert.ok(F.best.length >= 1 && F.best.every(m => m >= 0 && m < 12));
  assert.ok(F.best.every(m => ![5, 6].includes(m)), 'en junio y julio el calor del sur de Túnez da aviso rojo');
});

test('la ficha sale en Ruta y en el Cuaderno, en cada idioma, sin cifras rotas', async () => {
  fresh(); setRouteInfo(INFO);
  try {
    for (const l of Object.keys(LANGS)) {
      await setLang(l);
      for (const r of db.routes) {
        S.scenarios.length = 0; use(r);
        const v = String(ruta.view()), c = String(cuaderno.view());
        for (const h of [v, c]) {
          assert.match(h, /class="card sheet"/, `${r.id} ${l}`);
          assert.ok(h.includes(INFO.routes[r.id].summary[l].replace(/&/g, '&amp;')), `${r.id} ${l}: resumen`);
          assert.doesNotMatch(h, /NaN|undefined|sheet\.\w+/, `${r.id} ${l}`);
        }
        assert.match(v, /data-hq="ruta\.ficha"/);
        assert.match(c, /data-hq="cuaderno\.ruta"/);
        assert.match(v, new RegExp(`https://${l}\\.wikivoyage\\.org/w/index\\.php\\?search=`), 'qué ver enlaza a Wikivoyage en tu idioma');
      }
    }
  } finally { await setLang('es'); setRouteInfo(null); }
});

test('una ruta de temporada (esquí) enseña sus meses y su nota, no los de menos avisos de clima; va y vuelve por Pina de Ebro', async () => {
  fresh(); setRouteInfo(INFO);
  const sc = use(db.routes.find(r => r.id === 'R_AD_SKI')), {season} = INFO.routes.R_AD_SKI;
  assert.deepEqual(season.months, [11, 0, 1, 2]);
  const stops = [sc.legs[0].a, ...sc.legs.map(l => l.b)];
  assert.deepEqual(stops, [...stops].reverse(), 'vuelve por el mismo camino');
  assert.equal(stops[0], 'MAD'); assert.equal(stops[stops.length >> 1], 'ELT');
  assert.equal(stops.filter(x => x === 'PNE').length, 2);
  // en coche: la ida en un día, la noche de llegada y 3 más, y la vuelta en otro día
  const plan = () => stages(compute(sc).legs, stageKm(sc), '2027-01-01').map(s => s.to);
  const five = ['El Tarter', 'El Tarter', 'El Tarter', 'El Tarter', 'Madrid'];
  S.vehicle.speed = 85; fitDays(sc);
  assert.deepEqual(plan(), five); assert.deepEqual(sc.days, {ES: 1, AD: 4});
  sc.legs[1].visit = 1; assert.deepEqual(plan(), five, 'una hora de parada en Pina de Ebro no retrasa la llegada'); delete sc.legs[1].visit;
  assert.equal(ownKm(), 430, 'una vuelta de un día desde una parada, con los km del vehículo');
  S.settings.stageKm = 300; assert.equal(stageKm(sc), 300, 'mandan tus km al día'); S.settings.stageKm = null;
  S.vehicle.speed = 60; assert.equal(stageKm(sc), 300, 'un vehículo lento no hace la ida en un día'); S.vehicle.speed = 85;
  const other = structuredClone(sc); other.legs.splice(-1, 1); assert.equal(stageKm(other), 800, 'quitar una parada no cambia el ritmo');
  other.legs.push({a: 'ZAZ', b: 'BCN', terrain: 'autopista'}); assert.equal(stageKm(other), 430, 'con otras paradas ya es otra ruta');
  const pack = readTrip(JSON.stringify(packTrip(sc, place, [], '')), prepare);
  assert.equal(pack.base, 'R_AD_SKI', 'el paquete del viaje lleva su ruta base'); assert.equal(pack.legs.find(l => l.nights).nights, 3);
  assert.equal(readTrip(JSON.stringify({...packTrip(sc, place, [], ''), base: '<b>'}), prepare).base, undefined);
  assert.deepEqual(compute(sc).warn.filter(w => /Andorra.*(visado|pendiente)/.test(JSON.stringify(w))), [], 'sin visado pendiente');
  try {
    for (const l of Object.keys(LANGS)) {
      await setLang(l);
      const h = String(routeSheet(sc, compute(sc), ''));
      assert.ok(season.note[l] && h.includes(season.note[l]), l);
      assert.ok(h.includes(list(season.months.map(month))), `${l}: meses`);
      const c = String(calendario.view());
      assert.ok(c.includes(season.note[l]) && c.includes(list(season.months.map(month))), `${l}: Calendario`);
      assert.equal(c.match(/★ [^<]+<\/span>/g).length, 4, `${l}: una estrella por mes de temporada`);
    }
  } finally { await setLang('es'); setRouteInfo(null); }
});

test('un escenario hecho a mano no lleva ficha', () => {
  fresh(); setRouteInfo(INFO);
  const sc = newScenario(null); S.scenarios.push(sc); S.active = sc.id;
  assert.equal(String(routeSheet(sc, compute(sc), '')), '');
  setRouteInfo(null);
});
