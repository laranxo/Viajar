// Mis sitios (★): se guardan con su copia y siguen aunque cambie la descarga. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {compute} from '../js/calc.js';
import {handler} from '../js/events.js';
globalThis.confirm = () => true;
import {allSites, isFav, favList, mapSites, siteRow, sitePopup, siteFacts, sitesOnRoute, favsAhead, favAlerts, FAV_AHEAD_KM} from '../js/sitesui.js';

test('☆ guarda el sitio con su nota y sigue aunque desaparezca de la descarga', async () => {
  fresh();
  const R = compute(scn()), A = R.legs.find(r => r.l.terrain !== 'ferry').A;
  const s = {id: 'OSM_node_1', cat: 'agua', svc: [], lat: A.lat, lon: A.lon, kind: 'drinking_water', name: 'Fuente'};
  S.live.osmSites = {items: [s], date: '2026-12-16'};
  assert.match(String(siteRow({p: s, off: 0}, 3)), /☆/);
  await handler('click', 'siteFav')({dataset: {id: s.id}});
  assert.ok(isFav(s.id));
  await handler('change', 'siteFavNote')({dataset: {id: s.id}, value: ' grifo detrás del bar '});
  assert.equal(S.siteFavs[s.id].note, 'grifo detrás del bar');
  assert.match(String(favList()), /Mis sitios \(1\)[^]*Fuente/);
  assert.match(String(siteRow({p: s, off: 0}, 3)), /★ grifo detrás del bar/);
  S.live.osmSites = {items: [], date: '2026-12-17'}; // nueva descarga sin él
  assert.deepEqual(allSites().map(x => x.id), [s.id]);
  assert.ok(sitesOnRoute(R.legs, ['agua'], 5).flat().length > 0, 'sigue saliendo en la ruta');
  S.settings.siteCats = [];
  assert.equal(mapSites(R.legs).length, 1, 'en el mapa aunque no esté elegida su categoría');
  await handler('click', 'siteFav')({dataset: {id: s.id}});
  assert.ok(!isFav(s.id));
  assert.deepEqual(allSites(), []);
});

test('En ruta avisa de los míos que vienen por delante, con su nota, y no de los cerrados ni de los pasados', () => {
  fresh();
  const R = compute(scn()), k = R.legs.findIndex(r => r.l.terrain !== 'ferry'), B = R.legs[k].B;
  const s = {id: 'OSM_node_2', cat: 'agua', svc: [], lat: B.lat, lon: B.lon, name: 'Fuente del final'};
  assert.equal(String(favAlerts(R.legs, k, 0)), '', 'sin míos, nada');
  S.siteFavs = {[s.id]: {s, note: 'llenar aquí', date: '2026-12-16'}};
  // a 100 km del final del tramo: avisa; al principio de un tramo largo, aún no
  const kmIn = R.legs[k].km - 100, A = favsAhead(R.legs, k, kmIn);
  assert.equal(A.length, 1); assert.equal(A[0].note, 'llenar aquí'); assert.ok(Math.abs(A[0].ahead - 100) < 2, A[0].ahead);
  assert.match(String(favAlerts(R.legs, k, kmIn)), /★ Tus sitios en los próximos 150 km[^]*Fuente del final[^]*a 100 km[^]*«llenar aquí»[^]*geo:/);
  if (R.legs[k].km > FAV_AHEAD_KM + 5) assert.deepEqual(favsAhead(R.legs, k, 0), []);
  // ya pasado: desde el tramo siguiente no avisa
  assert.equal(favsAhead(R.legs, k + 1, 1).filter(x => x.p.id === s.id && x.ahead > 1).length, 0);
  S.siteMarks = {[s.id]: {date: '2026-12-16'}};
  assert.deepEqual(favsAhead(R.legs, k, 0), [], 'cerrado no avisa');
});

test('«Tu vehículo › Solo donde cabe» quita los sitios que no admiten tus medidas y deja tus ★', async () => {
  fresh();
  const R = compute(scn()), A = R.legs.find(r => r.l.terrain !== 'ferry').A;
  const at = (id, x) => ({id, cat: 'pernocta', svc: [], lat: A.lat, lon: A.lon, kind: 'camp_site', name: id, ...x});
  const low = at('OSM_node_1', {maxh: 2.5}), noMh = at('OSM_node_2', {motorhome: 'no'}), ok = at('OSM_node_3');
  S.live.osmSites = {items: [low, noMh, ok], date: '2026-12-20'};
  const ids = () => [...new Set(sitesOnRoute(R.legs, ['pernocta'], 10).flat().map(x => x.p.id))].sort();
  assert.deepEqual(ids(), ['OSM_node_1', 'OSM_node_2', 'OSM_node_3'], 'sin filtro salen todos');
  await handler('click', 'siteFav')({dataset: {id: low.id}});
  await handler('change', 'siteFit')({value: '1'});
  assert.equal(S.settings.siteFit, true);
  assert.deepEqual(ids(), ['OSM_node_3'], 'el camión de 3,5 m no cabe bajo 2,5 m ni donde no admiten autocaravanas');
  assert.ok(mapSites(R.legs).some(s => s.id === low.id), 'tus ★ siguen en el mapa aunque no quepa');
  Object.assign(S.vehicle, {type: 'coche', height: 1.5, length: 4.5, mma: 1800});
  assert.deepEqual(ids(), ['OSM_node_1', 'OSM_node_2', 'OSM_node_3'], 'un coche de 1,5 m cabe bajo 2,5 m y «no admite autocaravanas» no le afecta');
  await handler('change', 'siteFit')({value: ''});
  assert.equal(S.settings.siteFit, false);
  assert.equal(ids().length, 3);
});

test('el aviso de dato viejo va aparte, en rojo, en la lista y en el mapa', () => {
  fresh();
  const s = {id: 'OSM_node_7', cat: 'pernocta', svc: [], lat: 40, lon: -3, kind: 'camp_site', name: 'Viejo', chk: '2019-05', fee: 'no'};
  const f = siteFacts(s);
  assert.match(f.old, /dato viejo: revisado por última vez en 2019-05/);
  assert.doesNotMatch(f.text, /2019-05/, 'no se repite en la descripción');
  assert.match(String(siteRow({p: s, off: 0}, 3)), /class="small bad">⚠ dato viejo/);
  assert.match(sitePopup(s), /<b>⚠ dato viejo/);
  const n = siteFacts({...s, chk: new Date().toISOString().slice(0, 7)});
  assert.equal(n.old, ''); assert.match(n.text, /revisado \d{4}-\d{2}/, 'el reciente sigue en la descripción');
});
