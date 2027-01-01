# Arquitectura de Xeito Overland

Cómo está hecha la app por dentro: las piezas, cómo se arranca, dónde se guardan los datos, cómo se actualiza y qué
reglas mantienen el código ordenado. Para la lista de todos los módulos, ver [MODULOS.md](MODULOS.md); para la base de
datos de países, [DATOS.md](DATOS.md); para el aspecto, [DISENO.md](DISENO.md); para cambiar algo,
[CONTRIBUTING.md](../CONTRIBUTING.md).

## En una frase

Es una PWA (aplicación web progresiva: una web que se instala como app y funciona sin conexión) hecha con HTML, CSS y
JavaScript **sin dependencias ni paso de compilación**. El navegador carga los módulos ES de `js/` tal cual, un
*service worker* (`sw.js`) los guarda en el móvil y los datos del usuario viven en IndexedDB (la base de datos del
navegador). GitHub Pages la publica con cada push a `main`.

## Principios que deciden el diseño

| Principio | Consecuencia en el código |
|---|---|
| Funciona sin conexión | Todo lo de la app va en la lista `CORE` de `sw.js`; los cálculos nunca esperan a la red; lo que se baja (km, sitios, divisas, mapas) se guarda y sirve después sin cobertura. |
| Legal y gratis | Solo servicios gratuitos y sin cuenta de pago (ver [Servicios en línea](#servicios-en-línea)); nada se descarga si sus condiciones lo prohíben (teselas de OpenStreetMap, datos de iOverlander). |
| Cada cifra con su fuente | Los datos de la base llevan fuente, URL, fecha, tipo A-F, fiabilidad y estado; el cálculo registra qué datos usa (`startTrace`/`endTrace` en `model.js`) para enseñarlos. Si las fuentes se contradicen: aviso «Dato dudoso» (`doubt()`). |
| Todo editable | La base original nunca se toca: las correcciones del usuario se guardan aparte (`S.overrides`, `S.edit`, `S.custom*`) y se aplican sobre una copia (`applyUserEdits`). |
| El usuario manda | La app pregunta antes de actualizarse; los datos (base, divisas, km) sí se actualizan solos. |
| Lógica sin DOM | Los cálculos están en módulos que no tocan la página y se prueban con `node --test`. |

## Capas

```mermaid
flowchart TB
  subgraph Arranque
    index["index.html"] --> main["js/main.js"]
    sw["sw.js<br/>caché sin conexión"]
  end
  subgraph Pantallas["Pantallas (js/views/*.js)"]
    views["view() · after() · leave()<br/>+ manejadores on()"]
  end
  subgraph UI["Piezas de interfaz"]
    ui["components · html · nav · menu · fold<br/>help · helpitems · tour · panel · feedback<br/>stopsui · sitesui · catsui · apoyoui"]
  end
  subgraph Logica["Lógica sin DOM (se prueba con node --test)"]
    calc["calc.js: motor de cálculo"]
    dom["geo · route · trip · journal · cats · consumo<br/>climate · relief · stages · sites · rules · maint<br/>supplies · convoy · split · formalities · valid …"]
  end
  subgraph Modelo
    model["model.js<br/>DB y S"]
    migrate["migrate.js"]
    i18n["i18n.js + locales/"]
  end
  subgraph Persistencia
    store["store.js<br/>IndexedDB"]
    profiles["profiles.js · sync.js · photos.js"]
  end
  subgraph Red
    online["online.js<br/>divisas, OSRM, Overpass, Nominatim…"]
    basemap["basemap.js<br/>PMTiles en Hugging Face"]
  end
  main --> views
  views --> ui
  views --> calc
  calc --> dom
  dom --> model
  ui --> model
  model --> store
  model --> migrate
  online --> model
  views --> online
  main --> online
```

Reglas de dependencia:

- `local.js` (ajustes de este móvil en localStorage) no depende de nada; `i18n.js` solo de `local.js`; `util.js` solo de
  `i18n.js`. Los tres se pueden importar desde cualquier sitio.
- `model.js` es el único que guarda el estado (`save()`) y lee la base; los módulos de lógica lo leen, no escriben en
  IndexedDB. Lo que sustituye los datos con «Deshacer» (restaurar una copia, sincronizar) está en `restore.js`, y
  apuntar un gasto en `expenses.js`.
- Los códigos de apoyo y Pro (`apoyo.js`) y las herramientas del administrador (`admin.js`) van con el modelo y el
  guardado: guardan en el móvil (`local.js`) y leen `data/pro.json` y GoatCounter, pero no pintan nada (eso está en
  `apoyoui.js` y `adminui.js`).
- Los módulos de lógica (`calc.js`, `geo.js`, `route.js`, `journal.js`, `sites.js`, `relief.js`, `alerts.js`,
  `meteo.js`…) **no tocan el DOM ni la red**: arman la consulta y leen la respuesta, pero la descarga está en
  `online.js`. Así se prueban sin navegador.
- Las pantallas (`js/views/`) solo pintan y responden a eventos; el cálculo lo piden a `calc.js` y compañía. No
  importan `store.js` y solo las carga `main.js` (u otra pantalla).
- No hay importaciones en círculo.

`npm test` lo comprueba (`tests/arquitectura.test.js`): qué módulos son «lógica sin DOM» lo dice su sección de
[MODULOS.md](MODULOS.md), así que un módulo nuevo se apunta allí en su grupo y la prueba lo vigila. Si falla, se arregla
el código en el mismo PR.

## Arranque y pintado

```mermaid
sequenceDiagram
  participant H as index.html
  participant M as main.js
  participant Mo as model.js
  participant St as store.js (IndexedDB)
  participant V as views/pantalla.js
  participant O as online.js
  H->>M: carga js/main.js (módulo ES)
  M->>M: catchGlobal, initTheme, autoHideHeader, initScrollNav, initFold, initInstall
  M->>M: await claimWindow (js/onewin.js): las otras ventanas dejan de guardar (y acaban lo que guardaban)
  M->>Mo: startLang, y después loadState + loadProfiles (los nombres de serie salen ya en su idioma)
  Mo->>St: get('state') → migrate() → normalize()
  Note over M,St: si get() no puede leer, aviso «Reintentar» y no se arranca ni se guarda (A-01)
  M->>Mo: loadDB(false): data/db/core.json + regiones en uso (caché) → applyUserEdits()
  M->>M: setRenderer(draw), delegación de eventos en #main
  M->>V: render() → draw()
  M->>O: con conexión: updateAll() (base, divisas, km, gasolineras, sitios, cambios de gastos, traza)
  O->>Mo: save() y render()
```

`draw()` (en `main.js`) es el único sitio que pinta una pantalla:

1. Elige la pantalla por el `#hash` (`panel` si no existe) y llama a `leave()` de la anterior si cambia.
2. Pinta el menú (`drawNav`, solo las pantallas que no ocultó el usuario) y el selector de escenario.
3. Pone en `#main` los avisos de primera vez y el HTML de `view()`.
4. Pasa los retoques comunes, en este orden: `foldNotes` (notas largas con «más»), `glueHelp` (el «?» nunca solo en
   una línea), `hideBlocks` (bloques ocultos en Ajustes › Menú), `foldBlocks` (bloques plegables) y el pie de apoyo.
5. Llama a `after()` de la pantalla (mapas, gráficos y lo que necesite el DOM ya pintado).

Una pantalla es un módulo de `js/views/` que exporta:

| Export | Obligatorio | Para qué |
|---|---|---|
| `view()` | sí | Devuelve el HTML (con la plantilla `html`) de la pantalla entera. |
| `after()` | no | Se llama tras pintar: Leaflet, gráficos, foco. |
| `leave()` | no | Se llama al salir: parar temporizadores, GPS, mapas. |
| `enabled()` | no | `false` quita la pantalla del menú (p. ej. Foro sin dirección). |

### Eventos declarativos

No hay `addEventListener` por botón. En el HTML se marca la acción y la pantalla registra su manejador con `on()`
(`js/events.js`); `main.js` delega todos los eventos de `#main`:

| Atributo | Evento | Ejemplo |
|---|---|---|
| `data-act="nombre"` | clic | `<button data-act="scnDup">` → `on('click', 'scnDup', fn)` |
| `data-ch="nombre"` | cambio | selectores, casillas, campos al salir |
| `data-in="nombre"` | cada tecla | buscadores, calculadora |
| `data-sub="nombre"` | envío de formulario | `preventDefault` automático |
| `data-hq="pantalla.clave"` | clic en un «?» | abre la ayuda del bloque (`help.js`) |
| `data-fb="tipo"` | clic | abre «💡 Sugerir o avisar» (`feedback.js`) |

Un nombre repetido lanza un error al cargar. Tras cambiar el estado, el manejador llama a `commit()` (guarda y repinta)
o `commitData()` (además rehace la base efectiva). Los campos numéricos pasan por `setNum()`, que valida con las reglas
de `js/valid.js` y no guarda nada absurdo. Cualquier fallo de un manejador, síncrono o no, acaba en `logError`
(`js/errors.js`): se avisa en pantalla y queda en Ajustes › Datos en el móvil.

## Modelo: `DB` y `S`

`model.js` exporta dos enlaces vivos que todos los módulos leen:

- **`DB`**: la base efectiva = `data/db.json` (bajada por regiones, `regions.js`) traducida al idioma (`dbtext.js`) + lo que el usuario corrigió o añadió.
  Se rehace con `applyUserEdits()` al cargar la base, al cambiar de idioma y tras `commitData()`.
- **`S`**: el estado del usuario, lo único que se guarda. Campos principales:

| Campo | Qué guarda |
|---|---|
| `v` | Versión de la forma del estado (`STATE_VERSION` en `migrate.js`). |
| `vehicles`, `vehicleId` | Vehículos y el activo (`S.vehicle` es un *getter*). |
| `scenarios`, `active` | Rutas (tramos `legs`, días por país, fecha) y la activa (`scn()`). Cada una lleva lo suyo: `budget`, `nights`, `vehicle` y su diario (`journals[].scenario`). La activa se cambia solo con `useRoute()`; el vehículo, con `useVehicle()`. |
| `settings` | Ajustes: moneda, valores por defecto, hipótesis del presupuesto, pantallas y bloques ocultos, plegados… |
| `journals`, `journalId`, `days`, `expenses` | Diarios de viaje, días registrados y apuntes de gastos e ingresos. |
| `overrides`, `edit`, `custom*` | Correcciones y añadidos del usuario sobre la base (nunca se escribe en `db.json`). |
| `live` | Lo que viene de la red: divisas, km OSRM, sitios de OpenStreetMap, traza, registro de conexiones. |
| `dbHistory` | Valores de la base que cambiaron entre versiones (no se sobrescribe en silencio). |
| `docs`, `packing`, `checks`, `trip`, `siteMarks`, `siteFavs`, `ioSites` | Papeles, equipaje, trámites marcados, estado de En ruta, sitios marcados, iOverlander importado. |

`normalize()` completa lo que falte con los valores por defecto y repara números imposibles; por eso **un campo nuevo
con valor por defecto no necesita migración**. Si cambia la forma de algo ya guardado (renombrar, mover, partir), se
sube `STATE_VERSION` y se añade la migración en `migrate.js` con su prueba en `tests/migrate.test.js` usando un
estado antiguo real.

## Dónde se guarda cada cosa

| Dónde | Clave | Qué | Módulo |
|---|---|---|---|
| IndexedDB `xeito-overland`, almacén `kv` | `state` | Estado `S` del perfil activo, sin `S.live`; lleva `liveRev`, la marca de su `state:live` | `model.js`, `store.js` |
| | `state:live` | `S.live` (lo que llega de la red: sitios, rutas, traza…) con su marca `rev`; solo se reescribe si cambia y solo se usa si su marca es la del estado (A-17) | `model.js` |
| | `state:antes` | Copia previa a restaurar o cambiar de perfil («Deshacer») | `profiles.js` |
| | `state@<id>` | Estado de los demás perfiles | `profiles.js` |
| | `profiles` | Lista de perfiles y el activo | `profiles.js` |
| | `db` | Última `data/db.json` recibida (para comparar versiones) | `model.js` |
| | `img:<id>` | Fotos de tickets y documentos, en binario `{type, buf}` | `photos.js` |
| | `sync:sent` | Últimos envíos para sincronizar por archivo | `sync.js` |
| IndexedDB, almacén `kv` | `pois:lista`, `pois:casillas` y `pois:<grupo>/<archivo>.json.gz` | Países guardados en Mapa › «Sitios sin conexión», tal como se publican (comprimidos); comunes a todos los perfiles | `sitefiles.js` |
| IndexedDB, almacén `kv` | `pistas:lista` y `pistas:<estación>` | Estaciones de esquí guardadas, tal como se publican (comprimidas); comunes a todos los perfiles | `pistes.js` |
| localStorage | `xo.<clave>` | Respaldo de todo lo anterior solo si el navegador no tiene IndexedDB (si lo tiene pero no abre, se rechaza: nunca se guarda aparte) | `store.js` |
| | `xo.mapas` | Mapas que faltan a los que ya se dijo que no, por viaje (cada móvil tiene los suyos) | `mapask.js` |
| | `xo.ventana` | Marca de este almacenamiento en el nombre de los candados de ventana (solo compiten las ventanas con los mismos datos) | `onewin.js` |
| | tema, idioma, registro de errores, borrador de sugerencia, código de apoyo | Cosas pequeñas del móvil, que no van en la copia de seguridad | `theme.js`, `i18n.js`, `errors.js`, `feedback.js`, `apoyo.js` |
| Cache Storage | `xeito-overland-vNNN` | Archivos de la app de esta versión (`CORE`) y `data/` | `sw.js` |
| | `xeito-idioma-v1` | Idioma en uso, para que `sw.js` guarde solo sus textos | `i18n.js` |
| | `xeito-offline-v1` | Paquetes de carreteras y poblaciones por zona | `offline.js` |
| | `xeito-maps-v1` | Mapas propios y relieve descargados (`.pmtiles`) | `basemap.js` |

`store.set()` y `store.del()` **rechazan** si falla la escritura (p. ej. almacenamiento lleno) y `save()` lo enseña en
pantalla: nunca se pierde un dato en silencio. `persist()` pide al navegador que no borre los datos si falta espacio.

Perfiles, copias y sincronización:

- **Perfiles** (`profiles.js`): varios juegos completos de datos en el mismo móvil. Cambiar = guardar el activo en
  `state@<id>` y traer el otro a `state`; lo que describe el móvil (clave ORS, mapas descargados) se queda.
- **Copias de seguridad** (Ajustes): el estado en JSON, con o sin fotos; restaurar guarda antes `state:antes`.
- **Sincronizar por archivo** (`sync.js`): sin servidor. Cada envío lleva el perfil entero; quien lo recibe lo
  junta comparando con la última versión común (fusión a tres bandas por registro con `id`).

## Service worker y actualizaciones

`sw.js` decide de dónde sale cada petición:

| Petición | Estrategia |
|---|---|
| Archivos de la app (`CORE`) y textos del idioma en uso | De la caché de **esta** versión; red solo si falta algo (otro idioma, la primera vez). |
| `data/` y `maps/` | Red primero (`no-cache`) para estar al día: se pide `data/huellas.json` y solo se baja lo que cambió (GitHub Pages cambia el ETag de todos los archivos en cada publicación, así que preguntar uno a uno los bajaba enteros); sin red, o si a los 3 s no ha contestado, la copia guardada, marcada con `x-sw-cache: 1` (la descarga sigue y se guarda para la próxima vez). Las peticiones `no-cache`/`no-store` de la app («Actualizar ahora») esperan a la red. |
| `.pmtiles` y otros orígenes (APIs, Hugging Face) | No pasan por la caché del *service worker*. |

Flujo de una versión nueva:

1. Un push a `main` publica la app en Pages con `VERSION` y el nombre de caché nuevos en `sw.js`.
2. `install.js` comprueba si hay versión nueva al abrir, al volver a la app y al recuperar la conexión (como mucho una
   vez por hora). El *service worker* nuevo copia de la caché anterior los archivos con la misma huella (`H`, `npm run huellas`) y los datos, descarga solo los que cambiaron y **espera**. De los
   idiomas, solo guarda el que se usa (lo apunta `i18n.js`) y el español. Si se corta, el siguiente intento sigue por donde iba.
3. La app enseña «Hay una versión nueva» con «Actualizar», «Más tarde» y «Qué trae» (lee `CHANGELOG.md` de la caché
   nueva, `changelog.js`).
4. Solo con «Actualizar» se manda `skipWaiting` y se recarga; `activate` borra las cachés viejas (no las de mapas).

Para que esto no se rompa, `npm test` comprueba que `package.json`, `js/install.js` y `sw.js` tienen la misma versión,
que solo hay un `skipWaiting()` (el del mensaje del usuario), que todos los módulos de `js/` y todo lo que carga
`index.html` están en `CORE`, y que `CHANGELOG.md` tiene la versión.

Lo que **sí** se actualiza solo al abrir con conexión (`updateAll` en `online.js`): la base `data/db.json` (los cambios
quedan en `S.dbHistory`), los tipos de cambio, los km reales de la ruta activa, las gasolineras y sitios de
OpenStreetMap, el cambio del día de los gastos y la traza de la ruta recorrida.

## Servicios en línea

Todos gratuitos y sin cuenta de pago. Cada uno anota su último acierto y fallo (`netlog.js`), que Ajustes › Servicios
en línea enseña y comprueba con «Probar conexiones ahora».

| Servicio | Para qué | Módulo |
|---|---|---|
| open.er-api.com y currency-api (jsDelivr) | Tipos de cambio del día y por fecha | `online.js` |
| OSRM (router.project-osrm.org; bici y a pie: routing.openstreetmap.de) | Km reales, trazado y nodos para las restricciones | `online.js`, `track.js`, `osmnet.js` |
| OpenRouteService (clave gratuita del usuario) | Ruta de camión con medidas y peso, o bici | `online.js` |
| Nominatim | Buscar lugares y dirección inversa | `online.js` |
| API de notas de OpenStreetMap | Avisar de un sitio cerrado, sin agua o donde no se puede dormir: nota anónima en el punto del sitio, solo cuando el usuario la manda | `osmnote.js` |
| Hugging Face (`Laranxo/viajar-sitios`) | Sitios útiles, gasolineras, talleres, límites y vados de OpenStreetMap por país, de la copia mundial de cada mes; se pueden guardar países enteros | `sitefiles.js`, `osmnet.js`, `offsitesui.js` |
| Hugging Face (`Laranxo/viajar-pistas`) | Pistas de esquí y remontes, un archivo por estación, de OpenSkiData (OpenStreetMap) | `pistes.js`, `pistesui.js` |
| Overpass (dos servidores públicos) | Solo si fallan los archivos por país, sitios útiles, gasolineras, talleres y restricciones; tipo de camino en bici o a pie; cruces, vados, puentes, barreras y firme a lo largo de una pista para el roadbook (solo al pulsar «Descargar») | `osmnet.js`, `sites.js`, `rbosm.js` |
| AWS Terrain Tiles; respaldo Open-Meteo (Copernicus DEM) | Perfil de altura de cada tramo | `elevnet.js`, `relief.js` |
| Open-Meteo | Previsión, viento, rachas, tormentas y polvo | `meteo.js`, `weathernet.js` |
| NWS, Environment Canada, NIFC | Avisos oficiales e incendios en EE. UU. y Canadá | `alerts.js` |
| `seguridad.json` en Hugging Face (MAEC, GOV.UK, travel.state.gov y embajadas de EE. UU.) | Cambios recientes en las fichas de seguridad de los países del viaje | `safety.js`, `weathernet.js` |
| Hugging Face (`Laranxo/viajar-mapas`, `Laranxo/viajar-relieve`) | Mapa propio y relieve en PMTiles, por rangos o descargados | `basemap.js` |
| Discourse (overlanders.discourse.group) | Foro de la comunidad | `forum.js`, `views/foro.js` |
| GoatCounter | Contador anónimo de usuarios (un aviso por día, semana y mes; se apaga en Ajustes › Privacidad) | `stats.js` |

Los fondos de mapa de terceros (OpenStreetMap, OpenTopoMap, Esri) se ven con conexión pero **no se guardan**: sus
normas prohíben el uso sin conexión.

### Condiciones de uso de los servidores (B-21 y A-18; rutas, 2026-12-18; Overpass y Esri, 2026-12-23)

- **OSRM de demostración** (`router.project-osrm.org`, que hoy lleva FOSSGIS, y `routing.openstreetmap.de` para la
  bici y a pie): [condiciones](https://routing.openstreetmap.de/about.html) y
  [normas del servidor de demostración](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy).
  - Como mucho una petición por segundo y sin uso intensivo: la app espera `POLITE_DELAY` (1,1 s) entre peticiones,
    pide solo lo que falta y lo guarda.
  - Agente de usuario válido: el del navegador, sin falsear.
  - Atribución ODbL de OpenStreetMap y de OSRM: sale junto a los km calculados («OSRM (rutas reales de OpenStreetMap)», `km.osrm`) y en el mapa.
  - Sin garantía y se puede retirar en cualquier momento: si falla, los km quedan estimados (`legKm`) y la app sigue.
  - No se puede vender el acceso ni ponerlo tras un muro de pago: por eso las rutas nunca serán de Pro.
- **OpenRouteService** (HeiGIT): cada usuario pone su propia clave gratuita, con el cupo diario y por minuto que le
  enseña su cuenta ([planes](https://openrouteservice.org/plans/)). La app pide un tramo cada 1,1 s; si el servicio
  contesta 429 (cupo) o 403 (clave), para y lo dice (`ruta.quota`) en vez de seguir tramo a tramo.
- **Overpass** ([lista de servidores](https://wiki.openstreetmap.org/wiki/Overpass_API)):
  - `overpass.private.coffee` ([condiciones](https://osm.hpi.de/overpass/index.html)): cualquier proyecto, también comercial.
  - `overpass-api.de`, solo de reserva: desaconseja usarlo en apps y no admite las comerciales. **Hay que quitarlo antes de
    encender Pro.**
  - VK (`maps.vk.com`): quitado. La UE [sancionó a la empresa el 2026-07-13](https://eur-lex.europa.eu/eli/reg_impl/2026/1708/oj/eng)
    (Reglamento de Ejecución 2026/1708, inmovilización de fondos).
- **Esri World Imagery** (fondo «Satélite»): solo se ve con conexión y no se guarda.
  - Sin cuenta, el servicio abierto exige licencia de ArcGIS y no admite uso comercial
    ([respuesta en el foro de Esri](https://community.esri.com/t5/arcgis-location-platform-developers-ques/inquiry-about-world-imagery/td-p/1569266)).
  - Con una cuenta gratuita de ArcGIS Location Platform: [2 millones de teselas al mes](https://location.arcgis.com/pricing/)
    y, sin activar el pago por uso, [se corta al agotarlas](https://location.arcgis.com/help/billing/) hasta el mes siguiente.
  - La clave (`ESRI_KEY` en `js/mapdefs.js`) es pública a propósito: se limita a mapas base y a `https://laranxo.github.io`.
    Dura un año como mucho: al renovarla, cambia también `ESRI_KEY_UNTIL`. Sin clave o caducada, el fondo no sale.
  - Créditos obligatorios: «Powered by Esri», con enlace, y los proveedores de las imágenes.

## Idiomas

- Textos de la app: `locales/<idioma>.json` (es, en, fr, de e it) por clave; el español es el original y el de reserva. En el
  código se escribe `t('clave', {valores})`; en HTML, `th()` y `tmd()` (`html.js`).
- Textos de la base: `data/db.<idioma>.json` = diccionario {texto en español: traducción}; `dbtext.js` traduce la
  copia en uso de la base, nunca identificadores, cifras, unidades ni URL. `node tools/db_textos.mjs` dice qué falta.
- Formatos (números, fechas, plurales, listas) con `Intl` del navegador.
- `tests/i18n.test.js` prohíbe textos en español escritos en el código (salvo líneas marcadas `// i18n: no`), exige
  que cada clave usada exista y que los demás idiomas tengan las mismas claves y `{valores}`.

## Ayuda dentro de la app

Es la documentación del usuario y vive en `locales/` para estar en todos los idiomas:

| Pieza | Dónde | Qué |
|---|---|---|
| «?» de cada bloque | `hq('pantalla.clave')` en la pantalla, `KEYS` en `helpitems.js`, textos `hq.<pantalla>.<clave>.t/.what/.use` | Qué es y cómo se usa cada bloque |
| Ayuda de pantalla | `help.js`, textos `help.<pantalla>.*` | Qué es, pasos y trucos |
| Ayuda completa | `views/ayuda.js` | Todo lo anterior junto, con índice, buscador, glosario e impresión |
| Ayuda (primeros pasos y tutoriales) | `views/ayuda.js`, `tour.js` | Del primer arranque a la vuelta; tutoriales que resaltan cada control |
| Novedades | `changelog.js` lee `CHANGELOG.md` | Qué trae cada versión |

`tests/help.test.js` obliga a que cada «?» tenga texto y cada texto su «?»; `tests/views.test.js`, a que nunca salgan
dos «?» juntos.

## Pruebas

| Orden | Qué comprueba | Dónde |
|---|---|---|
| `npm test` | Lógica sin navegador (`node --test`): cálculo, rutas, diario, sincronizar, idiomas, ayuda, versiones… También pinta todas las pantallas con un DOM mínimo (`tests/helpers.mjs`) y comprueba que no salen `NaN` ni `undefined`, que cada `data-act` tiene manejador y cada número su regla. | `tests/*.test.js` |
| `npm run e2e` | Navegador real (Playwright, Chromium) a tamaño de móvil, sin red exterior: todas las pantallas, flujos principales, tutoriales, actualización, mapas con un `.pmtiles` de prueba. | `tests/e2e.mjs` corre los grupos de `tests/e2e/` (uno por pantalla o tema), tres a la vez y cada uno con su navegador y sus datos (reparto en `tests/e2epool.mjs`), con lo común de `tests/e2e/comun.mjs` |
| `npm run e2e:webkit` | Lo mismo en WebKit, el motor de Safari en iPhone. | `tests/e2e.mjs` y `tests/e2e/` |
| `npm run check` | Sintaxis de todos los módulos. | `package.json` |

GitHub Actions (`.github/workflows/pruebas.yml`) pasa `npm test`, `npm run check` y la e2e en Chromium y WebKit en
cada PR, con los navegadores de la imagen oficial de Playwright (la versión se cambia en un solo sitio, `matrix.playwright`).
Al fusionar en `main` solo las repite si el código no es idéntico al de un PR con todo en verde.

## Flujos de GitHub Actions

| Workflow | Cuándo | Qué hace |
|---|---|---|
| `pruebas.yml` | Cada PR y push a `main` | Todas las pruebas (en `main`, solo si ese código no se probó ya en su PR) |
| `mapas.yml` | Al cambiar `tools/mapas.json`, cada tres meses o a mano | Recorta el mapa base de Protomaps por zona y lo sube a Hugging Face (secreto `HF_TOKEN`). Solo las zonas nuevas o cambiadas (`tools/mapas_plan.mjs`), para que las ya descargadas no pidan «Actualizar»; todas, cada trimestre |
| `relieve.yml` | A mano o al cambiar `tools/relieve.json`, `tools/relieve.py` o `tools/mapas.json` | Sombreado de relieve por zona con Copernicus DEM, a Hugging Face |
| `sitios.yml` | El día 5 de cada mes, a mano y de prueba en los PR | Lee la copia mundial de OpenStreetMap (almacén oficial en Amazon), saca los sitios útiles con `tools/sitios.sh` y sube un archivo por país y categoría al dataset de Hugging Face `Laranxo/viajar-sitios` (secreto `HF_TOKEN`) |
| `sitios-publicados.yml` | Tras cada `sitios.yml`, a mano y en los PR que tocan `js/sitefiles.js` | Lee lo publicado con el código de la app (`tools/sitios_publicado.mjs`) en cinco zonas conocidas y comprueba que hay sitios y que la web puede pedirlos |
| `pistas.yml` | El día 6 de cada mes, a mano y de prueba en los PR que lo tocan | Baja OpenSkiData, saca un archivo por estación con `tools/pistas.mjs` y lo sube al dataset de Hugging Face `Laranxo/viajar-pistas` (secreto `HF_TOKEN`) |
| `fichas-hf.yml` | A mano o al cambiar `tools/mapas.json`, `tools/relieve.json`, `tools/hf_fichas.py` o `data/db.json` | Sube a Hugging Face la descripción (README) de los mapas y del relieve con la lista real de países y zonas |
| `clima.yml` | A mano o al cambiar `tools/clima.py` o `tools/estaciones.py` | Descarga las normales de NASA POWER en `tools/clima_power.json` |
| `mapa-ligero.yml` | A mano o al cambiar `tools/mapa_ligero_osm.py` | Saca de OpenStreetMap (Overpass) el mapa ligero de los países sin carreteras en Natural Earth (Andorra) y lo sube a `data/offline/` en la misma rama |
| `incendios.yml` | Cada 3 horas y a mano | Incendios de los últimos 7 días de EFFIS (Copernicus, sin CORS) en `incendios.json` del dataset de Hugging Face `Laranxo/viajar-avisos` (secreto `HF_TOKEN`) |
| `seguridad.yml` | Cada 6 horas y a mano | Cambios en las fichas de seguridad del MAEC, GOV.UK (OGL v3.0) y EE. UU. (dominio público) en `seguridad.json` del dataset `Laranxo/viajar-avisos`; si cambia una ficha del MAEC, abre una incidencia para revisar su resumen |
| `gasolineras.yml` | Cada día, a mano y de prueba en los PR | Precio de cada gasolinera de España, Francia, Italia, Eslovenia, Islandia y Reino Unido (datos abiertos) en `gasolineras/XX.json` del dataset de Hugging Face `Laranxo/viajar-avisos` (secreto `HF_TOKEN`) |
| `videos.yml` | A mano, tras cambiar tutoriales o pantallas | Graba con `tools/videos.mjs` cada tutorial en cada idioma (Playwright, voz Piper y subtítulos), deja los vídeos y los textos para YouTube como artefacto y los publica en el dataset de Hugging Face `Laranxo/viajar-videos`, de donde los enseña la Ayuda (🎬, `js/videos.js`; secreto `HF_TOKEN`) |

GitHub Pages publica la rama `main` tal cual (no hay paso de compilación).

## Seguridad del código

- Nunca se inserta texto sin escapar: la plantilla `` html`…${x}…` `` escapa todo; solo `raw()` y otros `html` se
  insertan tal cual. Los enlaces externos pasan por `safeUrl`/`link` (solo `https://`).
- Leaflet pinta como HTML lo de `bindTooltip`/`bindPopup`: va siempre con `esc()`, `html` o una ficha que escapa
  (`popupPlace`, `sitePopup`). Lo vigila `tests/xss.test.js`.
- Los ids que llegan de fuera (copia, sincronización, perfil, diario recibido) pasan por `safeIds` (`js/valid.js`) al
  cargarlos: pierden `` < > " ' ` & ``, así que un `data-id="${x.id}"` no puede romper el atributo.
- Política de seguridad (CSP, Content Security Policy) en `index.html`: solo se ejecuta el código de la app; los dos
  scripts de la página van por su huella sha256. Si cambias uno, pon su huella nueva (`tests/csp.test.js` dice cuál).
- Sin `eval`, sin librerías remotas: lo de terceros está copiado en `vendor/` con su licencia (`vendor/LICENSES.md`).
- La clave de OpenRouteService no va en las copias de seguridad ni en la sincronización.
- La clave privada que firma los códigos de apoyo nunca va al repositorio (`tools/apoyo.mjs` recibe su ruta).
