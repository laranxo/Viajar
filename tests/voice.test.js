// Voz del móvil (js/voice.js): qué se dice, en trozos que Chrome no corta, una vez por aviso y en el idioma. Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHUNK, chunks, speakable, speak, stopSpeaking, wasSaid, forgetSaid, canSpeak} from '../js/voice.js';

test('sin emojis, viñetas ni Markdown; los saltos de línea se quedan', () => {
  assert.equal(speakable('- ⛽ **Sin** combustible ⬆️\n- 🛂 Frontera'), 'Sin combustible\nFrontera');
  assert.equal(speakable(null), '');
  assert.equal(speakable('Una hora <b>de espera</b> > 2 # 3'), 'Una hora <b>de espera</b> > 2 # 3', 'lo demás, tal cual');
});

test('los textos largos se parten por frases, luego comas y luego palabras, sin pasar del máximo', () => {
  const long = 'Primera frase corta. ' + 'palabra '.repeat(80) + 'fin. Otra, con coma, aquí.';
  const c = chunks(long, 60);
  assert.ok(c.every(x => x.length <= 60), c.join('|'));
  assert.equal(c.join(' ').replace(/\s+/g, ' '), long.trim().replace(/\s+/g, ' '), 'no se pierde ni se repite nada');
  assert.equal(c[0], 'Primera frase corta.');
  assert.deepEqual(chunks('uno\ndos'), ['uno', 'dos']);
  assert.deepEqual(chunks('x'.repeat(CHUNK * 2 + 1)).map(x => x.length), [CHUNK, CHUNK, 1]);
  assert.deepEqual(chunks(''), []);
});

test('habla con el motor del navegador, en el idioma, una vez por clave; urgente corta lo anterior', () => {
  assert.equal(canSpeak(), false);
  assert.equal(speak('hola'), false, 'sin motor de voz no hace nada');
  const said = [], E = {cancels: 0, speak: u => said.push(u), cancel() { this.cancels++; }, getVoices: () => [
    {lang: 'es-MX', localService: true}, {lang: 'es-ES', localService: false, default: true}, {lang: 'es-ES', localService: true, name: 'buena'}, {lang: 'en-GB', localService: true}]};
  globalThis.speechSynthesis = E;
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  try {
    assert.equal(canSpeak(), true);
    assert.equal(speak('⛽ Gasolinera en 2 km.', {key: 'a'}), true);
    assert.equal(said[0].text, 'Gasolinera en 2 km.');
    assert.equal(said[0].lang, 'es-ES');
    assert.equal(said[0].voice.name, 'buena', 'la del idioma exacto y sin conexión');
    assert.equal(speak('otra vez', {key: 'a'}), false);
    assert.ok(wasSaid('a'));
    forgetSaid();
    assert.equal(speak('otra vez', {key: 'a', urgent: true, lang: 'en'}), true);
    assert.equal(E.cancels, 1);
    assert.equal(said.at(-1).lang, 'en-GB');
    assert.equal(speak('🚐'), false, 'nada que decir');
    stopSpeaking();
    assert.equal(E.cancels, 2);
  } finally { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; forgetSaid(); }
});
