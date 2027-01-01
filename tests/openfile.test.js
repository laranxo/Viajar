// «Abrir un archivo»: reconoce cada archivo por lo que lleva dentro, aunque el nombre engañe, y no cambia nada al mirarlo.
// Los GPX y KML necesitan el navegador: se prueban en tests/e2e/ajustes.mjs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {setState, S, scn, place} from '../js/model.js';
import {inspect, OPEN_MAX} from '../js/openfile.js';
import {backupJson} from '../js/backup.js';
import {packJournal} from '../js/journal.js';
import {packTrip} from '../js/trippack.js';
import {prepare} from '../js/follow.js';
import {rbFile} from '../js/rbedit.js';
import {TYPE} from '../js/sync.js';
import {xlsx} from '../js/xlsx.js';

const look = (name, ...parts) => inspect(new File(parts, name), S, prepare);

test('reconoce copia, diario, viaje, datos de otro móvil y roadbook por su contenido, sin tocar nada', async () => {
  fresh();
  const before = JSON.stringify(S);
  const copia = await look('cualquier-nombre.txt', backupJson());
  assert.equal(copia.kind, 'copia'); assert.ok(!copia.why); assert.equal(copia.scen, S.scenarios.length);
  const d = await look('x.json', JSON.stringify(packJournal(S.journalId)));
  assert.equal(d.kind, 'diario'); assert.equal(d.days, 0);
  const v = await look('x.json', JSON.stringify(packTrip(scn(), place, [], 'Xeito')));
  assert.equal(v.kind, 'viaje'); assert.ok(v.stops > 1);
  const s = await look('x.json', JSON.stringify({type: TYPE, v: 1, from: 'otro', name: '<b>Ana</b>', data: {v: 1}}));
  assert.equal(s.kind, 'sync'); assert.ok(!s.why); assert.equal(s.name, '<b>Ana</b>');
  const rb = await look('x.json', rbFile({name: 'Pista', lines: [[[0, 40], [0.1, 40.1]]], pts: [], rb: {rows: []}}, 'Xeito'));
  assert.equal(rb.kind, 'roadbook');
  assert.equal(JSON.stringify(S), before, 'mirar no cambia nada');
});

test('CSV: sitios de iOverlander, gastos con cabecera y el de la app sin cabecera; lo demás, no', async () => {
  fresh();
  assert.deepEqual(await look('a.csv', 'Name,Category,Latitude,Longitude\nFuente,Water,35.1,-5.2\n'), {kind: 'sitios', n: 1});
  assert.deepEqual(await look('a.csv', 'Fecha;Importe;Moneda\n2027-01-02;12,5;EUR\n2027-01-03;3;EUR\n'), {kind: 'gastos', n: 2});
  assert.deepEqual(await look('a.csv', '2027-01-02;ES;Jaca;vida;12,5;EUR;1;nota;gasto;efectivo\n'), {kind: 'gastos', n: 1});
  assert.equal((await look('a.txt', 'hola, esto es una nota')).kind, 'otro');
  // un Excel sin cabecera, con la fecha como número de serie
  assert.deepEqual(await look('a.xlsx', xlsx([{name: 'G', rows: [[46389, 'ES', 'Jaca', 'vida', 12.5, 'EUR']]}])), {kind: 'gastos', n: 1});
});

test('lo que no se abre lo dice: vacío, roto, foto, PDF, ZIP, HTML, otro JSON y demasiado grande', async () => {
  fresh();
  const u = (...x) => new Uint8Array(x);
  for (const [want, name, ...parts] of [['roto', 'a.json', '{"a":'], ['roto', 'a.csv', ''], ['otro', 'a.json', '[1,2]'], ['otro', 'a.json', '{"x":1}'],
    ['foto', 'copia.json', u(0xff, 0xd8, 0xff, 0xe0)], ['foto', 'a.pdf', '%PDF-1.7'], ['zip', 'todo.zip', u(0x50, 0x4b, 3, 4)], ['roto', 'a.xlsx', u(0x50, 0x4b, 3, 4)],
    ['otro', 'a.html', '<!doctype html><script>alert(1)</script>'], ['roto', 'a.json', '{"type":"xeito-viaje","stops":[]}'], ['roto', 'a.json', '{"type":"xeito-diario"}']])
    assert.equal((await look(name, ...parts)).kind, want, `${name} ${want}`);
  // foto de iPhone, WebP y un vídeo: se reconocen sin leerlos enteros
  for (const [want, head] of [['foto', '\0\0\0\x18ftypheic'], ['foto', 'RIFF1234WEBP'], ['otro', '\0\0\0\x18ftypmp42'], ['otro', '\x1aE\xdf\xa3\0\0']])
    assert.equal((await inspect({name: 'a', size: 9, slice: () => new Blob([head]), text: () => assert.fail('no se lee entero')}, S, prepare)).kind, want);
  const big = {name: 'a.gpx', size: OPEN_MAX + 1, slice: () => new Blob(['<gpx>']), text: () => assert.fail('no se lee entero')};
  assert.equal((await inspect(big, S, prepare)).kind, 'grande');
  const old = await look('a.json', JSON.stringify({scenarios: [], v: 9999}));
  assert.equal(old.kind, 'copia'); assert.ok(old.why, 'una copia de una versión más nueva dice por qué no');
  setState(null);
});
