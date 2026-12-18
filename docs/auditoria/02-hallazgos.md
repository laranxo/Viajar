# 02 · Hallazgos (P0-P3, con evidencia)

Auditoría integral de Xeito Overland, 18-12-2026. Volver al [resumen](01-resumen-ejecutivo.md).

**Versión auditada:** v2.201.0 (commit `a33296d`). Durante la auditoría se fusionaron los PR 132 y 133 (v2.203.0).
Se revisó que el PR 133 no cambia ninguno de los archivos de los hallazgos P0 y P1 (`store.js`, `calc.js`,
`limits.js`, `trip.js`, `stages.js`, `profiles.js`, `sync.js`), así que siguen vigentes. Los que el PR 133 puede
haber resuelto se marcan así.

## Cómo leer esta lista

**Prioridad**

| | Significa |
|---|---|
| **P0** | Puede perder datos del usuario o dar una cifra peligrosa (combustible, altura o peso). Arreglar antes que nada. |
| **P1** | Fallo grave de una función principal o de seguridad. |
| **P2** | Mejora importante: fallo con salida, rendimiento, accesibilidad, datos. |
| **P3** | Detalle menor. |

**Estado**

| | Significa |
|---|---|
| **CONFIRMADO** | Reproducido aquí con un script, una medida o una captura. |
| **CONFIRMADO (inyectado)** | Reproducido provocando la causa a propósito (p. ej. un fallo de IndexedDB). Demuestra que el código falla si ocurre la causa; no mide cada cuánto ocurre. |
| **RIESGO** | Visto en el código, sin reproducir. |
| **PENDIENTE DE DISPOSITIVO** | Solo se puede ver en un móvil real (ver [05](05-riesgos-y-pruebas-en-dispositivo.md)). |

**Id**: la letra dice qué auditoría lo encontró. **A** técnica, PWA, seguridad y sin conexión · **B** cálculos,
mapas y datos · **C** experiencia de uso · **D** funciones. **PR**: número de PR estimado para arreglarlo.

**Evidencia**: `archivo:línea` de v2.201.0 y el script que lo reproduce. Los scripts, los informes completos de cada
auditoría y las capturas están en la carpeta del proyecto `auditoria/` (`scripts/aud-a…d/`, `informes/`,
`capturas/`), fuera del repositorio para no engordar el historial de git.

Siglas: **IDB** = IndexedDB, la base de datos del navegador donde viven tus datos · **SW** = *service worker*, la
parte que guarda la app para usarla sin conexión · **XSS** = que un texto ajeno se ejecute como código dentro de la
app · **CSP** = *Content Security Policy*, la lista de lo que la página puede ejecutar · **OSRM** = servicio libre de
rutas (solo coche) · **ORS** = OpenRouteService, servicio de rutas con perfil de camión (clave gratuita) · **MMA** =
masa máxima autorizada · **WCAG** = pautas internacionales de accesibilidad · **CLS** = cuánto salta el contenido al
cargar.

---

## P0 · Arreglar antes que nada (4)

| Id | Estado | Qué pasa | Evidencia | Arreglo propuesto | PR |
|---|---|---|---|---|---|
| **A-01** | CONFIRMADO (inyectado) | **Si falla una sola lectura de IDB al abrir, la app arranca vacía y sobrescribe los datos.** Se perdieron los 50 gastos de la prueba. | `js/store.js:27` (`q.onerror = () => r(null)`: un error se confunde con «no hay datos») → `js/model.js:97` `normalize(null)` crea un estado nuevo → `js/main.js:136` lo guarda. Script `aud-a/idbfail.cjs`. | `get()` rechaza si hay error (distinguir «no existe» de «no se pudo leer»); `loadState` reintenta y, si sigue fallando, aviso que bloquea y **nunca guarda**. Copia `state:previo` antes de escribir un estado con muchos menos registros. Reabrir la conexión si se pierde (A-19). Prueba e2e con el fallo inyectado. | 1 |
| **B-01** | CONFIRMADO | **En ruta promete más autonomía de la real en terreno duro**: usa el consumo medio de todo el viaje. Con 150 l y un tramo de arena muestra 422 km; los reales son 284 (+49 %). | `js/trip.js:13` (`rate = R.litersTotal / R.kmTotal`), usado para autonomía y litros gastados; `js/views/enruta.js:66`. Script `aud-b/range.mjs`. | Autonomía con el consumo del tramo actual y los siguientes (terreno y relieve incluidos), el más desfavorable de los próximos 200 km. | 1 |
| **B-02** | CONFIRMADO | **«Comprobar la ruta» compara los límites de peso con el peso en orden de marcha (9 t) y no con la MMA (10 t).** Un puente de 9,5 t o de 10 t no avisa. ORS, en cambio, sí usa la MMA: los dos criterios no coinciden. | `js/limits.js:66` (`mine = num(V.weight) \|\| num(V.mma)`). Script `aud-b/limits.mjs`. | Comparar con el mayor de los dos; aviso «depende de la carga» si el límite está entre el peso en marcha y la MMA. | 1 (con B-04) |
| **B-03** | CONFIRMADO | **La pantalla Vehículo dice «Ruta calculada como camión», pero sin clave de ORS la ruta sale de OSRM de coche**, que no tiene en cuenta los 3,5 m ni las 10 t. Ni el Panel ni la Ruta lo avisan. Con ORS elegido y sin clave, también sale OSRM coche. | `js/views/vehiculo.js:59` + `locales/es.json` `veh.route.hgv` frente a `js/online.js:76-93` y `js/stopsui.js:43` (motor por defecto `osrm`). Script `aud-b/online.mjs`. | Aviso fijo en Panel y Ruta cuando el vehículo es camión y el tramo vino de OSRM («ruta de coche: no tiene en cuenta tus medidas»); cambiar el texto de Vehículo. | 1 |

## P1 · Fallos graves (13)

| Id | Estado | Qué pasa | Evidencia | Arreglo propuesto | PR |
|---|---|---|---|---|---|
| A-02 | CONFIRMADO (inyectado) | Un cambio de perfil interrumpido (app cerrada a mitad) **pierde un perfil entero**. | `js/profiles.js:50-68`: 4-6 escrituras sueltas; la lista se guarda la última. `aud-a/profiles.cjs`. | Cambio de perfil en **una sola transacción** (`batch()` en `store.js`). | 1 |
| A-03 | CONFIRMADO | Con la app abierta en dos ventanas (p. ej. instalada y una pestaña de Chrome), **la última que guarda borra lo de la otra**. | Sin `BroadcastChannel`, `navigator.locks` ni número de revisión. `aud-a/multitab.cjs`. | Número de revisión al guardar; si otra ventana guardó, avisar y recargar. | 1 |
| A-04 | CONFIRMADO | **Con la red lenta la app no arranca**: «Cargando…» hasta que contesta la red (20 s en la prueba; con cobertura mala o el wifi de un camping, minutos). | `sw.js` sirve `data/` con red primero y sin tiempo límite; `js/main.js:134` espera `loadDB(false)` antes de pintar. `aud-a/liefi.cjs`. | Arrancar con la copia guardada y actualizar después (o red con 3 s máximo). | 1 (con B-13) |
| A-05 | CONFIRMADO | **Una copia, un archivo de sincronización o un GPX preparados con mala intención ejecutan código en la app.** No hay CSP. | (a) `js/main.js:62`: id de escenario sin escapar en `<option value>` (`aud-a/xss2.cjs`). (b) `js/views/mapa.js:164`: `bindTooltip(ly.name)` con el nombre del archivo GPX como HTML (`aud-a/xss.cjs`). Riesgo igual en `mapa.js:162` y `:177`. Los nombres de puntos GPX y los sitios de Overpass/iOverlander **sí** se escapan bien. | Escapar esos 4 sitios; validar ids al importar; prueba que busque `bindTooltip(`/`bindPopup(`/`innerHTML` sin escapar; CSP en `<meta>`. | 1-2 |
| A-06 | RIESGO | **La app nunca recuerda hacer copia** ni dice cuándo fue la última. Sin servidor, es la única defensa ante robo, pérdida o rotura del móvil. | Ni `lastBackup` ni recordatorio en el código. Igual que D-02. | Fecha de la última copia; aviso en Panel/Hoy a los X días o Y apuntes nuevos; «Compartir copia» con la hoja del móvil. | 1 |
| B-04 | CONFIRMADO | Un gálibo **igual** a la altura del vehículo (3,5 m) no avisa. | `js/limits.js:61` (`lim < mine`). `aud-b/limits.mjs`. | Aviso «justo» si sobra menos de 10 cm. | (con B-02) |
| B-05 | CONFIRMADO | Si OSRM no encuentra carretera (pistas del desierto), «Comprobar la ruta» da el tramo por revisado y dice **«nada prohibido»**. | `js/online.js:371-375,397-405`. `aud-b/limits2.mjs`. | Marcar el tramo «sin comprobar» y no contarlo como revisado. | 1 |
| B-06 | CONFIRMADO | Si un tramo apunta a un lugar que ya no existe, **el cálculo entero falla** (error de programación) y dejan de funcionar Panel y Presupuesto. Puede llegar por una base nueva, una copia o una sincronización. | `js/calc.js:123` usa `t(...)` y `js/calc.js:136` declara `const t` en el mismo bloque (zona muerta temporal de JavaScript). `aud-b/tdz.mjs`. Comprobado también a mano en el código. | Renombrar la variable local; prueba con un lugar inexistente. | 1 |
| B-07 | CONFIRMADO | **Los visados no se suman por estancias**: 140 días en Turquía en dos visitas no avisan de la regla de 90 en 180. No hay cálculo de Schengen para pasaportes de fuera de la UE. | `js/calc.js:311-314`. `aud-b/visa.mjs`. | Ventana móvil de 180 días por país y por el conjunto Schengen (lista con fuente en `db.json`). | 1-2 |
| B-08 | CONFIRMADO | **Salida y puesta de sol en hora UTC** en EE. UU., Canadá, México, Reino Unido, Suiza y Austria. En Moab pone 11:53 y 02:45 en vez de ≈05:58 y 20:45. | `js/stages.js:60-62`: la tabla `TZ` no tiene esos países. `aud-b/tz.mjs`. | Zona horaria por país (o por punto: EE. UU., Canadá y México tienen varias) en `db.json` con fuente; prueba por país. | 1 |
| B-09 | CONFIRMADO | **Salir con el depósito a medias desde un lugar sin gasolinera no da ningún aviso**; la simulación se queda en 0 l sin decirlo. | `js/calc.js:96` (la salida siempre cuenta como gasolinera) y `js/calc.js:71` (`Math.max(0, …)` oculta el déficit). `aud-b/fuel.mjs`. | Guardar el déficit y avisar si algún tramo acaba bajo la reserva. | 1 |
| C-01 | CONFIRMADO (emulación) | **Mientras la app no está instalada, «Instalar app» empuja fuera de la pantalla el «?»** (y ⚙ Ajustes en 320 px o en alemán) y deja el selector de escenario en 16 px. Es lo primero que ve una persona nueva. | `#instBtn` visible: `#helpBtn` en x=366-400 con pantalla de 360. Capturas `C-01-cabecera-instalar-360-android.png`, `C-01b-iphone15-…`. Revisar tras el PR 133. | «Instalar» fuera de la fila de la cabecera (icono de 34 px o tarjeta en Panel/Ajustes); prueba e2e a 320 y 360 px en es y de. | 1 |
| C-02 | CONFIRMADO en Chromium · PENDIENTE DE DISPOSITIVO | **Coma decimal: «12,5» en el importe de Hoy se guarda como 125,00 € sin avisar**, y «55,3» litros como 553. | `#q_amt`, `#q_l` son `type=number`. Captura `C-02-coma-decimal-12,5-guardado-como-125.png`; script `aud-c/coma.mjs`. Depende del teclado y del idioma del móvil: Manu debe confirmarlo. | Campos de dinero, litros y km como texto con `inputmode="decimal"`, leídos con `toNum`/`checkNum` (ya admiten coma). | 1 (con C-03) |

Las carencias de producto (diario sin texto largo ni fotos, mantenimiento sin historial, documentos con una sola
foto, sin ficha de emergencia…) no son fallos: están como propuestas en el [backlog](04-backlog-y-hoja-de-ruta.md).

## P2 · Mejoras importantes (36, una ya resuelta)

### Datos y copias

| Id | Estado | Qué pasa | Evidencia | Arreglo | PR |
|---|---|---|---|---|---|
| A-08 | CONFIRMADO · PENDIENTE DE DISPOSITIVO (iPhone) | La copia con fotos se monta entera en memoria: 60 MB de fotos → pico de 313 MB. En un iPhone es probable que Safari cierre la app. | `js/views/ajustes.js:146-148`, `js/photos.js:66-70`; `js/util.js:120-124` no libera `createObjectURL`. `aud-a/bigbackup.cjs`. | Archivo por partes (`Blob` de trozos) o ZIP con fotos en binario (`xlsx.js` ya hace ZIP). | 1 |
| A-09 | CONFIRMADO | La copia no se puede verificar y **se restaura sin preguntar**: una «copia» casi vacía sustituye todo (queda «Deshacer», una vez). | Sin fecha, versión, recuentos ni suma de control; `backupProblem` (`ajustes.js:152`). `aud-a/backup.cjs`. | Metadatos (versión, fecha, recuentos, SHA-256); «Copia del 12-11: 1.230 gastos… ¿Sustituir?»; comprobar recuentos tras restaurar. | 1 |
| A-10 | CONFIRMADO | Restaurar la copia en otro móvil **clona la identidad de sincronización**: después los dos no se pueden sincronizar. | La copia lleva `sync.me`; `js/sync.js:61`. `aud-a/sync-clone.mjs`. | No llevar `sync.me` o generarlo nuevo al restaurar. | 1 (pequeño) |
| A-11 | CONFIRMADO | La copia lleva **solo el perfil activo**. | `backupState` (`ajustes.js:141`). | «Copia de todos los perfiles» o aviso claro. | 1 |
| A-12 | CONFIRMADO | Si algo falla al arrancar (un módulo, una migración, un navegador antiguo), **«Cargando…» para siempre** sin mensaje. No se guarda copia antes de migrar. | `start()` sin `try` (`main.js:130`); `migrate.js:88`; *import attributes* (`i18n.js:5`) exigen Safari 17.2 / Chrome 123 / Firefox 138. `aud-a/addall.cjs`. | Vigilante en `index.html` (a los 8 s: «Recargar» y «Descargar mis datos»); `state@v<N>` antes de migrar; mensaje de navegador no compatible. | 1 |
| A-13 | CONFIRMADO | **Nada dice si la app está lista sin conexión.** Si 1 de los 136 archivos falla al instalar, no queda nada guardado y la app no lo dice. | `addAll` es todo o nada; ningún indicador. `aud-a/addall.cjs`. | «✓ Lista sin conexión (vX)» en Ajustes y bienvenida; base de D-01. | 1 |
| A-16 | RIESGO · PENDIENTE DE DISPOSITIVO | La descarga de un mapa grande **no se reanuda**: si se corta al 95 %, hay que empezar de cero. | `js/basemap.js:51-57`. | Descarga por rangos en trozos guardados y reanudar. | 1-2 |
| A-17 | RIESGO (medido en parte) | Todo el estado (incluidos sitios de Overpass, geometrías y traza) se reescribe entero en cada cambio; `dbHistory` crece sin límite. | `model.js:99`. 1 MB → 34 ms con CPU 6×. | Separar `S.live` en claves propias. | 1-2 |
| A-19 | RIESGO · PENDIENTE DE DISPOSITIVO | La conexión a IDB nunca se reabre. Safari tiene un fallo conocido al volver de segundo plano: entonces cada guardado fallaría hasta recargar (con aviso). Causa probable de A-01. | `store.js:6-13` sin `onclose`/`onversionchange`. | Reabrir y reintentar una vez. | (con A-01) |
| B-12 | CONFIRMADO (simulado) | Tipos de cambio en vivo sin validar ni caducar: un valor raro hace que **esos gastos desaparezcan del total** sin aviso. | `js/online.js:50-66`, `js/model.js:229-237`. `aud-b/online.mjs` pasos 9-10. | Solo números > 0; avisar de saltos > 50 % y de cambios de más de 30 días. | 1 |
| B-16 | RIESGO | Con red, los mapas descargados que no estén en el índice publicado **se borran sin preguntar**; no se avisa de mapas viejos. | `js/views/mapa.js:305`. | Preguntar antes de borrar; «Actualizar (N MB)». | 1 |
| B-31 | RIESGO | La base descargada no se valida: un `db.json` con forma rara entra y el cálculo falla. | `js/model.js:104-114`. | Comprobar forma mínima antes de `setBaseDB`. | (con A-04) |

### Red, rendimiento y privacidad

| Id | Estado | Qué pasa | Evidencia | Arreglo | PR |
|---|---|---|---|---|---|
| A-07 | CONFIRMADO | Cada versión nueva descarga **entera** la app (4,71 MB), aunque cambie una línea; hubo unas 40 versiones en 30 días (≈190 MB/mes a quien acepte todas, a veces en itinerancia). | `sw.js:9-11` (`addAll(CORE)` con `cache: 'reload'`). | Huellas por archivo y copiar de la caché vieja lo que no cambió; o `data/` en su propia caché. | 1 |
| A-14 | CONFIRMADO (medido) | Con 3.000 gastos, 750 días y 200 paradas, y la CPU 6× más lenta (simulación, no móvil real): Escenarios 486 ms, Calendario 389 ms, Diario hasta 504 ms por repintado. | `aud-a/perf.cjs`, `perf2.cjs`. | Diario paginado, memoria de `compute()`, repintar solo el bloque. | 2 |
| A-15 | CONFIRMADO (medido) | Todo el código se carga antes de pintar: 106 módulos (1,08 MB) y 296 KB de librerías del mapa. Primera visita en 3G emulado: 116 peticiones, 12,9 s (sin comprimir; Pages comprime). | `aud-a/graph.mjs`. Igual que C-21. | `import()` diferido de pantallas y del mapa (siguen en CORE). | 1-2 |
| A-18 | CONFIRMADO (OSRM) / RIESGO | **Privacidad**: al abrir con conexión se envían sin preguntar la ruta a OSRM y Overpass (incluido el espejo de VK) y los puntos reales del diario a OSRM. Está explicado en Ajustes › Privacidad. | `online.js:512-530`, `:31`; `main.js:146,180`. | Interruptor «Actualizar al abrir», respetar el ahorro de datos, valorar quitar el espejo de VK, traza real solo con permiso. | 1 |
| B-13 | RIESGO | **Ninguna llamada a la red tiene tiempo máximo**: con cobertura mala, la actualización se puede quedar colgada y bloquear la siguiente. | Sin `AbortSignal` en `js/`; `netlog.js` `tracked()`. | `AbortSignal.timeout()` en `tracked()`. | 1 |
| B-14 | CONFIRMADO | «Optimizar orden» congela la app: 100 paradas 5,1 s en un portátil (en el móvil, 3-5 veces más). | `js/route.js:110-139`. `aud-b/opt.mjs`. | Matriz de distancias, 2-opt incremental, límite de tiempo. | 1 |
| B-21 | RIESGO (sin web) | Condiciones de uso por revisar: el **servidor de demostración de OSRM** no está pensado para apps; **Esri World Imagery** fuera de ArcGIS; límites de ORS gratis (los 429 se tragan sin aviso). | `mapa.js:35`, `online.js`. | Revisar en la web, citarlas en `docs/`, bajar ritmo con ORS, preferir FOSSGIS. | 1 |

### Cálculos y datos

| Id | Estado | Qué pasa | Evidencia | Arreglo | PR |
|---|---|---|---|---|---|
| B-10 | CONFIRMADO / RIESGO | «Comprobar la ruta» mira la ruta OSRM coche y no lee `maxweight:hgv`, `maxaxleload`, `hgv:conditional`, `access` ni alturas en pies. | `js/online.js:372`, `js/limits.js:12`. | Añadir etiquetas y «ft»; con ORS, comprobar su propia geometría. | 1 |
| B-11 | CONFIRMADO | Importar CSV: «1.200» se lee 1,2; «(25,00)» como positivo; fechas imposibles aceptadas. | `js/importer.js:123-141`. `aud-b/imp.mjs`. | Decidir separador por mayoría de la columna; validar fechas. | 1 |
| B-15 | CONFIRMADO | «Descargar los de tu ruta» **no propone los países de paso** (Francia en la ruta de los Balcanes). | `js/views/mapa.js` usa `R.visited`, que quita países con 0 días (`calc.js:161`). `aud-b/cover.mjs`. | Usar `R.seq`. | 1 |
| B-17 | CONFIRMADO | En unidades imperiales, «gálibo 3,49 m (tú 3,5 m)» se ve «11,5 ft (tú 11,5 ft)». | `js/units.js:19`. | Pies y pulgadas; límite hacia abajo, vehículo hacia arriba. | 1 |
| B-18 | CONFIRMADO | Una errata en el cuentakilómetros propone un consumo de 1,02 l/100 km con botón «Usar». | `js/consumo.js:34-40`. `aud-b/cons.mjs`. | Descartar tramos absurdos; confirmar cambios > 30 %. | 1 |
| B-19 | CONFIRMADO | Huecos: precio de hotel falta en 24 de 28 países; visados solo para pasaporte español. | `aud-b/dbstats.mjs`. | Rellenar con fuente; visados de PT, FR, IT, DE, GB y US. | 2 |
| B-20 | RIESGO | Factor fijo de 1,25 (línea recta → carretera) también en pista y desierto, donde puede pasar de 1,4; el hueco de combustible no lleva margen extra. | `js/geo.js:6,27`. | 1,4 o aviso en zonas escasas y terreno de pista. | 1 |

### Experiencia de uso y accesibilidad

| Id | Estado | Qué pasa | Evidencia | Arreglo | PR |
|---|---|---|---|---|---|
| C-03 | CONFIRMADO | Los 26 campos numéricos de Vehículo no piden el teclado numérico. | `field()` en `js/components.js`. `aud-c/coma.mjs`. | `inputmode`. | (con C-02) |
| C-04 | CONFIRMADO | El selector de escenario no se lee en móviles pequeños (16 px en 320, «Marrı» en 360). | `select#scnSel`. Captura `C-04-…`. | Marca más corta o escenario en otra línea por debajo de 400 px. | 1 |
| C-05 | CONFIRMADO | «Mi viaje» sale en español en los otros 4 idiomas. | `js/model.js:92` crea el diario con `t('j.default')` antes de cargar el idioma. Captura `C-06-ingles-…`. | Guardar vacío y traducir al pintar; migración. | 1 |
| C-07 | CONFIRMADO | Presupuesto, Combustible y Escenarios **no pasan a fichas de 4 columnas** en el móvil: hay que desplazarlas de lado sin pista. | Captura `C-07-…`. Revisar tras el PR 133 (añade ⛶ a tablas). | `table.stack`; en Escenarios, 1.ª columna fija y sombra. | 1-2 |
| C-08 | CONFIRMADO | En tablet y ordenador, la tabla de Clima tiene filas de 364-540 px casi vacías. | `aud-c/cal.mjs`; captura `C-08-…`. Revisar tras el PR 133. | Fuente como nota bajo la fila. | 1 |
| C-09 | CONFIRMADO | **Contraste en el tema claro** (el oscuro aprueba entero): «estimado» 3,1:1, gris secundario 4,497:1, bordes de campos 1,15:1 (a pleno sol no se ve dónde escribir). | axe-core (herramienta de accesibilidad): 388 elementos en claro, 0 en oscuro. `aud-c/contrast.py`. | Oscurecer `--mut`, `--warn` y bordes (variables de `app.css`). | 1 |
| C-10 | CONFIRMADO | **Toques pequeños para guantes**: «⚑ Avisar» 22 px de alto, «Corregir con dato propio» 20 px, «+» del mapa 20×20 (por debajo del mínimo de 24 px de WCAG 2.2); ⚙ ? 💬 34 px. | `aud-c/res-c412l.json`. | Zona táctil ampliada; iconos de cabecera a 40-44 px; quizá «modo guantes». | 1-2 |
| C-11 | CONFIRMADO | El contenido **salta al cargar** (CLS 0,136 con CPU 4×; lo bueno es < 0,1). | `aud-c/perf.mjs`. | Reservar alto de pestañas y sitio de 💬. | 1 |
| C-12 | **Resuelto por el PR 133** (fusionado durante la auditoría) | En tablet y ordenador era un móvil estirado. | Capturas `C-09-escritorio-…` (v2.201.0). | Comprobar en la próxima pasada. | 0 |
| C-13 | CONFIRMADO | Móvil en horizontal (en el soporte del salpicadero): cabecera y menú ocupan el 43 % de la pantalla. | Captura `C-10-movil-horizontal-…`. | Cabecera en una línea y menú más bajo con `max-height:500px`. | 1 |

## P3 · Detalles menores (24)

| Id | Estado | Qué pasa | Evidencia · arreglo |
|---|---|---|---|
| A-20 | CONFIRMADO | Icono adaptable (maskable) recorta el sol; sin capturas en el manifiesto; sin pantalla de inicio en iPhone. | `manifest.webmanifest`. Icono propio con fondo completo, capturas, `apple-touch-startup-image`. |
| A-21 | RIESGO | El CSV de gastos se rompe con saltos de línea y una nota que empiece por `=` se abre como fórmula en Excel. | `js/views/gastos.js:217`. Comillas RFC 4180 y prefijo `'`. |
| A-22 | RIESGO | Si IDB no abre, se guarda en `localStorage`; cuando IDB vuelve, eso queda oculto. | `store.js:12,34-37`. Juntar o avisar. |
| A-23 | CONFIRMADO | 263 líneas de más de 200 caracteres; `online.js` (37 KB) junta unos 15 servicios. 0 ciclos de imports. | `aud-a/graph.mjs`. Partir `online.js`; límite de línea en `npm run check`. |
| B-22 | CONFIRMADO | Gastos repartidos: 3 personas y 10 € → 6,66 en vez de 6,67. | `js/split.js:43`. Mayor resto. |
| B-23 | CONFIRMADO | El calendario redondea días entre visitas (5 días en 2 visitas → 6). | `js/calc.js:291`. Con B-07. |
| B-24 | CONFIRMADO | Interpolación mal en el antimeridiano (±180°). Hoy no afecta a ninguna carretera de la base. | `js/stages.js:73`, `js/geo.js:94-100`. |
| B-25 | CONFIRMADO | GPX/KML: `lat=""` → 0; coordenadas fuera de rango aceptadas; se pierde `<desc>`; sin KMZ ni `gx:Track`; recorte de puntos sin avisar; acentos quitados del nombre del archivo. | `js/gpx.js`, `mapa.js:345`. |
| B-26 | CONFIRMADO | Km de OSRM redondeados a entero por tramo (420 m → 0). | `js/online.js:79`. |
| B-27 | CONFIRMADO | Monedas sin decimales con 2 decimales («1500,00 JPY»). | `js/money.js:65-69`. |
| B-28 | CONFIRMADO | El parte del tiempo falla en silencio con una respuesta incompleta. | `js/meteo.js:49-56`. |
| B-29 | CONFIRMADO | Lleno a lleno: una recarga parcial del mismo día va al tramo anterior. | `js/consumo.js:28`. |
| B-30 | CONFIRMADO | La fecha de consulta oculta la antigüedad del dato: 58 cifras citan fuentes de 2023 o antes (la mayoría leyes, bien; algunos precios, como `MK.seguros.coste` de 2018). | `aud-b/dbstats.mjs`. Campo `data_date` y «Dato dudoso» automático si un precio tiene más de 2 años. |
| C-06 | CONFIRMADO | Textos en español en los otros idiomas: tareas de mantenimiento del ejemplo, fuente del agua, categorías del foro. | `aud-c/i18nscan.json`. |
| C-14 | CONFIRMADO | Los botones flotantes y «Actualizando datos…» tapan campos al abrir la pantalla en 360×640. | Captura `C-14-…`. |
| C-15 | CONFIRMADO | Alemán a 320 px en oscuro: pestañas cortadas con «…», cifras partidas a mitad de palabra, botón de Ayuda 12 px fuera. | Capturas `C-05-…`, `C-13-…`. |
| C-16 | CONFIRMADO | Teclado y lector de pantalla: sin `aria-current`, la ayuda no retiene el foco, los botones de archivo no se alcanzan con teclado, todos los pliegues se llaman igual. | `aud-c/kbd.mjs`, `axe.json`. |
| C-18 | CONFIRMADO | Primer uso: aviso de datos y bienvenida salen juntos y empujan el plan a media pantalla. | Captura `C-12-primer-uso-…`. |
| C-19 | CONFIRMADO | Zoom del 200 %: ⚙ ? 💬 fuera de la pantalla. | Con C-01 y C-04. |
| C-20 | CONFIRMADO | `js/fxcalc.js:97` desplaza con animación aunque el sistema pida menos movimiento. | Usar `smooth()` de `scrollnav`. |
| C-22 | RIESGO | Uso con una mano: las pestañas y ⚙ ? están arriba del todo. | Deslizar para cambiar de pestaña o acceso a En ruta abajo. |
| C-23 | PENDIENTE DE DISPOSITIVO | El campo de fecha sale «12/18/2026» en Chromium sin interfaz; depende del idioma del sistema. | Mirarlo en el móvil. |
| D-doc | CONFIRMADO | `docs/MODULOS.md:87` dice «25 países» (hay 28); el acceso directo «Apuntar hoy» del manifiesto solo está en español. | Corregir en el próximo PR que toque esos archivos. |
| D-dead | CONFIRMADO | Código muerto: solo `DEFAULT_SITE_CATS` (`js/sites.js:38`); `closeGaps` (`js/route.js:110`) solo la usan las pruebas. | `aud-d/dead.mjs`. Borrar o usar. |

## Funciones sin ninguna prueba

Comprobado contra `tests/*.test.js` y `tests/e2e.mjs` (detalle en [03](03-matriz-funcionalidades.md)). Las de riesgo
alto: **exportar el GPX del escenario** (la integración con OsmAnd), **foto de documento**, y **los editores de
Países** (corregir seguridad, lugares, fronteras, ferris, añadir dato: es la regla «todo editable»). Además: borrar
escenario, borrar diario, «Hecho» y «Añadir tarea» de Mantenimiento, aplicar el consumo real, «Actualizar ahora».

## Lo que se comprobó y está bien

Para no proponer arreglar lo que funciona:

- **Sin conexión de verdad:** con la red cortada se abrieron las 21 pantallas sin errores en Chromium; la lista
  `CORE` del SW está completa (0 archivos fuera, 0 inexistentes), también los que se cargan con `import()`.
- **Arquitectura sana:** 0 ciclos de imports; capas claras; eventos delegados (`data-act`) que no acumulan oyentes
  (30 repintados del mapa: 1 mapa vivo, memoria estable); plantilla `html` con escapado automático.
- **Ya resuelto que sigue bien:** aviso de espacio lleno, copia sin clave ORS, «Deshacer» al restaurar,
  `storage.persist()`, actualización solo con permiso, no se pierde lo que estás escribiendo al actualizarse los
  datos, `rel=noopener`, origen de `postMessage` comprobado, iframe del foro con `sandbox`.
- **Cálculos:** distancias (haversine, incluidos meridiano 0 y ±180), fechas iguales en Madrid, Los Ángeles y
  Auckland, años bisiestos y cambio de hora, migraciones (versiones antiguas y futuras), lleno a lleno normal,
  GPX ida y vuelta con caracteres especiales, 50.000 puntos en 0,5 s, 300 paradas en 84 ms, rotación de servidores
  de Overpass, teselas de OSM nunca guardadas.
- **Datos:** 434 cifras en `db.json`; todas con fuente y fecha, solo 3 sin URL (el euro, que no la necesita); los 5
  contradictorios y los 46 de fiabilidad baja llevan «Dato dudoso».
- **Uso:** las reglas de diseño de Manu se cumplen en el móvil (pestañas en una línea, «?» nunca solo, cabecera que
  se esconde, menú inferior, temas); nada se sale por los lados en 21 pantallas × 19 configuraciones; el tema
  oscuro aprueba todo el contraste; 2.909 claves en los 5 idiomas; gasto en 3 toques, repostaje en 4, copia en 3;
  lista en 0,8 s y toque → pintado en < 0,1 s con la CPU 4× más lenta.
- **Pruebas:** 382 unitarias y 87 de pantalla en Chromium, en verde.
