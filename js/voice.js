// Voz del móvil (Web Speech, speechSynthesis): la usan los avisos por voz de Navegar (Manu 2026-12-20) y leer en voz alta
// la ayuda (accesibilidad). Un solo módulo para los dos, sin duplicar. Es gratis y, con las voces del sistema instaladas,
// funciona sin conexión en Android y iPhone. Chrome en Android corta lo que dura más de unos 15 s: los textos largos se
// parten en frases y se dicen seguidas. Lo que no toca la página (partir, limpiar, recordar lo dicho) se prueba con node --test.
import {getLang} from './i18n.js';

/** Largo máximo (caracteres) de cada trozo que se dice de una vez: unos 10 s de voz. */
export const CHUNK = 180;
/** Idioma de la voz para cada idioma de la app (BCP 47). */
const VOICE_LANG = {es: 'es-ES', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', it: 'it-IT'}; // i18n: no (códigos)

/** El motor de voz del navegador, o null si no hay (navegador sin Web Speech, pruebas). */
const engine = () => globalThis.speechSynthesis && globalThis.SpeechSynthesisUtterance ? globalThis.speechSynthesis : null;
/** ¿Puede hablar este navegador? */
export const canSpeak = () => !!engine();

/**
 * Texto listo para decir: sin emojis ni símbolos que la voz leería en voz alta («flecha arriba»), sin viñetas «- » ni
 * negritas de Markdown y con los espacios juntos (los saltos de línea se quedan: separan frases).
 */
export const speakable = s => String(s ?? '')
  .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ')
  .replace(/\*\*|__|`+/g, '')
  .replace(/^\s*(?:[-•]|#+|>)\s+/gm, '')
  .replace(/[^\S\n]+/g, ' ').replace(/ *\n[\s]*/g, '\n').trim();

/**
 * Parte un texto en trozos de como mucho max caracteres, por frases (punto, ?, !, ; o salto de línea) y, si una
 * frase sola es más larga, por comas o espacios. Nunca corta una palabra salvo que ella sola pase de max.
 */
export function chunks(text, max = CHUNK) {
  const out = [];
  const push = s => { s = s.trim(); if (s) out.push(s); };
  const split = (s, seps) => {
    if (s.length <= max) return push(s);
    const [sep, ...rest] = seps;
    if (!sep) { for (let i = 0; i < s.length; i += max) push(s.slice(i, i + max)); return; }
    let cur = '';
    for (const part of s.split(sep)) {
      const next = cur ? cur + ' ' + part : part;
      if (next.length <= max) { cur = next; continue; }
      if (cur) push(cur);
      if (part.length > max) { split(part, rest); cur = ''; } else cur = part;
    }
    push(cur);
  };
  for (const line of String(text ?? '').split(/\n+/)) split(line.trim(), [/(?<=[.!?;:])\s+/, /(?<=,)\s+/, /\s+/]);
  return out;
}

/** Claves ya dichas en esta sesión (un aviso no se repite mientras sigue siendo el mismo). */
const said = new Set();
/** ¿Ya se dijo el aviso de esta clave? */
export const wasSaid = key => said.has(key);
/** Olvida lo dicho (al salir de Navegar): al volver, los avisos que sigan en pie se dicen otra vez. */
export const forgetSaid = () => said.clear();

/** La voz del sistema para un idioma: la local (sin conexión) antes que la de la red, y la que sea «por defecto» antes. */
function pickVoice(E, lang) {
  const all = E.getVoices?.() || [], base = lang.slice(0, 2);
  const fit = all.filter(v => v.lang?.replace('_', '-').toLowerCase().startsWith(base));
  const score = v => (v.lang?.replace('_', '-') === lang ? 4 : 0) + (v.localService ? 2 : 0) + (v.default ? 1 : 0);
  return fit.sort((a, b) => score(b) - score(a))[0] || null;
}

/**
 * Dice un texto. Opciones:
 * - key: si ya se dijo un aviso con esta clave en esta sesión, no se repite (devuelve false).
 * - urgent: corta lo que se esté diciendo y lo encolado y lo dice ya; si no, va detrás.
 * - lang: idioma de la app (es, en…); de serie, el que está en uso.
 * Devuelve true si lo ha mandado al motor de voz.
 */
export function speak(text, {key = null, urgent = false, lang = getLang()} = {}) {
  const E = engine(), parts = chunks(speakable(text));
  if (!E || !parts.length || (key != null && said.has(key))) return false;
  if (key != null) said.add(key);
  try {
    if (urgent) E.cancel();
    const L = VOICE_LANG[lang] || VOICE_LANG.es, voice = pickVoice(E, L);
    for (const p of parts) {
      const u = new globalThis.SpeechSynthesisUtterance(p);
      u.lang = L; if (voice) u.voice = voice;
      E.speak(u);
    }
    E.resume?.(); // Chrome a veces se queda en pausa tras irse a otra app
    return true;
  } catch { return false; } // un motor de voz roto no puede parar los avisos escritos ni el GPS
}

/** Calla: corta lo que se dice y todo lo encolado. */
export function stopSpeaking() { try { engine()?.cancel(); } catch { /* sin voz */ } }

/**
 * Prepara la voz con un toque del usuario (iPhone no habla hasta que se le ha pedido en un toque): dice nada y así
 * los avisos que lleguen luego del GPS suenan.
 */
export function unlockSpeech() {
  const E = engine(); if (!E) return;
  try { const u = new globalThis.SpeechSynthesisUtterance(' '); u.volume = 0; E.speak(u); } catch { /* sin voz */ }
}
