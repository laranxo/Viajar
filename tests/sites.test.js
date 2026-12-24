// Sitios útiles de OpenStreetMap a lo largo de la ruta (js/sites.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setBaseDB, setState, newScenario, DB, S} from '../js/model.js';
import {compute} from '../js/calc.js';
import {haversine} from '../js/util.js';
import {livesIn} from '../js/vehicles.js';
import {siteAge, osmMeters, parseOsmSites, siteLimits, siteIn, siteName, routeBoxes, sitesQuery, sitesByLeg, sitesAhead, routeKey, sitesKey, mainCat, siteUrl, SITE_CATS, OPT_CATS} from '../js/sites.js';

setState(null);
setBaseDB(JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url))));

test('lee medidas de OpenStreetMap en metros o en pies', () => {
  assert.equal(osmMeters('3.5'), 3.5);
  assert.equal(osmMeters('3,2 m'), 3.2);
  assert.equal(osmMeters("11'6\""), 3.51);
  assert.equal(osmMeters("12'"), 3.66);
  for (const v of [undefined, '', 'default', 'none', 'below_default']) assert.equal(osmMeters(v), null, v);
});

test('cada categoría tiene filtro de Overpass y se reconoce al leer', () => {
  const tags = {pernocta: {tourism: 'caravan_site'}, agua: {amenity: 'water_point'}, vaciado: {amenity: 'sanitary_dump_station'}, ducha: {amenity: 'shower'},
    lavanderia: {shop: 'laundry'}, gas: {shop: 'gas'}, dinero: {amenity: 'atm'}, paso: {mountain_pass: 'yes', name: 'Tizi n\'Tichka'}, hotel: {tourism: 'guest_house'}, taller: {shop: 'motorcycle_repair'},
    soldador: {craft: 'welder'}, glp: {amenity: 'fuel', 'fuel:lpg': 'yes'}, adblue: {amenity: 'fuel', 'fuel:adblue': 'yes'}, parque: {leisure: 'playground'}, refugio: {tourism: 'wilderness_hut'}, comida: {shop: 'convenience'}};
  assert.deepEqual(Object.keys(tags), Object.keys(SITE_CATS).filter(k => !SITE_CATS[k].local), 'las locales (iOverlander) no se piden a OpenStreetMap');
  for (const [k, t] of Object.entries(tags)) {
    assert.equal(mainCat(t), k);
    assert.ok(SITE_CATS[k].tags.length && SITE_CATS[k].icon && SITE_CATS[k].color);
  }
  assert.equal(mainCat({amenity: 'fuel'}), null);
});

test('convierte la respuesta de Overpass con fuente, servicios, precio y límites', () => {
  const s = parseOsmSites({elements: [
    {type: 'way', id: 7, center: {lat: 31.123456, lon: -8.5}, tags: {tourism: 'camp_site', name: 'Camping Atlas', fee: 'yes', charge: '80 MAD', drinking_water: 'yes', sanitary_dump_station: 'yes', shower: 'hot', maxheight: '3.2'}},
    {type: 'way', id: 7, center: {lat: 31.1, lon: -8.5}, tags: {tourism: 'camp_site'}}, // repetido
    {type: 'node', id: 8, lat: 30, lon: -9, tags: {amenity: 'water_point', drinking_water: 'no'}},
    {type: 'node', id: 9, lat: 30, lon: -9, tags: {amenity: 'bench'}}, // no es de ninguna categoría
    {type: 'relation', id: 10, tags: {tourism: 'camp_site'}} // sin posición
  ]});
  assert.equal(s.length, 2);
  const [c, w] = s;
  assert.equal(c.id, 'OSM_way_7');
  assert.equal(c.cat, 'pernocta');
  assert.deepEqual(c.svc, ['agua', 'vaciado', 'ducha']);
  assert.equal(c.fee, 'yes');
  assert.equal(c.charge, '80 MAD');
  assert.equal(c.maxh, 3.2);
  assert.equal(c.lat, 31.12346);
  assert.equal(siteUrl(c), 'https://www.openstreetmap.org/way/7');
  assert.equal(w.potable, 'no');
  assert.deepEqual(Object.keys(w).sort(), ['cat', 'id', 'kind', 'lat', 'lon', 'potable', 'svc'], 'sin campos vacíos: se guardan miles');
  assert.equal(siteName(w), 'Punto de agua');
  assert.ok(siteIn(c, ['agua']), 'un camping con agua sale al buscar agua');
  assert.ok(!siteIn(w, ['pernocta']));
});

test('avisa si el vehículo no cabe solo con lo que dice OpenStreetMap', () => {
  const V = {height: 3.5, length: 7.5, mma: 12000};
  assert.deepEqual(siteLimits({maxh: 3.2}, V), ['altura máxima 3,2 m']);
  assert.deepEqual(siteLimits({maxl: 7}, V), ['largo máximo 7 m']);
  assert.deepEqual(siteLimits({motorhome: 'no'}, V), ['no admite autocaravanas']);
  assert.deepEqual(siteLimits({hgv: 'no'}, V), ['prohibido a pesados']);
  assert.deepEqual(siteLimits({hgv: 'no'}, {...V, mma: 3500}), [], 'una furgoneta de 3.500 kg no es pesado');
  assert.deepEqual(siteLimits({maxh: 4}, V), []);
  assert.deepEqual(siteLimits({}, V), [], 'sin datos no se da por malo');
});

test('los rectángulos de búsqueda siguen la ruta en trozos y cubren el pasillo', () => {
  // recta de ~1.000 km sin trazar: no puede ser un solo rectángulo enorme
  const a = {lat: 35.8, lon: -5.8}, b = {lat: 27.2, lon: -13.2};
  const boxes = routeBoxes([[a, b]], 20);
  assert.ok(boxes.length >= 12, `${boxes.length} rectángulos`);
  for (const [s, w, n, e] of boxes) {
    assert.ok(s < n && w < e);
    assert.ok(haversine({lat: s, lon: w}, {lat: n, lon: e}) < 200, 'cada trozo es pequeño');
  }
  // los extremos y un punto a 15 km de la ruta quedan dentro de algún rectángulo
  const inside = p => boxes.some(([s, w, n, e]) => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e);
  assert.ok(inside(a), 'salida');
  assert.ok(inside(b), 'llegada');
  // punto de la recta a 40 % del camino, desplazado 15 km hacia el oeste
  const p = {lat: a.lat + (b.lat - a.lat) * 0.4, lon: a.lon + (b.lon - a.lon) * 0.4};
  assert.ok(inside({lat: p.lat, lon: p.lon - 15 / (111.32 * Math.cos(p.lat * Math.PI / 180))}), 'a 15 km de la ruta');
  const q = sitesQuery(boxes.slice(0, 2));
  assert.match(q, /^\[out:json\]/);
  assert.match(q, /out center meta;$/, 'con la fecha de edición de cada sitio');
  assert.equal(q.match(/nwr\[/g).length, 2 * 4, 'una sentencia por clave (tourism, amenity, shop, mountain_pass) y rectángulo');
  assert.match(q, /\["amenity"~"\^\(drinking_water\|water_point\|sanitary_dump_station\|shower\|atm\|bureau_de_change\)\$"\]/);
  assert.doesNotMatch(q, /hotel|car_repair|fuel:lpg/, 'las opcionales no se piden si no se eligen');
  const q2 = sitesQuery(boxes.slice(0, 1), ['hotel', 'glp']);
  assert.match(q2, /\["tourism"~"\^\(camp_site\|caravan_site\|hotel\|guest_house\|hostel\|motel\)\$"\]/);
  assert.match(q2, /\["fuel:lpg"~"\^\(yes\)\$"\]/);
  assert.doesNotMatch(q2, /car_repair|playground/);
  assert.match(sitesQuery(boxes.slice(0, 1), ['parque']), /\["leisure"~"\^\(playground\)\$"\]/, 'parques infantiles solo si se eligen');
});

test('un parque infantil se lee con su nombre de tipo y cambia la huella de la descarga', () => {
  const [p] = parseOsmSites({elements: [{type: 'way', id: 3, center: {lat: 40.4, lon: -3.7}, tags: {leisure: 'playground'}}]});
  assert.equal(p.cat, 'parque');
  assert.equal(p.kind, 'playground');
  assert.equal(siteName(p), 'Parque infantil');
  const legs = [{a: 'A', b: 'B', terrain: 'convencional'}];
  assert.notEqual(sitesKey(legs, {}, ['parque']), routeKey(legs, {}));
});

test('la huella de la descarga cambia con las categorías opcionales, no con las de siempre', () => {
  const legs = [{a: 'A', b: 'B', terrain: 'convencional'}];
  assert.equal(sitesKey(legs, {}, ['agua', 'ducha']), routeKey(legs, {}), 'igual que antes: no se repite la descarga al actualizar');
  assert.notEqual(sitesKey(legs, {}, ['agua', 'hotel']), routeKey(legs, {}));
});

test('sitios por tramo y los siguientes desde donde estás', () => {
  const R = compute(newScenario(DB.routes.find(r => r.id === 'R_MA_MR')));
  const road = R.legs.findIndex(r => r.l.terrain !== 'ferry' && r.km > 100), r = R.legs[road];
  // un sitio al principio del tramo, otro a mitad y otro lejísimos
  const mid = {lat: (r.A.lat + r.B.lat) / 2, lon: (r.A.lon + r.B.lon) / 2};
  const mk = (id, p, cat = 'pernocta') => ({id, cat, svc: [], ...p});
  const items = [mk('a', {lat: r.A.lat + 0.01, lon: r.A.lon}), mk('m', mid, 'agua'), mk('x', {lat: 60, lon: 20})];
  const byLeg = sitesByLeg(R.legs, items, ['pernocta', 'agua'], 20);
  assert.equal(byLeg.length, R.legs.length);
  assert.deepEqual(byLeg[road].map(x => x.p.id), ['a', 'm'], 'ordenados por km del tramo y sin el lejano');
  assert.deepEqual(sitesByLeg(R.legs, items, ['agua'], 20)[road].map(x => x.p.id), ['m'], 'filtra por categoría');
  // a mitad del tramo, el del principio ya ha quedado atrás
  const ahead = sitesAhead(byLeg, R.legs, road, r.km * 0.3);
  assert.equal(ahead[0].p.id, 'm');
  assert.ok(Math.abs(ahead[0].ahead - (byLeg[road][1].along - r.km * 0.3)) < 1e-6);
  R.legs.filter(x => x.l.terrain === 'ferry').forEach(x => assert.deepEqual(byLeg[x.i] ?? [], []));
});

test('la huella de la ruta cambia con los tramos y con su trazado', () => {
  const legs = [{a: 'A', b: 'B', terrain: 'convencional'}, {a: 'B', b: 'C', terrain: 'ferry'}];
  const k0 = routeKey(legs, {});
  assert.equal(k0, 'A>B~', 'los ferris no cuentan');
  assert.notEqual(routeKey(legs, {'A>B': {geom: []}}), k0);
  assert.notEqual(routeKey(legs.concat({a: 'C', b: 'D', terrain: 'pista'}), {}), k0);
  assert.ok(S.live, 'el estado de prueba existe');
});

test('antigüedad del sitio: la fecha más reciente entre revisión y edición; vieja a partir de 3 años', () => {
  const now = new Date('2026-12-13');
  const [s] = parseOsmSites({elements: [{type: 'node', id: 1, lat: 1, lon: 1, timestamp: '2019-04-02T10:00:00Z', tags: {tourism: 'camp_site', check_date: '2025-06-01'}}]});
  assert.equal(s.chk, '2025-06');
  assert.equal(s.ed, '2019-04');
  assert.deepEqual(siteAge(s, now), {last: '2025-06', old: false, checked: true});
  assert.deepEqual(siteAge({ed: '2021-01'}, now), {last: '2021-01', old: true, checked: false});
  assert.equal(siteAge({}, now), null);
});

test('Overpass: si un servidor falla (502) prueba el siguiente y la próxima vez empieza por el que contestó', async () => {
  const {updateOsmShops} = await import('../js/osmnet.js');
  globalThis.location ??= {href: 'http://localhost/'}; // netlog anota el servidor de los fallos
  const keep = globalThis.fetch, now = Date.now, hosts = [];
  globalThis.fetch = async url => {
    const host = new URL(url).host;
    if (host === 'huggingface.co') return {ok: false, status: 404}; // sin los archivos por país
    hosts.push(host);
    return host === 'overpass.private.coffee' ? {ok: false, status: 502} : {ok: true, status: 200, json: async () => ({elements: [{type: 'node', id: 1, lat: 34, lon: -6, tags: {shop: 'truck_repair'}}]})};
  };
  try {
    assert.deepEqual(await updateOsmShops('MA'), {n: 1});
    assert.deepEqual(hosts, ['overpass.private.coffee', 'overpass-api.de']);
    assert.equal(S.live.net.shops.ok, true, 'el estado de las conexiones queda en verde');
    hosts.length = 0;
    await updateOsmShops('TN');
    assert.deepEqual(hosts, ['overpass-api.de'], 'empieza por el último que contestó');
    hosts.length = 0; Date.now = () => now() + 11 * 60000;
    await updateOsmShops('DZ');
    assert.deepEqual(hosts, ['overpass.private.coffee', 'overpass-api.de'], 'a los 10 minutos vuelve a probar el principal');
  } finally { globalThis.fetch = keep; Date.now = now; }
});

test('campings públicos: gestor público por operator:type o por nombre del organismo (varios idiomas), reserva y web', () => {
  const s = parseOsmSites({elements: [
    {type: 'node', id: 1, lat: 38.5, lon: -110.5, tags: {tourism: 'camp_site', name: 'Goblin Valley', operator: 'Utah State Parks', reservation: 'required', website: 'https://example.org/goblin'}},
    {type: 'node', id: 2, lat: 42.1, lon: -8.6, tags: {tourism: 'camp_site', name: 'Área municipal', operator: 'Concello de Tui', fee: 'no'}},
    {type: 'node', id: 3, lat: 43.1, lon: 1.6, tags: {tourism: 'caravan_site', 'operator:type': 'public', reservation: 'no'}},
    {type: 'node', id: 4, lat: 43.2, lon: 1.7, tags: {tourism: 'camp_site', name: 'Camping Les Pins', operator: 'Huttopia', 'contact:website': 'https://example.org/pins'}},
    {type: 'node', id: 5, lat: 43.3, lon: 1.8, tags: {amenity: 'drinking_water', operator: 'Mairie de Albi', website: 'https://example.org/agua'}}]});
  const by = Object.fromEntries(s.map(x => [x.id, x]));
  assert.equal(by.OSM_node_1.pub, 1); assert.equal(by.OSM_node_1.op, 'Utah State Parks'); assert.equal(by.OSM_node_1.res, 'required'); assert.equal(by.OSM_node_1.web, 'https://example.org/goblin');
  assert.equal(by.OSM_node_2.pub, 1); assert.equal(by.OSM_node_2.fee, 'no');
  assert.equal(by.OSM_node_3.pub, 1); assert.equal(by.OSM_node_3.res, 'no');
  assert.equal(by.OSM_node_4.pub, undefined, 'una empresa no es pública'); assert.equal(by.OSM_node_4.web, 'https://example.org/pins');
  assert.equal(by.OSM_node_5.pub, undefined, 'solo los sitios para dormir'); assert.equal(by.OSM_node_5.web, undefined);
});

test('«no admite autocaravanas» solo cuenta si duermes dentro del vehículo', () => {
  assert.ok(livesIn({type: 'coche', livesIn: true}), 'un convoy con una autocaravana cuenta aunque el activo sea un coche');
  assert.deepEqual(siteLimits({motorhome: 'no'}, {type: 'coche', livesIn: true}), ['no admite autocaravanas']);
  assert.ok(livesIn({type: 'autocaravana'}) && livesIn({type: 'caravana'}) && livesIn({type: 'furgoneta'}) && livesIn({type: 'camion'}));
  assert.ok(!livesIn({type: 'coche'}) && !livesIn({type: 'moto'}) && !livesIn({type: 'bici'}));
  assert.deepEqual(siteLimits({motorhome: 'no'}, {type: 'coche', height: 1.5, length: 4.5, mma: 1800}), []);
  assert.deepEqual(siteLimits({motorhome: 'no'}, {type: 'autocaravana', height: 3, length: 7, mma: 3500}), ['no admite autocaravanas']);
});

test('🔧 soldador y 🔵 AdBlue: opcionales; una gasolinera con GLP y AdBlue sale en los dos', () => {
  assert.ok(OPT_CATS.includes('soldador') && OPT_CATS.includes('adblue'));
  assert.equal(mainCat({craft: 'metal_construction'}), 'soldador');
  const [w] = parseOsmSites({elements: [{type: 'node', id: 6, lat: 40, lon: -4, tags: {shop: 'car_repair', craft: 'welder'}}]});
  assert.ok(siteIn(w, ['soldador']) && siteIn(w, ['taller']), 'un taller que suelda sale en los dos');
  const [g] = parseOsmSites({elements: [{type: 'node', id: 5, lat: 40, lon: -4, tags: {amenity: 'fuel', 'fuel:lpg': 'yes', 'fuel:adblue': 'yes', name: 'Repsol'}}]});
  assert.equal(g.cat, 'glp'); assert.deepEqual(g.svc, ['adblue']);
  assert.ok(siteIn(g, ['adblue']) && siteIn(g, ['glp']) && !siteIn(g, ['taller']));
  assert.match(sitesQuery([[39, -5, 41, -3]], ['soldador', 'adblue']), /\["craft"~"\^\(welder\|metal_construction\)\$"\].*\["fuel:adblue"~"\^\(yes\)\$"\]/);
  assert.doesNotMatch(sitesQuery([[39, -5, 41, -3]], []), /craft|adblue/, 'sin elegirlos no se descargan');
});
