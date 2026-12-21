// Pruebas de pantalla en un navegador real (Playwright) a tamaño de móvil.
// Ejecutar: npm run e2e (Chromium, como Android) o npm run e2e:webkit (WebKit, el motor de Safari en iPhone).
// Necesita el paquete «playwright» instalado y el navegador correspondiente.
// Comprueba que todas las pantallas se pintan sin errores y los flujos principales: menú, En ruta,
// consumo real desde Gastos, alta de un país, validación de números y que cada paso de los tutoriales encuentra su elemento.
// Las pruebas están en tests/e2e/, un grupo por pantalla o tema; ONLY=texto corre solo las que lo llevan en el nombre.
import {browser, server, hf, ok, errors, assert} from './e2e/comun.mjs';
import inicio from './e2e/inicio.mjs';
import navegar from './e2e/navegar.mjs';
import viaje from './e2e/viaje.mjs';
import ajustes from './e2e/ajustes.mjs';
import mapas from './e2e/mapas.mjs';
import dia from './e2e/dia.mjs';
import avisos from './e2e/avisos.mjs';
import varios from './e2e/varios.mjs';
import ruta from './e2e/ruta.mjs';
import pro from './e2e/pro.mjs';
import robustez from './e2e/robustez.mjs';
import accesibilidad from './e2e/accesibilidad.mjs';
import ejemplo from './e2e/ejemplo.mjs';

// Los grupos, en este orden: comparten la página y cada uno sigue donde lo dejó el anterior.
try {
  for (const group of [inicio, navegar, viaje, ajustes, mapas, dia, avisos, varios, ruta, pro, accesibilidad, ejemplo, robustez]) await group();
  await ok('sin errores de JavaScript en todo el recorrido', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close(); hf.close();
}
