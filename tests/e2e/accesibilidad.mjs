// Pruebas de pantalla: accesibilidad (WCAG 2.2 AA; Ajustes › Accesibilidad, js/a11y.js). Las corre tests/e2e.mjs en orden.
// - axe-core (revisión automática de accesibilidad) en todas las pantallas: claro, oscuro, y contraste alto con la letra
//   al 200 %; sin ningún fallo de nivel A ni AA.
// - Letra al 200 % en un móvil de 360 px: nada se sale de la pantalla a lo ancho.
// - Los ajustes de Accesibilidad se aplican y se recuerdan; los del sistema se respetan.
// - Teclado y lector de pantalla: pestaña actual, pliegues con nombre, «?» fuera de los <summary>, ventana de ayuda que
//   retiene el foco, botones de archivo alcanzables.
// - Botones de elegir uno (.seg): ningún texto se sale de su botón, en los 5 idiomas y con la letra al 130 %.
// Necesita el paquete «axe-core» (como «playwright», sin guardarlo: npm install --no-save axe-core).
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {page, go, ok, errors, allTabs, assert, openExample, started} from './comun.mjs';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Fallos de axe en la pantalla abierta, en texto ('' si no hay). Los marcadores del mapa se tocan aunque se monten
 *  unos sobre otros: lo mismo se hace con la lista de paradas (excepción «equivalente» de WCAG 2.5.8). */
async function axeRun(page) {
  if (!await page.evaluate(() => !!window.axe)) await page.evaluate(AXE);
  const v = await page.evaluate(async tags => (await axe.run(document, {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations']})).violations
    .map(x => ({...x, nodes: x.nodes.filter(n => !(x.id === 'target-size' && n.target.join(' ').includes('leaflet-marker-icon')))}))
    .filter(x => x.nodes.length)
    .map(x => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map(n => `${n.target.join(' ')} ${n.html.slice(0, 120)} → ${(n.any[0] || n.all[0] || n.none[0])?.message || ''}`).join(' | ')}`), TAGS);
  return v.join('\n');
}

/** Elementos que se salen de la pantalla a lo ancho (fuera de tablas y franjas con su propio desplazamiento). */
const overflow = page => page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  return [...document.querySelectorAll('header *, main *, #secs *')].filter(e => {
    if (e.closest('details:not([open]) > :not(summary), .scroll, .leaflet-container, #tabs, .set-jump, svg, .chartbox, pre')) return false;
    const r = e.getBoundingClientRect();
    return r.width && (r.right > vw + 1 || r.left < -1);
  }).slice(0, 5).map(e => `${e.tagName}.${e.className} «${e.textContent.trim().slice(0, 30)}»`);
});

/** Corre las pruebas del grupo en la página común. */
export default async () => {
  await openExample(); // con gastos, diario y papeles: vacías, las pantallas enseñan mucho menos
  const tabs = await allTabs();
  const setLocal = kv => page.evaluate(kv => { for (const [k, v] of Object.entries(kv)) v ? localStorage.setItem(k, v) : localStorage.removeItem(k); }, kv);
  const reset = async () => { await setLocal({'xo.letra': '', 'xo.contraste': '', 'xo.quieto': ''}); await page.emulateMedia({colorScheme: 'light', contrast: 'no-preference', reducedMotion: 'no-preference'}); };

  await ok('accesibilidad: axe-core sin fallos A/AA en todas las pantallas (claro, oscuro, y contraste alto con letra al 200 %)', async () => {
    try {
      for (const [mode, prep] of [['claro', {}], ['oscuro', {scheme: 'dark'}], ['contraste alto y 200 %', {local: {'xo.contraste': '1', 'xo.letra': '200'}}]]) {
        await reset();
        if (prep.scheme) await page.emulateMedia({colorScheme: prep.scheme});
        if (prep.local) await setLocal(prep.local);
        const bad = [];
        for (const t of tabs) {
          await go(t);
          const r = await axeRun(page);
          if (r) bad.push(`${t}: ${r}`);
        }
        assert.deepEqual(bad, [], `${mode}:\n${bad.join('\n')}`);
      }
    } finally { await reset(); }
    assert.deepEqual(errors, []);
  });

  await ok('accesibilidad: con la letra al 200 % en 360 px nada se sale de la pantalla (WCAG 1.4.4 y 1.4.10)', async () => {
    const vp = page.viewportSize();
    await page.setViewportSize({width: 360, height: 740});
    try {
      await setLocal({'xo.letra': '200'});
      const bad = [];
      for (const t of tabs) {
        await go(t);
        const o = await overflow(page);
        if (o.length) bad.push(`${t}: ${o.join(' | ')}`);
      }
      assert.deepEqual(bad, []);
    } finally { await page.setViewportSize(vp); await reset(); }
  });

  await ok('accesibilidad: letra, contraste y movimiento se eligen en Ajustes, se recuerdan y siguen al sistema', async () => {
    try {
      await go('ajustes');
      await page.selectOption('#accesibilidad ~ .card select[data-ch=a11ySize]', '150'); await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.documentElement.style.fontSize), '150%');
      assert.ok(await page.evaluate(() => document.documentElement.hasAttribute('data-grande')), '150 %: pantallas recolocadas');
      await page.locator('input[data-ch=a11y][data-k=contrast]').check(); await page.waitForTimeout(300);
      await page.locator('input[data-ch=a11y][data-k=calm]').check(); await page.waitForTimeout(300);
      await page.reload(); await started(); await page.waitForTimeout(300);
      // index.html lo aplica antes de pintar (sin destello) y js/a11y.js lo mantiene
      assert.deepEqual(await page.evaluate(() => { const r = document.documentElement; return [r.style.fontSize, r.hasAttribute('data-contraste'), r.hasAttribute('data-quieto')]; }), ['150%', true, true]);
      await page.locator('input[data-ch=a11y][data-k=contrast]').uncheck(); await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-contraste')), false);
      // lo que pide el sistema se respeta aunque no se marque, y la casilla lo dice
      await reset(); await page.emulateMedia({contrast: 'more', reducedMotion: 'reduce'}); await go('panel'); await go('ajustes');
      assert.deepEqual(await page.evaluate(() => { const r = document.documentElement; return [r.hasAttribute('data-contraste'), r.hasAttribute('data-quieto')]; }), [true, true]);
      const box = page.locator('input[data-ch=a11y][data-k=contrast]');
      assert.ok(await box.isChecked() && await box.isDisabled());
      assert.match(await page.textContent('.a11y'), /Ya lo pide tu móvil/);
      assert.match(await page.textContent('#a11yDecl'), /WCAG 2\.2/);
    } finally { await reset(); }
    assert.deepEqual(errors, []);
  });

  await ok('accesibilidad: «Leer en voz alta» pone un botón en las ventanas de ayuda que las lee y para', async () => {
    // voz de mentira: apunta lo que se dice y si se corta (js/voice.js usa speechSynthesis)
    const fake = () => page.evaluate(() => { window.said = []; window.cut = 0;
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: {speak: u => said.push(u.text), cancel: () => cut++, getVoices: () => [], resume() {}}}); });
    try {
      await go('panel'); await fake(); await go('ajustes');
      await page.locator('input[data-ch=a11y][data-k=read]').check(); await page.waitForTimeout(200);
      await page.click('#helpBtn'); await page.waitForSelector('#helpPanel .panel-read');
      await page.click('#helpPanel .panel-read');
      assert.match((await page.evaluate(() => said)).join(' '), /Ayuda|ajustes/i, 'lee la ventana');
      assert.equal(await page.getAttribute('#helpPanel .panel-read', 'aria-pressed'), 'true');
      const cut = await page.evaluate(() => cut);
      await page.click('#helpPanel .panel-read');
      assert.ok(await page.evaluate(() => cut) > cut, 'para');
      await page.keyboard.press('Escape');
      await page.locator('input[data-ch=a11y][data-k=read]').uncheck(); await page.waitForTimeout(200);
      await page.click('#helpBtn'); await page.waitForSelector('#helpPanel');
      assert.equal(await page.locator('#helpPanel .panel-read').count(), 0, 'sin el ajuste, sin botón');
      await page.keyboard.press('Escape');
    } finally { await page.reload(); await started(); await page.waitForTimeout(300); }
    assert.deepEqual(errors, []);
  });

  await ok('accesibilidad: teclado y lector de pantalla (pestaña actual, pliegues con nombre, ayuda que retiene el foco, archivos)', async () => {
    await go('presupuesto');
    assert.equal(await page.getAttribute('#tabs a.on', 'aria-current'), 'page');
    assert.equal(await page.getAttribute('#secs a.on', 'aria-current'), 'true');
    const names = await page.$$eval('main .fold-b', bs => bs.map(b => b.getAttribute('aria-label')));
    assert.ok(names.length > 2 && new Set(names).size === names.length, `cada pliegue con su nombre: ${names}`);
    assert.equal(await page.locator('main summary .hq').count(), 0, 'ningún «?» dentro de un <summary>');
    // ventana de ayuda: se anuncia con su título, el tabulador no sale de ella y Esc devuelve el foco
    await page.focus('#helpBtn'); await page.keyboard.press('Enter'); await page.waitForSelector('#helpPanel');
    assert.ok(await page.getAttribute('#helpPanel', 'aria-labelledby'));
    for (let i = 0; i < 30; i++) await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.getElementById('helpPanel').contains(document.activeElement)), 'el foco sigue en la ventana');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'helpBtn');
    // «Saltar al contenido»: primer elemento con el tabulador
    await go('panel'); await page.reload(); await started(); await page.waitForTimeout(500); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'main');
    // botón de elegir archivo: se alcanza y se toca con el teclado
    await go('ajustes'); await page.waitForTimeout(800); // Ajustes se repinta sola al saber el estado de instalación y de la caché
    const file = page.locator('label.btn[for=imp]');
    await file.evaluate(l => l.closest('details')?.setAttribute('open', ''));
    assert.equal(await file.getAttribute('role'), 'button');
    await file.focus();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('for')), 'imp', 'el foco en el botón');
    // Intro «toca» el <input type=file> (que el sistema abra su selector no se comprueba: sin pantalla, Chromium a veces no lo abre)
    await page.evaluate(() => document.getElementById('imp').addEventListener('click', e => { e.preventDefault(); window.e2eFile = true; }, {once: true}));
    await page.keyboard.press('Enter');
    assert.ok(await page.evaluate(() => window.e2eFile), 'Intro abre el selector de archivo');
    assert.deepEqual(errors, []);
  });
  await ok('botones de elegir uno: ningún texto se sale ni se pisa en el móvil (5 idiomas, letra normal y al 130 %)', async () => {
    const vp = page.viewportSize();
    /** Botones de los .seg a la vista cuyo texto se sale del botón. */
    const spill = () => page.evaluate(() => [...document.querySelectorAll('.seg>button')].filter(b => {
      const r = document.createRange(); r.selectNodeContents(b);
      const x = r.getBoundingClientRect(), o = b.getBoundingClientRect();
      return o.width && (x.left < o.left - 1 || x.right > o.right + 1 || x.top < o.top - 1 || x.bottom > o.bottom + 1);
    }).map(b => b.textContent.trim()));
    const SHEETS = { // hoja → la abre y dice cuántas opciones tiene
      grupo: async () => { (await import('./js/groupui.js')).openAlertForm({lat: 40.1757, lon: -3.68931}); return 11; },
      osm: async () => { (await import('./js/osmnote.js')).openNote({name: 'Fuente'}); return 4; },
      sugerir: async () => { (await import('./js/feedback.js')).openFeedback(); return 4; }
    };
    try {
      for (const lang of ['es', 'en', 'fr', 'de', 'it']) for (const [width, size] of [[411, ''], [360, ''], [360, '130']]) {
        const at = `${lang}, ${width} px${size && `, ${size} %`}`;
        await page.setViewportSize({width, height: 796});
        await page.evaluate(([l, s]) => { localStorage['xo.idioma'] = l; if (s) localStorage['xo.letra'] = s; else delete localStorage['xo.letra']; }, [lang, size]);
        await go('ajustes'); await page.reload(); await started();
        assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
        assert.ok(await page.$('[data-act=menuProfile]'), 'los perfiles del menú');
        assert.deepEqual(await spill(), [], `Ajustes (${at})`);
        await go('combustible');
        assert.equal(await page.locator('#main .seg>button').count(), 6, 'estrategia y precio');
        assert.deepEqual(await spill(), [], `Combustible (${at})`);
        await go('ajustes');
        for (const [name, open] of Object.entries(SHEETS)) {
          const n = await page.evaluate(open);
          assert.equal(await page.locator('#helpPanel .seg>button').count(), n, name);
          assert.deepEqual(await spill(), [], `${name} (${at})`);
          if (name === 'grupo' && width === 411) { // todo a la vista sin desplazar, y «Guardar» y «Cancelar» en la misma línea
            const [fits, top1, top2] = await page.evaluate(() => { const b = document.querySelector('.help-box'), y = s => b.querySelector(s).getBoundingClientRect().top;
              return [b.scrollHeight <= b.clientHeight + 1, y('[data-gsave="1"]'), y('.acts [data-help=close]')]; });
            assert.ok(fits, `la hoja cabe entera (${at})`); assert.equal(top1, top2, at);
          }
          await page.click('#helpPanel .acts [data-help=close], #helpPanel .row [data-help=close]');
          await page.waitForSelector('#helpPanel', {state: 'detached'});
        }
      }
    } finally {
      await page.evaluate(() => { delete localStorage['xo.idioma']; delete localStorage['xo.letra']; });
      await page.setViewportSize(vp); await go('panel'); await page.reload(); await started();
    }
    assert.deepEqual(errors, []);
  });
  await ok('ventana de crear y editar: cabe en el móvil, se cierra sin guardar y la ayuda y los avisos salen encima', async () => {
    const vp = page.viewportSize(), nTasks = () => page.evaluate(async () => (await import('./js/model.js')).S.vehicle.maint.tasks.length);
    /** ¿Se ve y se puede tocar el centro de lo que encuentra sel? */
    const onTop = sel => page.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, sel);
    const closed = () => page.waitForSelector('#formWin[hidden]', {state: 'attached'});
    const open = async act => { await page.locator(`main [data-act=${act}]`).first().evaluate(b => b.click()); await page.waitForSelector('#formWin:not([hidden]) .win-btns'); };
    try {
      for (const [width, size] of [[411, ''], [360, ''], [360, '130']]) {
        await page.setViewportSize({width, height: 796});
        await page.evaluate(s => { if (s) localStorage['xo.letra'] = s; else delete localStorage['xo.letra']; }, size); await page.reload(); await started();
        for (const [tab, act] of [['mantenimiento', 'mLogNew'], ['papeles', 'docAdd'], ['paises', 'cAddOpen'], ['vehiculo', 'vehAdd'], ['diario', 'jNew']]) {
          await go(tab); await open(act); const at = `${act}, ${width} px ${size}`;
          const out = await page.evaluate(() => { const b = document.querySelector('#formWin .help-box'), w = innerWidth;
            return [...b.querySelectorAll('input,select,textarea,button')].filter(x => x.offsetWidth && (x.getBoundingClientRect().left < 0 || x.getBoundingClientRect().right > w)).length + (b.scrollWidth > b.clientWidth + 1 ? 1 : 0); });
          assert.equal(out, 0, `nada se sale (${at})`); assert.ok(await onTop('#formWin .win-btns .pri'), `«Guardar» a la vista (${at})`);
          await page.keyboard.press('Escape'); await closed();
        }
      }
      await go('mantenimiento'); const n = await nTasks();
      await open('mAdd'); await page.click('#formWin [data-hq]'); await page.waitForSelector('#helpPanel'); assert.ok(await onTop('#helpPanel .help-box'), 'la ayuda sale encima');
      await page.keyboard.press('Escape'); await page.waitForSelector('#helpPanel', {state: 'detached'}); assert.ok(await page.isVisible('#formWin'), 'Esc cierra primero la ayuda');
      await page.click('#formWin .win-btns .pri'); await page.waitForSelector('#toast'); assert.ok(await onTop('#toast'), 'el aviso de lo que falta se ve'); assert.ok(await page.isVisible('#formWin'));
      await page.click('#formWin .panel-x'); await closed(); assert.equal(await nTasks(), n, 'sin guardar no se crea nada');
      // lo escrito a medias en «El día» y «Apuntar gasto» sigue ahí después de corregir un apunte
      await page.evaluate(async () => { const [{S, journal}, {today}] = await Promise.all([import('./js/model.js'), import('./js/util.js')]);
        S.expenses.push({id: 'eWin', journal: journal().id, kind: 'gasto', date: today(), country: 'MA', city: '', cat: 'vida', amount: 5, cur: 'EUR', rate: 1, rateKind: 'propio', eur: 5, notes: ''}); });
      await go('hoy'); await page.evaluate(() => { document.querySelector('#h_n').value = 'Dunas al atardecer'; document.querySelector('#q_amt').value = '12'; });
      await page.locator('[data-act=expEdit][data-id=eWin]').evaluate(b => b.click()); await page.fill('#formWin [data-k=amount]', '7'); await page.click('#formWin .win-btns .pri'); await closed();
      assert.deepEqual(await page.evaluate(async () => [(await import('./js/model.js')).S.expenses.find(e => e.id === 'eWin').amount, document.querySelector('#h_n').value, document.querySelector('#q_amt').value]), [7, 'Dunas al atardecer', '12']);
      await page.evaluate(async () => { const {S} = await import('./js/model.js'); S.expenses = S.expenses.filter(e => e.id !== 'eWin'); });
      await go('mantenimiento');
      await open('mAdd'); await page.fill('#formWin [data-k=name]', 'Correa'); await page.click('#formWin .win-btns [data-act=winCancel]'); await closed(); assert.equal(await nTasks(), n);
    } finally {
      await page.evaluate(() => { delete localStorage['xo.letra']; }); await page.setViewportSize(vp); await go('panel'); await page.reload(); await started();
    }
    assert.deepEqual(errors, []);
  });
};
