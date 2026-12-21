// «Llevarme todo» (js/exportall.js): qué lleva el ZIP, nombres sin repetir y un ZIP que se abre. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry} from './helpers.mjs';
import {S} from '../js/model.js';
import {allFiles, allZip, allName, daysCsv} from '../js/exportall.js';
import {crc32} from '../js/xlsx.js';
import {readTable, prepare} from '../js/importer.js';

test('el ZIP lleva LEEME, copia, cada ruta en GPX y KML, gastos y días del diario y las pistas', async () => {
  fresh();
  S.expenses.push(entry({notes: 'pan; fruta'}));
  S.days.push({id: 'd1', journal: S.journalId, date: '2027-01-10', odo: 1000, country: 'MA', place: {name: 'Camping =Sol', kind: 'camping', lat: 31.6, lon: -8}, notes: ''});
  S.layers.push({id: 'l1', name: 'Pista', pts: [], lines: [[[-8, 31], [-8.1, 31.1]]]}, {id: 'l2', name: 'Pista', pts: [{lat: 31, lon: -8}], lines: []}, {id: 'l3', name: 'Vacía', pts: [], lines: []});
  const files = await allFiles(), names = files.map(f => f[0]);
  assert.equal(names[0], 'LEEME.txt'); assert.match(files[0][1], /rutas: cada ruta en GPX/);
  assert.match(names[1], /^copia\/xeito-overland-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(JSON.parse(files[1][1]).settings.orsKey, '', 'la copia, sin la clave de ORS');
  assert.equal(names.filter(n => n.startsWith('rutas/')).length, S.scenarios.length * 2, 'GPX y KML de cada ruta');
  assert.ok(names.some(n => /^diarios\/.*_gastos\.csv$/.test(n)) && names.some(n => /^diarios\/.*_dias\.csv$/.test(n)) && names.some(n => /^diarios\/.*\.gpx$/.test(n)));
  assert.deepEqual(names.filter(n => n.startsWith('pistas/')), ['pistas/Pista.gpx', 'pistas/Pista_2.gpx'], 'sin repetir y sin las vacías');
  assert.equal(new Set(names).size, names.length);
  // el CSV de gastos se vuelve a importar tal cual
  const csv = files.find(f => f[0].endsWith('_gastos.csv'))[1], rows = await readTable('g.csv', new TextEncoder().encode(csv));
  assert.equal(rows.length, 2); assert.equal(prepare(rows).rows[0].length, rows[1].length);
  assert.match(csv, /"pan; fruta"/);
  assert.match(daysCsv(S.days), /'=Sol|Camping =Sol/);
  assert.match(allName(), /^xeito-overland-todo-\d{4}-\d{2}-\d{2}\.zip$/);
});

test('los demás perfiles van como copia, cada uno con su nombre y sin su clave de ORS ni su sincronización', async () => {
  fresh();
  const other = {settings: {orsKey: 'secreta'}, live: {}, sync: {id: 'x'}, expenses: [{id: 'o1'}], days: []};
  const files = await allFiles(S, [{name: 'Islandia 2025', state: other}, {name: 'Islandia 2025', state: other}]);
  const mine = files.filter(f => /^copia\/perfil_/.test(f[0]));
  assert.deepEqual(mine.map(f => f[0]), ['copia/perfil_Islandia_2025.json', 'copia/perfil_Islandia_2025_2.json']);
  const c = JSON.parse(mine[0][1]);
  assert.equal(c.expenses[0].id, 'o1'); assert.equal(c.settings.orsKey, ''); assert.equal(c.sync, undefined);
  assert.equal(c.live.backup.items, 1, 'la marca de copia cuenta lo de ese perfil');
});

test('el ZIP es válido: cabeceras, CRC y tantas entradas como archivos', async () => {
  fresh();
  const files = await allFiles(), z = await allZip(), v = new DataView(z.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50, 'empieza por PK');
  const end = z.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50);
  assert.equal(v.getUint16(end + 10, true), files.length);
  const len = v.getUint32(18, true), nlen = v.getUint16(26, true), data = z.subarray(30 + nlen, 30 + nlen + len);
  assert.equal(v.getUint32(14, true), crc32(data));
  assert.equal(new TextDecoder().decode(data), files[0][1]);
});
