# Mapa de módulos

Todos los archivos de `js/` agrupados por capa (ver [ARQUITECTURA.md](ARQUITECTURA.md)). Cada módulo empieza con un
comentario que explica para qué sirve; aquí va el resumen para encontrar dónde está cada cosa.

«Sin DOM» quiere decir que el módulo no toca la página ni la red y tiene su prueba en `tests/` con `node --test`.

`npm test` (`tests/docs.test.js`) falla si un archivo de `js/` no aparece en esta página: **al crear un módulo, añádelo
aquí** en su grupo.

## Arranque, navegación y marco de la app

| Módulo | Qué hace |
|---|---|
| `js/main.js` | Arranque, `draw()` (pinta la pantalla del `#hash`), delegación de eventos y aviso de versión nueva. |
| `js/events.js` | Registro de manejadores `on()` para `data-act`, `data-ch`, `data-in` y `data-sub`; `commit()`, `commitData()` y `setNum()`. |
| `js/nav.js` | Menú: 5 secciones fijas abajo (`SECTIONS`), pantallas de la sección arriba y botones de la cabecera (`HEADER`); la cabecera se esconde al bajar. |
| `js/onboard.js` | Primer uso en 3 pasos en el Panel: aviso corto, vehículo (tipo y medidas) y ruta base; al final ofrece el tutorial. |
| `js/menu.js` | Menú a medida: perfiles de uso y pantallas o bloques ocultos (Ajustes › Menú). |
| `js/fold.js` | Bloques plegables por su título, recordados en `S.settings.folds`; «Plegar o desplegar todo». |
| `js/maxi.js` | ⛶ para ampliar a pantalla completa las tablas, el mapa del Panel y los gráficos (Esc o ✕ cierra). |
| `js/scrollnav.js` | Flechas ↑ ↓ de las pantallas largas. |
| `js/panel.js` | Ventana sobre la pantalla (`#helpPanel`) que usan la ayuda y las sugerencias. |
| `js/install.js` | Registro del *service worker*, botón «Instalar», `VERSION` y actualización con pregunta. |
| `js/errors.js` | Errores visibles en pantalla y registro local para diagnosticar sin consola. |
| `js/onewin.js` | Una sola ventana guarda a la vez (candados Web Locks; si no hay, BroadcastChannel): al abrir la app en otra ventana o pestaña, las demás dejan de guardar y ofrecen «Usar aquí». |
| `js/backup.js` | Copia de seguridad: archivo sin la clave ORS, fecha de la última copia (`S.live.backup`, va dentro del propio archivo) y recordatorio en Panel y Hoy con «Hacer copia», «Compartir copia» y «Más tarde». |
| `js/theme.js` | Modo claro u oscuro y gama de colores (`data-tema`, `data-modo`, `data-colores` en `<html>`). |
| `js/a11y.js` | Accesibilidad de este móvil: tamaño de letra (`SIZES`, `style.fontSize` en `<html>`), contraste alto y menos movimiento (`data-contraste`, `data-quieto`, también si los pide el sistema); `a11yPass()` saca los «?» de los `<summary>` y hace alcanzables los botones de archivo; `smoothOk()`. |
| `js/a11yui.js` | Ajustes › Accesibilidad (`a11yBox()`) con la declaración de accesibilidad. «Leer en voz alta» (`getOpt('read')`) pone en las ventanas de `js/panel.js` un botón que las lee con `js/voice.js`. |
| `js/twofinger.js` | Mapas dentro de una página que se desplaza: un dedo mueve la página, dos el mapa. |

## Modelo, guardado y perfiles

| Módulo | Qué hace |
|---|---|
| `js/model.js` | `DB` (base + ediciones del usuario) y `S` (estado): carga y guardado, datos con fuente (`datum`, `val`, `doubt`), lugares, diarios y rutas (en el código, `scenarios`). |
| `js/defaults.js` | Valores de serie: `TERRAINS`, `CATS`, el vehículo de ejemplo (`defaultVehicle`, `typedVehicle`), `defaultSettings` y `emptyState`. |
| `js/migrate.js` | `STATE_VERSION` y migraciones del estado guardado. |
| `js/valid.js` | Reglas de los campos numéricos (sin DOM), reparación de valores imposibles y `safeIds` (ids que llegan de fuera, sin caracteres de HTML). |
| `js/store.js` | IndexedDB (localStorage solo sin IndexedDB); los fallos al guardar no se callan, un fallo al leer o al abrir rechaza (nunca es «no hay datos») y la conexión perdida se reabre. |
| `js/local.js` | Ajustes de este móvil en localStorage (tema, idioma, borrador, registro de errores, códigos): `localGet`, `localPut`, `localJson`, `localPutJson`; sin almacenamiento no falla. |
| `js/profiles.js` | Varios perfiles (juegos de datos completos) en el mismo móvil. |
| `js/sync.js` | Sincronizar un perfil entre móviles por archivo, con fusión a tres bandas (sin DOM). |
| `js/restore.js` | Sustituir los datos con «Deshacer»: comprobar y restaurar una copia (`backupProblem`, `restoreBackup`, `undoRestore`), mandar y recibir una sincronización (`syncOut`, `syncIn`) y el espacio del navegador. |
| `js/expenses.js` | Apuntar un gasto o ingreso (`addExpense`) con su cambio de moneda (`rateFor`), el día del diario, el mantenimiento y la foto. |
| `js/apoyo.js` | Códigos de apoyo y Pro firmados y comprobados en el móvil, sin servidor: qué funciones da cada uno, código del móvil, códigos anulados (`data/pro.json`) y modo administrador. |
| `js/admin.js` | Herramientas del administrador sin servidor: usuarios (GoatCounter), códigos regalados, `data/pro.json` listo para publicar y peticiones de contenido a GitHub. |
| `js/photos.js` | Fotos de tickets, documentos y días del diario (de 1 a 6 por día), reducidas y guardadas en binario aparte del estado; las del diario a 2560 px con su Exif (`compressDay`) y su original opcional (`origId`). |
| `js/originals.js` | Originales de las fotos del diario según el ajuste del móvil (no, dentro de la app o en una carpeta con File System Access), «Pasar a la carpeta» y el texto del espacio (`spaceText`: lo que ocupa la app y lo que deja el navegador). |
| `js/originalsui.js` | Ajustes › Fotos del diario (`photosBox`, `fillOriginals`) y el botón «Pasar a la carpeta» (`moveBtn`), también en Hoy. |
| `js/book.js` | Libro del viaje (Pro): el diario con sus fotos, mapa del recorrido, km y gasto, en pantalla o en un solo archivo HTML. |
| `js/netlog.js` | Último acierto y fallo de cada servicio en línea. |

## Textos, formatos y plantillas

| Módulo | Qué hace |
|---|---|
| `js/i18n.js` | Idiomas: `t()`, carga de `locales/`, formatos con `Intl` y textos que faltan. |
| `js/dbtext.js` | Traduce los textos de `data/db.json` con `data/db.<idioma>.json`. |
| `js/regions.js` | La base por regiones: parte `data/db.json` en `data/db/core.json` y un archivo por región (`tools/split_db.mjs`), y elige las regiones que baja la app (la de salida, las de tus rutas y las de Ajustes). |
| `js/units.js` | Unidades imperiales de EE. UU. (Ajustes › Unidades): convierte al pintar las cifras métricas del HTML (`localizeHtml`, `localizeDom`); los cálculos y los campos siguen en métrico. |
| `js/util.js` | Utilidades: `$`, `fmt`, fechas, `toast`, descargas, distancias, `APP_NAME`. |
| `js/html.js` | Plantilla `html` con escapado automático, `raw()`, `th()`, y `tmd()`/`md()` para textos largos con párrafos y viñetas. |
| `js/money.js` | Cifras de dinero en la moneda del sitio y la tuya. |
| `js/xlsx.js` | Excel `.xlsx` mínimo sin librerías. |
| `js/gpx.js` | Exportar e importar GPX/KML (OsmAnd y otras apps). |
| `js/odo.js` | Cuentakilómetros parcial con − y +, cronómetro y brújula hacia el siguiente punto del modo conducción (fase 4 de Navegar; sin conexión). |
| `js/goal.js` | Ir hacia un punto por rumbo y distancia, y qué hacer al salirte de una pista (volver por lo más corto o seguir hasta su siguiente punto); sin conexión ni DOM. |
| `js/pointui.js` | La ficha de cualquier punto del mapa, igual en todas partes: 🎯 Ir aquí, ＋ Añadir a la ruta y, en «⋯», ☆, 📢, 📍 y lo propio. |
| `js/goalui.js` | El destino de «🎯 Ir aquí»: el guardado en este móvil y su camino por carretera (OSRM u ORS, con conexión). |
| `js/fit.js` | ¿Puede ir tu vehículo por una pista? Apto, dudoso, no apto o sin dato por trozos, con smoothness, tracktype, ancho y los límites de OSM (sin conexión ni DOM). |
| `js/fitui.js` | «🚦 ¿Apta para mi vehículo?» en Mapas y pistas, los trozos en ámbar y rojo en el mapa y el siguiente en Navegar. |
| `js/power.js` | Potencia del móvil para el mapa: Ligero, Normal o Completo (automático por núcleos, memoria, ahorro de datos, batería y tirones al pintar; se puede forzar en Ajustes). |
| `js/rec.js` | Grabar el recorrido en Navegar (puntos del GPS sin saltos ni ruido, líneas nuevas tras un hueco) y las fotos y notas de voz de los puntos marcados. Sin DOM. |
| `js/voice.js` | Voz del móvil (Web Speech) para los avisos por voz de Navegar y leer en voz alta: parte los textos largos en frases, quita emojis, elige la voz del idioma y no repite un aviso (`key`). |
| `js/groupalerts.js` | Avisos del grupo (idea de Yandex Maps): tipos con su caducidad, validación de lo recibido, enlace `#avisos=` en base64, mensaje que se entiende sin la app y cercanos a un punto. Sin DOM. |
| `js/groupui.js` | Pantallas de los avisos del grupo: crear uno en un punto, lista en Mapa › Sitios con enviar y pegar, capa y fichas del mapa, dato de Navegar y aviso al acercarte (con voz si está puesta). |
| `js/markui.js` | Navegar: 📍 marcar un punto con un toque (luego icono, foto y nota de voz) y ⏺ grabar el recorrido como una pista más de Mapas y pistas. |
| `js/roadbook.js` | Roadbook: la ruta o la pista que sigues como casillas (km totales y parciales, icono, nombre) y cuál viene. Sin DOM. |
| `js/roadbookui.js` | Roadbook en pantalla: las siguientes casillas en Navegar y la lista entera en Mapa › 📋 Roadbook (para imprimir). |
| `js/rbedit.js` | Roadbook editable: tus viñetas (km, posición, icono, texto, peligro y nota) guardadas aparte de la pista, recolocar si la pista cambia, deshacer, archivo propio y GPX. Sin DOM. |
| `js/rbeditui.js` | Editor del roadbook en Mapa › 📋 Roadbook: hacer editable, cambiar, añadir, duplicar y borrar viñetas, deshacer y abrir o guardar el archivo. |
| `js/rbgen.js` | Generador de roadbooks: propone viñetas desde la forma de la pista (giros bruscos frente a curvas, puntos, gasolineras, «Sigue») por perfil, cada una con su confianza. Sin DOM. |
| `js/rbosm.js` | Cruces y obstáculos de OpenStreetMap para el roadbook: consulta de Overpass por trozos de la pista y lectura (recto, giro o bifurcación en cada cruce, rotondas, vados, puentes, túneles, barreras y cambios de firme). Sin DOM ni red. |
| `js/rbnav.js` | Navegar con las viñetas del roadbook: la que viene avanza al pasarla (no al acercarse ni por un salto del GPS), a mano con ◀ ▶ o el mando, y aviso al acercarse. Sin DOM. |
| `js/tulip.js` | Dibujo del cruce de cada viñeta (tulip de rally): giro por la pista y otros caminos de los cruces de OpenStreetMap, en SVG. Sin DOM. |
| `js/rbprint.js` | Roadbook en papel: documento en A4, rollo de 148 mm (Pro) o PDF con coordenadas y fotos (Pro). Sin DOM. |
| `js/rbprintui.js` | Imprime el roadbook: pone el documento solo para el papel, con el tamaño de hoja de su formato, y lo quita al acabar. |
| `js/rbcheck.js` | Asistente de revisión del roadbook: giros sin viñeta, flechas al revés, viñetas casi encima, tramos largos sin ninguna, propuestas sin revisar y sin texto. Sin DOM. |
| `js/exif.js` | Fotos del diario: hora y GPS de la foto (JPEG) y, sin GPS, su lugar por la hora en lo grabado; copia la cabecera Exif a la foto reducida (`exifSegment`, `withExif`). Sin DOM. |
| `js/follow.js` | Seguir una pista GPX en Mapa › Navegar: dónde caes en ella, km que quedan, fuera de pista, al revés y puntos cercanos (sin conexión). Simplifica las pistas al importarlas. |

## Motor de cálculo y lógica (sin DOM)

| Módulo | Qué hace |
|---|---|
| `js/calc.js` | Motor de cálculo: consumo, presupuesto (`compute`), calendario y avisos. |
| `js/fuelplan.js` | Plan de repostajes: el más barato, con pocas paradas o llenando siempre (`simulateFuel`, `planFuel`), con las opciones del usuario, y qué se ahorra al saltarse países y paradas (`fuelSavings`). |
| `js/countries.js` | Países de la base en uso: nombre (`cname`), moneda y cambio (`ccur`, `fxRate`, `toEur`), Europa, UE y Schengen, país de salida y nacionalidades. |
| `js/geo.js` | Tramos, distancias, ferris, peajes, fronteras y gasolineras a lo largo de la ruta. |
| `js/route.js` | La ruta como lista de paradas; rehace los tramos conservando sus datos. |
| `js/vehicles.js` | Tipos de vehículo, valores típicos, combustible y clase en ferris y peajes. |
| `js/rules.js` | Normas según el vehículo: permiso, viñetas, zonas de bajas emisiones, azufre. |
| `js/consumo.js` | Consumo real de lleno a lleno a partir de los repostajes. |
| `js/climate.js` | Clima normal según las fechas (máx/mín, lluvia, viento, sol, bochorno) y mejor época. |
| `js/relief.js` | Perfil de altura, desnivel, pendientes y su efecto en litros y horas. |
| `js/stages.js` | Etapas por días con dónde dormir y sol; noches por parada que cuadran con los días por país; zona horaria de un punto (`tzAt()`) y su diferencia con UTC (`tzOffset()`). |
| `js/curves.js` | Curvas de una carretera (método de Adam Franco) para elegir la ruta más revirada en moto. Sin DOM. |
| `js/paths.js` | Firme de una vía de OSM (asfalto, tierra, sendero), escala SAC y tiempo a pie (regla de Naismith). Sin DOM. |
| `js/fitdays.js` | Rutas base sin tocar: reparte sus días por país en noches por parada para que cuadren con las etapas. Rutas tuyas sin días escritos: los saca de las etapas. |
| `js/supplies.js` | Agua y víveres para el tramo más largo sin reponer. |
| `js/convoy.js` | Viaje en grupo: avisos con el vehículo más limitante. |
| `js/maint.js` | Mantenimiento por km: plan del fabricante y qué toca durante el viaje. |
| `js/docs.js` | Caducidad de documentos frente a la fecha de vuelta. |
| `js/formalities.js` | Trámites ordenados de cada frontera. |
| `js/safety.js` | Seguridad por país (MAEC) y cambios recientes en las fichas oficiales (MAEC, Reino Unido y EE. UU.). |
| `js/trip.js` | En ruta: dónde estás del viaje y qué viene después. |
| `js/driveplan.js` | Cálculos del modo conducción: dónde estás (`placeNow()`, GPS reciente `isFresh()`), llegar con luz (`lightPlan()`), hora de dar la vuelta (`backBy()`), rumbo del GPS (`heading()`) y avisos por voz de la ruta (`routeCues()`). |
| `js/tripnow.js` | En ruta con lo guardado: tramo elegido (`tripSaved`), cuentakilómetros, dónde vas (`whereNow`), cifras de En ruta (`tripNumbers`) y puntos por delante. |
| `js/journal.js` | Diario: viajes, días, gastos e ingresos y análisis. |
| `js/ejemplo.js` | Viaje de ejemplo (`fillExample`): rellena un perfil recién creado con un viaje inventado a Marruecos en marcha (ruta, diario, gastos, papeles, mantenimiento, convoy, avisos del grupo). |
| `js/ejemplopista.js` | Mapa del viaje de ejemplo (`fillLayers`): pista inventada por las dunas de Merzouga con su roadbook a medio revisar (viñetas propias con peligro y nota, propuestas del generador por revisar), puntos marcados y un paseo a pie colgado de un día del diario. |
| `js/cats.js` | Partidas de gasto e ingreso: de serie y propias. |
| `js/split.js` | Gastos repartidos entre personas y transferencias para quedar en paz. |
| `js/mapdefs.js` | Fondos (con la clave gratuita de Esri para «Satélite»), capas y colores del Mapa (`BASES`, `satBase`, `LAYERS`, `COLORS`, `layerName`). |
| `js/track.js` | Ruta realmente recorrida a partir de las ubicaciones guardadas. |
| `js/packing.js` | Lista de equipaje según el vehículo y la ruta. |
| `js/share.js` | Resumen del plan en texto para compartir. |
| `js/routeinfo.js` | Fichas de las rutas base (`data/rutas.json`): de qué va cada ruta, qué ver y fuentes, más km por vía, fronteras y mejor mes calculados. |
| `js/newcountry.js` | Ficha estándar de un país nuevo creado desde la app. |
| `js/importer.js` | Importar gastos de Excel o CSV. |
| `js/sites.js` | Sitios útiles de OpenStreetMap a lo largo de la ruta (consulta y filtrado). |
| `js/limits.js` | Restricciones de la ruta para el vehículo (gálibos, anchos, largos, pesos, prohibido a camiones o motor, solo 4x4): qué vías van en los archivos por país, consulta de Overpass por los nodos de OSRM, lectura y comparación con el vehículo. |
| `js/land.js` | «¿Puedo dormir aquí?»: zonas de OpenStreetMap que contienen un punto (Overpass `is_in`) y, en EE. UU., gestor de PAD-US; tipo de terreno, norma general y fuente (`LAND_RULES`, `landVerdict`). |
| `js/ioverlander.js` | Sitios de iOverlander importados por el usuario (solo en su móvil). |
| `js/meteo.js` | Previsión y viento en ruta con Open-Meteo (URL y lectura de respuestas). |
| `js/alerts.js` | Avisos oficiales (NWS, Environment Canada) e incendios (NIFC en EE. UU., EFFIS en el resto) (URL y lectura de respuestas). |
| `js/retplan.js` | Plan de regreso «Si no vuelvo» (`S.ret`: texto para compartir, estado y horas que faltan) y teléfonos de emergencia de los 25 países con su fuente (`EMERGENCY`, `emergency()`). |
| `js/pets.js` | Viajar con perro, gato o hurón: normas de la UE, vuelta a la UE con o sin análisis de anticuerpos (Reglamento (UE) 2026/636), CDC para EE. UU.; `petPlan()` para los países de la ruta. |
| `js/radio.js` | Walkies y emisoras por país: PMR446 sin licencia en la UE y la CEPT (ECC/DEC/(15)05), FRS y GMRS en EE. UU. (FCC); `radioPlan()` para los países de la ruta y `planBy()`, que agrupa cualquier tabla por país. |
| `js/drones.js` | Drones por país: normas de la EASA en la UE, prohibidos sin permiso (Marruecos, Argelia, Egipto, Túnez), norma propia (Suiza, Reino Unido, EE. UU., Canadá, Serbia…) y «Dato dudoso» donde no hay norma clara; `dronePlan()` para los países de la ruta. |

## Red y mapas

| Módulo | Qué hace |
|---|---|
| `js/online.js` | Divisas, km (OSRM/ORS), ruta recorrida, Nominatim, `updateAll()` y la comprobación de conexiones. |
| `js/net.js` | Lo común a las conexiones: `net()` (anotada en el registro), `POLITE_DELAY` y OSRM. |
| `js/elevnet.js` | Alturas por la red: teselas Terrarium y Open-Meteo, al ritmo que piden. |
| `js/osmnet.js` | Sitios por la ruta, gasolineras, tiendas y talleres y restricciones, de los archivos por país (`sitefiles.js`) o, si fallan, de Overpass; y, solo de Overpass, tipo de camino y «¿Puedo dormir aquí?». |
| `js/offsitesui.js` | Mapa › «Sitios sin conexión»: guardar y quitar países enteros (sitios, gasolineras y talleres). |
| `js/sitefiles.js` | Archivos de sitios, gasolineras, talleres y límites por país y categoría en Hugging Face (`Laranxo/viajar-sitios`, workflow Sitios): cuáles pisa la ruta, descarga y limpieza; y los países guardados enteros (IndexedDB, `pois:`). |
| `js/pistes.js` | Pistas de esquí y remontes por estación en Hugging Face (`Laranxo/viajar-pistas`, workflow Pistas): lista de estaciones, cuáles están cerca, buscarlas, guardarlas (IndexedDB, `pistas:`) y leerlas. |
| `js/pistesui.js` | Mapa › «Pistas de esquí»: qué tipos se ven, guardar y quitar estaciones, y dibujarlas en su capa. |
| `js/pumpprices.js` | Precio de cada gasolinera de España (del Ministerio), Francia, Italia, Eslovenia, Islandia y Reino Unido (archivos de Hugging Face) (D-11): los guarda en IndexedDB y da la más barata cerca de un punto, las de la ruta y las baratas de la carretera donde puede parar el plan (`roadStops`). |
| `js/weathernet.js` | Tiempo, viento, polvo y avisos oficiales (Open-Meteo, NWS, Environment Canada, NIFC, EFFIS). |
| `js/basemap.js` | Mapa propio y relieve en PMTiles desde Hugging Face, por rangos o descargados. |
| `js/offline.js` | Paquetes de carreteras y poblaciones por zona (Natural Earth). |
| `js/mapsvg.js` | Mapa esquemático en SVG que funciona sin conexión. |
| `js/forum.js` | Enlaces al foro (Discourse) según `DB.forum`. |
| `js/stats.js` | Contador anónimo de usuarios con GoatCounter (sin cookies ni IP), con Ajustes › Privacidad para apagarlo. |

## Piezas de interfaz

| Módulo | Qué hace |
|---|---|
| `js/components.js` | Piezas reutilizables: `kpi`, `field`, `segField`, `badge`, `warnings`, `sourcesTable`, `chart`, `foldNotes`… |
| `js/help.js` | Ventana de ayuda de cada pantalla y de cada «?». |
| `js/helpitems.js` | `hq()` (el «?» de cada bloque), sus claves (`KEYS`) y `glueHelp`. |
| `js/tour.js` | Tutoriales guiados que resaltan cada control. |
| `js/videos.js` | Vídeos de los tutoriales (Hugging Face, con conexión): lista, botón 🎬 en la Ayuda y ventana con el vídeo. |
| `js/feedback.js` | «💡 Sugerir o avisar» por correo o en el foro. |
| `js/changelog.js` | Novedades: lee `CHANGELOG.md`. |
| `js/stopsui.js` | Paradas de la ruta (Ruta y Mapa): añadir, ordenar, barra de la ruta. |
| `js/findlocal.js` | Buscar sin conexión en lo guardado: lugares, ★ Mis sitios, sitios útiles, puntos y viñetas de tus pistas (sin DOM). |
| `js/routeformui.js` | Pantalla «Nueva ruta», igual para los tres botones: borrador con nombre, salida y llegada, paradas, fecha y días, y «Crear ruta». |
| `js/tripui.js` | Cada ruta, un viaje: aviso al cambiar de ruta y pregunta «¿De qué ruta son estos apuntes?» para el diario de antes. |
| `js/mineui.js` | «Mis rutas», «Mis vehículos» y «Mis diarios»: el botón y la lista para elegir cuál se usa, iguales en las tres pantallas. |
| `js/newrouteui.js` | «＋ Nueva ruta» (Ruta y «Comparar rutas»): los tres botones (vacía, copia de la actual o una ya hecha); la usa también el primer uso. «Mis rutas» (Ruta): las guardadas, con sus km y días, para cambiar de una a otra. |
| `js/routeinfoui.js` | Ficha de la ruta base en Ruta y en el Cuaderno (`routeSheet`). |
| `js/maplibs.js` | Carga las librerías del mapa (Leaflet, PMTiles, protomaps-leaflet) solo al abrir Mapa (A-15) y evita que Leaflet repinte un mapa ya quitado. |
| `js/osmnote.js` | Avisar a OpenStreetMap desde la ficha de un sitio (D-13): nota anónima de OSM en el punto del sitio, en cola sin conexión (`S.osmNotes`, no se sincroniza). |
| `js/sitesui.js` | Filtros, fichas y descarga de los sitios útiles (Mapa y En ruta). |
| `js/limitsui.js` | Bloque «Restricciones para tu vehículo» en Ruta (botón y lista por tramo) y aviso de En ruta en los próximos 150 km. |
| `js/routezones.js` | Qué zonas de los mapas detallados pisa la ruta (`routeZoneTest`). |
| `js/metered.js` | Pregunta antes de una descarga grande con datos móviles o ahorro de datos (`okBig`). |
| `js/openfile.js` | Qué es un archivo por lo que lleva dentro (`inspect`) y qué trae, sin cambiar nada; lo usa Guardar y compartir. |
| `js/readyui.js` | El bloque «Preparar sin conexión» de Mapa y En ruta: rellena la lista y baja lo que falta, diciendo por dónde va. |
| `js/ready.js` | «Preparar sin conexión» (D-01): comprueba mapas, relieve, sitios, restricciones, tiempo, cambio, copia, plan de regreso y papeles con foto, y descarga lo que falta. |
| `js/drive.js` | Modo conducción (D-15), que se abre en Mapa › Navegar: pantalla completa si se puede y pantalla encendida (Wake Lock), que se pide otra vez al volver a la app; lista de datos elegibles (`DRIVE_ITEMS`, `driveItems()`, `moveItem()`) y GPS mientras está abierto (`startGps`, `fix`). |
| `js/driveui.js` | Pantalla del modo conducción (con o sin mapa, `driveMap()`; aviso de que el GPS se para con la pantalla apagada) con los datos elegidos en su orden (llegada con luz, litros, frontera, puerto, velocidad, límites, emergencias, dormir, agua, hora, posición) y la tarjeta de Ajustes › Modo conducción. Los cálculos, en `js/driveplan.js`. |
| `js/speedlimits.js` | Límites de velocidad genéricos por país y clase de vehículo con su fuente oficial (Comisión Europea, GOV.UK); sin dato donde no hay fuente (`SPEED`, `speedClass()`, `speedLimits()`). |
| `js/tripexport.js` | Tu ruta en GPX (OsmAnd) y KML (Organic Maps) con paradas, ferris, repostajes, noches, ★ Mis sitios, restricciones y fronteras por grupos (D-07). |
| `js/trippack.js` | «📦 Paquete del viaje»: la ruta (paradas con coordenadas, tramos, días) y las pistas que se ven, sin nada personal, y su lectura limpia. Sin DOM. |
| `js/trippackui.js` | Botones «📦 Guardar paquete del viaje» y «Abrir paquete» en Mapa: lo abre como ruta nueva. |
| `js/ice.js` | Ficha de emergencia (ICE, D-04): campos, líneas con contenido e imagen para la pantalla de bloqueo. |
| `js/ics.js` | Recordatorios en el calendario del móvil (D-10): archivo .ics con caducidades, último día de visado e importación por país, plan de regreso y mantenimiento con fecha, cada uno con su alarma. |
| `js/landui.js` | Bloque «¿Puedo dormir aquí?» de En ruta (GPS) y botón en la ficha de cualquier punto del Mapa. |
| `js/datosui.js` | Ajustes › Mis datos: copia de seguridad, restaurar con «Deshacer», sincronizar, perfiles y «Este móvil» (`fillDevice`). |
| `js/ejemplofotos.js` | Fotos del viaje de ejemplo (`drawExamplePhotos`): un dibujo por día hecho en un `<canvas>` (nada se descarga), con «Ejemplo» escrito. |
| `js/ejemploui.js` | Botón «Ver un viaje de ejemplo» (Ajustes › Perfiles, Ayuda › Tutoriales y primer uso), banda «Volver a mi perfil» / «Empezar de nuevo» y sus manejadores. |
| `js/exportall.js` | «📦 Llevarme todo»: un ZIP con la copia, cada ruta en GPX y KML, cada diario (gastos y días en CSV, recorrido en GPX), las pistas y un LEEME (`allFiles`, `allZip`). |
| `js/outings.js` | Salidas: una pista de Mapas y pistas colgada de un día del Diario (`layer.day`) con su medio (`layer.mode`, `MODES`); `cleanOutings` quita días o medios que no valen al abrir; una salida de un día borrado se lee como pista suelta (`outingDay`), sin tocarla, para que sincronizar no la pierda. |
| `js/outingsui.js` | Salidas en pantalla: «¿Es una salida de hoy?» tras grabar o importar (Hoy y Mapas y pistas), el medio en la fila de la pista y las salidas de cada día en el Diario. |
| `js/netui.js` | Ajustes › Conexión y privacidad: servicios en línea, estado de las conexiones con «Probar» y privacidad (`statsNote`). |
| `js/mapask.js` | «Te faltan N mapas de tu ruta» (`#ask`): una vez por viaje al entrar en Navegar o al perder la cobertura, con las zonas que pisa la ruta y su descarga. |
| `js/mapsui.js` | Mapa › «Mapas y pistas»: mapas sin conexión y relieve (`fillMaps`), zonas ligeras (`fillZones`), GPX y KML, y las pistas con sus botones. |
| `js/catsui.js` | Ajustes › Partidas. |
| `js/apoyoui.js` | Línea ☕ al pie, bloque de apoyo en Ajustes y gamas de colores. |
| `js/adminui.js` | Bloque «🔑 Administrador» de Ajustes (solo en el móvil con la clave del autor). |
| `js/fxcalc.js` | Calculadora de cambio y conversión al apuntar un gasto. |
| `js/workshops.js` | Recambios y talleres por país para la marca del vehículo: ficha de marca, fichas de la base, propias y de OpenStreetMap. |
| `js/brands.js` | Marca del vehículo (de «Marca y modelo») y su ficha de `DB.brands`; búsqueda por marca en OpenStreetMap y en la web (sin DOM). |
| `js/safetyui.js` | Franja «Cambios en la seguridad» de En ruta y del Panel, con «Visto». |

## Pantallas (`js/views/`)

Cada una exporta `view()` y, si los necesita, `after()`, `leave()` y `enabled()`. Sección del menú entre paréntesis
(`SECTIONS` en `js/nav.js`).

| Pantalla | Qué es |
|---|---|
| `js/views/panel.js` | (Ruta) Resumen de la ruta en uso, mapa esquemático y avisos. |
| `js/views/mapa.js` | (Ruta) La única pantalla con mapa interactivo: ✏️ Planificar (capas, buscador, paradas, sitios, mapas sin conexión y pistas GPX con color, ocultar e invertir; a pantalla completa con hoja de pestañas) y 🧭 Navegar (el modo conducción con tu posición en el mapa). «Mapas y pistas» va en `js/mapsui.js` y los fondos y capas en `js/mapdefs.js`. |
| `js/views/ruta.js` | (Ruta) Paradas y tramos, relieve, etapas por días y días por país. |
| `js/views/calendario.js` | (Ruta) Entradas y salidas por país con límites, y mejor época para salir. |
| `js/views/escenarios.js` | (Ruta) «Comparar rutas»: las guardadas, lado a lado, y las variables con más impacto. |
| `js/views/cuaderno.js` | (Ruta, sin pestaña: botón del Panel) Cuaderno de ruta: la ruta entera para leer, imprimir o guardar en PDF. |
| `js/views/guardar.js` | (Ajustes, sin pestaña: botón arriba de Ajustes) Guardar y compartir: copia, otro móvil, enviar el viaje y abrir cualquier archivo. |
| `js/views/libro.js` | (Viaje, sin pestaña: botón de Diario; Pro, solo administrador con Pro apagada) Libro del viaje para imprimir, guardar en PDF o descargar. |
| `js/views/hoy.js` | (Viaje) Apuntar el gasto, el repostaje y el día. |
| `js/expenseui.js` | Un gasto o ingreso ya apuntado, igual en Hoy y en Gastos: su línea (`expRow`) y la ventana para corregirlo (`openExpense`). |
| `js/formui.js` | La ventana de crear y editar (`openForm`), la misma para todo: título, campos, «Guardar», «Cancelar» y, en los datos de la base, «Volver al original». |
| `js/quickexp.js` | Formulario rápido de apuntar gasto o ingreso (`quickForm`), el mismo en Hoy y en Gastos (en Gastos con fecha, km y noche). |
| `js/views/enruta.js` | (Viaje) La pantalla del día: dónde estás y qué viene (`tripContext()`, que usa también Mapa › Navegar; `refreshAhead()`, viento y avisos por delante). |
| `js/views/diario.js` | (Viaje) Diarios, días, resumen, gráficos y exportación. |
| `js/views/fronteras.js` | (Viaje) Trámites de cada cruce para marcar en el puesto. |
| `js/views/papeles.js` | (Viaje) Documentos con caducidad y foto, y equipaje. |
| `js/views/presupuesto.js` | (Dinero) Optimista, probable y desfavorable, hipótesis y desglose. |
| `js/views/gastos.js` | (Dinero) Apuntes reales frente a lo previsto y previsión al ritmo real. |
| `js/views/vehiculo.js` | (Vehículo) Datos del vehículo y factores de consumo. |
| `js/views/combustible.js` | (Vehículo) Tres bloques: «Tu plan» (coste, paradas y cómo quieres repostar), «Comparar planes» y «Más detalle» (autonomía, agua, convoy, países y consumo real). |
| `js/views/mantenimiento.js` | (Vehículo) Plan de mantenimiento, recambios y talleres. |
| `js/views/paises.js` | (Países) Ficha de cada país con sus fuentes y edición. |
| `js/views/datos.js` | (Países) Fuentes y fiabilidad de la base, pendientes e histórico. |
| `js/views/foro.js` | (Cabecera) Foro de la comunidad. |
| `js/views/ajustes.js` | (Cabecera) Ajustes de la app. Mis datos va en `js/datosui.js` y Conexión y privacidad en `js/netui.js`. |
| `js/views/ayuda.js` | (Cabecera) Ayuda: primeros pasos, tutoriales, ayuda de cada pantalla y glosario, con buscador e impresión. |

## Fuera de `js/`

| Archivo | Qué es |
|---|---|
| `index.html` | Esqueleto: cabecera, `#main`, menú de secciones, `#floats` (`#toast` y `#ask`) y `#upd`. |
| `app.css` | Todos los estilos (ver [DISENO.md](DISENO.md)). |
| `sw.js` | *Service worker*: caché sin conexión y actualización con pregunta. |
| `manifest.webmanifest` | Nombre, iconos y acceso directo «Apuntar hoy» de la app instalada. |
| `locales/*.json` | Textos de la app en es, en, fr y de, ayuda incluida. |
| `data/` | Base de datos, sus traducciones, fronteras del mapa y paquetes sin conexión (ver [DATOS.md](DATOS.md)). |
| `vendor/` | Leaflet, pmtiles y protomaps-leaflet copiados con su licencia. |
| `tools/` | Scripts que generan los datos (ver [DATOS.md](DATOS.md)). |
| `tests/` | Pruebas (ver [ARQUITECTURA.md](ARQUITECTURA.md#pruebas)). |
