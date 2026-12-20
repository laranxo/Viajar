// Vídeos de los tutoriales: abre la app real en un móvil de 412×915, sigue cada tutorial (js/tour.js) paso a paso, lo
// graba con Playwright y le pone voz (Piper, sin conexión, con voces libres) y subtítulos (WebVTT). Así los vídeos
// salen siempre de la versión de ahora y en los 5 idiomas, sin grabar nada a mano.
//
//   node tools/videos.mjs [--lang es,en] [--only navegar,hoy] [--out videos] [--voices voces]
//
// Necesita: playwright (con Chromium), ffmpeg y ffprobe, y Python con piper-tts (pip install piper-tts). Las voces se
// bajan de Hugging Face (rhasspy/piper-voices) a --voices si no están; VOZ_<idioma>=ruta.onnx usa otra (p. ej. sin red).
// Deja en --out: <idioma>/<tutorial>.mp4 y .vtt, <idioma>/index.json (lo que lee la Ayuda), <idioma>/youtube.md (títulos y
// descripciones) y README.md (la ficha de Hugging Face, con las voces).
// Lo usa el workflow Vídeos (.github/workflows/videos.yml), que lo sube a Hugging Face.
import {createServer} from 'node:http';
import {readFile, mkdir, writeFile, access, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {extname, join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const LANGS = arg('lang', 'es,en,fr,de,it').split(',');
const ONLY = arg('only', '').split(',').filter(Boolean);
const OUT = resolve(arg('out', 'videos')), VOICES_DIR = resolve(arg('voices', 'voces'));

/** Voces de Piper por idioma, todas de uso libre (la licencia de los datos con que se entrenaron va en los créditos). */
export const VOICES = {
  es: {id: 'es_ES-davefx-medium', path: 'es/es_ES/davefx/medium', credit: 'davefx (OHF-Voice voice-datasets, CC0)'},
  en: {id: 'en_US-ljspeech-medium', path: 'en/en_US/ljspeech/medium', credit: 'LJ Speech (public domain)'},
  fr: {id: 'fr_FR-siwis-medium', path: 'fr/fr_FR/siwis/medium', credit: 'SIWIS (CC BY 4.0) · Hi-Fi TTS 92 (CC BY 4.0)'},
  de: {id: 'de_DE-thorsten-medium', path: 'de/de_DE/thorsten/medium', credit: 'Thorsten-Voice (CC0)'},
  it: {id: 'it_IT-paola-medium', path: 'it/it_IT/paola/medium', credit: 'paola (OHF-Voice voice-datasets, CC0) · Hi-Fi TTS 92 (CC BY 4.0)'}
};
const PIPER_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/';
const APP_URL = 'https://laranxo.github.io/Viajar/';

/** Tamaño del móvil (px CSS) y del vídeo final (px): el de un Android corriente, a 720 de ancho para que pese poco. */
const VIEW = {width: 412, height: 915}, OUT_W = 720;
/** Pausas (ms): antes de hablar en cada paso (la página se desplaza), después de hablar y al final. */
const BEFORE = 700, AFTER = 800, TAIL = 1500;

const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.pmtiles': 'application/octet-stream'};

/** Sirve el repositorio en un puerto libre (la app es estática); devuelve su dirección y cómo pararlo. */
function serve() {
  const srv = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try { res.writeHead(200, {'content-type': MIME[extname(file)] || 'application/octet-stream'}).end(await readFile(file)); }
    catch { res.writeHead(404).end(); }
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close()})));
}

const exists = p => access(p).then(() => true, () => false);

/** Ruta del modelo .onnx de la voz de un idioma (lo baja la primera vez, con su .json). */
async function voice(lang) {
  if (process.env['VOZ_' + lang]) return process.env['VOZ_' + lang];
  const v = VOICES[lang], onnx = join(VOICES_DIR, v.id + '.onnx');
  if (!await exists(onnx)) {
    await mkdir(VOICES_DIR, {recursive: true});
    for (const f of [v.id + '.onnx', v.id + '.onnx.json']) {
      const r = await fetch(PIPER_URL + v.path + '/' + f);
      if (!r.ok) throw new Error(`No se pudo bajar la voz ${f}: ${r.status}`);
      await writeFile(join(VOICES_DIR, f), Buffer.from(await r.arrayBuffer()));
    }
  }
  return onnx;
}

/** Lo que se lee en voz alta: sin emojis ni símbolos que la voz deletrearía. */
export const speakable = s => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}✕✏⏺]/gu, '').replace(/›/g, ',').replace(/[«»“”„]/g, '')
  .replace(/·/g, ',').replace(/\s+([,.:;])/g, '$1').replace(/\s{2,}/g, ' ').trim();

/** Graba la voz de un texto en un .wav y devuelve su duración (s). */
function say(model, text, wav) {
  execFileSync('python3', ['-m', 'piper', '-m', model, '-f', wav], {input: speakable(text), stdio: ['pipe', 'ignore', 'pipe']});
  return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav]).toString();
}

/** Hora de WebVTT (00:00:01.500). */
const vttTime = s => new Date(Math.max(0, s) * 1000).toISOString().slice(11, 23);
/** Subtítulos: cada paso en frases, repartidas por su largo en el tiempo que dura su voz. */
export function vtt(steps) {
  const out = ['WEBVTT', ''];
  for (const {text, at, dur} of steps) {
    const parts = text.split(/(?<=[.:;!?])\s+/).filter(Boolean), total = parts.reduce((a, p) => a + p.length, 0);
    let t = at;
    parts.forEach((p, k) => { const end = t + dur * p.length / total; out.push(`${vttTime(t)} --> ${vttTime(k === parts.length - 1 ? end + .3 : end)}`, p, ''); t = end; });
  }
  return out.join('\n');
}

/** Graba un tutorial en un idioma: el vídeo de la pantalla, la voz de cada paso y el montaje final. */
async function record(browser, base, lang, name, model, tmp) {
  const ctx = await browser.newContext({viewport: VIEW, locale: lang, recordVideo: {dir: tmp, size: VIEW}, // Playwright graba en px CSS: luego se escala a OUT_W
    geolocation: {latitude: 36.135, longitude: -5.44}, permissions: ['geolocation'], serviceWorkers: 'block'}); // en Algeciras, junto a la ruta de ejemplo
  const t0 = Date.now(), page = await ctx.newPage();
  await page.goto(base + '#panel');
  await page.waitForTimeout(2500);
  const T = await page.evaluate(async n => { const {TUTORIALS} = await import('./js/tour.js'); return {title: TUTORIALS[n].title, texts: TUTORIALS[n].steps.map(s => s.text)}; }, name);
  const steps = T.texts.map((text, i) => ({text, wav: join(tmp, `${i}.wav`)}));
  steps.forEach(s => { s.dur = say(model, s.text, s.wav); });
  await page.evaluate(async n => (await import('./js/tour.js')).startTour(n), name);
  const start = (Date.now() - t0) / 1000;
  for (let i = 0; i < steps.length; i++) {
    await page.waitForTimeout(BEFORE);
    steps[i].at = (Date.now() - t0) / 1000;
    await page.waitForTimeout(steps[i].dur * 1000 + AFTER);
    await page.click(i < steps.length - 1 ? '[data-tour=next]' : '[data-tour=x]');
  }
  await page.waitForTimeout(TAIL);
  const end = (Date.now() - t0) / 1000, raw = await page.video().path();
  await ctx.close();
  // el vídeo empieza 1 s antes del tutorial (sin la carga de la app); la voz de cada paso, en su momento
  const from = Math.max(0, start - 1);
  steps.forEach(s => { s.at -= from; });
  const dir = join(OUT, lang); await mkdir(dir, {recursive: true});
  const audio = steps.flatMap(s => ['-i', s.wav]);
  const mix = steps.map((s, i) => `[${i + 1}:a]adelay=${Math.round(s.at * 1000)}:all=1,apad[a${i}]`).join(';') +
    `;${steps.map((_, i) => `[a${i}]`).join('')}amix=inputs=${steps.length}:normalize=0:duration=first[a];[0:v]scale=${OUT_W}:-2:flags=lanczos,fps=30[v]`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-i', raw, ...audio, '-filter_complex', mix, '-map', '[v]', '-map', '[a]',
    '-t', String(end - from), '-c:v', 'libx264', '-crf', '27', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k',
    '-movflags', '+faststart', join(dir, name + '.mp4')]);
  await writeFile(join(dir, name + '.vtt'), vtt(steps));
  return {title: T.title, sec: Math.round(end - from), texts: T.texts};
}

/** Descripción para YouTube en cada idioma: la frase de presentación y la palabra «voz». */
const YT = {
  es: [t => `${t}: tutorial de Xeito Overland, la app gratuita para planificar viajes overland que funciona sin conexión.`, 'Voz'],
  en: [t => `${t}: a Xeito Overland tutorial, the free overland trip planner that works offline.`, 'Voice'],
  fr: [t => `${t} : tutoriel de Xeito Overland, l’app gratuite pour préparer des voyages overland, qui fonctionne hors ligne.`, 'Voix'],
  de: [t => `${t}: Tutorial für Xeito Overland, die kostenlose App für Overland-Reisen, die offline funktioniert.`, 'Stimme'],
  it: [t => `${t}: tutorial di Xeito Overland, l’app gratuita per pianificare viaggi overland che funziona offline.`, 'Voce']
};
/** Título y descripción para YouTube de cada vídeo (Manu los sube a mano, con los subtítulos .vtt). */
const youtube = (lang, name, v) => [`## ${name}.mp4 (${v.sec} s)`, '', `Título: Xeito Overland · ${v.title}`, '', 'Descripción:', '',
  YT[lang][0](v.title), '', ...v.texts.map((x, i) => `${i + 1}. ${x}`), '', APP_URL, `${YT[lang][1]}: Piper (${VOICES[lang].credit})`, '',
  `Subtítulos: ${name}.vtt`, ''].join('\n');

/** Ficha del repositorio de Hugging Face: qué hay y de quién son las voces (las licencias CC BY piden citarlas). */
const card = () => ['---', 'license: other', 'language: [es, en, fr, de, it]', 'pretty_name: Xeito Overland, vídeos de los tutoriales', '---', '',
  '# Xeito Overland · vídeos de los tutoriales', '', `Grabados de la app (${APP_URL}) por tools/videos.mjs del repositorio laranxo/viajar: `,
  'un vídeo por tutorial e idioma (<idioma>/<tutorial>.mp4), sus subtítulos (.vtt) y <idioma>/index.json con la lista.', '',
  'Voces generadas con Piper (https://github.com/OHF-Voice/piper1-gpl):', '', ...Object.entries(VOICES).map(([l, v]) => `- ${l}: ${v.id}, ${v.credit}`), ''].join('\n');

async function main() {
  const {chromium} = createRequire(import.meta.url)('playwright');
  const {url, close} = await serve(), browser = await chromium.launch();
  const version = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;
  try {
    for (const lang of LANGS) {
      const model = await voice(lang), index = {version, made: new Date().toISOString().slice(0, 10), voice: VOICES[lang].credit, videos: {}};
      const md = [`# Vídeos de los tutoriales (${lang}) para YouTube`, ''];
      const page = await browser.newPage();
      await page.goto(url);
      const names = await page.evaluate(async () => Object.keys((await import('./js/tour.js')).TUTORIALS));
      await page.close();
      for (const name of names.filter(n => !ONLY.length || ONLY.includes(n))) {
        const tmp = join(OUT, '.tmp', lang, name); await mkdir(tmp, {recursive: true});
        const v = await record(browser, url, lang, name, model, tmp);
        index.videos[name] = {sec: v.sec};
        md.push(youtube(lang, name, v));
        console.log(`✓ ${lang}/${name}.mp4 (${v.sec} s)`);
      }
      // cada idioma, su lista: los idiomas se graban a la vez en el workflow, cada uno por su lado
      await writeFile(join(OUT, lang, 'index.json'), JSON.stringify(index, null, 1));
      await writeFile(join(OUT, lang, 'youtube.md'), md.join('\n'));
    }
  } finally { await browser.close(); close(); }
  await rm(join(OUT, '.tmp'), {recursive: true, force: true});
  await writeFile(join(OUT, 'README.md'), card());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
