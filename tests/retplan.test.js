// Plan de regreso (js/retplan.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emergency, retText, okText, retStatus, hoursLeft, TIPS} from '../js/retplan.js';
import {t, has} from '../js/i18n.js';

test('número de emergencias con fuente: 911 en EE. UU. y Canadá, 112 en la UE, nada si no se sabe', () => {
  assert.equal(emergency('US').num, '911');
  assert.match(emergency('CA').src.url, /crtc\.gc\.ca/);
  assert.equal(emergency('ES').num, '112');
  assert.equal(emergency('GR').num, '112');
  assert.equal(emergency('MA'), null);
  assert.equal(emergency('TR'), null);
});

test('el mensaje lleva tramo, zona, vehículo, posición, hora y a quién llamar', () => {
  const P = {due: '2027-07-01T18:00', via: 'Shafer Trail', plate: '1234 ABC, blanco'};
  const txt = retText(P, {from: 'Moab', to: 'Hanksville', veh: 'Xeito', occ: 2, pos: {lat: 38.47, lon: -109.8}, cc: 'US', cname: c => c === 'US' ? 'Estados Unidos' : c});
  assert.match(txt, /Voy de Moab a Hanksville/);
  assert.match(txt, /Por: Shafer Trail/);
  assert.match(txt, /Vehículo: Xeito · 1234 ABC, blanco\. Vamos 2/);
  assert.match(txt, /38\.47, -109\.8 https:\/\/www\.openstreetmap\.org\/\?mlat=38\.47&mlon=-109\.8/);
  assert.match(txt, /llama al 911 \(Estados Unidos\)/);
  const noSos = retText(P, {veh: 'X', occ: 1, cc: 'MA'});
  assert.match(noSos, /llama al número de emergencias/);
  assert.doesNotMatch(retText({}, {veh: 'X', occ: 1}), /llama/, 'sin hora no se dice a quién llamar');
  assert.match(okText({place: '1, 2'}), /^✅ Ya tengo cobertura, todo bien\. 1, 2$/);
});

test('estado: nada sin enviar; horas que faltan, menos de 1 h en ámbar y pasada en rojo', () => {
  const now = new Date('2027-07-01T12:00');
  assert.equal(retStatus({due: '2027-07-01T18:00'}, now), null, 'sin enviar');
  assert.equal(hoursLeft({due: '2027-07-01T18:00'}, now), 6);
  const s = retStatus({due: '2027-07-01T18:00', sent: 'x'}, now);
  assert.equal(s.lvl, 0);
  assert.match(s.text, /faltan 6 h/);
  assert.equal(retStatus({due: '2027-07-01T12:30', sent: 'x'}, now).lvl, 1);
  assert.equal(retStatus({due: '2027-07-01T11:00', sent: 'x'}, now).lvl, 2);
  assert.equal(hoursLeft({}), null);
});

test('cada consejo tiene su texto', () => {
  for (let k = 1; k <= TIPS; k++) assert.ok(has(`ret.tip.${k}`) && t(`ret.tip.${k}`).length > 20);
});
