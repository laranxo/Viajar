// Tipos de cambio descargados (js/online.js updateFx) y el que se usa (model.fxRate): validados y sin saltos absurdos (B-12).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {fxRate} from '../js/countries.js';
import {updateFx} from '../js/online.js';

const withRates = async (rates, fn) => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ok: true, status: 200, headers: new Headers(), json: async () => ({rates})});
  try { return await fn(); } finally { globalThis.fetch = real; }
};

test('un cambio que no es un número mayor que 0 no se guarda ni se usa: sigue el de la base', async () => {
  fresh();
  await withRates({MAD: 0, USD: 'x', TND: -3}, updateFx);
  for (const c of ['MAD', 'USD', 'TND']) assert.equal(S.live.fx[c], undefined, c);
  S.live.fx.MAD = {rate: 0, date: '2026-12-01'}; // uno guardado raro (de antes o de una copia)
  assert.ok(fxRate('MAD') > 5, 'usa el de la base, no 0');
});

test('un salto de más del 50 % no sustituye al anterior: queda apuntado en el histórico', async () => {
  fresh();
  await withRates({MAD: 10.8}, updateFx);
  assert.equal(S.live.fx.MAD.rate, 10.8);
  await withRates({MAD: 108}, updateFx);
  assert.equal(S.live.fx.MAD.rate, 10.8, 'sigue el anterior');
  assert.deepEqual(S.live.fxHistory.at(-1), {cur: 'MAD', date: S.live.fx.MAD.date, from: 10.8, to: 108, held: true});
  await withRates({MAD: 11.2}, updateFx);
  assert.equal(S.live.fx.MAD.rate, 11.2, 'un cambio normal sí entra');
});

test('si el salto se repite otro día (una devaluación de verdad), se acepta; el mismo día se apunta una vez', async () => {
  fresh();
  S.live.fx.EGP = {rate: 33, date: '2026-01-01'};
  await withRates({EGP: 51}, updateFx);
  await withRates({EGP: 51}, updateFx);
  assert.equal(S.live.fx.EGP.rate, 33);
  assert.equal(S.live.fxHistory.filter(h => h.cur === 'EGP' && h.held).length, 1, 'una vez por día');
  S.live.fxHistory.find(h => h.cur === 'EGP').date = '2026-01-02'; // apartado otro día
  await withRates({EGP: 52}, updateFx);
  assert.equal(S.live.fx.EGP.rate, 52, 'al día siguiente sigue igual: entra');
});

test('la libra siria y el rial yemení no se actualizan en vivo: los servicios de cambio dan otra libra u otro rial', async () => {
  fresh();
  const base = {SYP: fxRate('SYP'), YER: fxRate('YER')};
  await withRates({SYP: 13900, YER: 285, MAD: 10.8}, updateFx);
  assert.equal(S.live.fx.SYP, undefined);
  assert.equal(S.live.fx.YER, undefined);
  assert.equal(S.live.fx.MAD.rate, 10.8, 'el resto, sí');
  assert.deepEqual({SYP: fxRate('SYP'), YER: fxRate('YER')}, base, 'siguen los de la base');
  assert.ok(base.SYP > 100 && base.SYP < 200, 'libras nuevas');
});
