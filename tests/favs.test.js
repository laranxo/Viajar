// Mis sitios (★): se guardan con su copia y siguen aunque cambie la descarga. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {compute} from '../js/calc.js';
import {handler} from '../js/events.js';
import {allSites, isFav, favList, mapSites, siteRow, sitesOnRoute} from '../js/sitesui.js';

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
