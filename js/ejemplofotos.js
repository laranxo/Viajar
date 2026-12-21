// Fotos del viaje de ejemplo (fase 3): dibujos sencillos hechos por la app en el momento (nada se descarga), una por
// día con algo que contar (solo con IndexedDB), para ver cómo quedan en Hoy, en el Diario y en el Libro del viaje. Cada una lleva escrito
// «Ejemplo». Necesitan un lienzo (<canvas>): sin él (pruebas sin navegador) el viaje queda sin fotos.
import {S} from './model.js';
import {t} from './i18n.js';
import {putPhoto, dayPhotoId} from './photos.js';
import {native} from './store.js';
import {EXAMPLE_JOURNAL} from './ejemplo.js';

const W = 960, H = 640;
/** Escenas por día del viaje (0 = salida): cielo [arriba, abajo], suelo y qué se dibuja encima. */
const SCENES = {
  0: {sky: ['#2b4c7e', '#f2a65a'], ground: '#1d3557', draw: 'ferry'},
  2: {sky: ['#87b6e0', '#f4e3c3'], ground: '#c98b5a', draw: 'medina'},
  3: {sky: ['#9cc3e6', '#e8eef2'], ground: '#7a8b6a', draw: 'atlas'},
  4: {sky: ['#f7b267', '#f79d65'], ground: '#e4a65c', draw: 'dunes'},
  5: {sky: ['#8ecae6', '#ffe8b8'], ground: '#d9a066', draw: 'truck'},
  6: {sky: ['#ffb4a2', '#ffd6a5'], ground: '#e0a458', draw: 'camel'}
};

/** Silueta de un camión 4x4 (como el Xeito) con la base de las ruedas en (x, y). */
function truck(c, x, y, k = 1) {
  c.fillStyle = '#e9ecef'; c.fillRect(x, y - 150 * k, 230 * k, 110 * k); // célula
  c.fillStyle = '#0e7c86'; c.fillRect(x + 230 * k, y - 120 * k, 90 * k, 80 * k); // cabina
  c.fillStyle = '#bde0fe'; c.fillRect(x + 260 * k, y - 110 * k, 50 * k, 35 * k); // ventana
  c.fillStyle = '#222';
  for (const wx of [60, 270]) { c.beginPath(); c.arc(x + wx * k, y - 30 * k, 32 * k, 0, 7); c.fill(); }
}
/** Dunas en capas desde la altura y. */
function dunes(c, y, colors) {
  colors.forEach((col, i) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, y + i * 60 + Math.sin(x / (140 + i * 40) + i) * 40);
    c.lineTo(W, H); c.fill();
  });
}
const DRAW = {
  ferry: c => { c.fillStyle = '#f8f9fa'; c.fillRect(260, 330, 440, 90); c.fillRect(340, 270, 260, 60); c.fillStyle = '#e63946'; c.fillRect(260, 400, 440, 20); },
  medina: c => { c.fillStyle = '#b5651d'; for (let i = 0; i < 6; i++) c.fillRect(60 + i * 150, 260 - (i % 3) * 40, 120, 300); c.fillStyle = '#2a9d8f';
    c.beginPath(); c.arc(480, 420, 70, Math.PI, 0); c.fill(); c.fillRect(410, 420, 140, 140); },
  atlas: c => { c.fillStyle = '#5c677d'; c.beginPath(); c.moveTo(0, 420); c.lineTo(260, 160); c.lineTo(480, 380); c.lineTo(700, 140); c.lineTo(W, 420); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(220, 200); c.lineTo(260, 160); c.lineTo(300, 200); c.fill(); c.beginPath(); c.moveTo(660, 180); c.lineTo(700, 140); c.lineTo(740, 180); c.fill(); },
  dunes: c => dunes(c, 330, ['#e9c46a', '#f4a261', '#e76f51']),
  truck: c => { dunes(c, 420, ['#e9c46a']); truck(c, 280, 560); },
  camel: c => { dunes(c, 380, ['#f4a261', '#e9c46a']); c.fillStyle = '#5a3e2b';
    c.fillRect(420, 420, 160, 50); c.beginPath(); c.arc(480, 420, 45, Math.PI, 0); c.fill(); c.fillRect(570, 360, 20, 80); c.fillRect(570, 350, 50, 22);
    for (const lx of [430, 460, 540, 565]) c.fillRect(lx, 465, 12, 90); }
};

/** Dibuja la escena y la devuelve en JPEG (Blob), o null sin lienzo. */
async function picture(s, label) {
  const cv = globalThis.document?.createElement?.('canvas');
  const c = cv?.getContext?.('2d');
  if (!c || !cv.toBlob) return null;
  cv.width = W; cv.height = H;
  const g = c.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, s.sky[0]); g.addColorStop(1, s.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,240,200,.9)'; c.beginPath(); c.arc(780, 120, 50, 0, 7); c.fill();
  c.fillStyle = s.ground; c.fillRect(0, H * 0.7, W, H * 0.3);
  DRAW[s.draw](c);
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, H - 56, W, 56);
  c.fillStyle = '#fff'; c.font = 'bold 28px system-ui, sans-serif'; // i18n: no (tipo de letra)
  c.fillText(label, 24, H - 18);
  return new Promise(r => cv.toBlob(r, 'image/jpeg', 0.7));
}

/** Pone una foto dibujada en cada día del ejemplo que tiene escena (día k = el k.º del diario). Devuelve cuántas. */
export async function drawExamplePhotos() {
  if (!(await native())) return 0; // sin IndexedDB irían en base64 al almacenamiento pequeño y podrían no dejar sitio para guardar
  const days = S.days.filter(d => d.journal === EXAMPLE_JOURNAL).sort((a, b) => a.date.localeCompare(b.date));
  let n = 0;
  for (const [k, s] of Object.entries(SCENES)) {
    const d = days[+k];
    if (!d) continue;
    const b = await picture(s, `🎓 ${t('ej.photo')} · ${t(`ej.day.d${k}`)}`.slice(0, 70));
    if (!b) return n; // sin lienzo: sin fotos
    const id = dayPhotoId();
    await putPhoto(id, b);
    d.photos = [id];
    n++;
  }
  return n;
}
