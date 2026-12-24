// Pruebas de pantalla: Apoyo, Pro, administrador, fotos en binario, idiomas, privacidad y pantallas grandes.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {HF0, ROOT, URL0, allTabs, assert, browser, errors, gc, go, join, ok, page, readFile, send, pick, openFolds, openExample, started} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await ok('apoya Xeito Overland: línea ☕ discreta, colores con código de apoyo (enlace) y sin conexión no falla', async () => {
    const code = (await readFile(join(ROOT, 'tests/fixtures/codigo-apoyo.txt'), 'utf8')).trim();
    const colores = () => page.evaluate(() => document.documentElement.dataset.colores || 'mar');
    await go('ajustes');
    await page.evaluate(async () => { const a = await import('./js/apoyo.js'); a.forget(); localStorage.removeItem('xo.colores'); a.DONATE.url = 'https://example.org/cafe'; a.DONATE.name = 'Prueba'; });
    // sin código: las gamas de apoyo no salen ni se anuncian (hasta tenerlo todo preparado) y se ve Mar
    await go('panel'); await go('ajustes');
    assert.equal(await page.locator('[data-act=colors]').count(), 0);
    assert.doesNotMatch(await page.textContent('#main'), /colores extra|Gracias a/);
    assert.equal(await colores(), 'mar');
    // línea al pie de cada pantalla (no en Ajustes), al final del todo y fuera de los bloques plegados
    assert.equal(await page.locator('.apoyo-pie').count(), 0, 'en Ajustes no: tiene su bloque');
    for (const tab of ['panel', 'gastos', 'ayuda']) {
      await go(tab);
      assert.equal(await page.locator('#main > .apoyo-pie').count(), 1, tab);
      assert.ok(await page.evaluate(() => document.querySelector('#main > .apoyo-pie').getBoundingClientRect().height < 80), `${tab}: una línea`);
    }
    // sin conexión: avisa y no abre nada
    // se guardan todos los avisos: uno de una actualización en segundo plano («Actualizado…») puede llegar justo después
    await page.evaluate(() => { window.e2eToasts = []; const el = document.querySelector('#toast');
      new MutationObserver(() => window.e2eToasts.push(el.textContent)).observe(el, {childList: true, characterData: true, subtree: true}); });
    await page.context().setOffline(true);
    await page.click('.apoyo-pie [data-act=donate]'); await page.waitForTimeout(200);
    assert.ok((await page.evaluate(() => window.e2eToasts)).some(x => /Sin conexión/.test(x)), 'avisa sin conexión');
    await page.context().setOffline(false);
    // no se puede quitar: sin ✕ ni casilla, y si un móvil la tenía quitada (versión anterior), vuelve a salir
    await page.evaluate(() => localStorage.setItem('xo.apoyo.pie', 'no')); await page.reload(); await started(); await page.waitForTimeout(800);
    await go('panel');
    assert.equal(await page.locator('#main > .apoyo-pie').count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.apoyo.pie')), null);
    assert.equal(await page.locator('.apoyo-pie button').count(), 1, 'solo «Invitar a un café»');
    // el enlace del autor aplica el código, lleva a Ajustes y desbloquea los colores; al volver a abrir siguen
    await page.goto(URL0 + '#apoyo=' + code); await page.waitForFunction(() => location.hash === '#ajustes', null, {timeout: 5000});
    await page.waitForSelector('#apoyo ~ .card', {timeout: 5000});
    assert.match(await page.textContent('#main'), /Gracias, Prueba/);
    await page.click('[data-act=colors][data-v=desierto]'); await page.waitForTimeout(200);
    assert.equal(await colores(), 'desierto');
    const bar = await page.evaluate(() => document.querySelector('meta[name=theme-color]').content);
    assert.ok(['#b4532a', '#0f1113'].includes(bar), bar);
    await page.reload(); await started(); await page.waitForTimeout(800);
    assert.equal(await colores(), 'desierto');
    await go('panel');
    assert.equal(await page.locator('.apoyo-pie').count(), 0, 'a quien apoya no se le ofrece');
    // un código falso no vale; quitar el código vuelve a Mar sin olvidar la elección
    await go('ajustes');
    await page.fill('[data-ch=apoyoCode]', code.slice(0, -3) + 'AAA'); await page.dispatchEvent('[data-ch=apoyoCode]', 'change'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#toast'), /no es válido/);
    await page.click('[data-act=apoyoForget]'); await page.waitForTimeout(200);
    assert.equal(await colores(), 'mar');
    assert.equal(await page.evaluate(() => localStorage.getItem('xo.colores')), 'desierto');
    await page.evaluate(() => { localStorage.removeItem('xo.colores'); });
  });

  await ok('Xeito Pro apagada: código anónimo del móvil en Ajustes; un Pro de otro móvil no vale; encendida, la versión gratis limita los escenarios', async () => {
    await go('ajustes');
    const dev = await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId());
    assert.match(dev, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.ok((await page.textContent('#apoyo ~ .card')).includes(dev), 'el código del móvil se ve para mandarlo al autor');
    await page.reload(); await started(); await page.waitForTimeout(800);
    assert.equal(await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId()), dev, 'el mismo al volver a abrir');
    // Pro para otro móvil (firmado con una clave de prueba: aquí basta con que se rechace por el móvil antes que por la firma no)
    const why = await page.evaluate(async d => { const a = await import('./js/apoyo.js'); return a.problem('x.y', {v: 1, n: 'A', p: ['pro'], i: '2026-12-17', d}); }, dev === 'ABCD-2345' ? 'WXYZ-6789' : 'ABCD-2345');
    assert.equal(why, 'device');
    // apagada: crear escenarios no tiene límite
    await go('escenarios');
    const n0 = await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length);
    await pick('[data-act=scnDup]'); await page.waitForTimeout(200); await go('escenarios');
    await pick('[data-act=scnDup]'); await page.waitForTimeout(200); await go('escenarios');
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 2);
    // encendida (solo en la prueba): no deja pasar de 2 y avisa, sin borrar los que ya hay
    await page.evaluate(async () => (await import('./js/apoyo.js')).setProOn(true));
    await pick('[data-act=scnDup]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#toast'), /versión gratis permite 2 escenarios/);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.scenarios.length), n0 + 2, 'no se quita ninguno');
    await page.evaluate(async () => { (await import('./js/apoyo.js')).setProOn(false); const m = await import('./js/model.js'); m.S.scenarios.splice(-2); m.S.active = m.S.scenarios[0].id; });
  });

  await ok('🔑 administrador: entra con la clave, ve la app como gratis o Pro, regala y anula códigos, Pro y aviso para todos, incidencias de GitHub, usuarios, técnico y sale', async () => {
    // clave de prueba: la pública de la app se cambia solo en esta página para no usar la de verdad
    await page.evaluate(async () => {
      const a = await import('./js/apoyo.js'), pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
      const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
      Object.assign(a.PUBLIC_KEY, {x: priv.x, y: priv.y}); a.forget(); a.leaveAdmin(); window.__priv = JSON.stringify(priv);
    });
    await go('ajustes');
    assert.equal(await page.locator('#admin').count(), 0, 'sin clave no sale');
    await page.evaluate(() => { const el = document.querySelector('[data-ch=apoyoCode]'); el.value = window.__priv; el.dispatchEvent(new Event('change', {bubbles: true})); });
    await page.waitForSelector('#admin', {timeout: 5000});
    assert.match(await page.textContent('#toast'), /Modo administrador/);
    const apoyo = () => page.evaluate(async () => { const a = await import('./js/apoyo.js'); a.setProOn(true); const r = {excel: a.has('excel'), esc: a.canAdd('escenarios', 5), colores: a.has('colores')}; a.setProOn(false); return r; });
    assert.deepEqual(await apoyo(), {excel: true, esc: true, colores: true}, 'administrador: todo');
    await page.click('[data-act=adminView][data-v=gratis]'); await page.waitForTimeout(200);
    assert.deepEqual(await apoyo(), {excel: false, esc: false, colores: false}, 'como usuario gratis');
    assert.equal(await page.locator('[data-act=adminView][data-v=gratis][aria-pressed=true]').count(), 1);
    await page.click('[data-act=adminView][data-v=pro]'); await page.waitForTimeout(200);
    assert.deepEqual(await apoyo(), {excel: true, esc: true, colores: true}, 'como usuario Pro');
    await page.click('[data-act=adminView][data-v=""]'); await page.waitForTimeout(200);
    // regalar Pro: sin código de móvil avisa; con el de este móvil queda en la lista, y pegando el anterior, ese se anulará
    await page.evaluate(async () => { const A = await import('./js/admin.js'); for (const g of A.gifts()) A.removeGift(g.id);
      window.__opened = []; window.open = u => { window.__opened.push(u); }; navigator.clipboard.writeText = async x => { window.__clip = x; }; });
    const gifts = () => page.evaluate(async () => (await import('./js/admin.js')).gifts());
    const dev = await page.evaluate(async () => (await import('./js/apoyo.js')).deviceId());
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro');
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(300);
    assert.match(await page.textContent('#toast'), /código del móvil/);
    assert.equal((await gifts()).length, 0);
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro'); await page.fill('#apoyo_dev', dev.toLowerCase().replace('-', ''));
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(500);
    const [first] = await gifts();
    assert.equal(first.n, 'Ana'); assert.equal(first.d, dev); assert.deepEqual(first.p, ['pro']);
    assert.match(first.link, /#apoyo=/);
    assert.match(await page.textContent('.admin-gifts'), /Ana.*Pro/);
    assert.match(await page.textContent('#admin ~ .card'), /Nada pendiente/);
    const old = first.link.split('#apoyo=')[1];
    await page.fill('#apoyo_name', 'Ana'); await page.selectOption('#apoyo_kind', 'pro'); await page.fill('#apoyo_dev', dev); await page.fill('#apoyo_old', first.link);
    await page.click('[data-sub=apoyoMake] button:not([type=button])'); await page.waitForTimeout(500);
    const id = await page.evaluate(async c => (await import('./js/apoyo.js')).codeId(c), old);
    assert.equal((await gifts()).length, 2);
    assert.match(await page.textContent('.admin-gifts'), /se anulará al publicar/);
    assert.match(await page.textContent('#admin ~ .card'), /cambios sin publicar/);
    // lista: copiar el enlace, anular y quitar
    await page.click(`[data-act=adminGiftCopy][data-id="${(await gifts())[0].id}"]`); await page.waitForTimeout(200);
    await page.click(`[data-act=adminGiftRevoke][data-id="${(await gifts())[0].id}"]`); await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-act=adminGiftRevoke]').count(), 0, 'los dos se anularán');
    page.once('dialog', d => d.accept()); await page.click(`[data-act=adminGiftDel][data-id="${id}"]`); await page.waitForTimeout(200);
    assert.equal((await gifts()).length, 1);
    // para todos: Pro encendida y aviso; publicar copia el archivo entero y abre el editor de GitHub; descartar lo deja como estaba
    await page.click('[data-act=adminPro][data-v=true]'); await page.waitForTimeout(200);
    await page.fill('#admin_aviso', 'Frontera de prueba cerrada'); await page.check('#admin_grave');
    await page.click('[data-sub=adminNotice] button:not([type=button])'); await page.waitForTimeout(200);
    await page.click('[data-act=adminPublish]'); await page.waitForTimeout(300);
    const pub = await page.evaluate(() => ({clip: JSON.parse(window.__clip), opened: window.__opened.at(-1)}));
    assert.equal(pub.clip.pro, true);
    assert.deepEqual(pub.clip.aviso, {texto: 'Frontera de prueba cerrada', hasta: '', grave: true});
    assert.ok(pub.clip.anulados.includes(id));
    assert.match(pub.opened, /github\.com\/laranxo\/viajar\/edit\/main\/data\/pro\.json/);
    await page.click('[data-act=adminNoticeOff]'); await page.waitForTimeout(200);
    assert.equal(await page.inputValue('#admin_aviso'), '');
    // «Actualizar» lo técnico: la fecha de los mapas es la de la copia (el índice de prueba dice 20260101). Con red solo al
    // pulsar: lo demás que actualiza tiene sus pruebas
    const tech = await page.evaluate(async url => {
      const {S} = await import('./js/model.js'), old = S.settings.mapsUrl;
      let n = 0;
      S.settings.mapsUrl = url;
      Object.defineProperty(navigator, 'onLine', {configurable: true, get: () => !n++});
      document.querySelector('[data-act=adminUpdate]').click();
      for (let i = 0; i < 50 && n < 2; i++) await new Promise(r => setTimeout(r, 100));
      delete navigator.onLine; S.settings.mapsUrl = old;
      (await import('./js/events.js')).render();
      return document.querySelector('#main').textContent;
    }, HF0 + 'resolve/main');
    assert.match(tech, /mapas del 1 ene 2026|mapas del 0?1[/-]0?1[/-]2026/);
    await page.click('[data-act=adminDiscard]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#admin ~ .card'), /Nada pendiente/);
    // el aviso publicado sale arriba del Panel (en rojo si es grave) y no después de su fecha
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({aviso: {texto: 'Aviso para todos de prueba', grave: true}}));
    await go('panel');
    assert.match(await page.textContent('.aviso-todos.bad'), /Aviso para todos de prueba/);
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({aviso: {texto: 'Viejo', hasta: '2020-01-01'}}));
    await go('ajustes'); await go('panel');
    assert.equal(await page.locator('.aviso-todos').count(), 0);
    await page.evaluate(async () => (await import('./js/apoyo.js')).setRemote({}));
    await go('ajustes');
    // contenido: incidencia ya rellena (vacía avisa); y desde «Sugerir o avisar», también a GitHub
    await page.click('[data-sub=adminIssue] button'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#toast'), /país o el detalle/);
    await page.selectOption('#admin_ikind', 'pais'); await page.fill('#admin_ititle', 'Mauritania'); await page.fill('#admin_ibody', 'Fuente: prueba');
    await page.click('[data-sub=adminIssue] button'); await page.waitForTimeout(200);
    const issue = new URL(await page.evaluate(() => window.__opened.at(-1)));
    assert.equal(issue.pathname, '/laranxo/viajar/issues/new');
    assert.equal(issue.searchParams.get('title'), '[país nuevo] Mauritania');
    assert.ok(await page.locator('#admin ~ .card a[href$="/issues"]').count());
    await page.evaluate(async () => (await import('./js/feedback.js')).openFeedback('dato', 'Gasóleo en Marruecos'));
    await page.fill('#fb_text', 'Precio viejo'); await page.click('[data-fbsend=github]'); await page.waitForTimeout(200);
    const fbIssue = new URL(await page.evaluate(() => window.__opened.at(-1)));
    assert.equal(fbIssue.searchParams.get('labels'), 'dato dudoso');
    assert.match(fbIssue.searchParams.get('body'), /Gasóleo en Marruecos[\s\S]*Precio viejo/);
    // usuarios: con el contador de GoatCounter (simulado) salen las cifras; si no responde, la nota para activarlo
    if (await page.evaluate(async () => (await import('./js/stats.js')).statsCode())) {
      await page.route(/goatcounter\.com\/counter\//, r => r.request().url().includes('usuario-mes') ? r.abort() : r.fulfill({json: {count: r.request().url().includes('usuario-dia') ? '3' : '1,204'}}));
      await page.click('[data-act=adminCounts]'); await page.waitForTimeout(500);
      assert.match(await page.textContent('#admin ~ .card'), /Hoy 3 · esta semana 1204 · este mes —/);
      assert.match(await page.textContent('#admin ~ .card'), /Allow adding visitor counts/);
      await page.unroute(/goatcounter\.com\/counter\//);
    } else assert.match(await page.textContent('#admin ~ .card'), /no está activado/);
    // técnico: lleva a Conexiones (desplegado) y al registro de errores
    assert.match(await page.textContent('#admin ~ .card'), /Datos \d{4}-\d{2}-\d{2}/);
    await page.click('[data-act=adminGo][data-v=conexiones]'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.getElementById('conexiones').open), true);
    await page.click('[data-act=adminGo][data-v=movil]'); await page.waitForTimeout(300);
    await page.evaluate(async () => { const A = await import('./js/admin.js'); for (const g of A.gifts()) A.removeGift(g.id); });
    // el código Pro vale en este móvil y, anulado, ya no
    const r = await page.evaluate(async c => { const a = await import('./js/apoyo.js'); const ok = await a.useCode(c); a.setRevoked([a.codeId(c)]); const no = await a.useCode(c); a.setRevoked([]); a.forget(); return [ok.pro, no.error]; }, old);
    assert.deepEqual(r, [true, 'revoked']);
    // salir del modo administrador (con confirmación)
    page.once('dialog', d => d.accept());
    await page.click('[data-act=adminLeave]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#admin').count(), 0);
    assert.equal(await page.evaluate(async () => (await import('./js/apoyo.js')).isAuthor()), false);
    await page.evaluate(async k => Object.assign((await import('./js/apoyo.js')).PUBLIC_KEY, k), {x: 'YGZMIk8sC0CtKVIJuVmpXjhdoE7lwBK4Db6TEsexOc4', y: 'hqYsNX6IdkJptWIasogCinfZlZwO-b8oPBqFCjEYg1U'});
  });

  await ok('fotos en binario: las nuevas se guardan sin base64, las antiguas en base64 se pasan al leerlas y la copia sigue en base64', async () => {
    await go('gastos');
    const r = await page.evaluate(async () => {
      const store = await import('./js/store.js'), P = await import('./js/photos.js');
      const c = Object.assign(document.createElement('canvas'), {width: 2000, height: 1000});
      c.getContext('2d').fillRect(0, 0, 50, 50);
      const big = await new Promise(r => c.toBlob(r, 'image/png'));
      const small = await P.compress(big), bmp = await createImageBitmap(small);
      await P.putPhoto('e2e-new', small);
      const old = 'data:image/jpeg;base64,' + btoa('foto antigua');
      await store.set('img:e2e-old', old);
      const read = await P.getPhoto('e2e-old');
      const out = {
        type: small.type, w: bmp.width, h: bmp.height, newBin: (await store.get('img:e2e-new')).buf instanceof ArrayBuffer,
        oldText: await read.text(), oldNowBin: (await store.get('img:e2e-old')).buf instanceof ArrayBuffer,
        backup: await P.photosOf([{id: 'e2e-old', photo: true}, {id: 'e2e-new', photo: true}, {id: 'e2e-none', photo: false}])
      };
      P.showPhoto(small, 'prueba');
      return out;
    });
    assert.equal(r.type, 'image/jpeg');
    assert.deepEqual([r.w, r.h], [1280, 640], 'se reduce a 1280 px de lado');
    assert.ok(r.newBin, 'la nueva va en binario');
    assert.equal(r.oldText, 'foto antigua');
    assert.ok(r.oldNowBin, 'la antigua queda en binario tras leerla');
    assert.deepEqual(Object.keys(r.backup), ['e2e-old', 'e2e-new']);
    assert.equal(r.backup['e2e-old'], 'data:image/jpeg;base64,' + Buffer.from('foto antigua').toString('base64'));
    assert.match(r.backup['e2e-new'], /^data:image\/jpeg;base64,\/9j\//, 'la copia lleva el JPEG en base64');
    const img = page.locator('.photo-view img');
    await img.waitFor();
    assert.ok(await img.evaluate(i => i.decode().then(() => i.naturalWidth)) > 0, 'la foto se ve');
    await page.click('.photo-view');
    assert.equal(await page.locator('.photo-view').count(), 0);
    await page.evaluate(async () => { const P = await import('./js/photos.js'); await P.delPhoto('e2e-new'); await P.delPhoto('e2e-old'); });
  });
  await ok('idiomas: sale en el del móvil, se elige en Ajustes, cambia todo al momento (también los datos de los países), se recuerda y «Como el móvil» vuelve', async () => {
    const ctx = await browser.newContext({viewport: {width: 400, height: 850}, serviceWorkers: 'block', locale: 'en-GB'});
    const p = await ctx.newPage();
    await openFolds(p); // al entrar, todo sale plegado: las pruebas tocan lo de dentro
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    p.on('pageerror', e => errors.push(e.message));
    const look = async () => ({lang: await p.evaluate(() => document.documentElement.lang), h1: await p.textContent('main h1'),
      secs: await p.$$eval('#secs a', a => a.map(x => x.lastChild.textContent))});
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'en', h1: 'Settings', secs: ['Route', 'Trip', 'Money', 'Vehicle', 'Countries']});
    assert.match(await p.textContent('[data-ch=lang] option[value=""]'), /Same as the phone \(English\)/);
    await p.selectOption('[data-ch=lang]', 'fr'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'fr', h1: 'Réglages', secs: ['Itinéraire', 'Voyage', 'Argent', 'Véhicule', 'Pays']});
    assert.equal(await p.inputValue('[data-ch=lang]'), 'fr');
    await p.reload(); await started(p); await p.waitForTimeout(500);
    assert.equal((await look()).h1, 'Réglages', 'se recuerda al volver a abrir');
    await p.goto(URL0 + '#gastos'); await p.waitForTimeout(400);
    assert.match(await p.textContent('main'), /Dépenses/);
    // los datos de los países también (data/db.fr.json); las unidades se traducen al enseñarlas
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pc = await p.textContent('main');
    assert.match(pc, /Taux de change officiel/);
    assert.doesNotMatch(pc, /Tipo de cambio oficial|Se actualiza automáticamente|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    // alemán (pedido por Manu 2026-12-17): la app y los datos de los países (data/db.de.json)
    await p.selectOption('[data-ch=lang]', 'de'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'de', h1: 'Einstellungen', secs: ['Route', 'Reise', 'Geld', 'Fahrzeug', 'Länder']});
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pd = await p.textContent('main');
    assert.match(pd, /Offizieller Wechselkurs/);
    assert.doesNotMatch(pd, /Tipo de cambio oficial|Taux de change officiel|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    // italiano (pedido por Manu 2026-12-17): la app y los datos de los países (data/db.it.json)
    await p.selectOption('[data-ch=lang]', 'it'); await p.waitForTimeout(500);
    assert.deepEqual(await look(), {lang: 'it', h1: 'Impostazioni', secs: ['Percorso', 'Viaggio', 'Denaro', 'Veicolo', 'Paesi']});
    await p.goto(URL0 + '#paises'); await p.waitForTimeout(500);
    const pi = await p.textContent('main');
    assert.match(pi, /Tasso di cambio ufficiale/);
    assert.doesNotMatch(pi, /Tipo de cambio oficial|Offizieller Wechselkurs|\/persona\/día/);
    await p.goto(URL0 + '#ajustes'); await p.waitForTimeout(400);
    await p.selectOption('[data-ch=lang]', ''); await p.waitForTimeout(500);
    assert.equal((await look()).h1, 'Settings', '«Como el móvil» vuelve al inglés');
    await ctx.close();
  });
  await ok('móvil en vertical (360 px), en cada idioma: ninguna pantalla se sale a lo ancho, ni con todo desplegado y los menús ⋯ abiertos', async () => {
    const tabs = await allTabs();
    // en el móvil, algo más ancho que la pantalla agranda la página y todo se mueve a los lados (Manu lo vio en v2.158.0 por el menú ⋯);
    // el francés, el inglés, el alemán y el italiano tienen textos más largos que el español: cada idioma, con el móvil en ese idioma
    const bad = [];
    for (const locale of ['es-ES', 'en-GB', 'fr-FR', 'de-DE', 'it-IT']) {
      const ctx = await browser.newContext({viewport: {width: 360, height: 780}, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale});
      const p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      p.on('pageerror', e => errors.push(e.message));
      for (const t of tabs) {
        await p.goto(URL0 + '#' + t); await p.waitForTimeout(400);
        bad.push(...await p.evaluate(([t, l]) => {
          document.querySelectorAll('details').forEach(d => { d.open = true; });
          // lo que se sale por la derecha sin estar dentro de algo que se desplaza o recorta (tablas anchas, mapa, pestañas)
          const inBox = e => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
          // también el texto que no cabe en su caja (no cuenta en su tamaño, pero sí ensancha la página)
          const right = e => { const r = e.getBoundingClientRect(), own = getComputedStyle(e).overflowX === 'visible' && !e.matches('input, textarea, select');
            return r.width ? r.left + Math.max(r.width, own ? e.scrollWidth : 0) : 0; };
          // y en la cabecera y el menú de abajo, ningún nombre cortado con «…» (los del francés son más largos)
          const cut = [...document.querySelectorAll('.bar, #tabs a, #secs a')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => `${l} ${t}: «${e.textContent.trim()}» cortado`);
          return [...document.querySelectorAll('main *')].filter(e => right(e) > 361 && !inBox(e))
            .slice(0, 3).map(e => `${l} ${t}: ${e.tagName.toLowerCase()}.${e.className} (${Math.round(right(e))} px)`).concat(cut);
        }, [t, locale]));
      }
      await ctx.close();
    }
    assert.deepEqual(bad, []);
  });
  await ok('privacidad: el Panel avisa una vez, sin ventanas, de lo que la app hace sola al abrir', async () => {
    await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.settings.noticeOk = true; S.settings.privacyNoted = false; delete S.settings.autoUpdate; delete S.settings.autoTrace; });
    await go('ajustes'); await go('panel');
    await page.waitForSelector('[data-act=privacyOk]');
    assert.match(await page.textContent('main'), /no descarga nada sola al abrir[\s\S]*Actualizar ahora[\s\S]*Ajustes › Privacidad/);
    await page.click('[data-act=privacyOk]'); await page.waitForTimeout(300);
    assert.equal(await page.$('[data-act=privacyOk]'), null);
    await go('ajustes'); await go('panel');
    assert.equal(await page.$('[data-act=privacyOk]'), null, 'no vuelve a salir'); // i18n: no
  });

  await ok('política de privacidad: se abre desde Ajustes, cambia de idioma, vuelve a la app y cabe en 320 px', async () => {
    await go('ajustes');
    const size = page.viewportSize();
    await page.locator('main a[href="privacidad/index.html"]').first().click();
    await page.setViewportSize({width: 320, height: 640});
    for (const [name, title] of [[null, 'Política de privacidad'], ['English', 'Privacy policy'], ['Français', 'Politique de confidentialité'], ['Deutsch', 'Datenschutzerklärung'], ['Italiano', 'Informativa sulla privacy']]) {
      if (name) await page.click(`nav a:has-text("${name}")`);
      await page.waitForSelector(`h1:text-is("${title}")`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${title}: sin desbordar`);
    }
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('main')).maxWidth !== 'none'), true, 'con sus estilos');
    await page.setViewportSize(size);
    await page.click('.brand'); await started(page);
    assert.equal(page.context().pages().length, 1, 'en la misma ventana: no abre una segunda app');
    await go('ajustes');
  });

  await ok('privacidad: el contador anónimo avisa una vez por periodo, sin cookies; la casilla lo apaga y en pruebas no envía nada', async () => {
    assert.equal(gc.length, 0, 'en localhost, nada en todo el grupo');
    await go('ajustes');
    assert.ok(await page.isVisible('#privacidad'));
    assert.ok(await page.isChecked('[data-ch=statsOn]'), 'encendido de serie');
    // «Actualizar al abrir» y el recorrido real: APAGADOS de serie (Manu 2026-12-18); al volver la conexión no pide nada (A-18)
    assert.ok(!(await page.isChecked('[data-s=autoUpdate]'))); assert.ok(!(await page.isChecked('[data-s=autoTrace]')));
    await page.evaluate(async () => { await (await import('./js/online.js')).updateDone(); document.querySelector('#toast').textContent = ''; dispatchEvent(new Event('online')); }); await page.waitForTimeout(300);
    assert.doesNotMatch(await page.textContent('#toast'), /Actualizando/, 'sin actualizar sola');
    await page.click('[data-s=autoUpdate]'); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(async () => (await import('./js/model.js')).S.settings.autoUpdate), true, 'se enciende en Ajustes'); // i18n: no
    await page.click('[data-s=autoUpdate]'); await page.waitForTimeout(200);
    // la promesa a la vista y, plegado, qué sale del móvil servicio a servicio
    assert.match(await page.textContent('main'), /Nuestra promesa: tus datos y tu dinero/);
    await page.click('summary:has-text("Qué sale de tu móvil")');
    assert.ok(await page.isVisible('text=Nominatim (OpenStreetMap)'), 'se despliega');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordar a lo ancho');
    await page.click('main .hq[data-hq="ajustes.privacidad"]');
    assert.match(await page.textContent('#helpPanel'), /GoatCounter/);
    await page.keyboard.press('Escape');
    const V = await page.evaluate(async () => (await import('./js/install.js')).VERSION);
    const send = () => page.evaluate(async () => (await import('./js/stats.js')).sendStats('laranxo.github.io')); // como en la web publicada
    const sent = () => gc.map(r => new URL(r.url()));
    await page.evaluate(() => localStorage.removeItem('xo.stats'));
    await send();
    assert.deepEqual(sent().map(u => u.searchParams.get('p')), ['usuario-dia', 'abierta-navegador', `version-${V}`, 'idioma-es', 'usuario-semana', 'usuario-mes']);
    assert.ok(sent().every(u => u.host === 'xeito-overland.goatcounter.com' && u.searchParams.get('e') === 'true'), 'código de la base, como evento');
    for (const r of gc) assert.equal((await r.allHeaders()).cookie, undefined, 'sin cookies');
    gc.length = 0; await send();
    assert.equal(gc.length, 0, 'el mismo día no repite');
    // la primera vez, el Panel lo cuenta en una línea (en la web publicada: aquí se simula con la misma función)
    assert.match(await page.evaluate(async () => String((await import('./js/netui.js')).statsNote('panel', 'laranxo.github.io'))), /cuenta de forma anónima/);
    assert.doesNotMatch(await page.textContent('#main'), /cuenta de forma anónima/, 'en localhost no sale');
    // la casilla lo apaga: nada aunque toque avisar, y se recuerda al volver a abrir
    await go('ajustes'); await page.uncheck('[data-ch=statsOn]'); await page.waitForTimeout(200);
    await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('xo.stats')); delete o.sent; localStorage.setItem('xo.stats', JSON.stringify(o)); });
    await send();
    assert.equal(gc.length, 0);
    await page.reload(); await started(); await page.waitForTimeout(800); await go('ajustes');
    assert.equal(await page.isChecked('[data-ch=statsOn]'), false);
    await page.check('[data-ch=statsOn]'); await page.waitForTimeout(300);
    assert.equal(gc.length, 0, 'en localhost, ni al volver a encenderla');
    await send();
    assert.equal(gc.length, 6, 'encendida, vuelve a contar');
    gc.length = 0;
    // acciones: «accion-copia» una sola vez al día, sin cookies
    const act = n => page.evaluate(async x => { const m = await import('./js/stats.js'); m.act(x, 'laranxo.github.io'); await m.sendStats('laranxo.github.io'); }, n);
    await act('copia'); await act('copia');
    assert.deepEqual(sent().map(u => u.searchParams.get('p')), ['accion-copia']);
    for (const r of gc) assert.equal((await r.allHeaders()).cookie, undefined, 'sin cookies');
    gc.length = 0;
    await page.evaluate(() => localStorage.removeItem('xo.stats'));
  });
  await ok('tablet y ordenador: menú a la izquierda, Panel, Mapa y Presupuesto a dos columnas y ⛶ a pantalla completa', async () => {
    await openExample(); // con contenido en todas las pantallas
    const rect = sel => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height}; });
    const side = async (w, h) => {
      await page.setViewportSize({width: w, height: h}); await go('panel');
      const s = await rect('#secs'), m = await rect('#main');
      assert.ok(s.l === 0 && s.w < 120 && s.h >= h - 1, `${w}×${h}: menú en columna a la izquierda (${JSON.stringify(s)})`);
      assert.ok(m.l >= s.r, `${w}×${h}: la pantalla no queda debajo del menú`);
      const ys = await page.$$eval('#secs a', a => a.map(x => x.getBoundingClientRect().top));
      assert.ok(ys.every((y, i) => !i || y > ys[i - 1]), 'secciones una debajo de otra');
      const tabs = await page.$$eval('#tabs a', a => a.map(x => x.getBoundingClientRect().width));
      assert.ok(tabs.every(x => x < 200), `pestañas sin estirarse: ${tabs}`);
      for (const t of ['panel', 'mapa', 'ruta', 'presupuesto', 'gastos', 'vehiculo', 'paises', 'ajustes', 'ayuda']) {
        await go(t);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}×${h} ${t}: no se sale a lo ancho`);
      }
    };
    // tablet en vertical: menú a la izquierda, pero una sola columna (no cabe otra)
    await side(820, 1180);
    await go('panel');
    assert.ok((await rect('.cols2 > .c-side')).t >= (await rect('.cols2 > .c-top')).b, '820 px: el mapa va debajo, como en el móvil');
    // ordenador: dos columnas
    await side(1366, 768);
    await go('panel');
    let a = await rect('.cols2 > .c-top'), b = await rect('.cols2 > .c-side'), c = await rect('.cols2 > .c-rest');
    assert.ok(b.l >= a.r && c.l === a.l && c.t >= a.b, 'Panel: cifras y avisos a la izquierda, mapa a la derecha');
    await go('mapa');
    a = await rect('.cols2 > .c-top'); b = await rect('.cols2 > .c-side');
    assert.ok(b.r <= a.l && b.w > a.w, 'Mapa: el mapa a la izquierda y más ancho');
    assert.ok((await rect('#lmap')).h > 500, 'Mapa: tan alto como la ventana');
    // los títulos de la columna se pliegan uno a uno (la columna no es una tarjeta)
    assert.ok(await page.evaluate(async () => {
      const {foldParts} = await import('./js/fold.js'), q = document.querySelector('.hq[data-hq="mapa.sitios"]'), p = foldParts(q, document.querySelector('#main'));
      return !p.box && !p.body.some(e => e.querySelector?.('.hq[data-hq="mapa.paradas"]') || e.matches('h2'));
    }), 'plegar «Sitios útiles» no pliega «Paradas»');
    await go('presupuesto');
    a = await rect('.cols2 > .c-top'); c = await rect('.cols2 > .c-rest');
    assert.ok(c.l >= a.r && Math.abs(c.t - a.t) < 2, 'Presupuesto: tabla a la izquierda, hipótesis y avisos a la derecha');
    // ⛶: la tabla del presupuesto a pantalla completa; ✕ y Esc la devuelven
    const box = '.c-top .scroll.maxable';
    assert.equal(await page.textContent(`${box} > .maxb`), '⛶');
    await page.click(`${box} > .maxb`); await page.waitForTimeout(200);
    let r = await rect(box);
    assert.ok(r.l === 0 && r.t === 0 && r.w === 1366 && r.h === 768, `tabla a pantalla completa: ${JSON.stringify(r)}`);
    assert.equal(await page.textContent(`${box} > .maxb`), '✕');
    assert.ok(await page.evaluate(() => document.body.classList.contains('maxi-on')));
    await page.click(`${box} > .maxb`); await page.waitForTimeout(200);
    assert.ok((await rect(box)).w < 1366, '✕ la devuelve a su sitio');
    await page.click(`${box} > .maxb`); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    assert.ok((await rect(box)).w < 1366 && !(await page.evaluate(() => document.body.classList.contains('maxi-on'))), 'Esc también');
    // el mapa del Panel
    await go('panel');
    await page.click('.blk.maxable > .maxb'); await page.waitForTimeout(200);
    assert.ok((await rect('svg#map')).h > 600, 'mapa del Panel a pantalla completa');
    await page.keyboard.press('Escape');
    // móvil en horizontal (poco alto): el menú sigue abajo; en vertical, una columna y nada cambia
    await page.setViewportSize({width: 850, height: 400}); await go('panel');
    assert.ok((await rect('#secs')).t > 300, '850×400: menú abajo');
    await page.setViewportSize({width: 400, height: 850}); await go('panel');
    assert.ok((await rect('#secs')).t > 700, '400 px: menú abajo');
    assert.ok((await rect('.cols2 > .c-side')).t >= (await rect('.cols2 > .c-top')).b, '400 px: una columna');
    assert.deepEqual(errors, []);
  });
};
