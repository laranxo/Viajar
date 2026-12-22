// Pruebas de pantalla del viaje de ejemplo (js/ejemplo.js): se abre con un botón, cada pantalla tiene algo que enseñar,
// la banda cabe en el móvil y «Volver a mi perfil» deja tus datos como estaban. En su propia pestaña: no toca el estado común.
import {URL0, assert, browser, ok, openFolds} from './comun.mjs';

/** Corre las pruebas del grupo. */
export default async () => {
  await ok('viaje de ejemplo: se abre desde la Ayuda en un perfil aparte, llena las pantallas y se vuelve a tus datos', async () => {
    const ctx = await browser.newContext({viewport: {width: 320, height: 640}, serviceWorkers: 'block', locale: 'es-ES'});
    const p = await ctx.newPage();
    await openFolds(p); // al entrar, todo sale plegado: las pruebas tocan lo de dentro
    await p.route(u => !u.href.startsWith(URL0), r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept());
    const S = () => p.evaluate(async () => { const {S} = await import('./js/model.js'); return {n: S.expenses.length, days: S.days.length, veh: S.vehicles.length}; });
    try {
      await p.goto(URL0 + '#ayuda'); await p.waitForTimeout(600);
      const before = await S();
      await p.click('[data-act=exOpen]'); await p.waitForTimeout(800);
      assert.match(p.url(), /#panel$/);
      assert.ok(await p.isVisible('.ej-bar'), 'banda del ejemplo');
      const bar = await p.evaluate(() => { const r = document.querySelector('.ej-bar').getBoundingClientRect(); return {w: r.right, h: r.height, sw: document.documentElement.scrollWidth}; });
      assert.ok(bar.w <= 320 && bar.sw <= 320, `cabe a 320 px: ${JSON.stringify(bar)}`);
      const ex = await S();
      assert.ok(ex.n > 15 && ex.days === 8 && ex.veh === 2, JSON.stringify(ex));
      // cada pantalla con su contenido, sin errores
      for (const [tab, sel] of [['hoy', '#hf'], ['enruta', '.kpis'], ['diario', '[data-act=dayEdit]'], ['gastos', '#q_amt'], ['presupuesto', '.kpis'],
        ['papeles', '[data-act=docAdd]'], ['fronteras', 'input[data-ch=check]:checked'], ['mantenimiento', '#m_odo'], ['vehiculo', 'input[data-k=cons]'],
        ['mapa', '#lmap'], ['escenarios', 'table'], ['cuaderno', 'main h1, main h2']]) {
        await p.goto(URL0 + '#' + tab); await p.waitForTimeout(400);
        assert.ok(await p.locator(sel).count() > 0, `${tab}: ${sel}`);
        assert.ok(await p.isVisible('.ej-bar'), `${tab}: banda`);
      }
      // el roadbook de la pista de las dunas, con viñetas tuyas y propuestas por revisar
      await p.goto(URL0 + '#mapa'); await p.waitForTimeout(500);
      await p.click('[data-act=mapRoadbook]'); await p.waitForTimeout(500);
      assert.match(await p.textContent('main'), /Arena blanda/);
      await p.click('[data-act=rbEdit]'); await p.waitForTimeout(300);
      assert.ok(await p.locator('[data-act=rbOk]').count() > 0, 'propuestas con ✓ Vale');
      // fotos dibujadas en los días del diario (sin descargar nada)
      assert.ok(await p.evaluate(async () => { const {S} = await import('./js/model.js'); const {getPhoto} = await import('./js/photos.js');
        const ids = S.days.flatMap(d => d.photos || []); return ids.length >= 5 && !!(await getPhoto(ids[0]))?.size; }), 'fotos en los días');
      await p.goto(URL0 + '#mantenimiento'); await p.waitForTimeout(400);
      assert.match(await p.textContent('main'), /Pinchazo reparado/, 'historial del vehículo');
      await p.click('[data-act=exLeave]'); await p.waitForTimeout(600);
      assert.equal(await p.locator('.ej-bar').count(), 0);
      assert.deepEqual(await S(), before, 'tus datos como estaban');
      // un tutorial desde tu perfil: «🎓 Con el viaje de ejemplo» lo abre y sigue el mismo tutorial dentro
      await p.goto(URL0 + '#ayuda'); await p.waitForTimeout(400);
      await p.click('#ay-tutoriales [data-act=tour][data-t=diario]'); await p.waitForTimeout(400);
      await p.click('#tour [data-tour=ex]'); await p.waitForTimeout(1500);
      assert.ok(await p.isVisible('.ej-bar'), 'ya en el ejemplo');
      assert.match(await p.textContent('#tour .tour-h'), /1\/\d/, 'el tutorial empieza otra vez');
      assert.equal(await p.locator('#tour [data-tour=ex]').count(), 0, 'dentro del ejemplo no se ofrece');
      await p.click('#tour [data-tour=x]');
      await p.click('[data-act=exLeave]'); await p.waitForTimeout(600);
      assert.deepEqual(errs, []);
    } finally { await ctx.close(); }
  });

  await ok('móvil de 411 px con el viaje de ejemplo: cifras enteras, decimales con coma y nada aplastado, a 100 y 130 %', async () => {
    for (const letter of [100, 130]) {
      const ctx = await browser.newContext({viewport: {width: 411, height: 796}, serviceWorkers: 'block', locale: 'es-ES'});
      await ctx.addInitScript(l => { if (l !== 100) localStorage.setItem('xo.letra', l); }, letter);
      const p = await ctx.newPage(), at = async tab => { await p.goto(URL0 + '#' + tab); await p.waitForTimeout(400); };
      await openFolds(p);
      await p.route(u => !u.href.startsWith(URL0), r => r.abort());
      const box = sel => p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return {w: r.width, h: r.height, x: r.x, right: r.right}; });
      try {
        await at('ayuda'); await p.click('[data-act=exOpen]'); await p.waitForTimeout(800);
        await at('mapa');
        const lg = await box('.tracks .trk .lg'), name = await box('.tracks .trk .tn'), data = await box('.tracks .trk .tk');
        assert.deepEqual([lg.w, lg.h], [12, 12], 'el color de la pista, un cuadrado');
        assert.ok(name.w > 300 && data.w > 300, `nombre y datos a todo el ancho: ${name.w}, ${data.w}`);
        await at('gastos');
        const cut = await p.evaluate(() => [...document.querySelectorAll('.stack .amt .nobr')].filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth - 8 || e.getClientRects().length > 1; }).map(e => e.textContent));
        assert.deepEqual(cut, [], 'importes enteros');
        assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#qf .chips')).gridTemplateColumns.split(' ').length), 3, 'partidas en 3 columnas');
        await at('cuaderno');
        const risk = await p.evaluate(() => { const e = [...document.querySelectorAll('table.stack td.small.wide')].find(x => x.offsetWidth); return e.offsetWidth / e.closest('tr').offsetWidth; });
        assert.ok(risk > 0.95, `seguridad a todo el ancho: ${risk}`);
        await at('ruta'); assert.ok((await box('#sq')).w > 320, 'buscador de paradas a todo el ancho');
        await at('mantenimiento');
        const pad = await p.evaluate(() => { const d = document.querySelector('details.task:is(.warn,.bad)'); d.open = true; return d.querySelector('input').getBoundingClientRect().x - d.getBoundingClientRect().x; });
        assert.ok(pad >= 8, `los campos no tocan el borde: ${pad}`);
        for (const tab of ['paises', 'presupuesto', 'vehiculo', 'diario', 'ajustes']) {
          await at(tab);
          const bad = await p.evaluate(() => {
            const main = document.querySelector('main'), dot = /(?<![\d.])\d+\.\d{1,2}(?![\d.])/;
            return {num: [...main.querySelectorAll('input[data-num]')].map(e => e.value).filter(v => dot.test(v)),
              text: [...main.querySelectorAll('td.n, .cols-x')].map(e => e.textContent).filter(x => dot.test(x) || /\d{4}-\d\d-\d\d/.test(x)), over: document.documentElement.scrollWidth - innerWidth};
          });
          assert.deepEqual(bad, {num: [], text: [], over: 0}, `${tab} al ${letter} %`);
        }
      } finally { await ctx.close(); }
    }
  });
};
