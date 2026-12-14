// «Guardar y enviar parte» (Hoy): el mensaje para quien se queda en casa y cómo se comparte.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh, els, toasts} from './helpers.mjs';
import * as M from '../js/model.js';
import {dayReport} from '../js/journal.js';
import {handler, setRenderer} from '../js/events.js';
import {openDay} from '../js/views/hoy.js';

setRenderer(() => {});
const field = value => ({value});

test('el parte lleva fecha, viaje, dónde dormís con el mapa, km y nota', () => {
  fresh();
  const J = M.S.journals[0];
  const r = dayReport({date: '2027-01-13', country: 'MA', odo: 100450, km: 230, notes: 'Pista dura', place: {name: 'Camping Atlas', kind: 'camping', lat: 31.6, lon: -7.9}}, J);
  assert.match(r, /^Parte del .*13.* · Mi viaje/);
  assert.match(r, /Dormimos en: Camping Atlas · Camping, Marruecos/);
  assert.match(r, /https:\/\/www\.openstreetmap\.org\/\?mlat=31\.6&mlon=-7\.9/);
  assert.match(r, /230 km hoy \(cuentakilómetros 100\.450\)/);
  assert.match(r, /📝 Pista dura/);
  assert.match(r, /Enviado desde/);
});

test('sin ubicación ni km, el parte lo dice y no inventa nada', () => {
  fresh();
  const r = dayReport({date: '2027-01-13', country: '', place: {}}, M.S.journals[0]);
  assert.match(r, /Sin ubicación guardada/);
  assert.doesNotMatch(r, /openstreetmap|km hoy|Dormimos|undefined|null/);
});

test('«Guardar y enviar parte» guarda el día y abre la hoja de compartir; sin ella, lo copia', async () => {
  fresh();
  openDay('2027-01-13');
  for (const [k, v] of Object.entries({h_odo: '100450', h_c: 'MA', h_name: 'Camping Atlas', h_kind: 'camping', h_n: ''})) els.set('#' + k, field(v));
  let sent = null;
  globalThis.navigator ??= {};
  navigator.share = async o => { sent = o; };
  await handler('click', 'hoyReport')();
  assert.equal(M.S.days.length, 1, 'el día queda guardado');
  assert.match(sent.text, /Camping Atlas/);
  delete navigator.share;
  let copied = '';
  navigator.clipboard = {writeText: async s => { copied = s; }};
  await handler('click', 'hoyReport')();
  assert.equal(M.S.days.length, 1, 'no se duplica');
  assert.match(copied, /Camping Atlas/);
  assert.match(toasts.at(-1), /Parte copiado/);
});
