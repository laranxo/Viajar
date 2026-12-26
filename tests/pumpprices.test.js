// Precio por gasolinera (js/pumpprices.js, D-11): descarga, limpieza, la más barata
// cerca de un repostaje y las de la ruta.
import {execFileSync} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import './fakeidb.mjs'; // los precios solo se guardan con IndexedDB
import {fresh} from './helpers.mjs';
import {S, place} from '../js/model.js';
import {today} from '../js/util.js';
import {pumpPrice} from '../js/money.js';
import {updatePrices, readJson, loadPrices, pricesOf, cheapestNear, pricesAlong, priceSources, PRICES_URL, PRICE_COUNTRIES, PRICE_SRC, ES_URL, fromMinistry} from '../js/pumpprices.js';
import {data} from './fakeidb.mjs';

globalThis.location ??= {href: 'http://localhost/'}; // net() anota el servidor de los fallos con location
const FILE = {date: '2026-12-18', src: 'miteco_eess', s: [
  [40.4168, -3.7038, 1.459, 1.559, 'Repsol Madrid', '2026-12-18'],
  [40.43, -3.70, 1.399, null, 'Low cost Madrid', '2026-12-18'],
  [40.9, -3.7, 1.199, 1.299, 'Lejos', '2026-12-18'],
  ['x', 1, 1, 1, '<b>mal</b>', ''], [40.42, -3.71, null, null, 'Sin precio', ''], [40.41, -3.70, 'gratis', 1.5, '<img src=x>', '2026-12-17']]};

const withFetch = async (fn, body = FILE) => {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async url => { calls.push(url); return {ok: true, status: 200, headers: new Headers(), json: async () => body}; };
  try { await fn(); } finally { globalThis.fetch = real; }
  return calls;
};

test('solo baja los países de la ruta que tienen precio oficial, una vez al día, y limpia lo que llega', async () => {
  fresh();
  assert.deepEqual(PRICE_COUNTRIES, ['ES', 'FR', 'IT', 'SI', 'GB', 'IS']);
  let n;
  const calls = await withFetch(async () => { n = await updatePrices(['MA', 'ES', 'ES', 'PT']); });
  assert.deepEqual(n, {came: ['ES'], failed: []});
  assert.deepEqual(calls, [`${PRICES_URL}ES.json`], 'ni Marruecos ni Portugal; sin saber si hay wifi, los 12 MB del Ministerio no se bajan solos');
  const es = pricesOf('ES');
  assert.equal(es.s.length, 4, 'fuera las filas sin sitio o sin ningún precio');
  assert.deepEqual(es.s.at(-1), [40.41, -3.7, null, 1.5, '<img src=x>', '2026-12-17'], 'precio que no es número → sin precio; el nombre se escapa al pintarlo');
  assert.equal(pricesOf('ES').got, '', 'el respaldo no cuenta como el de hoy');
  pricesOf('ES').got = today();
  const again = await withFetch(async () => { assert.deepEqual(await updatePrices(['ES']), {came: [], failed: []}); });
  assert.equal(again.length, 0, 'el mismo día no se vuelve a bajar');
  assert.equal(await loadPrices(['ES']), false, 'ya leído: no hace falta repintar');
  assert.deepEqual(priceSources(['ES', 'MA']), [PRICE_SRC.miteco_eess], 'la fuente oficial, para citarla');
  const fr = await withFetch(async () => { assert.deepEqual((await updatePrices(['FR'])).came, ['FR']); }, {...FILE, src: 'prix_carb'});
  assert.equal(fr.length, 1);
  // sin IndexedDB no se guardan miles de puntos en el localStorage del viaje
  const idb = globalThis.indexedDB; delete globalThis.indexedDB;
  try { assert.equal(await withFetch(async () => { assert.deepEqual((await updatePrices(['IT'])).failed, ['IT']); }).then(c => c.length), 0); }
  finally { globalThis.indexedDB = idb; }
});

test('España: lee la respuesta del Ministerio, con coma decimal, y con datos móviles pregunta antes', async () => {
  const raw = {Fecha: '6/12/2026 9:30:00', ListaEESSPrecio: [
    {'Latitud': '40,416800', 'Longitud (WGS84)': '-3,703800', 'Precio Gasoleo A': '1,459', 'Precio Gasolina 95 E5': '', 'Rótulo': 'REPSOL', 'Localidad': 'MADRID'},
    {'Latitud': '40,4', 'Longitud (WGS84)': '-3,7', 'Precio Gasoleo A': '1,1', 'Rótulo': 'COOP', 'Localidad': 'MADRID', 'Tipo Venta': 'R'},
    {'Latitud': '40,5', 'Tipo Venta': 'P', 'Longitud (WGS84)': '-3,7', 'Precio Gasoleo A': '14,59', 'Precio Gasolina 95 E5': '1,5', 'Rótulo': 'BP', 'Localidad': 'MADRID'}]};
  assert.deepEqual(fromMinistry(raw), {date: '2026-12-06', src: 'miteco_eess', s: [
    [40.4168, -3.7038, 1.459, null, 'REPSOL MADRID', '2026-12-06'], [40.5, -3.7, null, 1.5, 'BP MADRID', '2026-12-06']]});
  const keep = pricesOf('ES').s, nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const set = (connection, yes) => { Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {onLine: true, connection}}); globalThis.confirm = () => yes; pricesOf('ES').got = ''; };
  try {
    set({type: 'cellular'}, false);
    assert.deepEqual(await withFetch(() => updatePrices(['ES'], true), {}), [`${PRICES_URL}ES.json`], 'dice que no: no se baja del Ministerio');
    assert.deepEqual(await withFetch(() => updatePrices(['ES']), {}), [`${PRICES_URL}ES.json`], 'sola, no gasta datos móviles');
    set({type: 'cellular'}, true);
    assert.deepEqual(await withFetch(() => updatePrices(['ES'], true), raw), [ES_URL]);
    assert.deepEqual([pricesOf('ES').date, pricesOf('ES').got], ['2026-12-18', ''], 'uno más viejo no pisa lo guardado');
    pricesOf('ES').date = '2026-12-01';
    set({type: 'wifi'});
    assert.deepEqual(await withFetch(() => updatePrices(['ES']), raw), [ES_URL], 'con wifi, solos');
    assert.deepEqual([pricesOf('ES').date, pricesOf('ES').got], ['2026-12-06', today()]);
  } finally { Object.defineProperty(globalThis, 'navigator', nav); delete globalThis.confirm; }
  pricesOf('ES').s = keep;
});

test('la más barata cerca de un repostaje, para el combustible del vehículo', async () => {
  const es = pricesOf('ES'), madrid = {lat: 40.4168, lon: -3.7038};
  assert.equal(cheapestNear(es, madrid, 'gasoleo').name, 'Low cost Madrid');
  assert.equal(cheapestNear(es, madrid, 'gasolina').eur, 1.5);
  assert.equal(cheapestNear(es, madrid, 'gasoleo', 0.1).name, 'Repsol Madrid', 'con un radio pequeño, solo la de al lado');
  assert.ok(cheapestNear(es, madrid, 'gasoleo').km < 2);
  assert.equal(cheapestNear(null, madrid, 'gasoleo'), null, 'sin datos del país');
});

test('las de la ruta: a menos de 3 km del tramo', () => {
  // Almería → Motril por la costa; una junto a la recta, otra lejos y otra sin gasóleo
  const A = place('ALM'), B = place('MOT'), l = {a: 'ALM', b: 'MOT', terrain: 'convencional', km: null};
  const mid = {lat: (A.lat + B.lat) / 2, lon: (A.lon + B.lon) / 2};
  pricesOf('ES').s.push([mid.lat, mid.lon, 1.3, null, 'En la ruta', '2026-12-18'], [mid.lat + 0.5, mid.lon, 1.1, null, 'Lejos de la ruta', '2026-12-18'],
    [mid.lat, mid.lon + 0.01, null, 1.4, 'Solo gasolina', '2026-12-18']);
  assert.deepEqual(pricesAlong([{A, B, l}], 'gasoleo').map(p => p.name), ['En la ruta']);
  assert.deepEqual(pricesAlong([{A, B, l}], 'gasolina').map(p => p.name), ['Solo gasolina']);
  // un tramo que cruza la frontera mira los dos países
  const fr = pricesOf('FR'); fr.s.push([mid.lat, mid.lon - 0.01, 1.2, null, 'Francesa en la ruta', '2026-12-18']);
  assert.deepEqual(pricesAlong([{A, B: {...B, country: 'FR'}, l}], 'gasoleo').map(p => p.name).sort(), ['En la ruta', 'Francesa en la ruta']);
  assert.equal(pricesAlong([{A: {...A, country: 'MA'}, B: {...B, country: 'MA'}, l}], 'gasoleo').length, 0, 'sin precio oficial en el país');
});

test('otra moneda: se compara en euros con el cambio de la app y se enseña como en el surtidor', async () => {
  fresh();
  const york = {lat: 53.9, lon: -1.1, country: 'GB'};
  S.live.fx = {GBP: {rate: 0.8}};
  await withFetch(() => updatePrices(['GB']), {date: today(), src: 'fuel_finder', cur: 'GBP', s: [[53.9, -1.1, 1.6, 1.36, 'ASDA York', today()], [53.91, -1.1, 1.7, 1.5, 'BP York', today()]]});
  const n = cheapestNear(pricesOf('GB'), york, 'gasoleo');
  assert.deepEqual([n.name, n.eur, n.local, n.cur], ['ASDA York', 2, 1.6, 'GBP']);
  assert.match(pumpPrice(n), /^1,600 GBP \(≈ 2,000 €\)$/);
  S.live.fx.GBP.rate = 1;
  assert.equal(cheapestNear(pricesOf('GB'), york, 'gasoleo').eur, 1.6, 'si cambia el cambio, cambia el precio en euros');
  assert.equal(pumpPrice({local: 1.459, cur: 'EUR'}), '1,459 €');
});

test('la descarga de España dice por dónde va', async () => {
  fresh();
  const raw = JSON.stringify({Fecha: '26/12/2026 9:30:00', ListaEESSPrecio: [{'Latitud': '40,4', 'Longitud (WGS84)': '-3,7', 'Precio Gasoleo A': '1,459', 'Rótulo': 'REPSOL', 'Localidad': 'ÁVILA'}]});
  const real = globalThis.fetch, steps = [];
  data.clear(); globalThis.fetch = async () => new Response(raw);
  try { assert.deepEqual((await updatePrices(['ES'], true, n => steps.push(n))).came, ['ES']); } finally { globalThis.fetch = real; }
  assert.deepEqual([steps[0], steps.at(-1)], [0, new TextEncoder().encode(raw).length]);
  assert.equal(pricesOf('ES').s[0][4], 'REPSOL ÁVILA');
  // una descarga que se queda parada se corta y no vuelve a avisar
  let ctl, cut = false; const seen = [], body = new ReadableStream({start(c) { ctl = c; c.enqueue(new Uint8Array(3)); }, cancel() { cut = true; }});
  await assert.rejects(readJson(new Response(body), n => seen.push(n), 20), /stall/);
  assert.deepEqual([seen, cut], [[3], true]);
  assert.throws(() => ctl.enqueue(new Uint8Array(3)));
});

test('tools/gasolineras.py: Reino Unido e Islandia, con el último precio de cada una, sin las de socios ni precios viejos', () => {
  const code = `
import datetime, gzip, json, sys, urllib.error
sys.path.insert(0, 'tools')
import gasolineras as g
day = lambda n: (datetime.date.today() - datetime.timedelta(days=n)).isoformat()
IS = {'stations': [{'company': 'N1', 'name': 'Vik', 'diesel': 300.9, 'bensin95': None, 'geo': {'lat': 63.4, 'lon': -19}},
                   {'company': 'Costco Iceland', 'name': 'x', 'diesel': 200, 'bensin95': 200, 'geo': {'lat': 64, 'lon': -21}}]}
rows = [('a', 'B7_STANDARD', day(0), 160), ('a', 'B7_STANDARD', day(1), 150), ('a', 'E10', day(9), 136), ('b', 'E10', day(0), 100), ('c', 'E10', day(1), 140), ('c', 'B7_STANDARD', day(40), 90)]
stations = [['node_id', 'name', 'brand', 'town', 'latitude', 'longitude', 'members_only', 'temporarily_closed'],
            ['a', 'A', 'ASDA', 'York', 53.9, -1.1, 0, 0], ['b', 'B', 'Costco', 'York', 53.9, -1.1, 1, 0], ['c', 'C', '', 'York', 53.8, -1.1, 0, 0]]
text = lambda rs: chr(10).join(','.join(map(str, r)) for r in rs).encode()
def get(u):
    if u.endswith('.atom'): return b'<f xmlns="http://www.w3.org/2005/Atom"><updated>2026-12-02T10:00:00Z</updated></f>'
    if u.endswith('.gz'): return gzip.compress(text([('node_id', 'fuel', 'date', 'price_ppl')] + [r for r in rows if r[2][:7] in u]))
    return text(stations) if u.endswith('.csv') else json.dumps(IS).encode()
g.get = get
d, gb = g.great_britain()
print(json.dumps([g.iceland(), d == day(0), [r and r[:5] for r in gb]]))`;
  const [is, last, gb] = JSON.parse(execFileSync('python3', ['-c', code], {encoding: 'utf8'}));
  assert.deepEqual(is, ['2026-12-02', [[63.4, -19, 300.9, null, 'N1 Vik', '2026-12-02']]]);
  assert.equal(last, true);
  assert.deepEqual(gb, [[53.9, -1.1, 1.6, 1.36, 'ASDA York'], [53.8, -1.1, null, 1.4, 'C York']]);
});
