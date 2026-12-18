// Recordatorios en el calendario del móvil (D-10): avisos y archivo .ics (RFC 5545).
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S, scn} from '../js/model.js';
import {compute} from '../js/calc.js';
import {icsEvents, toIcs, fold, ICS_LEAD} from '../js/ics.js';

const NOW = new Date('2026-12-18T12:00:00');

test('avisos: caducidad de papeles, plan de regreso y visado; los pasados no salen', () => {
  fresh();
  S.settings.start = '2027-01-10';
  S.docs = [{id: 'p1', name: 'Pasaporte', who: 'Manu', expires: '2027-06-30', margin: 6}, {id: 'p2', name: 'Viejo', expires: '2026-01-01'}]; // i18n: no
  S.ret = {due: '2027-01-12T18:30'};
  const ev = icsEvents(compute(scn()), NOW), by = k => ev.find(e => e.uid.startsWith(k));
  assert.equal(by('doc-p1').start, '20270630T090000');
  assert.equal(by('doc-p1').lead, ICS_LEAD.doc);
  assert.ok(!by('doc-p2'), 'lo caducado antes de hoy no se recuerda'); // i18n: no
  assert.equal(by('ret').start, '20270112T183000');
  assert.equal(by('ret').lead, 0);
  const visa = ev.filter(e => e.uid.startsWith('visa-') || e.uid.startsWith('veh-'));
  assert.ok(visa.length > 0, 'la ruta de ejemplo (Marruecos) tiene límite de estancia'); // i18n: no
  assert.deepEqual(ev.map(e => e.start), [...ev.map(e => e.start)].sort());
});

test('archivo .ics: CRLF, escapes, alarmas y líneas de 75 octetos como mucho', () => {
  const txt = toIcs([{uid: 'doc-1', start: '20270630T090000', title: 'Caduca: Pasaporte; Carta, verde', desc: 'línea 1\nlínea 2', lead: 60}], new Date('2026-12-18T10:00:00Z')); // i18n: no
  assert.ok(txt.startsWith('BEGIN:VCALENDAR\r\n') && txt.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(txt), 'todas las líneas acaban en CRLF'); // i18n: no
  assert.match(txt, /SUMMARY:Caduca: Pasaporte\\; Carta\\, verde/);
  assert.match(txt, /DESCRIPTION:línea 1\\nlínea 2/);
  assert.match(txt, /DTEND:20270630T093000/);
  assert.match(txt, /TRIGGER:-P60D/);
  assert.match(txt, /TRIGGER:PT0M/);
  assert.match(txt, /DTSTAMP:20261218T100000Z/);
  const enc = new TextEncoder();
  for (const l of txt.split('\r\n')) assert.ok(enc.encode(l).length <= 75, l);
  const long = fold('SUMMARY:' + 'ñ'.repeat(80));
  assert.equal(long.replace(/\r\n /g, ''), 'SUMMARY:' + 'ñ'.repeat(80), 'se recompone igual'); // i18n: no
});
