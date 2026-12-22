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
};
