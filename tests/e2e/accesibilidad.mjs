// Pruebas de pantalla: accesibilidad (WCAG 2.2 AA; Ajustes › Accesibilidad, js/a11y.js). Las corre tests/e2e.mjs en orden.
// - axe-core (revisión automática de accesibilidad) en todas las pantallas: claro, oscuro, y contraste alto con la letra
//   al 200 %; sin ningún fallo de nivel A ni AA.
// - Letra al 200 % en un móvil de 360 px: nada se sale de la pantalla a lo ancho.
// - Los ajustes de Accesibilidad se aplican y se recuerdan; los del sistema se respetan.
// - Teclado y lector de pantalla: pestaña actual, pliegues con nombre, «?» fuera de los <summary>, ventana de ayuda que
//   retiene el foco, botones de archivo alcanzables.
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
};
