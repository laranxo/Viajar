// Plan de regreso (js/retplan.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emergency, retText, okText, retStatus, hoursLeft, TIPS} from '../js/retplan.js';
import {t, has} from '../js/i18n.js';

test('teléfonos de emergencia con fuente en todos los países: 911 en EE. UU., Canadá y México, 112 en la UE, 999 en el Reino Unido, los de cada país en el resto', () => {
  assert.equal(emergency('US').num, '911');
  assert.match(emergency('CA').src.url, /crtc\.gc\.ca/);
  assert.deepEqual(emergency('MX').list, [{k: 'g', num: '911'}, {k: 'gd', num: '088'}], 'México: 911 y Guardia Nacional (MAEC)');
  assert.equal(emergency('ES').num, '112');
  assert.deepEqual(emergency('GR').list, [{k: 'g', num: '112'}]);
  const ma = emergency('MA');
  assert.equal(ma.num, '190', 'sin número general, el de la policía');
  assert.deepEqual(ma.list.map(x => x.k), ['p', 'f', 'gd']);
  assert.match(ma.src.url, /exteriores\.gob\.es.*Marruecos/);
  assert.equal(emergency('RS').num, '112');
  assert.equal(emergency('TR').list.length, 1);
  assert.equal(emergency('GB').num, '999');
  assert.equal(emergency('AT').num, '112');
  assert.deepEqual(emergency('CH').list.map(x => x.num), ['112', '117', '144', '118']);
  assert.equal(emergency('ZZ'), null);
  const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
  for (const cc of Object.keys(db.countries)) {
    const E = emergency(cc);
    assert.ok(E && /^\d{2,4}$/.test(E.num) && E.list.every(x => has(`ret.k.${x.k}`) || x.k === 'g'), `teléfonos de ${cc}`);
    assert.match(E.src.url, /^https:\/\//, `fuente de ${cc}`);
  }
});

test('el mensaje lleva tramo, zona, vehículo, posición, hora y a quién llamar', () => {
  const P = {due: '2027-07-01T18:00', via: 'Shafer Trail', plate: '1234 ABC, blanco'};
  const txt = retText(P, {from: 'Moab', to: 'Hanksville', veh: 'Xeito', occ: 2, pos: {lat: 38.47, lon: -109.8}, cc: 'US', cname: c => c === 'US' ? 'Estados Unidos' : c});
  assert.match(txt, /Voy de Moab a Hanksville/);
  assert.match(txt, /Por: Shafer Trail/);
  assert.match(txt, /Vehículo: Xeito · 1234 ABC, blanco\. Vamos 2/);
  assert.match(txt, /38\.47, -109\.8 https:\/\/www\.openstreetmap\.org\/\?mlat=38\.47&mlon=-109\.8/);
  assert.match(txt, /emergencia consular de la embajada de mi país en Estados Unidos \(o, desde allí, al 911\)/);
  assert.match(retText(P, {veh: 'X', occ: 1, cc: 'MA'}), /desde allí, al 190\)/, 'sin general, la policía');
  assert.match(retText(P, {veh: 'X', occ: 1, cc: 'ZZ'}), /desde allí, al número de emergencias\)/, 'país sin datos');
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
