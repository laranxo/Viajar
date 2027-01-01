// Pruebas de pantalla: Tutoriales, versión nueva, instalar en iPhone, foro, campos numéricos, Países, nacionalidad, moneda y relieve.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {shortHash} from '../../tools/huellas.mjs';
import {DELAY, FAIL, OVERRIDE, ROOT, SEEN, SHOTS, URL0, askSw, assert, browser, engine, go, join, ok, page, readFile, openFolds, started} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await ok('cada paso de los tutoriales encuentra su elemento', async () => {
    const missing = await page.evaluate(async () => {
      const {TUTORIALS} = await import('./js/tour.js'), out = [];
      for (const [k, t] of Object.entries(TUTORIALS)) for (const s of t.steps) {
        if (!s.sel) continue;
        location.hash = '#' + s.tab; await new Promise(r => setTimeout(r, 300));
        if (s.click) { document.querySelector(s.click)?.click(); await new Promise(r => setTimeout(r, 300)); } // p. ej. entrar en Navegar
        if (!document.querySelector(s.sel)) out.push(`${k}: ${s.sel}`);
      }
      document.querySelector('[data-act=driveOff]')?.click();
      return out;
    });
    assert.deepEqual(missing, []);
  });

  await ok('vídeos de los tutoriales: 🎬 solo en los que tienen vídeo, abre el vídeo con su voz y avisa si no carga', async () => {
    const V = 'https://huggingface.co/datasets/Laranxo/viajar-videos/resolve/main/', mp4 = [];
    const open = async index => { // página nueva: la lista se pide una vez por sesión
      const p = await browser.newPage({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'es-ES'});
      await openFolds(p); // al entrar, todo sale plegado: las pruebas tocan lo de dentro
      await p.route(u => !u.href.startsWith(URL0) && !u.href.startsWith(V), r => r.abort());
      await p.route(V + '**', r => r.request().url().endsWith('.mp4') ? mp4.push(r) // el vídeo espera hasta que la prueba lo suelte
        : r.request().url().endsWith('/es/index.json') && index ? r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(index)})
          : r.fulfill({status: 404, body: ''}));
      // espera a la lista, no un tiempo fijo: con varios grupos a la vez, WebKit puede tardar más en arrancar
      await Promise.all([p.waitForResponse(r => r.url().endsWith('/es/index.json'), {timeout: 15000}), p.goto(URL0 + '#ayuda')]);
      await p.waitForSelector(`[data-act=${index ? 'tourVideo' : 'tour'}]`, {state: 'attached', timeout: 15000}); await p.waitForTimeout(300);
      return p;
    };
    let p = await open({voice: 'Prueba (CC0)', videos: {hoy: {sec: 65}}});
    // el de Hoy sale en Tutoriales y en su capítulo de Primeros pasos: 🎬 al lado de cada uno, y de ningún otro
    assert.deepEqual(await p.$$eval('[data-act=tourVideo]', b => b.map(x => x.dataset.t + '/' + x.previousElementSibling.dataset.t)), ['hoy/hoy', 'hoy/hoy']);
    await p.click('#ay-tutoriales [data-act=tourVideo]'); // el del capítulo está plegado
    assert.equal(await p.$eval('#helpPanel video', v => v.getAttribute('src')), V + 'es/hoy.mp4');
    assert.match(await p.textContent('#helpPanel'), /1:05[\s\S]*Voz: Piper \(Prueba \(CC0\)\)/);
    await p.waitForTimeout(300); await Promise.all(mp4.map(r => r.fulfill({status: 404, body: ''}))); // el .mp4 no está
    await p.waitForSelector('#helpPanel .warn', {timeout: 5000});
    assert.match(await p.textContent('#helpPanel .warn'), /No se pudo cargar el vídeo/);
    await p.close();
    p = await open(null); // sin vídeos publicados: no sale ningún 🎬
    assert.equal(await p.$$eval('[data-act=tourVideo]', b => b.length), 0);
    await p.close();
  });

  await ok('tutoriales: la burbuja cabe en la pantalla y no tapa el control (vertical y horizontal)', async () => {
    // tamaños en px CSS: Android de 1080×2340 (412×915) en vertical y horizontal y un móvil pequeño
    for (const [width, height] of [[412, 915], [915, 412], [320, 568]]) {
      await page.setViewportSize({width, height}); await go('panel');
      const bad = await page.evaluate(async () => {
        const {TUTORIALS, startTour} = await import('./js/tour.js'), out = [], wait = ms => new Promise(r => setTimeout(r, ms));
        // espera a que todo esté quieto (sin transiciones de la cabecera ni de la burbuja, y sin moverse en 2 lecturas):
        // una espera fija fallaba a veces en WebKit
        const pos = () => JSON.stringify([scrollY, document.getElementById('tour').style.top, document.querySelector('.tour-hl')?.getBoundingClientRect().top]);
        const settle = async () => {
          for (let n = 0, last = ''; n < 40; n++) {
            await wait(100);
            const now = pos();
            if (now === last && !document.getAnimations().length) return;
            last = now;
          }
        };
        for (const [k, t] of Object.entries(TUTORIALS)) {
          startTour(k);
          for (let i = 0; i < t.steps.length; i++) {
            await settle();
            const box = document.getElementById('tour').getBoundingClientRect(), hl = document.querySelector('.tour-hl'), err = [];
            if (document.documentElement.scrollWidth > innerWidth + 1) err.push(`página más ancha que la pantalla (${document.documentElement.scrollWidth})`);
            if (box.top < 0 || box.bottom > innerHeight + 1 || box.left < 0 || box.right > innerWidth + 1) err.push('burbuja fuera');
            if (hl) { // el principio del control (30 px o todo si es más bajo) a la vista y sin tapar
              const r = hl.getBoundingClientRect(), end = r.top + Math.min(r.height, 30);
              if (r.top < -1 || end > innerHeight + 1) err.push('control fuera');
              if (Math.min(box.bottom, end) - Math.max(box.top, r.top) > 1) err.push(`la burbuja tapa el control (burbuja ${Math.round(box.top)}-${Math.round(box.bottom)}, control ${Math.round(r.top)}-${Math.round(r.bottom)}, cabecera ${document.querySelector('header').offsetHeight} px, página ${document.documentElement.scrollHeight} px)`);
            }
            if (err.length) out.push(`${k} ${i + 1}: ${err.join(', ')}`);
            document.querySelector(i < t.steps.length - 1 ? '[data-tour=next]' : '[data-tour=x]').click();
          }
        }
        return out;
      });
      assert.deepEqual(bad, [], `${width}×${height}`);
    }
    // al girar el móvil a mitad de tutorial la burbuja se recoloca
    await page.setViewportSize({width: 412, height: 915}); await go('panel');
    await page.evaluate(async () => (await import('./js/tour.js')).startTour('inicio'));
    await page.click('[data-tour=next]'); await page.click('[data-tour=next]'); await page.waitForTimeout(300);
    await page.setViewportSize({width: 915, height: 412}); await page.waitForTimeout(400);
    const b = await page.$eval('#tour', e => e.getBoundingClientRect().toJSON());
    assert.ok(b.top >= 0 && b.bottom <= 412, `tras girar: ${Math.round(b.top)}–${Math.round(b.bottom)}`);
    await page.click('[data-tour=x]');
    await page.setViewportSize({width: 400, height: 850});
  });

  await ok('versión nueva: pregunta antes de actualizar, «Buscar actualizaciones» y sin conexión', async () => {
    // contexto aparte con service worker (el resto de pruebas lo bloquea)
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const swVersion = () => askSw(p, 'version');
    // «Buscar actualizaciones» en el centro de la pantalla: abajo lo tapan el menú y el aviso «¿Actualizar?» (WebKit lo deja al borde)
    // (buscarlo y pulsarlo de una vez: si la pantalla se repinta en medio, se pulsaría uno que ya no está)
    const check = () => p.evaluate(() => { const b = document.querySelector('[data-act=appCheck]'); b.scrollIntoView({block: 'center'}); b.click(); });
    try {
      await p.goto(URL0 + '#ajustes');
      await p.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 15000});
      const v = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;
      assert.equal(await swVersion(), v);
      assert.ok(await p.locator('#upd').isHidden(), 'la primera instalación no pregunta');
      // Ajustes dice que está lista sin conexión, con su versión (A-13)
      await p.waitForFunction(v => document.querySelector('main').textContent.includes(`Lista para usar sin conexión (v${v})`), v, {timeout: 10000});
      // sin versión nueva
      await check();
      await p.waitForFunction(() => /última versión/.test(document.querySelector('#toast').textContent), null, {timeout: 10000});
      // la app se abre sin conexión (todo sale de la copia guardada)
      await ctx.setOffline(true); await p.reload(); await started(p); await p.waitForTimeout(800);
      assert.match(await p.textContent('main'), /Acerca de/);
      // la política de privacidad no se guarda (siempre la última): sin red, vuelve a la app en vez de a una página de error
      await p.goto(URL0 + 'privacidad/index.html'); await started(p);
      assert.equal(new URL(p.url()).pathname, new URL(URL0).pathname);
      await p.goto(URL0 + '#ajustes'); await p.waitForSelector('[data-act=appCheck]', {state: 'attached'}); // puede estar en un bloque plegado
      await check();
      await p.waitForFunction(() => /Sin conexión/.test(document.querySelector('#toast').textContent), null, {timeout: 5000});
      await ctx.setOffline(false);
      // con la red muy lenta (una raya, el wifi de un camping) arranca con la copia guardada, sin esperar a la red
      for (const f of ['data/db/core.json', 'data/db/europa.json', 'data/db/core.en.json', 'data/map.json', 'data/pro.json', 'data/huellas.json']) DELAY.set(f, 10000);
      const t0 = Date.now();
      await p.reload(); await p.waitForSelector('main h1', {timeout: 10000});
      assert.ok(Date.now() - t0 < 8000, `arranca en ${Date.now() - t0} ms con la red lenta`);
      DELAY.clear();
      // se publica una versión nueva: se descarga pero no se usa hasta aceptar
      // solo cambia app.css: lo demás se copia de la versión anterior, sin descargarlo otra vez (A-07)
      OVERRIDE.set('sw.js', (await readFile(join(ROOT, 'sw.js'), 'utf8')).replace(/const VERSION = '[^']+'/, "const VERSION = '9.9.9'").replace(/const C = '[^']+'/, "const C = 'xeito-overland-e2e'")
        .replace(/"app.css": "[^"]+"/, '"app.css": "cambiado"'));
      SEEN.files = new Set();
      await check();
      await p.waitForSelector('#upd:not([hidden])', {timeout: 15000});
      const got = [...SEEN.files].filter(f => f !== 'sw.js' && !f.startsWith('data/')); SEEN.files = null;
      assert.deepEqual(got, ['app.css'], 'la versión nueva solo descarga lo que cambió');
      await p.waitForFunction(() => /9\.9\.9/.test(document.querySelector('#upd').textContent), null, {timeout: 5000});
      assert.equal(await swVersion(), v, 'sigue funcionando la versión anterior');
      assert.match(await p.textContent('main'), /9\.9\.9.*descargada, sin instalar/);
      // «Más tarde» oculta el aviso; «Buscar actualizaciones» lo vuelve a mostrar
      await p.click('#updNo'); assert.ok(await p.locator('#upd').isHidden());
      await check(); await p.waitForSelector('#upd:not([hidden])', {timeout: 5000});
      // «Actualizar»: la página se recarga con la versión nueva
      await Promise.all([p.waitForEvent('load', {timeout: 15000}), p.click('#updYes')]);
      await p.waitForFunction(() => navigator.serviceWorker.controller, null, {timeout: 10000});
      assert.equal(await swVersion(), '9.9.9');
      assert.ok(await p.locator('#upd').isHidden(), 'tras actualizar no vuelve a preguntar');
      assert.deepEqual(errs, []);
    } finally { OVERRIDE.clear(); await ctx.close(); }
  });

  await ok('descargas: solo tu idioma, solo los datos que cambian, y una actualización cortada sigue por donde iba', async () => {
    // navegador normal, con disco: el WebKit de las pruebas en modo privado pierde parte de lo guardado al recargar
    const dir = await mkdtemp(join(tmpdir(), 'xeito-')), ctx = await engine.launchPersistentContext(dir, {viewport: {width: 400, height: 850}, locale: 'en-GB'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const ask = msg => askSw(p, msg);
    const cached = () => p.evaluate(async () => { const n = (await caches.keys()).filter(k => k.startsWith('xeito-overland-v')); const c = await caches.open(n.at(-1)); return (await c.keys()).map(k => new URL(k.url).pathname.slice(1)); });
    const seen = async f => { SEEN.files = new Set(); await f(); const s = [...SEEN.files]; SEEN.files = null; return s; };
    const open = async () => { await p.reload(); await p.waitForFunction(() => window.xoStarted, null, {timeout: 15000}); await p.waitForTimeout(500); };
    const LANG_FILE = /^(locales|data\/db)\/.*?(en|fr|de|it)\.json$/;
    const langs = files => [...new Set(files.map(f => LANG_FILE.exec(f)?.[2]).filter(Boolean))].sort();
    const update = (v, more = s => s) => readFile(join(ROOT, 'sw.js'), 'utf8').then(s => OVERRIDE.set('sw.js', more(s.replace(/const VERSION = '[^']+'/, `const VERSION = '${v}.0.0'`)
      .replace(/const C = '[^']+'/, `const C = 'xeito-overland-v${v}000'`).replace(/"app.css": "[^"]+"/, `"app.css": "v${v}"`).replace(/"js\/ice.js": "[^"]+"/, `"js/ice.js": "v${v}"`))));
    const search = () => p.evaluate(async () => (await import('./js/install.js')).checkUpdate());
    const accept = async v => { await Promise.all([p.waitForEvent('load', {timeout: 15000}), p.evaluate(async () => (await import('./js/install.js')).applyUpdate())]);
      await p.waitForFunction(() => window.xoStarted && navigator.serviceWorker.controller, null, {timeout: 15000}); assert.equal(await ask('version'), `${v}.0.0`); };
    try {
      await p.goto(URL0); await p.waitForFunction(() => window.xoStarted && navigator.serviceWorker.controller, null, {timeout: 20000});
      assert.deepEqual(langs(await cached()), ['en'], 'primera instalación: solo inglés (el español va siempre)');
      assert.equal((await ask('offline')).missing, 0);
      await open(); // con el service worker: guarda también los datos de las regiones
      const newList = () => p.waitForTimeout(10500); // la lista de huellas vale 10 s
      await newList();
      // publicar sin cambios en los datos no baja ninguno (GitHub Pages los daría todos por nuevos)
      assert.deepEqual((await seen(open)).filter(f => f.startsWith('data/')), ['data/huellas.json', 'data/pro.json'], 'y data/pro.json, que se edita a mano');
      // cambia uno: se baja solo ese y se usa
      const h = JSON.parse(await readFile(join(ROOT, 'data/huellas.json'), 'utf8')), map = '[]\n';
      OVERRIDE.set('data/map.json', map); OVERRIDE.set('data/huellas.json', JSON.stringify({...h, 'data/map.json': shortHash(map)}));
      await newList();
      const readMap = () => p.evaluate(async () => (await fetch('data/map.json')).text());
      assert.deepEqual((await seen(async () => { assert.equal(await readMap(), map); })).filter(f => f.startsWith('data/')).sort(), ['data/huellas.json', 'data/map.json']);
      await p.waitForTimeout(1000); // se guarda aparte, sin hacer esperar a la página
      assert.deepEqual(await seen(async () => { assert.equal(await readMap(), map); }), [], 'la segunda vez, de la copia');
      // versión nueva que se corta: el siguiente intento no repite lo que ya bajó
      await update(8); FAIL.add('js/ice.js');
      assert.deepEqual((await seen(async () => { assert.equal(await search(), 'offline'); })).filter(f => f !== 'sw.js').sort(), ['app.css', 'js/ice.js']);
      FAIL.clear();
      // (aquí las huellas de sw.js son las de verdad: con las inventadas de antes nada valdría)
      const css = shortHash(await readFile(join(ROOT, 'app.css')));
      await update(8, s => s.replace('"app.css": "v8"', `"app.css": "${css}"`));
      assert.deepEqual((await seen(async () => { assert.equal(await search(), 'ready'); })).filter(f => f !== 'sw.js'), ['js/ice.js'], 'app.css ya estaba');
      // los datos que se pongan al día mientras espera no se pierden al aceptarla
      const later = '[1]\n'; OVERRIDE.set('data/map.json', later); OVERRIDE.set('data/huellas.json', JSON.stringify({...h, 'data/map.json': shortHash(later)}));
      await newList(); assert.equal(await readMap(), later);
      // cambiar de idioma con esa versión ya descargada: al aceptarla, sus textos siguen ahí sin conexión
      await p.evaluate(async () => (await import('./js/i18n.js')).chooseLang('fr'));
      await ctx.setOffline(true); await accept(8);
      assert.equal(await p.evaluate(() => document.documentElement.lang), 'fr');
      assert.equal(await readMap(), later);
      assert.ok((await cached()).includes('data/db/europa.fr.json'), 'y los textos de sus regiones');
      await ctx.setOffline(false);
      // y la siguiente ya solo lleva el francés
      await update(9); assert.equal(await search(), 'ready'); await accept(9);
      assert.deepEqual(langs(await cached()), ['fr']);
      // un idioma que no está en el móvil, sin conexión: sigue en el que estaba y lo dice
      await ctx.setOffline(true); await p.evaluate(() => { location.hash = '#ajustes'; }); await p.waitForSelector('[data-ch=lang]', {state: 'attached'});
      await p.evaluate(() => { const s = document.querySelector('[data-ch=lang]'); s.value = 'de'; s.dispatchEvent(new Event('change', {bubbles: true})); });
      await p.waitForFunction(() => /Sans connexion, impossible de télécharger les textes/.test(document.querySelector('#toast').textContent), null, {timeout: 10000});
      assert.equal(await p.evaluate(() => document.documentElement.lang), 'fr');
      await open(); assert.equal(await p.evaluate(() => document.documentElement.lang), 'fr', 'y al volver a abrirla');
      // al volver la conexión, sin recargar, ya se puede (el navegador recuerda el import() que falló); si faltan los textos de la base, no
      const pickDe = () => p.evaluate(async () => (await import('./js/i18n.js')).chooseLang('de'));
      assert.equal(await pickDe(), false); await ctx.setOffline(false); FAIL.add('data/db/core.de.json');
      assert.equal(await pickDe(), false, 'a medias, no'); assert.equal(await p.evaluate(() => document.documentElement.lang), 'fr');
      FAIL.clear(); assert.equal(await pickDe(), true); assert.equal(await p.evaluate(() => document.documentElement.lang), 'de');
      await p.evaluate(async () => (await import('./js/i18n.js')).chooseLang('fr'));
      // textos de la versión anterior en la caché de esta (activate los trae si el idioma se eligió con esta ya descargada): con red, los de ahora
      const oldTexts = () => p.evaluate(async () => { const n = (await caches.keys()).find(k => k.startsWith('xeito-overland-v')), c = await caches.open(n); return (await c.match('locales/fr.json')).headers.get('x-huella'); });
      const now = await oldTexts();
      await p.evaluate(async () => { const n = (await caches.keys()).find(k => k.startsWith('xeito-overland-v')), c = await caches.open(n), r = await c.match('locales/fr.json'); await c.put('locales/fr.json', new Response(await r.text(), {headers: {'content-type': 'application/json', 'x-huella': 'vieja'}})); });
      await open(); assert.equal(await oldTexts(), now, 'los textos se ponen al día');
      // si lo publicado ya es de otra versión, se piden una vez y no en cada arranque
      await p.evaluate(async () => { const n = (await caches.keys()).find(k => k.startsWith('xeito-overland-v')), c = await caches.open(n), r = await c.match('locales/fr.json'); await c.put('locales/fr.json', new Response(await r.text(), {headers: {'content-type': 'application/json', 'x-huella': 'vieja'}})); });
      OVERRIDE.set('locales/fr.json', await readFile(join(ROOT, 'locales/fr.json'), 'utf8') + ' ');
      assert.ok((await seen(open)).includes('locales/fr.json')); await p.waitForTimeout(500);
      assert.ok(!(await seen(open)).includes('locales/fr.json'), 'la segunda vez, de la copia');
    } finally { OVERRIDE.clear(); FAIL.clear(); SEEN.files = null; await ctx.close(); await rm(dir, {recursive: true, force: true}); }
  });

  await ok('iPhone: botón «Instalar app» lleva a los pasos de Safari; instalada no sale', async () => {
    const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, userAgent: UA, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage();
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    try {
      await p.goto(URL0 + '#panel'); await started(p); await p.waitForTimeout(500);
      // sin instalar, «Instalar» no empuja fuera ⚙ ni «?» y el escenario se lee: a 390 y 320 px, en español y en alemán (C-01, C-04)
      const fits = () => p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect();
        return {inst: r('#instBtn').width, help: r('#helpBtn').right <= innerWidth, set: r('#setBtn').right <= innerWidth, scn: r('#scnSel').width}; });
      for (const [w, lang] of [[390, 'es'], [320, 'es'], [320, 'de']]) {
        await p.setViewportSize({width: w, height: 700});
        if (lang !== 'es') { await p.evaluate(async l => { await (await import('./js/i18n.js')).chooseLang(l); }, lang); await p.reload(); await started(p); await p.waitForTimeout(500); }
        const f = await fits();
        assert.ok(f.inst > 0 && f.inst <= 40 && f.help && f.set && f.scn >= 100, `cabecera a ${w} px en ${lang}: ${JSON.stringify(f)}`);
      }
      await p.evaluate(async () => { await (await import('./js/i18n.js')).chooseLang(''); }); await p.reload(); await started(p); await p.waitForTimeout(500);
      await p.setViewportSize({width: 390, height: 844});
      await p.click('#instBtn'); await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => location.hash), '#ajustes');
      const card = await p.textContent('#instalar + .card');
      assert.match(card, /Añadir a pantalla de inicio/); assert.match(card, /7 días/);
      assert.ok(await p.evaluate(() => document.querySelector('#instalar').getBoundingClientRect().top < innerHeight), 'se ve el apartado');
      // abierta desde la pantalla de inicio (navigator.standalone): ni botón ni pasos
      await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', {value: true}));
      await p.reload(); await started(p); await p.waitForTimeout(500);
      assert.ok(await p.locator('#instBtn').isHidden());
      assert.match(await p.textContent('#instalar + .card'), /app instalada/);
      assert.deepEqual(errs, []);
    } finally { await ctx.close(); }
  });

  await ok('foro: oculto sin dirección; con ella, enlaces y últimos temas que ajustan su altura', async () => {
    const FORO = 'https://foro.example';
    const setUrl = url => page.evaluate(async u => { (await import('./js/model.js')).DB.forum.url = u; (await import('./js/events.js')).render(); }, url);
    await go('panel');
    const real = await page.evaluate(async () => (await import('./js/model.js')).DB.forum.url);
    assert.match(real, /^https:\/\//, 'la base trae la dirección del foro');
    await setUrl(''); await go('ajustes');
    assert.ok(!(await page.$$eval('#tabs a', a => a.map(x => x.textContent))).includes('Foro'), 'sin dirección no sale en el menú');
    assert.ok(await page.locator('#forumBtn').isHidden(), 'ni el botón 💬');
    await go('foro'); assert.match(await page.textContent('main'), /todavía no está abierto/);
    // imitación del listado incrustable de Discourse: avisa de su altura al marco como lo hace el real
    await page.route(FORO + '/embed/topics**', r => r.fulfill({contentType: 'text/html', body:
      `<div style="height:640px"><a target="_parent" href="${FORO}/t/1">Tema</a></div><script>parent.postMessage({type: 'discourse-resize', embedId: new URLSearchParams(location.search).get('discourse_embed_id'), height: 640}, '*')</script>`}));
    try {
      await setUrl(FORO + '/');
      await page.waitForTimeout(300);
      assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Foro', 'Ajustes', 'Ayuda']);
      await page.setViewportSize({width: 320, height: 640});
      assert.equal(new Set(await page.$$eval('#tabs a', a => a.map(x => Math.round(x.getBoundingClientRect().top)))).size, 1, 'pestañas en una línea a 320 px');
      await page.setViewportSize({width: 400, height: 850});
      assert.equal(await page.getAttribute('main a.pri', 'href'), FORO, 'sin barra final');
      assert.equal(await page.getAttribute('main a[href$="/privacy"]', 'target'), '_blank');
      // botón 💬 de la cabecera desde otra pantalla, y enlace a la categoría del tema
      await go('fronteras');
      assert.ok(await page.locator('#forumBtn').isVisible());
      assert.equal(await page.getAttribute('main .ask-forum a', 'href'), FORO + '/c/fronteras-y-papeles/5');
      assert.equal(await page.getAttribute('main .ask-forum a:nth-of-type(2)', 'href'), FORO + '/search?q=' + encodeURIComponent('#fronteras-y-papeles tags:camiones,buses order:latest'), 'y los temas de su tipo de vehículo');
      // instalada: el foro se abre en la misma ventana (Android e iOS lo ponen encima de la app)
      await page.evaluate(async () => { Object.defineProperty(navigator, 'standalone', {value: true, configurable: true}); (await import('./js/events.js')).render(); });
      assert.equal(await page.getAttribute('main .ask-forum a', 'target'), null);
      await page.evaluate(async () => { delete navigator.standalone; (await import('./js/events.js')).render(); });
      assert.equal(await page.getAttribute('main .ask-forum a', 'target'), '_blank');
      await page.click('#forumBtn'); await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => location.hash), '#foro');
      const src = await page.getAttribute('iframe.forum-list', 'src');
      assert.match(src, /^https:\/\/foro\.example\/embed\/topics\?discourse_embed_id=de-viajar&/);
      assert.match(await page.textContent('main'), /🚚 Temas de camiones y buses/);
      await page.waitForFunction(() => document.querySelector('iframe.forum-list')?.style.height === '640px', null, {timeout: 3000});
      await page.context().setOffline(true); await page.evaluate(async () => (await import('./js/events.js')).render());
      assert.ok(!(await page.$('iframe.forum-list')), 'sin conexión no se intenta cargar');
      assert.match(await page.textContent('main'), /Sin conexión/);
    } finally {
      await page.context().setOffline(false); await page.unroute(FORO + '/embed/topics**');
      await setUrl(real);
    }
  });

  await ok('campos numéricos: vacío o absurdo avisa y deja el valor anterior (consumo, factor, hipótesis)', async () => {
    const toastNow = () => page.textContent('#toast');
    await go('vehiculo');
    const cons = page.locator('input[data-k=cons]');
    await cons.fill(''); await cons.press('Tab'); await page.waitForTimeout(300);
    assert.match(await toastNow(), /no puede quedar vacío/);
    assert.equal(await page.inputValue('input[data-k=cons]'), '22', 'vuelve el valor anterior');
    assert.doesNotMatch(await page.textContent('main'), /NaN|Infinity/);
    const arena = page.locator('input[data-k=arena]');
    await arena.fill('0'); await arena.press('Tab'); await page.waitForTimeout(300);
    assert.match(await toastNow(), /entre 0,1 y 10/);
    assert.equal(await page.inputValue('input[data-k=arena]'), '1,6');
    await go('presupuesto');
    const fuel = page.locator('input[data-ch=margin][data-h=opt][data-k=fuel]');
    await fuel.fill(''); await fuel.press('Tab'); await page.waitForTimeout(300);
    await page.click('h1'); await page.waitForTimeout(300); // al salir de la fila, vuelve el valor anterior
    assert.equal(await fuel.inputValue(), '5', 'los 0,95 de serie, en palabras: 5 % menos');
    const sign = page.locator('select[data-ch=marginSign][data-h=opt][data-k=fuel]'), saved = () => page.evaluate(async () => (await import('./js/model.js')).S.settings.hyp.opt.fuel);
    assert.equal(await sign.inputValue(), '1');
    await fuel.fill('12,5'); await fuel.press('Tab'); await page.waitForTimeout(300); assert.equal(await saved(), 0.875);
    await sign.selectOption('0'); await page.waitForTimeout(300); assert.equal(await saved(), 1.125, 'un 12,5 % más');
    // del número a la lista sin que se cierre: no se repinta hasta salir de la fila
    await sign.selectOption('1'); await fuel.fill('120'); await fuel.press('Tab'); await page.waitForTimeout(300);
    assert.equal(await fuel.inputValue(), '120', 'un 120 % menos no puede ser: avisa y espera'); assert.equal(await saved(), 0.875);
    await sign.selectOption('0'); await page.waitForTimeout(300); assert.equal(await saved(), 2.2, 'un 120 % más, sí');
    await sign.selectOption('1');
    await fuel.fill('5'); await fuel.press('Tab'); await page.waitForTimeout(300); assert.equal(await saved(), 0.95);
    // una línea por partida y ninguna a 0 €
    assert.ok(!(await page.$$eval('table.bud tbody tr', rs => rs.slice(0, -1).map(r => r.textContent.replace(/[^\d€]/g, '')))).some(x => /^0€$/.test(x)));
  });

  await ok('Países: España, Portugal, Francia y Andorra se pueden consultar', async () => {
    await go('paises');
    await page.selectOption('select[data-ch=country]', 'PT'); await page.waitForTimeout(300);
    const t = await page.textContent('main');
    assert.match(t, /Ficha de país/);
    assert.ok(await page.locator('main .card').count() > 1, 'con sus datos');
    await page.selectOption('select[data-ch=country]', 'MA'); await page.waitForTimeout(200);
  });

  await ok('nacionalidad: se cambia en Ajustes y avisa si no hay datos de visado', async () => {
    await go('ajustes');
    await page.selectOption('select[data-s=nationality]', 'BE'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /No hay datos de visado para pasaporte de Bélgica/);
    await page.selectOption('select[data-s=nationality]', 'ES'); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('main'), /No hay datos de visado/);
  });

  await ok('tu moneda: paréntesis en las cifras, conversión al apuntar y calculadora de cambio', async () => {
    await go('hoy');
    await page.selectOption('#q_cur', 'MAD'); await page.fill('#q_amt', '110');
    assert.match(await page.textContent('#qf [data-conv=out]'), /^≈ [\d,]+ €$/, 'al escribir sale en euros');
    await page.click('#qf [data-act=calcFrom]'); await page.waitForTimeout(300);
    assert.ok(await page.locator('#fxcalc[open]').count(), 'la calculadora se abre');
    assert.equal(await page.inputValue('#cx_amt'), '110');
    assert.match(await page.textContent('#cx_out'), /110,00 MAD = [\d,]+ €/);
    await page.click('[data-act=calcSwap]'); await page.fill('#cx_amt', '10'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#cx_out'), /10,00 € = [\d,]+ MAD/);
    assert.equal(await page.locator('#fxcalc .fxq > div').count(), 8, 'tabla rápida');
    // con el dólar como tu moneda (cambio puesto a mano: la prueba no tiene red), las cifras en euros llevan su paréntesis
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.live.fx.USD = {rate: 1.1, date: '2026-12-13', src: 'Prueba', url: ''}; await save(); });
    await go('ajustes');
    await page.selectOption('select[data-ch=homeCur]', 'USD'); await page.waitForTimeout(300);
    assert.match(await page.textContent('main'), /1 € = 1,1000 USD · Prueba/);
    await go('panel');
    assert.match(await page.textContent('main'), /€ \(≈ [\d.]+ USD\)/);
    await page.evaluate(async () => { const {S, save} = await import('./js/model.js'); S.settings.homeCur = 'EUR'; delete S.live.fx.USD; await save(); });
  });

  await ok('relieve: «Calcular km reales» trae el perfil de altura (OSRM y, con las teselas caídas, Open-Meteo), con cifras, perfil y aviso', async () => {
    // Marrakech → Tizi n'Tichka (2.200 m) → Ouarzazate, con alturas según la longitud
    const line = [[-7.99, 31.63], [-7.4, 31.29], [-6.9, 30.92]], alt = lon => lon < -7.4 ? 450 + (lon + 7.99) / 0.59 * 1750 : 2200 - (lon + 7.4) / 0.5 * 1050;
    await page.route('https://router.project-osrm.org/**', r => r.fulfill({contentType: 'application/json', body: JSON.stringify({routes: [{distance: 196000, duration: 14400, geometry: {coordinates: line}}]})}));
    await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', r => r.fulfill({status: 503, body: 'caído'})); // así sale de Open-Meteo, con alturas a medida
    await page.route('https://api.open-meteo.com/v1/elevation**', r => {
      const q = new URL(r.request().url()).searchParams;
      return r.fulfill({contentType: 'application/json', body: JSON.stringify({elevation: q.get('longitude').split(',').map(x => Math.round(alt(+x)))})});
    });
    const before = await page.evaluate(async () => { const M = await import('./js/model.js'), sc = M.scn(); const old = structuredClone(sc.legs);
      sc.legs = [{a: 'RAK', b: 'OZZ', terrain: 'montana', km: null, toll: null, ferryEur: null}]; delete M.S.live.osrm['RAK>OZZ']; delete M.S.live.osrm['OZZ>RAK']; return old; });
    // las descargas de alturas de las pruebas anteriores (sin red) cuentan para el límite por minuto: aquí no se espera
    await page.evaluate(async () => { (await import('./js/elevnet.js')).ELEVATION_LIMIT.perMin = 1e6; });
    await go('ruta');
    assert.match(await page.textContent('main'), /Aún no hay perfil de altura/);
    // el botón va encima de las paradas, con la cuenta, para no tener que bajar al final con muchas
    assert.ok(await page.evaluate(() => !!(document.querySelector('[data-act=legsReal]').compareDocumentPosition(document.querySelector('.stoplist')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'botón encima de las paradas');
    assert.match(await page.textContent('main .actbar'), /0 de 1 tramo con km reales por carretera · 1 estimado/);
    await page.click('[data-act=legsReal]');
    await page.waitForFunction(() => /1 de 1 tramo con km reales/.test(document.querySelector('main .actbar')?.textContent), null, {timeout: 15000});
    await page.waitForSelector('main details.card summary:has-text("Marrakech → Ouarzazate")', {timeout: 15000});
    const main = await page.textContent('main');
    assert.match(main, /↗ 1[67]\d\d m/, 'subida acumulada');
    assert.match(main, /21\d\d m.*techo, en Marrakech → Ouarzazate/s);
    assert.match(main, /Copernicus DEM GLO-90/);
    await page.click('main details.card summary:has-text("Marrakech → Ouarzazate")');
    assert.equal(await page.locator('main svg.profile').count(), 1);
    if (SHOTS) await page.locator('main h2:has-text("Relieve")').evaluate(h => h.scrollIntoView());
    if (SHOTS) await page.screenshot({path: SHOTS + '/relieve-ruta.png'});
    assert.match(await page.textContent('main'), /1 tramo calculado como coche \(OSRM\): no tiene en cuenta tus 3,5 m de alto ni tus 10 t/, 'el camión, avisado de que OSRM es de coche (B-03), en Ruta');
    await go('panel'); // la siguiente prueba abre Ruta: que no esté ya en ella
    assert.match(await page.textContent('main'), /subida acumulada · techo 21\d\d m/);
    assert.match(await page.textContent('main'), /1 tramo calculado como coche/, 'y en el Panel');
    await page.unroute('https://router.project-osrm.org/**'); await page.unroute('https://api.open-meteo.com/v1/elevation**'); await page.unroute('https://s3.amazonaws.com/elevation-tiles-prod/**');
    await page.evaluate(async legs => { (await import('./js/model.js')).scn().legs = legs; }, before);
  });

  await ok('relieve: las alturas salen de las teselas PNG de AWS leídas en el navegador, sin tocar Open-Meteo', async () => {
    // tesela simulada pintada con un solo color: 130 × 256 + 188 + 102 / 256 − 32768 = 700,4 m
    let metered = 0;
    await page.route('https://api.open-meteo.com/v1/elevation**', r => { metered++; return r.fulfill({status: 503, body: 'caído'}); });
    await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', async r => {
      const b64 = await page.evaluate(async () => { const c = new OffscreenCanvas(256, 256), x = c.getContext('2d'); x.fillStyle = 'rgb(130,188,102)'; x.fillRect(0, 0, 256, 256);
        const u = new Uint8Array(await (await c.convertToBlob({type: 'image/png'})).arrayBuffer()); let s = ''; u.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); });
      return r.fulfill({contentType: 'image/png', body: Buffer.from(b64, 'base64'), headers: {'Access-Control-Allow-Origin': '*'}});
    });
    const res = await page.evaluate(async () => (await import('./js/elevnet.js')).elevations([{lat: 12.5, lon: 40.1}, {lat: 12.501, lon: 40.1}]));
    assert.deepEqual(res, {z: [700, 700], src: 'terrain'}); assert.equal(metered, 0);
    await page.unroute('https://api.open-meteo.com/v1/elevation**'); await page.unroute('https://s3.amazonaws.com/elevation-tiles-prod/**');
  });
};
