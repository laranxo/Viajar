# Cómo cambiar Xeito Overland

Guía para tocar el código sin romper nada. Antes conviene leer [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) (cómo
está hecha) y [docs/MODULOS.md](docs/MODULOS.md) (dónde está cada cosa). El índice de toda la documentación está en
[docs/README.md](docs/README.md).

## Preparar

```
npm run serve       # la app en http://localhost:8765
npm test            # pruebas sin navegador (node 22 o posterior)
npm run check       # sintaxis de todos los módulos
npm install --no-save playwright && npx playwright install chromium webkit
npm run e2e         # pruebas de pantalla en Chromium
npm run e2e:webkit  # las mismas en WebKit (Safari)
```

No hay paso de compilación ni dependencias en tiempo de ejecución: lo que hay en el repositorio es lo que se publica.

## Reglas

1. **Calidad antes que prisa.** Revisa tu propio diff, reutiliza lo que ya existe (`components.js`, `util.js`,
   `money.js`…) en vez de duplicarlo y refactoriza lo que toques si lo deja más claro.
2. **Lógica sin DOM y con prueba.** Los cálculos van en módulos que no tocan la página ni la red, con su prueba en
   `tests/`. Toda función nueva tiene pruebas que cubren sus escenarios, opciones y pantallas.
3. **Nunca texto sin escapar.** Todo HTML con la plantilla `html`; `raw()` solo para HTML que tú controlas.
4. **Ningún texto en el código.** Cada texto visible es una clave en `locales/es.json` (y su traducción en `en.json` y
   `fr.json`) que se usa con `t()`. Las líneas que deben llevar un literal se marcan `// i18n: no`.
   Las líneas nuevas no pasan de 200 caracteres (`npm test` no deja que haya más largas de las que ya había).
5. **Cada dato con su fuente.** Ver [docs/DATOS.md](docs/DATOS.md). Si no es seguro: «Dato dudoso».
6. **Legal y gratis.** Nada de servicios de pago ni cuentas con tarjeta; respeta las condiciones de cada fuente.
7. **Sin conexión.** Cada archivo nuevo de la app va en `CORE` de `sw.js`.
8. **La ayuda al día.** Si cambias lo que hace un bloque, cambia su «?» (y la Ayuda completa sale sola de ahí).
   Los textos largos (ayuda, Guía, notas y avisos largos) van en viñetas, una idea por línea empezando por `- `, y se
   pintan con `tmd()` o `md()`; `node tools/listas.mjs aplicar` los pasa solo y `npm test` no deja ninguno en párrafo largo.
9. **La documentación al día.** Si cambias cómo funciona algo de lo que cuenta `docs/`, cámbialo en el mismo PR.

## Recetas

### Una pantalla nueva

1. `js/views/<nombre>.js` con `view()` (y `after()`, `leave()` o `enabled()` si hace falta) y sus manejadores con
   `on()`. Mira `js/views/escenarios.js` como ejemplo corto.
2. Regístrala en `VIEWS` de `js/main.js` y en su sección de `SECTIONS` (`js/nav.js`).
3. Añádela a `CORE` de `sw.js`.
4. Textos: `nav.tab.<nombre>`, la ayuda de pantalla `help.<nombre>.what`, `.step.N`, `.tip.N`, y los de sus bloques
   (receta siguiente).
5. Añádela a [docs/MODULOS.md](docs/MODULOS.md).
6. `tests/views.test.js` la pinta sola en `npm test`; añade sus flujos al grupo de `tests/e2e/` que le toca
   (lo común, como `page`, `go` u `ok`, está en `tests/e2e/comun.mjs`). Cada grupo empieza con la app recién abierta y sin
   datos: no puede contar con lo que haga otro. Para correr solo uno: `node tests/e2e.mjs ruta`.

### Un bloque nuevo dentro de una pantalla

1. Pon el «?» junto a su título: `<h2>${t('…')} ${hq('<pantalla>.<clave>')}</h2>` (o `hq(id, true)` como hijo directo
   de una `.card` o `.kpis`).
2. Añade `<clave>` a `KEYS[<pantalla>]` de `js/helpitems.js`, en el orden en que sale.
3. Escribe `hq.<pantalla>.<clave>.t`, `.what` y `.use` en todos los idiomas.
4. Si es de consulta y se puede ocultar, añádelo a `BLOCKS` de `js/menu.js`.

`tests/help.test.js` falla si falta el texto de un «?» o el «?» de un texto; `tests/views.test.js`, si quedan dos
«?» juntos.

### Un módulo nuevo

1. Empieza el archivo con un comentario que diga para qué sirve y por qué está hecho así.
2. Cada función exportada lleva encima un comentario `/** … */` con lo que hace, lo que recibe y lo que devuelve
   (`tests/docs.test.js` lo exige).
3. Si es lógica, sin DOM ni red, con su `tests/<módulo>.test.js`.
4. Añádelo a `CORE` de `sw.js` y a [docs/MODULOS.md](docs/MODULOS.md) (lo exigen `tests/version.test.js` y
   `tests/docs.test.js`).

### Un ajuste nuevo

1. Su valor por defecto en `defaultSettings()` (`js/model.js`): con eso no hace falta migración.
2. Si es un número, su regla en `SETTINGS` de `js/valid.js` y el cambio con `setNum()`.
3. El control, en su bloque de Ajustes (los ajustes nuevos van siempre en Ajustes): `js/views/ajustes.js`, o `js/netui.js`
   (conexiones y privacidad) y `js/datosui.js` (copias, sincronizar y perfiles).
4. Si describe el móvil y no el viaje (claves, mapas, lo elegido en pantalla), añádelo a `SKIP_SETTINGS` de
   `js/sync.js` para que no viaje al sincronizar.

### Cambiar la forma de algo ya guardado

Renombrar, mover o partir un campo de `S` necesita migración: sube `STATE_VERSION` en `js/migrate.js`, añade la
función que pasa de la versión anterior y su prueba en `tests/migrate.test.js` con un estado antiguo real.

### Un texto nuevo

Clave en `locales/es.json` y su traducción en los demás (`en.json`, `fr.json`, `de.json`) con los mismos `{valores}`. Para HTML con
negritas o enlaces, `th()` o `tmd()` de `js/html.js`.

### Un servicio en línea nuevo

Solo si es gratis, sin cuenta de pago y sus condiciones lo permiten. La consulta y la lectura de la respuesta en un
módulo sin DOM (como `js/meteo.js`), la descarga en el módulo de red que le toque (`js/osmnet.js`, `js/weathernet.js`,
`js/elevnet.js` o `js/online.js`) con `net()` de `js/net.js` para que quede en el comprobador de conexiones, y una fila en la tabla de servicios de [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md). Dilo también en `set.flows` (`locales/`) y en las cinco páginas de `privacidad/`.

## Versión y novedades

Cada PR que cambia la app sube la versión (`MAJOR.MINOR.PATCH`) en tres sitios que deben coincidir, y la caché:

| Dónde | Qué |
|---|---|
| `package.json` | `version` |
| `js/install.js` | `VERSION` |
| `sw.js` | `VERSION` y el número de la caché `C` (`xeito-overland-vNNN`) |
| `CHANGELOG.md` | Apartado `## x.y.z · AAAA-MM-DD` arriba, una línea por cambio contada para el usuario, con `(PR n)` |
| `sw.js`, `data/huellas.json` | Huellas de los archivos de la app (`H`) y de los datos: `npm run huellas` (al final, tras tocar cualquier archivo de `CORE`, `locales/` o `data/`). Con ellas una versión nueva solo descarga lo que cambió; `npm test` falla si no están al día |

Si dos PR chocan de versión, el que entra después sube la suya y mueve su apartado arriba. Un PR que solo cambia
documentación o pruebas no sube versión.

## Antes de abrir el PR

- [ ] `npm test`, `npm run check` y `npm run e2e` en verde (Actions pasa también WebKit).
- [ ] Pruebas para todo lo nuevo: escenarios, opciones y pantallas.
- [ ] Revisado el propio diff: sin código muerto, sin duplicados, nombres claros.
- [ ] Textos en `locales/` en todos los idiomas; «?» y Ayuda completa al día.
- [ ] Archivos nuevos en `CORE` de `sw.js` y en `docs/MODULOS.md`.
- [ ] Versión y `CHANGELOG.md`, si cambia la app, y `npm run huellas`.
- [ ] `docs/` al día si cambia la arquitectura, los datos o el diseño.
