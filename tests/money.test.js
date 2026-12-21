// Cifras en dos monedas (js/money.js) y conversión al apuntar un gasto (js/fxcalc.js). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry} from './helpers.mjs';
import {S} from '../js/model.js';
import {fxRate} from '../js/countries.js';
import {eur, two, paid, convert, homeParen, rateSource, homeCur} from '../js/money.js';
import {convText} from '../js/fxcalc.js';

const MAD = () => fxRate('MAD');
const usd = rate => { S.live.fx.USD = {rate, date: '2026-12-13', src: 'Prueba', url: 'https://example.org'}; };

test('por defecto tu moneda es el euro: las cifras en euros no llevan paréntesis', () => {
  fresh();
  assert.equal(homeCur(), 'EUR');
  assert.equal(eur(12345), '12.345 €');
  assert.equal(eur(null), '—');
  assert.equal(homeParen(10, 'EUR'), '');
});

test('cifra de un país: en su moneda y, entre paréntesis, en la tuya', () => {
  fresh();
  const r = MAD();
  assert.ok(r > 5, 'la base trae el cambio del dírham');
  assert.equal(eur(100, 0, 'MA'), `${two(100 * r, 'MAD', 0, 'MA')}`);
  assert.match(eur(100, 0, 'MA'), /^[\d.]+ MAD \(≈ 100 €\)$/);
  assert.equal(eur(100, 0, 'ES'), '100 €', 'en un país del euro no hay nada que convertir');
});

test('con otra moneda propia, todo lleva su paréntesis y el dato de un país pasa por el euro', () => {
  fresh(); usd(1.1); S.settings.homeCur = 'USD';
  assert.equal(eur(100), '100 € (≈ 110 USD)');
  assert.equal(two(110, 'USD'), '110 USD', 'ya está en tu moneda');
  assert.match(eur(100, 0, 'MA'), /MAD \(≈ 110 USD\)$/);
  assert.ok(Math.abs(convert(1, 'MAD', 'USD') - 1.1 / MAD()) < 1e-9);
});

test('sin cambio para tu moneda, la cifra sale sin paréntesis (nunca NaN)', () => {
  fresh(); S.settings.homeCur = 'JPY';
  assert.equal(eur(50), '50 €');
  assert.equal(convert(1, 'EUR', 'JPY'), null);
  assert.equal(rateSource('JPY'), null);
});

test('cambio paralelo: solo para la moneda de su país, nunca para la tuya', () => {
  fresh(); usd(1.1); S.settings.fxMode = 'paralelo'; S.settings.homeCur = 'USD';
  assert.equal(convert(1, 'EUR', 'DZD', 'DZ'), 240, 'dinar al paralelo de la base');
  assert.equal(convert(1, 'EUR', 'USD', 'DZ'), 1.1, 'el dólar no usa el paralelo de Argelia');
  assert.match(rateSource('DZD', 'DZ'), /paralelo/);
});

test('cambio paralelo: un pago en otra moneda va a su cambio, no al paralelo del país (visado de Libia en dólares)', () => {
  fresh(); usd(1.1); S.settings.fxMode = 'paralelo';
  assert.equal(fxRate('USD', 'LY'), 1.1, '63 USD son unos 57 €, no 6,9 €');
  assert.equal(fxRate('LYD', 'LY'), 9.1, 'el dinar sí, al paralelo');
});

test('apunte: importe pagado y, entre paréntesis, en tu moneda con el cambio guardado', () => {
  fresh();
  const e = entry({amount: 150, cur: 'MAD', eur: 13.5, rate: 150 / 13.5});
  assert.equal(paid(e), '150,00 MAD (≈ 13,50 €)');
  assert.equal(paid(entry({amount: 20, cur: 'EUR', eur: 20})), '20,00 €');
  usd(1.2); S.settings.homeCur = 'USD';
  assert.equal(paid(e), '150,00 MAD (≈ 16,20 USD)');
});

test('fuente del cambio: la descarga del día o la base, con fecha', () => {
  fresh();
  assert.equal(rateSource('EUR'), null);
  assert.match(rateSource('MAD'), /^1 € = [\d,]+ MAD · .+/);
  S.live.fx.MAD = {rate: 10.5, date: '2026-12-13', src: 'Prueba', url: ''};
  assert.equal(rateSource('MAD'), '1 € = 10,50 MAD · Prueba, 13 dic 2026');
});

test('al apuntar: lo que vale el importe en euros y en tu moneda, con tu cambio si lo pones', () => {
  fresh();
  assert.equal(convText({amount: 0, cur: 'MAD'}), '');
  assert.equal(convText({amount: 20, cur: 'EUR'}), '', 'en euros y tu moneda es el euro: nada que añadir');
  assert.equal(convText({amount: 110, cur: 'MAD', rate: 11}), '≈ 10,00 €');
  usd(1.1); S.settings.homeCur = 'USD';
  assert.equal(convText({amount: 110, cur: 'MAD', rate: 11}), '≈ 10,00 € · ≈ 11,00 USD');
  assert.equal(convText({amount: 10, cur: 'EUR'}), '≈ 11,00 USD');
  assert.equal(convText({amount: 11, cur: 'USD'}), '≈ 10,00 €');
  assert.match(convText({amount: 5, cur: 'XYZ'}), /Sin tipo de cambio/);
});
