// Pruebas de pantalla: Primer uso, menú, bloques plegables, ayuda, cabecera y pestañas.
// Las corre tests/e2e.mjs, con su propio navegador y sus datos.
import {URL0, allTabs, assert, browser, errors, go, keepOpen, ok, page, started} from './comun.mjs';

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await go('panel');
  const tabs = await allTabs();

  await ok('todas las pantallas se pintan sin errores', async () => {
    for (const t of tabs) { await go(t); assert.ok((await page.textContent('main')).length > 50, t); }
    assert.deepEqual(errors, []);
  });

  await ok('primer uso en 3 pasos: aviso corto en el Panel, luego con qué viajas; aviso resumido en Fuentes y entero en Acerca de', async () => {
    await go('panel');
    assert.match(await page.textContent('main .ob'), /Paso|orientativo[\s\S]*no descarga nada sola/);
    assert.equal(await page.$('[data-act=privacyOk]'), null, 'un solo aviso a la vez');
    await page.click('[data-act=obNotice]'); await page.waitForTimeout(300);
    assert.equal(await page.$('[data-act=obNotice]'), null);
    await go('panel');
    assert.equal(await page.$('[data-act=obNotice]'), null, 'no vuelve a salir');
    assert.match(await page.textContent('main .ob'), /¿Con qué viajas\?[\s\S]*Usar el de ejemplo/);
    assert.ok(await page.locator('main .ob [data-act=obVeh]').count() >= 6);
    await go('datos');
    assert.match(await page.textContent('main'), /orientativos y sin garantía/);
    await page.click('[data-act=goNotice]'); await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => location.hash), '#ajustes');
    assert.match(await page.textContent('#aviso'), /no se hacen responsables/);
    assert.deepEqual(errors, []);
  });

  await ok('tablas en fichas en el móvil: en 320 px no hay que desplazarlas de lado (C-07); Escenarios, con la 1.ª columna fija', async () => {
    await page.setViewportSize({width: 320, height: 640});
    try {
      for (const h of ['presupuesto', 'combustible', 'calendario', 'gastos']) {
        await go(h);
        const wide = await page.evaluate(() => [...document.querySelectorAll('main .scroll')].filter(e => e.scrollWidth > e.clientWidth + 1 && !e.querySelector('table.cmp')).map(e => e.querySelector('th,td')?.textContent));
        assert.deepEqual(wide, [], `${h}: tablas que se salen`);
        // ninguna etiqueta de ficha más ancha que su sitio («Desfavorable» se montaba sobre la cifra en Presupuesto)
        const over = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d');
          return [...document.querySelectorAll('main .stack td[data-l]')].filter(td => td.offsetParent).filter(td => {
            const cs = getComputedStyle(td, '::before'); if (cs.content === 'none') return false;
            c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const room = cs.float === 'none' ? td.clientWidth : parseFloat(cs.width);
            return Math.max(...td.dataset.l.split(/\s+/).map(w => c.measureText(w).width)) > room + 0.5;
          }).map(td => td.dataset.l); });
        assert.deepEqual(over, [], `${h}: etiquetas que no caben`);
      }
      await go('escenarios');
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('table.cmp tbody td')).position), 'sticky');
    } finally { await page.setViewportSize({width: 400, height: 850}); }
  });

  await ok('móvil en horizontal: cabecera en una línea y menú bajo, con sitio para el contenido (C-13)', async () => {
    await page.setViewportSize({width: 915, height: 412});
    try {
      await go('hoy');
      const m = await page.evaluate(() => ({hdr: document.querySelector('header').offsetHeight, secs: document.querySelector('#secs').offsetHeight,
        help: document.querySelector('#helpBtn').getBoundingClientRect().right <= innerWidth, tabs: document.querySelectorAll('#tabs a').length}));
      assert.ok(m.hdr <= 60 && m.secs <= 50 && m.help && m.tabs >= 3, JSON.stringify(m));
    } finally { await page.setViewportSize({width: 400, height: 850}); }
  });

  await ok('menú: 5 secciones y las pantallas de cada una', async () => {
    assert.equal(await page.locator('#secs a').count(), 5);
    await page.click('#secs a:nth-child(4)'); await page.waitForTimeout(300);
    assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Vehículo', 'Combustible', 'Mantenimiento']);
    // cabecera: escenario, 💬, ⚙️ y la ayuda a la derecha del todo, en una línea a 320 px
    assert.deepEqual(await page.$$eval('.hdr-r > :not([hidden])', a => a.map(x => x.id)), ['scnSel', 'forumBtn', 'setBtn', 'helpBtn']);
    await page.setViewportSize({width: 320, height: 640});
    assert.ok(await page.evaluate(() => { const b = document.querySelector('.bar'); return b.scrollWidth <= b.clientWidth && document.querySelector('#helpBtn').getBoundingClientRect().right <= innerWidth; }), 'cabecera sin desbordar');
    await page.setViewportSize({width: 400, height: 850});
    // Ajustes desde ⚙️: el botón se marca, ninguna sección de abajo, y arriba las pantallas de la cabecera
    await page.click('#setBtn'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => location.hash), '#ajustes');
    assert.ok(await page.locator('#setBtn.on').count());
    assert.equal(await page.locator('#secs a.on').count(), 0);
    assert.deepEqual(await page.$$eval('#tabs a', a => a.map(x => x.textContent)), ['Foro', 'Ajustes', 'Ayuda']);
  });

  await ok('menú a medida: un perfil quita secciones, una pantalla oculta se abre por enlace y «Ver todo» lo devuelve', async () => {
    await go('ajustes');
    await page.click('[data-act=menuProfile][data-p=gastos]'); await page.waitForTimeout(300);
    assert.deepEqual(await page.$$eval('#secs a', a => a.map(x => x.textContent.trim())), ['🗺️Ruta', '🧭Viaje', '💶Dinero']);
    assert.ok(!(await page.$$eval('#secs a', a => a.map(x => x.getAttribute('href')))).includes('#undefined'));
    for (const [w, h] of [[400, 850], [850, 400]]) {
      await page.setViewportSize({width: w, height: h});
      const r = await page.$$eval('#secs a', a => a.map(x => Math.round(x.getBoundingClientRect().width)));
      assert.ok(r.every(x => Math.abs(x - r[0]) <= 1) && r[0] * 3 > w * .8, `las 3 secciones se reparten el ancho a ${w}×${h}: ${r}`);
    }
    await page.setViewportSize({width: 400, height: 850});
    await go('panel'); // el enlace del vehículo en el Panel lleva a una pantalla oculta
    await page.click('main a[href="#vehiculo"]'); await page.waitForTimeout(300);
    assert.ok(await page.locator('main [data-act=menuShow]').isVisible(), 'franja «oculta en tu menú»');
    assert.ok((await page.$$eval('#tabs a.on', a => a.map(x => x.textContent))).includes('Vehículo'), 'marcada mientras se está en ella');
    await page.click('main [data-act=menuShow]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('main [data-act=menuShow]').count(), 0);
    await go('ajustes'); await page.click('[data-act=menuProfile][data-p=todo]'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#secs a').count(), 5);
    assert.deepEqual(errors, []);
  });

  await ok('bloques plegados: salen con ▸ y su «?», se despliegan al tocar el título o todos a la vez, al entrar salen plegados (salvo los avisos) y los enlaces los abren', async () => {
    const reset = async () => { await go('foro'); await go('panel'); }; // otra pantalla: todo vuelve a salir plegado
    await keepOpen(false); await reset();
    try {
      // al entrar en cada pantalla, todo bloque con título sale plegado, con el «?» a la vista; los de avisos (OPEN), abiertos
      // (Manu 2026-12-22: «doy al botón plegar todo, y al volver a esa pantalla, aparecen secciones desplegadas»)
      const {OPEN, OPEN_SCREENS, URGENT} = await page.evaluate(async () => { const f = await import('./js/fold.js'); return {OPEN: f.OPEN, OPEN_SCREENS: f.OPEN_SCREENS, URGENT: f.URGENT}; }), seenOpen = new Set();
      for (const tab of tabs) {
        await go(tab === 'foro' ? 'panel' : 'foro'); await go(tab); // entrar de nuevo, aunque ya estuviera en ella
        const st = await page.evaluate(async U => { const {foldParts} = await import('./js/fold.js'), main = document.querySelector('main');
          return [...main.querySelectorAll('.fold-h')].map(h => { const q = h.querySelector('.hq'), {body} = foldParts(q, main);
            // lo que llega después de pintar (aria-live, como «Listo para salir») no cuenta
            return {id: q.dataset.hq, open: h.classList.contains('fold-open'), q: q.offsetParent !== null || !!h.closest('.grp-in.fold-off'), urgent: body.some(e => [...e.querySelectorAll(U), ...e.matches(U) ? [e] : []].some(x => !x.closest('[aria-live]')))}; }); }, URGENT);
        for (const b of st) {
          assert.deepEqual([b.open, b.q], [OPEN_SCREENS.includes(tab) || OPEN.includes(b.id) || b.urgent || st.length === 1, true], `${tab}: ${b.id}`); // una sola sección: abierta
          if (b.open) seenOpen.add(b.id);
        }
      }
      // plegado, cada título da su respuesta a la derecha; abierto, no (Manu 2027-01-01), y el nombre del botón no la repite
      await go('presupuesto');
      const head = 'main .fold-h:has([data-hq="presupuesto.cifras"])', sum = `${head} .fold-a`;
      assert.ok(await page.isVisible(sum), 'plegado, el total a la vista');
      const total = await page.textContent(sum);
      assert.match(total, /\d/);
      assert.ok(!(await page.getAttribute(`${head} .fold-b`, 'aria-label')).includes(total));
      await page.click(`${head} .fold-b`);
      assert.ok(!await page.isVisible(sum), 'abierto, sin repetir el total');
      assert.ok((await page.textContent('main .kpis .kpi b')).includes(total), 'el mismo total que dentro');
      // Combustible, en tres bloques; lo de consulta va dentro de «Más detalle», plegado con su título y su respuesta
      await go('combustible');
      const heads = () => page.$$eval('main .fold-h', hs => hs.filter(h => h.checkVisibility()).map(h => h.querySelector('.hq').dataset.hq.split('.')[1]));
      assert.deepEqual(await heads(), ['plan', 'comparar', 'detalle']);
      await page.click('main .fold-h:has([data-hq="combustible.plan"]) .fold-b');
      assert.deepEqual(await heads(), ['plan', 'repostajes', 'opciones', 'comparar', 'detalle']);
      assert.ok(await page.isVisible('main table.stack td button[data-act=fuelSkip]'), 'las paradas, a la vista al abrir el plan');
      assert.ok(!await page.isVisible('#if'), 'las opciones, con su título');
      await page.click('main .fold-h:has([data-hq="combustible.plan"]) .fold-b');
      assert.deepEqual(await heads(), ['plan', 'comparar', 'detalle'], 'al plegar el grupo se va todo lo de dentro');
      await page.evaluate(async () => (await import('./js/fold.js')).reveal(document.querySelector('[data-hq="combustible.autonomia"]').closest('h3').nextElementSibling));
      assert.ok(await page.isVisible('main h3:has([data-hq="combustible.autonomia"]) + .kpis'), 'un enlace abre el grupo y el bloque de dentro');
      // en todas las pantallas, la respuesta no se sale de la pantalla
      for (const tab of tabs) {
        await go(tab);
        assert.deepEqual(await page.$$eval('main .fold-h:not(.fold-open) > .fold-a', as => as.filter(a => { const r = a.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1; }).map(a => a.textContent)), [], tab);
      }
      // el Roadbook de Mapa es una sola sección: al pulsar su botón sale abierta (Manu 2026-12-22: «la pantalla no aparenta nada»)
      await go('mapa'); await page.click('[data-act=mapRoadbook]'); await page.waitForTimeout(300);
      assert.equal(await page.getAttribute('main .fold-h:has([data-hq="mapa.roadbook"]) .fold-b', 'aria-expanded'), 'true', 'Roadbook abierto');
      await page.click('[data-act=mapPlan]'); await page.waitForTimeout(300);
      // el Cuaderno de ruta también se abre desde Ruta, sin desplegar nada (Manu 2026-12-22)
      await go('ruta'); await page.click('main a[href="#cuaderno"]'); await page.waitForTimeout(400);
      assert.match(page.url(), /#cuaderno$/);
      for (const id of OPEN) if (!seenOpen.has(id)) { await go(id.split('.')[0]); assert.ok(await page.locator(`main .fold-h.fold-open .hq[data-hq="${id}"]`).count(), id + ': sin título plegable abierto'); }
      // Ajustes empieza corta; tocar el título despliega, sigue así al repintar, al volver sale plegado y vuelve a plegar
      await go('ajustes');
      const tall = () => page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
      const short = await tall();
      assert.ok(short < 2.5, 'Ajustes plegada mide ' + short.toFixed(1) + ' pantallas');
      const body = '#instalar + *';
      assert.equal(await page.isVisible(body), false);
      await page.click('#instalar', {position: {x: 60, y: 10}});
      assert.equal(await page.isVisible(body), true);
      assert.equal(await page.getAttribute('#instalar .fold-b', 'aria-expanded'), 'true');
      await page.evaluate(async () => (await import('./js/events.js')).render());
      assert.equal(await page.isVisible(body), true, 'sigue abierto al repintar');
      await go('panel'); await go('ajustes');
      assert.equal(await page.isVisible(body), false, 'al volver, plegado como de serie (Manu 2026-12-21)');
      await page.waitForTimeout(300); await page.reload(); await started(); await page.waitForTimeout(500);
      assert.equal(await page.isVisible(body), false, 'nada se guarda');
      await page.click('#instalar .fold-b'); await page.click('#instalar .fold-b');
      assert.equal(await page.isVisible(body), false);
      // el «?» de un título plegado abre su ayuda sin desplegar el bloque
      await page.click('#instalar .hq'); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#helpPanel'), true);
      assert.equal(await page.isVisible(body), false);
      await page.click('#helpPanel button[data-help=close]');
      // un enlace a un bloque plegado lo abre
      await page.evaluate(async () => (await import('./js/nav.js')).goTo('ajustes', 'partidas')); await page.waitForTimeout(200);
      assert.equal(await page.isVisible('#partidas + *'), true);
      // botón de todos, abajo a la derecha con ↑ ↓: con alguno plegado los despliega; con todos abiertos, los pliega
      await reset(); await go('ajustes');
      const all = '#jump .fold-all', states = () => page.$$eval('main .fold-h', hs => hs.map(h => h.classList.contains('fold-open')));
      const fresh = await states();
      assert.equal(await page.isVisible(all), true);
      assert.equal(await page.textContent(all), '▾ Desplegar todo');
      await page.click(all);
      assert.ok((await states()).every(Boolean), 'todos abiertos');
      assert.equal(await page.textContent(all), '▸ Plegar todo');
      await page.evaluate(async () => (await import('./js/events.js')).render()); // repintar la misma pantalla no los pliega
      assert.ok((await states()).every(Boolean), 'siguen abiertos al repintar');
      await page.click(all);
      assert.ok(!(await states()).some(Boolean), 'todos plegados');
      // «Desplegar todo» vale solo mientras se está en la pantalla: al volver, sale como de serie
      await page.click(all);
      await go('panel'); await go('ajustes');
      assert.deepEqual(await states(), fresh, 'Ajustes vuelve como de serie');
      // los datos de Países van por categoría: abrir «Seguros» en un país no abre otra categoría al cambiar de país
      await go('paises');
      const cats = () => page.$$eval('main .fold-h:has([data-hq="paises.datos"])', hs => hs.filter(h => h.classList.contains('fold-open')).map(h => h.dataset.fold));
      await page.selectOption('main select[data-ch=country]', 'MA'); await page.waitForTimeout(200);
      const grupos = () => page.$$eval('main .grp-s > .fold-h', hs => hs.map(h => h.classList.contains('fold-open')));
      assert.deepEqual(await grupos(), [false, false, false, false], 'las cuatro preguntas, plegadas, también con una frontera cerrada');
      await page.click('main .fold-h:has([data-hq="paises.conducir"]) .fold-b'); await page.click('main .fold-h[data-fold=seguros] .fold-b');
      for (const c of ['FR', 'ES', 'TN']) {
        await page.selectOption('main select[data-ch=country]', c); await page.waitForTimeout(200);
        const has = await page.locator('main .fold-h[data-fold=seguros]').count();
        assert.deepEqual(await cats(), has ? ['seguros'] : [], c);
      }
      const [b, s, w] = await page.evaluate(() => [document.querySelector('#jump .fold-all').getBoundingClientRect().toJSON(), document.querySelector('#secs').getBoundingClientRect().top, innerWidth]);
      assert.ok(b.bottom <= s && b.right <= w, 'sobre el menú de abajo, en pantalla');
      // sin dos bloques plegables no sale
      for (const tab of tabs) {
        await go(tab);
        if (await page.locator('main .fold-h').count() < 2) { assert.equal(await page.isVisible(all), false, tab); break; }
      }
    } finally { await keepOpen(true); await reset(); } // que las demás pruebas vean los bloques abiertos
  });

  await ok('bloques ocultos: cada bloque de consulta se esconde entero sin llevarse otros, y se recupera', async () => {
    const BLOCKS = await page.evaluate(async () => (await import('./js/menu.js')).BLOCKS);
    const setBlocks = list => page.evaluate(async l => { (await import('./js/model.js')).S.settings.hiddenBlocks = l; (await import('./js/events.js')).render(); }, list);
    const shown = () => page.$$eval('main .hq', a => a.filter(x => x.offsetParent).map(x => x.dataset.hq));
    const found = [];
    for (const id of BLOCKS) try {
      await go(id.split('.')[0]);
      const before = await shown();
      if (!before.includes(id)) continue; // sin datos para pintarlo (p. ej. tiempo sin conexión)
      await setBlocks([id]);
      const after = await shown();
      assert.ok(!after.includes(id), `${id}: sigue a la vista`);
      assert.deepEqual(after, before.filter(x => x !== id), `${id}: se lleva otros bloques`);
      assert.ok(await page.locator('main [data-act=blocksShow]').isVisible(), `${id}: sin aviso al pie`);
      // lo que sigue al bloque es otro bloque (título o «?» propio) o el aviso del pie: no queda suelto nada suyo
      const next = await page.evaluate(() => { const n = [...document.querySelectorAll('main .blk-off')].at(-1).nextElementSibling;
        return !n || /^H[1-4]$/.test(n.tagName) || n.matches('.blk-note, .blk') || !!n.querySelector('.hq') ? '' : n.outerHTML.slice(0, 80); });
      assert.equal(next, '', `${id}: queda a la vista`);
      found.push(id);
    } finally { await setBlocks([]); } // que un fallo no deje bloques ocultos a las demás pruebas
    assert.ok(found.length >= BLOCKS.length * .7, `solo se encontraron ${found.length} de ${BLOCKS.length}: ${BLOCKS.filter(x => !found.includes(x))}`);
    // su «?» no lo oculta; se quita desde Ajustes › Menú y el pie «Mostrar todos» lo devuelve
    await go('calendario');
    await page.click('main .hq[data-hq="calendario.clima"]');
    assert.equal(await page.locator('#helpPanel [data-blk]').count(), 0, 'el «?» no oculta');
    await page.keyboard.press('Escape');
    await go('ajustes'); await page.uncheck('[data-ch=menuBlock][data-id="calendario.clima"]'); await page.waitForTimeout(300);
    await go('calendario');
    assert.ok(!(await shown()).includes('calendario.clima'));
    await page.click('main [data-act=blocksShow]'); await page.waitForTimeout(300);
    assert.ok((await shown()).includes('calendario.clima'));
    assert.deepEqual(errors, []);
  });

  await ok('ayuda: cada pantalla tiene sus «?», abren su texto sin plegar nada y llevan a la Ayuda, con primeros pasos y tutoriales', async () => {
    for (const t of tabs) {
      await go(t);
      const n = await page.locator('main .hq').count();
      assert.ok(n > 0 || ['foro', 'libro'].includes(t), `${t} sin «?»`); // el Foro sin dirección no pinta bloques; el Libro sin Pro solo dice de quién es
      // los «?» se ven (también dentro de las notas plegadas) y no desbordan la pantalla
      const bad = await page.$$eval('main .hq', b => b.filter(x => x.closest('details:not([open])') ? false : !x.getClientRects().length || x.getBoundingClientRect().right > innerWidth + 1).map(x => x.dataset.hq));
      assert.deepEqual(bad, [], t);
      // los de esquina van en su tarjeta o en sus cifras (si no, se colocarían fuera de sitio)
      assert.deepEqual(await page.$$eval('main .hq.corner', b => b.filter(x => !x.parentElement.matches('.card, .kpis')).map(x => x.dataset.hq)), [], t);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${t}: página más ancha que la pantalla`);
    }
    await keepOpen(false); await go('hoy');
    const det = page.locator('#qf details.fx');
    await page.click('.sum-w:has(>details.fx) > .hq'); // el «?» del <summary>, fuera de él (js/a11y.js)
    assert.equal(await page.locator('#helpPanel h3').textContent(), 'Más: otras partidas, nota, foto, país, pago, ingreso');
    assert.equal(await det.evaluate(d => d.open), false, 'el «?» del summary no despliega'); await keepOpen(true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#helpPanel').count(), 0, 'Esc cierra');
    // ayuda larga: la caja baja por dentro y la ✕ sigue a la vista arriba a la derecha, también al final
    await go('ruta'); await page.click('#helpBtn');
    const box = page.locator('#helpPanel .help-box');
    assert.ok(await box.evaluate(b => b.scrollHeight > b.clientHeight + 50), 'la ayuda de Ruta es más alta que la pantalla');
    await box.evaluate(b => { b.scrollTop = b.scrollHeight; });
    const xr = await page.locator('#helpPanel .panel-x').evaluate(x => { const r = x.getBoundingClientRect(), b = x.parentElement.getBoundingClientRect(); return {top: r.top - b.top, right: b.right - r.right, h: r.height}; });
    assert.ok(xr.top >= 0 && xr.top < 20 && xr.right < 20 && xr.h > 30, `✕ arriba a la derecha: ${JSON.stringify(xr)}`);
    assert.equal(await page.locator('#helpPanel .panel-x').getAttribute('aria-label'), 'Cerrar');
    await page.click('#helpPanel .panel-x');
    assert.equal(await page.locator('#helpPanel').count(), 0, 'la ✕ cierra');
    await go('hoy');
    await page.click('.sum-w:has(>details.fx) > .hq'); // el «?» del <summary>, fuera de él (js/a11y.js)
    await page.click('#helpPanel [data-goto]'); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => location.hash), '#ayuda');
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ay-hoy-mas').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'va al bloque');
    // documento completo: todos los bloques de todas las pantallas, y el buscador filtra
    // sin las pantallas que este móvil no puede abrir (el Libro del viaje, de Pro)
    const total = await page.evaluate(async () => { const {screenOn} = await import('./js/nav.js'); return Object.entries((await import('./js/helpitems.js')).ITEMS).filter(([k]) => screenOn(k)).flatMap(([, v]) => v).length; });
    assert.equal(await page.locator('.ay-item').count(), total);
    await page.fill('#ay_q', 'carta verde');
    const shown = await page.$$eval('.ay-item', a => a.filter(x => x.offsetParent).map(x => x.id));
    assert.ok(shown.length > 0 && shown.length < total && shown.includes('ay-presupuesto-parametros'), shown.join());
    await page.fill('#ay_q', 'zzzzqq');
    assert.ok(await page.isVisible('#ay_none'));
    // la Guía va dentro de la Ayuda (n.º 6 de «más intuitiva»): primeros pasos, tutoriales y los enlaces viejos a #guia
    await page.fill('#ay_q', '');
    assert.ok(await page.isVisible('#ay-tutoriales') && await page.isVisible('#ay-empezar > summary'));
    await page.fill('#ay_q', 'instalar');
    assert.ok(await page.locator('#ay-empezar').evaluate(d => d.open && [...d.querySelectorAll('.ay-ch')].some(c => c.open && !c.hidden)), 'el buscador abre los primeros pasos que coinciden');
    assert.ok(await page.isHidden('#ay-tutoriales'));
    await page.fill('#ay_q', '');
    await page.evaluate(() => { location.hash = '#guia'; }); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => location.hash), '#ayuda');
    // desde el «?» de la cabecera también se llega a la ayuda de la pantalla
    await go('gastos'); await page.click('#helpBtn'); await page.click('#helpPanel [data-goto]'); await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => { const r = document.getElementById('ay-gastos').getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight; }), 'va a la pantalla');
    assert.deepEqual(errors, []);
  });

  await ok('ayuda: el «?» nunca salta solo a la línea siguiente, en títulos y filas de botones (412, 360 y 320 px, en español, inglés, francés, alemán e italiano)', async () => {
    // pedido por Manu 2026-12-16: en títulos largos solo el «?» bajaba de línea; va pegado a su última palabra (glueHelp)
    for (const locale of ['es-ES', 'en-GB', 'fr-FR', 'de-DE', 'it-IT']) {
      const ctx = await browser.newContext({viewport: {width: 412, height: 915}, serviceWorkers: 'block', locale});
      const p = await ctx.newPage();
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      p.on('pageerror', e => errors.push(e.message));
      await p.addInitScript(() => new MutationObserver(() => document.querySelectorAll('main .fold-h:not(.fold-open) > .fold-b').forEach(b => b.click())).observe(document, {childList: true, subtree: true}));
      for (const width of [412, 360, 320]) {
        await p.setViewportSize({width, height: 915});
        for (const t of tabs) {
          await p.goto(URL0 + '#' + t); await p.waitForTimeout(300);
          // un «?» va solo si su centro queda por debajo del último renglón del texto que le precede en su título o párrafo
          const alone = await p.$$eval('main .hq:not(.corner)', b => b.filter(x => {
            if (!x.getClientRects().length) return false;
            const h = x.closest('h1, h2, h3, h4, summary, p, label, legend'), me = x.getBoundingClientRect(), mid = (me.top + me.bottom) / 2;
            // en una fila de botones: junto al botón o enlace anterior
            if (!h) { let b = x.previousElementSibling; while (b && !b.getClientRects().length) b = b.previousElementSibling; return !!b && mid > b.getBoundingClientRect().bottom; }
            const r = document.createRange(); r.setStart(h, 0); r.setEndBefore(x);
            const rs = [...r.getClientRects()].filter(q => q.width > 0.5);
            return rs.length && mid > rs.at(-1).bottom;
          }).map(x => x.dataset.hq));
          assert.deepEqual(alone, [], `${locale} ${width} px ${t}`);
        }
      }
      await ctx.close();
    }
    assert.deepEqual(errors, []);
  });
  await ok('al cambiar de pantalla se abre arriba; al repintar la misma, no se mueve', async () => {
    await go('datos');
    const down = () => page.evaluate(() => { scrollTo(0, 600); return scrollY; });
    assert.ok(await down() > 0, 'la pantalla tiene recorrido');
    await page.evaluate(async () => (await import('./js/events.js')).render()); await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => scrollY) > 0, 'repintar la misma pantalla no sube');
    await page.evaluate(() => { location.hash = '#paises'; }); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0, 'otra pantalla empieza arriba');
    await down(); await page.goBack(); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => scrollY), 0, 'con «atrás» también empieza arriba');
  });

  await ok('al bajar se esconde la cabecera y al subir vuelven las pestañas', async () => {
    await go('datos');
    const at = async y => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(350); // rAF + transición
      return page.evaluate(() => ({tabs: Math.round(document.querySelector('#tabs').getBoundingClientRect().bottom), bar: Math.round(document.querySelector('.bar').getBoundingClientRect().bottom)})); };
    assert.ok((await at(600)).tabs <= 0, 'al bajar no tapa nada');
    const up = await at(500);
    assert.ok(up.tabs > 30 && up.tabs < 60 && up.bar <= 0, `al subir, solo las pestañas: ${JSON.stringify(up)}`);
    assert.ok((await at(0)).bar > 30, 'arriba del todo, la cabecera entera');
  });

  await ok('al bajar, la pestaña activa no queda pegada arriba (claro y oscuro)', async () => {
    for (const theme of ['claro', 'oscuro']) {
      await page.evaluate(m => { localStorage['xo.tema'] = m; }, theme);
      await go('datos'); await page.reload(); await started();
      await page.waitForFunction(() => document.documentElement.scrollHeight > 1500);
      for (const y of [600, 500]) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(350); }
      const top = await page.$eval('#tabs a.on', a => a.getBoundingClientRect().top);
      assert.ok(top >= 4 && top <= 10, `${theme}: a ${top} px del borde`);
      assert.notEqual(await page.$eval('#top', h => getComputedStyle(h).backgroundColor), 'rgba(0, 0, 0, 0)', 'la cabecera lleva color de fondo (franja de la hora en Safari 26)');
    }
    await page.evaluate(() => { delete localStorage['xo.tema']; }); await page.reload(); await started();
  });

  await ok('el «⋯» de una fila de botones va junto al último, no solo en otra línea, y los plegables llevan el mismo triángulo', async () => {
    const vp = page.viewportSize();
    try {
      for (const width of [360, 390, 411]) {
        await page.setViewportSize({width, height: 664});
        for (const [tab, act] of [['mapa', 'gaPaste'], ['ajustes', 'backupCopy'], ['vehiculo', 'vehDup']]) {
          await go(tab);
          const d = await page.locator(`details.smenu:has([data-act=${act}])`).first().evaluate(m => {
            const a = m.getBoundingClientRect(), b = m.previousElementSibling.getBoundingClientRect(); return {dy: Math.abs(a.bottom - b.bottom), dx: a.left - b.right, right: a.right};
          });
          assert.ok(d.dy <= 1 && d.dx >= 0 && d.dx < 12 && d.right <= width, `${tab} a ${width} px: ${JSON.stringify(d)}`);
        }
      }
      // con letra grande y guantes, en los idiomas más largos, el botón parte su texto y el «⋯» sigue dentro de la pantalla
      for (const lang of ['de', 'fr']) {
        await page.evaluate(l => { localStorage['xo.idioma'] = l; localStorage['xo.letra'] = '130'; localStorage['xo.guantes'] = '1'; }, lang);
        await page.setViewportSize({width: 360, height: 664});
        await page.reload(); await started();
        for (const [tab, act] of [['mapa', 'gaPaste'], ['ajustes', 'backupCopy'], ['vehiculo', 'vehDup']]) {
          await page.evaluate(x => { location.hash = x; }, tab);
          const right = await page.locator(`details.smenu:has([data-act=${act}])`).first().evaluate(m => m.getBoundingClientRect().right);
          assert.ok(right > 0 && right <= 360, `${tab} en ${lang} al 130 % con guantes: ${right}`);
        }
      }
      await page.evaluate(() => { for (const k of ['idioma', 'letra', 'guantes']) delete localStorage['xo.' + k]; });
      await go('panel'); await page.reload(); await started();
      const look = await page.evaluate(() => { const q = s => { const c = getComputedStyle(document.querySelector(s), '::before'); return [c.width, c.height, c.backgroundColor, c.clipPath].join(' '); };
        const g = document.querySelector('details.grp'); g.open = false; const shut = q('details.grp>summary'); g.open = true; return {shut, open: q('details.grp>summary'), block: q('.fold-open>.fold-b')}; });
      assert.equal(look.open, look.block, 'abierto, igual que el de un bloque'); assert.notEqual(look.shut, look.open, 'cerrado apunta a un lado');
    } finally {
      await page.evaluate(() => { for (const k of ['idioma', 'letra', 'guantes']) delete localStorage['xo.' + k]; });
      await page.setViewportSize(vp); await page.reload(); await started();
    }
  });

  await ok('ninguna sección desaparece: con cualquier vehículo, sin ruta y sin apuntes, dice qué le falta', async () => {
    const p = await browser.newPage({viewport: {width: 390, height: 664}, serviceWorkers: 'block', locale: 'es-ES'}), bad = [];
    p.on('pageerror', e => bad.push(e.message));
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    try {
      await p.goto(URL0); await started(p);
      const out = await p.evaluate(async () => {
        const [{S, scn}, {typedVehicle}, {VTYPES}, {commit}] = await Promise.all(['model', 'defaults', 'vehicles', 'events'].map(x => import(`./js/${x}.js`)));
        const TITLES = {mapa: ['mapa.sitios'], calendario: ['calendario.epoca', 'calendario.temporadas'], hoy: ['hoy.medias'], diario: ['diario.paises'], enruta: ['enruta.combustible', 'enruta.clima'],
          vehiculo: ['vehiculo.factores'], mantenimiento: ['mantenimiento.viaje', 'mantenimiento.tareas'], combustible: ['combustible.agua']};
        const see = async tab => { location.hash = tab; await new Promise(r => setTimeout(r, 150)); await commit(); }, lost = [];
        for (const legs of [scn().legs, []]) for (const type of Object.keys(VTYPES)) {
          Object.assign(S.vehicle, typedVehicle(type, type), {id: S.vehicle.id}); scn().legs = legs;
          for (const [tab, ids] of Object.entries(TITLES)) {
            await see(tab);
            if (tab === 'enruta' && !legs.length) { if (!document.querySelector('main a.btn[href="#ruta"]')) lost.push(`${type}: En ruta sin botón`); continue; }
            for (const id of ids) if (!document.querySelector(`main :is(h2, h3) .hq[data-hq="${id}"]`)) lost.push(`${type}, ${legs.length} tramos: ${id}`);
          }
          await see('ruta');
          // sin tramos, una sola línea dice qué falta y qué saldrá (Ruta vacía enseña solo lo de empezar, v2.361.0)
          if (legs.length ? !document.querySelector('main .hq:is([data-hq="ruta.restricciones"], [data-hq="ruta.camino"])')
            : !/Con la salida y la llegada puestas.*restricciones/.test(document.querySelector('main').textContent)) lost.push(`${type}: restricciones`);
        }
        await see('mapa');
        const h = document.querySelector('[data-hq="mapa.sitios"]').closest('h2');
        return {lost, line: getComputedStyle(h.nextElementSibling).display !== 'none' && h.nextElementSibling.textContent, fold: !!h.querySelector('.fold-b')};
      });
      assert.deepEqual(out, {lost: [], line: 'Añade paradas en Ruta para verlo.', fold: false});
      assert.deepEqual(bad, []);
    } finally { await p.close(); }
  });

  await ok('pestañas de cada sección en una sola línea y sin recortar (móvil de 320 px)', async () => {
    await page.setViewportSize({width: 320, height: 640});
    for (let i = 1; i <= 5; i++) {
      await page.click(`#secs a:nth-child(${i})`); await page.waitForTimeout(250);
      const r = await page.$$eval('#tabs a', a => ({lines: new Set(a.map(x => Math.round(x.getBoundingClientRect().top))).size, cut: a.some(x => x.scrollWidth > x.clientWidth + 1)}));
      assert.deepEqual(r, {lines: 1, cut: false}, `sección ${i}`);
    }
    await page.setViewportSize({width: 400, height: 850});
  });

  await ok('aprovechar el espacio en el móvil: cabecera en una fila, importe, moneda y 🧮 juntos y las 4 partidas más usadas de 2 en 2', async () => {
    await go('hoy');
    const L = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), mid = b => b.top + b.height / 2;
      const tops = [...document.querySelectorAll('#qf .chips:not([hidden]) .chip')].map(c => Math.round(c.getBoundingClientRect().top));
      return {w: innerWidth, head: Math.abs(mid(r('.brand')) - mid(r('#scnSel'))) < 6, xo: getComputedStyle(document.querySelector('.brand'), '::before').content.includes('XO'),
        calc: Math.abs(r('#qf .qamt .calc-in').bottom - r('#q_cur').bottom) < 6, perRow: tops.filter(x => x === tops[0]).length}; });
    assert.deepEqual(L, {w: 400, head: true, xo: true, calc: true, perRow: 2}, 'tablero de Hoy'); // i18n: no
    // el 🧮 del formulario sigue abriendo la calculadora con el importe
    await page.fill('#q_amt', '12'); await page.click('#qf [data-act=calcFrom]');
    await page.waitForFunction(() => document.querySelector('#fxcalc')?.open && document.querySelector('#cx_amt')?.value === '12');
  });
};
