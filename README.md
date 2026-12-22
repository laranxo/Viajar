# Xeito Overland – planificador overland offline

App web instalable (PWA) para planificar viajes overland con el Xeito (Iveco Eurocargo 4x4) u otro vehículo: rutas, combustible y repostajes, presupuesto completo, escenarios comparados y gastos reales. Funciona sin conexión en Android y en iPhone una vez instalada.

Zonas: España, Portugal, Andorra y Francia (gasóleo, moneda y mapas sin conexión), Norte de África (Marruecos, Mauritania, Argelia, Túnez, Libia, Egipto), Italia, los Balcanes (Eslovenia, Croacia, Bosnia y Herzegovina, Serbia, Montenegro, Kosovo, Albania, Macedonia del Norte, Bulgaria, Grecia), Turquía, Reino Unido, Suiza, Austria, Alemania, Bélgica, Países Bajos, Luxemburgo, Dinamarca, Irlanda, Suecia, Finlandia, Noruega, Islandia, Polonia, Chequia, Eslovaquia, Hungría, Lituania, Letonia, Estonia, Rumanía, Moldavia, Chipre, Malta, Liechtenstein, Mónaco y San Marino, con ferris desde España, Francia e Italia (y el tren por el túnel del canal), Japón y Corea del Sur (se llega en barco Ro-Ro, con el ferri Fukuoka–Busan entre los dos), el Cáucaso (Georgia, Armenia y Azerbaiyán, este con las fronteras terrestres cerradas), Asia central (Kazajistán, Uzbekistán, Kirguistán, Tayikistán y Turkmenistán), Mongolia, Irán (solo datos: España desaconseja viajar), Oriente Medio (Jordania, Arabia Saudí, Emiratos Árabes Unidos y Omán; España aconseja aplazar el viaje; y, solo con datos y avisos, Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria y Yemen), el subcontinente indio (India, Nepal y Pakistán; en Pakistán, España desaconseja buena parte del país), el sudeste asiático (Malasia, Tailandia, Laos y Camboya con rutas; Vietnam e Indonesia solo datos: en Vietnam no vale el permiso de conducir español y a Indonesia se llega en barco), China (con vehículo propio, solo con agencia y guía), Rusia, Bielorrusia y Ucrania (solo datos y avisos: España aconseja valorar no viajar a Rusia y no viajar a Ucrania), y Norteamérica: Estados Unidos y Canadá (se llega en barco Ro-Ro desde el norte de Europa) y México (por tierra desde Estados Unidos, con el ferri La Paz–Mazatlán).

## Instalar en Android

1. Abre https://laranxo.github.io/Viajar/ en Chrome y espera unos segundos.
2. Toca el botón naranja **«Instalar app»** de la cabecera (o menú ⋮ → «Instalar aplicación» / «Instalar y crear acceso directo» → **Instalar**).
3. Aparece como «Xeito Overland» en el cajón de aplicaciones. Ábrela una vez con conexión para que guarde todo; a partir de ahí funciona sin cobertura.

## Instalar en iPhone o iPad

Necesita iOS 17.5 o posterior (iPhone XS / XR de 2018 en adelante).

1. Abre https://laranxo.github.io/Viajar/ en **Safari** (desde iOS 16.4 también vale Chrome o Edge).
2. Toca **Compartir** (en iOS 26, dentro de **⋯**) → **Añadir a pantalla de inicio**, deja activado «Abrir como app web» → **Añadir**. El botón «Instalar app» de la cabecera lleva a estos pasos.
3. Ábrela una vez con conexión. Instálala siempre: en Safari sin instalar, iOS borra los datos de la web si pasa 7 días sin abrirse. El acceso directo «Apuntar hoy» del icono no existe en iPhone.

## Ayuda dentro de la app
- Cada bloque de cada pantalla tiene su **?** con qué es y cómo se usa.
- El botón **?** de la cabecera abre la ayuda de la pantalla actual (qué es, pasos y trucos), su tutorial y la **Ayuda**: primeros pasos (de la instalación a la vuelta), tutoriales guiados que resaltan cada control y todos los «?» juntos, con buscador, glosario e impresión.
- La primera vez, el Panel guía en 3 pasos (aviso corto, con qué viajas y por dónde) y al final ofrece el tutorial de primeros pasos.
- Cuando hay una versión nueva de la app, la descarga con conexión pero **pregunta antes de instalarla** («Actualizar» o «Más tarde»). La versión, «Buscar actualizaciones» y las **Novedades** de cada versión están en Ajustes › Acerca de; el aviso de versión nueva tiene «Qué trae». La lista sale de [`CHANGELOG.md`](CHANGELOG.md), que cada cambio de versión actualiza (lo exige `npm test`).

## Arquitectura

La documentación técnica completa está en [`docs/`](docs/README.md): [arquitectura](docs/ARQUITECTURA.md), [mapa de módulos](docs/MODULOS.md), [datos](docs/DATOS.md), [sistema de diseño](docs/DISENO.md) y [cómo contribuir](CONTRIBUTING.md). Aquí, el resumen.

| Pieza | Qué es | Por qué |
|---|---|---|
| PWA (aplicación web progresiva) | HTML + JavaScript sin dependencias, con *service worker* | Se instala como app, funciona sin conexión y se actualiza (preguntando) sin Play Store ni APK |
| `data/db.json` | Base de datos de países, lugares, fronteras, ferris, peajes y rutas base | Independiente de la IA; cada dato con fuente, URL, fecha de consulta, tipo de fuente A-F, fiabilidad y estado |
| IndexedDB (base de datos del navegador) | Tus escenarios, vehículo, correcciones de datos y gastos | Persistente en el móvil; copia de seguridad en JSON |
| `data/map.json` | Fronteras de Natural Earth (1:50 m) simplificadas | Mapa sin conexión |
| OSRM (router.project-osrm.org) | Km reales por carretera sobre OpenStreetMap | Gratis; perfil de coche, no de camión |
| OSRM de FOSSGIS (routing.openstreetmap.de, el de openstreetmap.org) | Km en bici (tipo «Bicicleta») | Gratis sin clave; una petición por segundo como mucho y atribución a OpenStreetMap |
| open.er-api.com / jsDelivr currency-api | Tipos de cambio diarios | El BCE no publica MAD, DZD, TND, LYD, EGP ni MRU |

### Qué se actualiza solo al abrir la app con conexión
- Nueva versión de la base de datos (sin sobrescribir en silencio: los cambios quedan en el histórico).
- Tipos de cambio (con histórico).
- Km reales y trazado de los tramos de la ruta activa.

La app en sí (código y pantallas) no: el *service worker* descarga la versión nueva y espera a que aceptes en el aviso o en Ajustes › Acerca de. Si dices «Más tarde», Chrome la aplica cuando la app se cierra del todo.

Gasóleo, visados, aduanas, seguros y ferris no tienen API gratuita: se investigan en el proyecto y se publican como nueva versión de `db.json` (`tools/build_db.py`).

### Estados de cada dato
`confirmado` (fuente fiable y reciente), `estimado`, `contradictorio` (fuentes que no cuadran), `pendiente` (sin fuente: la app usa tu valor por defecto y lo avisa) y `usuario` (corregido por ti; el dato original se conserva).

Tipos de fuente: A oficial · B organismo internacional · C empresa u operador · D asociación profesional · E experiencia verificable de viajeros · F estimación estadística · U dato tuyo.

## Mapa, buscador y OsmAnd (necesitan conexión)
- **Capas base a elegir:** callejero OpenStreetMap, relieve OpenTopoMap, satélite Esri y un mapa de fronteras que funciona sin conexión. Las capas base de terceros no se guardan (sus normas prohíben el uso sin conexión); sin conexión se ve el mapa de fronteras y las zonas guardadas.
- **Capas de datos a elegir:** ruta del escenario con sus paradas numeradas, lugares, ferris, estado de fronteras, precio del gasóleo por país, repostajes simulados y capas GPX/KML importadas.
- **Una sola ruta:** la del escenario activo, como lista de paradas en Ruta y en el Mapa. «Añadir parada» acepta pueblo, dirección, coordenadas, enlaces de Google Maps, OpenStreetMap u OsmAnd y tu ubicación; busca con Nominatim (buscador de OpenStreetMap) y, sin conexión, en los lugares guardados. Tocar el mapa o cualquier lugar también añade paradas.
- **Rutas:** OSRM (coche, sin clave; en bici, el de FOSSGIS) u OpenRouteService perfil camión (`driving-hgv`) o bici (`cycling-regular`) con altura, anchura, largo y peso del vehículo, con clave gratuita de openrouteservice.org.
- **OsmAnd:** sus mapas `.obf` son un formato propio que solo lee OsmAnd, así que la integración es por GPX: la app exporta la ruta con repostajes, fronteras y ferris para navegarla en OsmAnd sin conexión, e importa los GPX/KML que exportes de OsmAnd (favoritos, pistas). Los enlaces `geo:` abren un punto en OsmAnd.

## Mapas sin conexión
- En Mapa → «Mapa ligero sin conexión» se guardan en el móvil las carreteras principales y poblaciones de cada país (Natural Earth 1:10m, dominio público; entre 1 y 131 KB por zona; Andorra, que no tiene carreteras en Natural Earth, sale de OpenStreetMap con `tools/mapa_ligero_osm.py` y el workflow «Mapa ligero», ODbL), con un botón para guardar todas las de la ruta. Se ven en la capa «Carreteras y poblaciones» sobre el mapa de fronteras.
- **Mapa detallado sin conexión** (`js/basemap.js`, `.github/workflows/mapas.yml`, `tools/mapas.json`): un archivo PMTiles por país recortado del [mapa base diario de Protomaps](https://docs.protomaps.com/basemaps/downloads) (datos OpenStreetMap, ODbL) por GitHub Actions y subido al repositorio de datos gratuito de Hugging Face [Laranxo/viajar-mapas](https://huggingface.co/datasets/Laranxo/viajar-mapas), con `index.json` (copia, tamaño, zoom). No van en git ni en Pages (límite de 1 GB); como Hugging Face no tiene ese límite, la suma de zonas solo se limita (12 GB en `npm test`) para que el workflow acabe a tiempo. El workflow necesita el secreto `HF_TOKEN` (token de Hugging Face con permiso de escritura) y deja solo la última copia en Hugging Face. La dirección está en `MAPS_URL` (`js/basemap.js`) y se puede cambiar en Ajustes › Servicios en línea. Cada zona cabe en menos de 95 MB bajando el zoom máximo si hace falta; Marruecos va en tres zonas (norte, sur y Sáhara Occidental), y España, Portugal y Francia en varias por regiones (más Baleares, Canarias y Córcega), para llegar a más detalle. «Run workflow» con «publicar» desmarcado solo mide las zonas, sin tocar lo publicado: sirve para probar un cambio de `tools/mapas.json` desde una rama. Con conexión se lee por rangos (siguiendo una sola vez la redirección de Hugging Face a su red de distribución); «Descargar» lo guarda entero en la caché `xeito-maps-v1` y se lee desde ahí sin red. Se pinta con protomaps-leaflet (vector, `vendor/`). Para regenerarlo: Actions › Mapas › Run workflow, o cambiar `tools/mapas.json`. Gratis y legal: Actions gratuito en repositorio público, Hugging Face gratuito para datos públicos, datos con atribución. Las pruebas usan `tests/fixtures/MA-N.pmtiles` (recorte pequeño, zoom 6).
- No se descargan ni se guardan teselas de OpenStreetMap, OpenTopoMap ni Esri: la [política de OSM](https://operations.osmfoundation.org/policies/tiles/) prohíbe el uso sin conexión. Sin conexión se pinta el mapa de fronteras y las zonas guardadas (Natural Earth); para navegar, OsmAnd con GPX.
- Para navegar con detalle de calles y pistas sin conexión: OsmAnd con sus mapas por país + el GPX de la ruta.
- Regenerar los paquetes: `python3 tools/build_offline.py ne_10m_roads.geojson ne_10m_populated_places_simple.geojson data/map.json data/offline`.

## Cálculos
- **Vehículos:** se pueden guardar varios y elegir el activo en la pestaña Vehículo; todos los cálculos usan el activo.
- **Consumo:** km × consumo de referencia × factor de terreno × factor de carga. Los factores de terreno iniciales son supuestos para ajustar con repostajes reales.
- **Repostajes:** en cada parada, si hay otra más barata al alcance, se compra solo lo justo para llegar (más la reserva); si no, se llena hasta lo que queda de viaje. Avisa si un tramo supera la autonomía.
- **Km por país:** un tramo que cruza frontera se reparte a medias.
- **Presupuestos optimista, probable y desfavorable:** multiplicadores y colchón explícitos y editables, no porcentajes ocultos.
- **Gasóleo en el Sáhara y Mauritania:** no se da por hecho que haya combustible. Cuentan los lugares de la ruta con gasolinera y las estaciones conocidas (base de datos + OpenStreetMap, que se descarga con conexión una vez al mes) cerca del trazado; la app avisa del tramo más largo sin gasolinera segura frente a tu capacidad útil.
- **Clima y temporadas:** medias de máximas y mínimas del mes (normales 1991-2020 de NOAA/OMM y otras, con fuente) de la estación más cercana a cada lugar, según tus fechas. Además, de [NASA POWER](https://power.larc.nasa.gov/) (dominio público, cuadrícula de unos 50 km, fiabilidad media): días de lluvia y mm, viento medio y días de viento fuerte (≥ 39 km/h), horas de sol pico con los Wh por cada 100 W de placa, y punto de rocío para el índice de calor (bochorno). Avisa de calor (≥ 35 °C, extremo ≥ 40 °C), noches frías (≤ 3 °C), bochorno (índice de calor ≥ 32 °C por encima de la temperatura), lluvia en zona seca (crecidas en cauces) o meses lluviosos (pistas embarradas), viento y harmattan (noviembre-marzo en Mauritania y sur de Argelia). Los datos de NASA los descarga `tools/clima.py` con el workflow `.github/workflows/clima.yml` (Actions › Clima, o al cambiar el script) en `tools/clima_power.json`, y `tools/build_db.py` los añade a cada estación; al añadir una estación hay que lanzarlo de nuevo. Las estaciones añadidas para planificar (Península, Francia, Andorra, más Magreb, Libia y Egipto) están en `tools/estaciones.py`: el mismo workflow lee sus máximas y mínimas de la tabla «Climate data» de Wikipedia (con su periodo y lugar) y `build_db.py` las crea.
- **Avisos oficiales e incendios en EE. UU. y Canadá** (`js/alerts.js` sin DOM, descarga en `online.js`, franja en En ruta): avisos en vigor del [NWS](https://www.weather.gov/documentation/services-web-api) (una petición por punto, `api.weather.gov/alerts/active?point=`, dominio público, sin clave) y de [Environment Canada](https://api.weather.gc.ca/collections/weather-alerts) (MSC GeoMet, una petición por rectángulo, solo los polígonos que tocan la ruta) en los puntos del viento, e incendios forestales sin contener del todo del [NIFC WFIGS](https://data-nifc.opendata.arcgis.com/) (dominio público) a menos de 50 km de los próximos 300 km. Fuera de Norteamérica no se pide nada.
- **Restricciones para tu vehículo** (`js/limits.js` sin DOM, `js/limitsui.js`, descarga en `online.js`): OSRM devuelve los nodos de OpenStreetMap de cada tramo (`annotations=nodes`) y Overpass las vías con `maxheight`, `maxwidth`, `maxlength`, `maxweight`, `hgv`, `motor_vehicle` o `4wd_only` que contienen dos de esos nodos seguidos (las de la ruta, no las que la cruzan). Se guardan las etiquetas y se comparan al pintar con el vehículo (o el más grande del convoy). Es la idea del MVUM de los bosques de EE. UU. con datos libres para todos los países.
- **¿Puedo dormir aquí?** (`js/land.js` sin DOM, `js/landui.js`, descarga en `online.js`): para un punto (GPS en En ruta o cualquiera tocado en el Mapa), Overpass `is_in` devuelve los espacios protegidos, parques nacionales, zonas militares y tierras indígenas de OpenStreetMap que lo contienen; en EE. UU., además, PAD-US (USGS, dominio público, servicio ArcGIS con CORS) dice quién gestiona el terreno (BLM, Servicio Forestal, Parques Nacionales…) y su acceso. Cada tipo de terreno tiene su norma general con fuente (BLM, USFS, 36 CFR 2.10, Wilderness Act). Es la idea de las tierras públicas de EE. UU. para todos los países.
- **Unidades imperiales de EE. UU.** (`js/units.js`, Ajustes › Unidades): la app calcula y guarda en métrico; `localizeHtml()` convierte al pintar cada «número + unidad» del texto (km, l, l/100 km, km/h, m, °C, kg, t, ha, mm, €/l) a mi, gal, mpg, mph, ft, °F, lb, ac, in y €/gal, fuera de etiquetas y campos. Las ventanas del mapa, con `localizeDom()`.
- **Incendios recientes en Europa, norte de África y Turquía** (`tools/incendios.py` + workflow Incendios, lectura en `js/alerts.js`): áreas quemadas de los últimos 7 días de [EFFIS](https://forest-fire.emergency.copernicus.eu/) (Copernicus, [CC BY 4.0](https://forest-fire.emergency.copernicus.eu/about-effis/data-license)). Su API no manda CORS: cada 3 horas un workflow guarda solo centro, hectáreas, fecha y lugar en `incendios.json` del repositorio de datos de Hugging Face `Laranxo/viajar-avisos` (historial aplastado) y la app lo lee de ahí. Los avisos meteorológicos de Europa (MeteoAlarm) siguen sin incrustarse: su mapa de zonas no es libre.
- **Plan de regreso «Si no vuelvo»** (`js/retplan.js` sin DOM, bloque en En ruta): hora límite, zona y matrícula; «Enviar plan» comparte el texto con la posición del GPS y En ruta cuenta las horas (rojo si se pasa). Teléfonos de emergencia de los 25 países con su fuente (112 [Comisión Europea](https://digital-strategy.ec.europa.eu/en/policies/112), 911 [FCC](https://www.fcc.gov/node/25869) y [CRTC](https://crtc.gc.ca/eng/phone/911/), el resto de las recomendaciones de viaje del MAEC y Kosovo de GOV.UK) y consejos si te quedas tirado del NPS (Servicio de Parques Nacionales de EE. UU.).
- **Planificar desde casa:** en Ruta, cada tramo tiene «Noches» (días de descanso en su destino) y las Etapas por días llevan la fecha de salida y, en cada día, el clima normal del final de la etapa (máxima/mínima del mes y riesgos 🔥 ❄ 🥵 ☔ 💨, de `climate.js` `dayClimate`/`monthRisks`, con los umbrales de los avisos). Si las etapas no suman los días por país, un aviso ofrece «Usar los días de las etapas». En Calendario, «Mejor época para salir» cuenta los avisos de clima del viaje saliendo el día 1 de cada mes (`departureMonths`) y pinta cada zona de la ruta mes a mes; tocar un mes pone esa fecha de salida.
- **Fronteras y trámites:** para cada cruce de la ruta, lista ordenada para marcar: salida (policía, cancelar importación del vehículo, moneda), el paso fronterizo y entrada (visado, importación temporal, seguro o Carta Verde, cambio de dinero y reglas de divisas, escolta).
- **Gastos:** foto del ticket con la cámara (reducida a 1280 px y guardada en el móvil; incluida en «Descargar copia con fotos») y cambio oficial del día de cada gasto (currency-api por fecha). Sin conexión se usa el guardado y se corrige solo al volver la conexión; el cambio puesto a mano y el paralelo no se tocan.
- **Seguros:** la Carta Verde vale en Marruecos y Túnez si el código no está tachado (márcalo en Presupuesto); en el resto se suma el seguro fronterizo por periodos de 30 o 28 días.
- **Coste de vida:** comida por persona y día y camping por noche de cada país, con su fuente; si falta, se usan tus valores por defecto y se avisa.
- **Garantías** (Carnet de Passage) se muestran aparte, no como gasto.
- **Mantenimiento por km** (pestaña Mantenimiento, por vehículo): plan del manual Iveco Eurocargo 4x4 «Programa de mantenimiento» (intervalos pág. 3; plan H de uso gravoso recomendado para autobús de ocio con uso ligero todo terreno, pág. 4; tareas MI, M2 y M3 págs. 5-6) con los recambios de `Repuestos_overland_Xeito.xlsx`. Con el cuentakilómetros y el último cambio de cada tarea calcula cuánto falta, avisa si algo vence antes de salir y en qué km y tramo del viaje vence el resto. Con gasóleo de más de 0,5 % de azufre el aceite se cambia a la mitad de km (manual pág. 3). Todo editable y con tareas propias.
- **Diario de viaje** (`js/journal.js` sin DOM + `js/views/diario.js`): varios diarios (uno por viaje), cada uno con sus días (cuentakilómetros, país, pernocta con tipo y ubicación del GPS, nota) y sus apuntes de gastos e ingresos (forma de pago, partidas propias, ubicación opcional). Resumen: gasto medio por día, balance, km/día, €/km, gasóleo €/km y l/100 por país, noches por tipo. Gráficos configurables (gastos, ingresos o balance; por partida, país, día, semana, mes o forma de pago; total, € por día o %). Exporta a Excel (`js/xlsx.js`, .xlsx sin librerías: hojas Días, Apuntes y Por país) y GPX de la ruta recorrida. **Ruta recorrida** (`js/track.js` sin DOM): une en orden las ubicaciones guardadas (pernoctas y apuntes con 📍; dentro del día, los apuntes y luego la noche), la traza por carretera con OSRM (caché en `live.track`, se traza al abrir con conexión hasta 30 tramos y con el botón «Trazar por carretera»), marca como dudosos los rodeos poco creíbles, deja en línea recta los tramos en ferri y avisa si no cuadra con el cuentakilómetros; capa «Ruta recorrida» en el mapa. Los apuntes antiguos pasan solos al diario «Mi viaje».
- **Sitios útiles en la ruta** (`js/sites.js` sin DOM + `js/sitesui.js`; Mapa y En ruta): campings y áreas de autocaravanas, agua potable, vaciado, duchas, lavandería, gas embotellado y cajeros o casas de cambio de OpenStreetMap (ODbL) a menos de 20 km de la ruta del escenario. Se piden a Overpass en rectángulos de unos 80 km a lo largo del trazado (10 por consulta, una sentencia por clave y `timeout:90`, con tres servidores públicos sin clave, empezando por el último que contestó y con reintentos si todos fallan), se quedan solo los que están de verdad en el pasillo y cada parte se guarda en `live.osmSites` al llegar: si una falla, lo bajado sirve sin conexión y la descarga sigue desde ahí («Seguir descargando» o al abrir con conexión). Se renuevan si cambia la ruta o pasan 30 días. Filtros por categoría y distancia (2-20 km), lista por tramo, capa «Sitios útiles» y «Sitios por delante» en En ruta. Cada sitio lleva fuente, fecha y fiabilidad baja; «No cabe» si OpenStreetMap indica altura o largo máximos menores que el vehículo, `motorhome=no` o `hgv=no` (con MMA > 3.500 kg). Los datos de iOverlander no se usan: sus condiciones solo permiten el uso personal y prohíben copiarlos.
- **Recambios y talleres por país** (al final de Mantenimiento, `js/workshops.js`; datos en `tools/talleres.py` → sección `workshops` de `db.json`): concesionarios y agentes Iveco, talleres de camión y tiendas de recambios de cada país, con dirección, teléfono, fuente, fecha y fiabilidad, y un resumen por país en la ficha de país (`<país>.mantenimiento.iveco`). Salen primero los países de la ruta. «Buscar en OpenStreetMap» (Overpass) añade los talleres de camión y tiendas de recambios de camión del país y los guarda para usarlos sin conexión. Cada ficha se puede corregir y se pueden añadir talleres propios. Las fichas con fuentes que se contradicen o dudosas llevan el aviso «Dato dudoso» con el motivo concreto (campo `warning`). Asistencia Iveco 24 h en Europa (IANS): 00800 48326 000.
- **Consumo real:** cada repostaje en Gastos con litros, km del cuentakilómetros y «lleno» da el consumo de lleno a lleno (`js/consumo.js`), en total y por terreno si lo indicas; en Combustible, «Usar el real» ajusta el factor de ese terreno. Los km del repostaje actualizan el cuentakilómetros de Mantenimiento.
- **Países nuevos:** en Países, «＋ País» crea una ficha estándar (moneda, gasóleo, visado, días, importación del vehículo, seguro, Carta Verde, comida y camping) con una fuente común (`js/newcountry.js`). Usa los mismos ids que el cálculo, así que cuenta al momento y sin conexión; lo vacío queda pendiente. Su moneda entra sola en la actualización de divisas. Para que quede en la base común con fuentes revisadas, se añade después en `tools/build_db.py`.
- **Agua y víveres** (`js/supplies.js`): para el tramo más largo sin gasolinera segura, días sin reponer (km ÷ km/día medio del escenario, + 1 de margen) y agua = ocupantes × litros/persona/día × días. Si no pones tu cifra se usan 7,5 l, el mínimo del Manual Esfera 2018. Avisa solo si pones en Vehículo tu depósito de agua o tus días de víveres.
- **Seguridad por país** (`js/safety.js`, sección `safety` de `db.json`): resumen de las recomendaciones de viaje del Ministerio de Asuntos Exteriores (MAEC) con la peor zona, la fecha de la ficha y el enlace. Avisa en el Panel de los países del viaje con riesgo alto o extremo, y de cada ficha que cambie hasta que la marques como vista. Editable en Países.
- **Papeles** (`js/docs.js`): caducidad de documentos personales y del vehículo frente a la fecha de vuelta (con margen en meses, p. ej. pasaporte con 6 meses), con foto guardada en el móvil.
- **Conexiones** (`js/netlog.js`): cada servicio en línea anota su último acierto y su último fallo con el motivo; Ajustes › Servicios en línea lo enseña y «Probar conexiones ahora» lo comprueba.
- **Compartir el diario** entre móviles: paquete JSON sin fotos (`packJournal`) por la hoja de compartir del móvil; al recibirlo, `mergeJournal` une por id y añade solo lo que falta, sin duplicar ni borrar.
- **Importar Excel o CSV** (`js/importer.js`, sin librerías: lee el ZIP del .xlsx con `DecompressionStream`): reconoce las columnas por su título (español, inglés, francés, alemán o italiano), deja corregirlas y enseña una muestra antes de importar. Fechas ISO, dd/mm/aaaa o número de Excel; importes con coma o punto; si hay negativos, lo positivo es ingreso; las partidas desconocidas se crean como propias.
- **Textos plegados:** tras cada pintado, `foldNotes` deja en una línea las explicaciones largas (`p.small.muted`) con «más»; las líneas de fuente (`.src`) nunca se pliegan.
- **Revisión mensual:** una tarea programada revisa el día 1 de cada mes gasóleo, visados, ferris, fichas del MAEC y pendientes, con fuente, y publica una base nueva si algo cambió.
- **De dónde sale cada dato:** el cálculo registra cada dato de la base que usa; Presupuesto y Combustible lo listan con valor, estado, tipo de fuente, enlace y fecha, junto con los ferris, el cambio del día y el origen de los kilómetros.

## Limitaciones
- OSRM no conoce límites de altura ni peso: los km son de coche.
- **Ferris:** el precio «desde» de autocaravana se escala por la longitud del vehículo activo (estimación). En el presupuesto desfavorable, si hay tarifa de mercancías por metro lineal (GNV Italia–Túnez), se usa como tope por si lo clasifican como camión. Una cotización real apuntada en Ruta manda sobre todo lo demás.
- Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.

## Diseño
Menú: 5 secciones por funcionalidad fijas abajo (Ruta, Viaje, Dinero, Vehículo, Países; `SECTIONS` en `js/nav.js`) y arriba las pantallas de la sección, que se esconden al bajar y vuelven al subir un poco (`autoHideHeader` en `js/nav.js`). A la derecha de la cabecera, 💬 Foro, ⚙️ Ajustes y, la última, «?» Ayuda (`HEADER` en `js/nav.js`; desde la ayuda se llega a la Guía). «Ajustes» (`js/views/ajustes.js`) reúne lo que configura la app: apariencia, tipo de cambio y valores cuando falta un dato, clave de OpenRouteService y conexiones, copias de seguridad, instalación, versión y actualizaciones. «Hoy» (`js/views/hoy.js`, primera de Viaje y acceso directo «Apuntar hoy» al mantener pulsado el icono en Android) reúne el registro diario: un gasto en dos toques (importe y partida; lo demás plegado en «Más») y el día (cuentakilómetros, pernocta, ubicación y nota), que se corrige en vez de duplicarse (`saveDay` en `js/journal.js`). «En ruta» (`js/trip.js` + `js/views/enruta.js`) es la pantalla del día: parada actual, autonomía, próxima gasolinera segura, próxima frontera y mantenimiento.
Pensada para el móvil: aprovechar al máximo la pantalla sin perder comodidad (toques de 40 px o más). Cabecera en una línea, ayuda solo en el botón ?, campos que llenan la fila, nombres cortos en cabeceras de tablas. En el móvil todas las tablas `.stack` se muestran como fichas en 4 columnas (etiqueta, valor, etiqueta, valor); la primera celda hace de título y las celdas `.wide` ocupan la fila entera.

## Código y mantenimiento

Sin dependencias ni paso de compilación: módulos ES nativos que el navegador carga tal cual. Los principales, abajo; todos en [docs/MODULOS.md](docs/MODULOS.md), y las reglas y recetas para cambiar algo en [CONTRIBUTING.md](CONTRIBUTING.md).

| Archivo | Qué hace |
|---|---|
| `js/main.js` | Arranque, pestañas (`#hash`) y despacho de eventos |
| `js/model.js` | Estado del usuario `S` (vehículos, escenarios, ajustes, gastos, ediciones) y base efectiva `DB` = `db.json` + ediciones |
| `js/calc.js` | Motor de cálculo: consumo, repostajes (`simulateFuel`), presupuesto (`compute`). No toca la página |
| `js/geo.js`, `js/online.js`, `js/gpx.js` | Distancias y ferris; servicios en línea (divisas, OSRM, ORS, Nominatim); GPX/KML |
| `js/html.js`, `js/components.js` | Plantillas `html\`...\`` que escapan todo por defecto; piezas de interfaz reutilizables |
| `js/store.js`, `js/errors.js` | Guardado en IndexedDB (un fallo se avisa, nunca se calla), almacenamiento persistente y espacio libre; registro de errores visible en Ajustes › Datos en el móvil |
| `js/migrate.js` | Versión del estado guardado (`S.v`) y migraciones: si cambia la forma de algo ya guardado, se sube `STATE_VERSION` y se añade la migración con su prueba en `tests/migrate.test.js`. Un campo nuevo con valor por defecto va solo en `normalize()` |
| `js/events.js` | Registro de acciones: `on('click', 'nombre', fn)` atiende a `data-act="nombre"`; `data-ch` para cambios y `data-sub` para formularios |
| `js/install.js` | Service worker, botón «Instalar app», versión (`VERSION`) y actualizaciones con pregunta |
| `js/help.js`, `js/tour.js`, `js/views/ayuda.js` | Ayuda por pantalla, tutoriales guiados (pasos con pestaña + selector) y Ayuda con primeros pasos |
| `js/panel.js`, `js/feedback.js` | Ventana sobre la pantalla (ayuda y sugerencias) y «💡 Sugerir o avisar»: idea, fallo o dato erróneo por correo (`feedback.email` en la base, privado y sin cuenta) o como tema nuevo en la categoría de ideas del foro; botón `feedbackBtn()` con `data-fb` en ayudas, Ajustes, Guía, Países, avisos de dato dudoso y avisos de error |
| `js/views/*.js` | Una pestaña por archivo: exporta `view()` y opcionalmente `after()` / `leave()` |
| `sw.js` | Caché sin conexión: app desde la caché, `data/` y `maps/` red primero. **Añadir aquí cada archivo nuevo**, subir la versión de la caché y `VERSION` (igual que `package.json` y `js/install.js`; lo comprueba `npm test`) |

Reglas: los cálculos van en `calc.js` (sin DOM) con su prueba; nunca insertar texto sin pasar por `html`; cada dato nuevo de la base con fuente, fecha y estado.

```
npm test         # pruebas sin pantalla: cálculo, mantenimiento, en ruta, consumo, países, diario, Excel, papeles, conexiones, agua, seguridad, importar (node --test)
npm run e2e      # pruebas de pantalla en Chromium a tamaño de móvil, sin red exterior (necesita playwright)
npm run e2e:webkit  # las mismas en WebKit, el motor de Safari en iPhone (en GitHub Actions corren las dos en cada PR)
npm run check    # sintaxis de todos los módulos
npm run serve    # servidor local en http://localhost:8765
```

GitHub Actions (`.github/workflows/pruebas.yml`) pasa `npm test`, `npm run check` y `npm run e2e` en cada PR y en cada push a `main`.

## Regenerar la base de datos
```
python3 tools/build_db.py data/db.json
```

## Aviso sobre los datos

Los datos de Xeito Overland (precios, visados, fronteras, ferris, seguridad, clima, mapas…) se recogen de las fuentes que se citan junto a cada uno, con su fecha y fiabilidad. Pueden estar incompletos, haber cambiado o tener errores, así que son orientativos: compruébalos con la fuente oficial (consulado, aduana, naviera, autoridades) antes de decidir. La app y su autor no se hacen responsables de esos datos ni de las decisiones que se tomen con ellos.

En la app, este aviso sale una vez en el Panel (hasta pulsar «Entendido»), resumido arriba de Países › Fuentes y entero en Ajustes › Acerca de (texto en `app.notice` de `locales/`).

## Privacidad y contador de usuarios

**Promesa (Ajustes › Privacidad):** sin cuenta; tus datos solo en tu móvil; sin anuncios ni venta de datos; lo que hoy es gratis sigue gratis, y usar la app sin conexión y la seguridad nunca serán de pago; exportas todo cuando quieras (Ajustes › Mis datos › «Llevarme todo»: un ZIP con la copia, GPX, KML y CSV); si algún día tienes Pro y lo dejas, no pierdes nada. En Ajustes › Privacidad, «Qué sale de tu móvil, servicio a servicio» lista cada envío (`set.flows` en `locales/`): al añadir un servicio nuevo, añádelo ahí.

Tus datos (viajes, gastos, diario, fotos, papeles) se guardan solo en el móvil: no hay cuentas ni servidor propio. Con conexión, la app pide datos a los servicios públicos de la tabla de arriba y de Ajustes › Conexiones.

Para saber cuánta gente la usa, `js/stats.js` cuenta con [GoatCounter](https://www.goatcounter.com/help/privacy) (gratis, sin cookies, no guarda la IP): cada móvil avisa como mucho una vez al día, a la semana y al mes (`usuario-dia`, `usuario-semana`, `usuario-mes`), así que los avisos de un periodo son los usuarios de ese periodo. Con el del día van `abierta-instalada` o `abierta-navegador`, `version-x.y.z` e `idioma-xx`; al instalarla en Android, `instalada`. Algunas acciones (`ACTIONS`: `accion-escenario-nuevo`, `accion-copia`, `accion-gpx-importado`, `accion-grabacion`, `accion-pro-activado`) avisan como mucho una vez al día por móvil, con `act(nombre)`; sin red esperan en cola y, al apagar la casilla, la cola se borra. Nunca la ruta, los gastos, la ubicación ni un identificador; la fecha del último aviso solo queda en el móvil. No envía nada con la casilla de Ajustes › Privacidad desmarcada, si el navegador pide no rastrear (DNT o GPC), en `localhost` o si `stats.goatcounter` de `data/db.json` está vacío: se enciende o se apaga publicando la base (`tools/build_db.py`), sin versión nueva de la app. Sigue la guía de la AEPD sobre medición de audiencia (solo mide, sin cruzar datos, informa y conserva como mucho 25 meses).

## Licencia

© 2026 laranxo. El código se publica con la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md): se puede usar, cambiar y compartir gratis sin ánimo de lucro; cualquier uso comercial necesita permiso del autor. Las librerías de `vendor/` y los datos y mapas de terceros (OpenStreetMap, Copernicus, NASA POWER, Natural Earth, Wikipedia…) siguen con su propia licencia: ver [LICENSE.md](LICENSE.md).
