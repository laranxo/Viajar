// Ficha de emergencia (D-04): qué cuenta como rellena, teléfonos para llamar y líneas de la imagen.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyIce, normIce, iceFilled, iceLines, ICE_CONTACTS} from '../js/ice.js';
import {telOf} from '../js/util.js';

test('ficha vacía: tres contactos y nada que enseñar', () => {
  const I = emptyIce();
  assert.equal(I.contacts.length, ICE_CONTACTS);
  assert.equal(iceFilled(I), false);
  assert.equal(iceFilled(null), false);
  assert.deepEqual(iceLines(I), []);
});

test('teléfono para tel: solo cifras y «+»; un contacto sin teléfono no cuenta', () => {
  assert.equal(telOf('+34 (91) 555-55 55'), '+34915555555');
  const I = {...emptyIce(), blood: ' 0- ', contacts: [{name: 'Ana', rel: 'hermana', phone: '600 11 22 33'}, {name: 'Sin teléfono', rel: '', phone: ''}]};
  assert.equal(iceFilled(I), true);
  const L = iceLines(I);
  assert.equal(L.length, 2, 'grupo sanguíneo y un contacto');
  assert.equal(L[0][1], '0-');
  assert.equal(L[1][1], 'Ana (hermana) 600 11 22 33');
});

test('una ficha incompleta (copia antigua) se completa; los contactos van antes que el seguro', () => {
  const I = normIce({blood: 'A+', insurer: 'X', contacts: [{phone: '1'}, null]});
  assert.equal(I.contacts.length, ICE_CONTACTS); assert.equal(I.contacts[1].phone, ''); assert.equal(I.allergies, '');
  assert.deepEqual(normIce('roto').contacts.length, ICE_CONTACTS);
  assert.deepEqual(iceLines(I).map(([, v]) => v), ['A+', '1', 'X']);
});
