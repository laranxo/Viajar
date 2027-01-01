# Datos: base de países, mapas y clima

De dónde salen los datos que la app usa y cómo se regeneran. La regla de oro: **cada cifra con su fuente** (nombre,
URL, fecha de consulta, tipo de fuente y fiabilidad). Si las fuentes se contradicen o el dato no es seguro, la app lo
enseña con el aviso «Dato dudoso».

## `data/db.json`

La base de datos de países, lugares, fronteras, ferris y rutas. No se edita a mano: la genera
`python3 tools/build_db.py data/db.json` a partir de los scripts de `tools/`. Se publica con la app, pero el *service
worker* la pide **red primero**, así que una base nueva llega a todos sin versión nueva de la app.

| Sección | Qué es |
|---|---|
| `meta` | `version` (fecha + número, p. ej. `2026-12-17.1`), fecha de generación, zona y notas generales. |
| `countries` | Por código ISO: nombre, moneda (`cur`) y región (`europa` = origen o paso hacia los puertos, `ue`, `norte_africa`, `balcanes`, `turquia`, `america`). |
| `data` | Datos por país con fuente (ver abajo): visados, aduanas, seguros, combustible, coste de vida, economía, carreteras y mantenimiento. |
| `sources` | Fuentes reutilizables por id: nombre, URL, tipo y fecha. |
| `places` | Lugares (ciudades, puertos, pasos) con coordenadas, país y tipo. |
| `borders` | Pasos fronterizos y fronteras enteras con su estado (abierta, cerrada, restringida…) y fuente. `schengen`: `interior` (entre dos países Schengen), `exterior` o vacío; `tmp_control`: control temporal notificado a la Comisión Europea (`by`, `until`, `source`), que la app deja de enseñar pasada la fecha. |
| `schengen` | Los 29 países del espacio Schengen con el año en que entraron de pleno (`since`, p. ej. `HR: 2023`), los 27 de la UE (`eu`, unión aduanera) y fuente; también los que no están en la app, para reconocer los que añade el usuario. Lo usan Fronteras, Países y `model.isSchengen` / `schengenSince` / `isEU` (también como `countries.XX.schengen` y `countries.XX.eu`). |
| `ferries` | Líneas de ferri: puertos, navieras, horas, temporada y precios por tipo de vehículo con su base de cálculo. |
| `tolls` | Peajes por tramo y clase de vehículo (`classes`); con `by_length` (límites en m) se cobra por el largo y `moto` aparte (`vehicles.tollPrice`). |
| `routes` | Rutas de ejemplo; un perfil nuevo empieza con un escenario por cada una. `kmDay` (opcional): los km al día para los que está pensada, si no son los del vehículo; solo valen si el vehículo los hace en 11 h y no se añaden otras paradas. |
| `fuel_points` | Gasolineras conocidas en zonas con poco combustible (Sáhara, Mauritania). |
| `climate` | Estaciones climáticas: máximas y mínimas de cada mes (normales 1991-2020) y lluvia, viento, sol y punto de rocío de NASA POWER. |
| `seasons` | Fenómenos de temporada (harmattan…) con meses, países y texto. |
| `safety` | Resumen de las recomendaciones del MAEC (Ministerio de Asuntos Exteriores) por país, con peor nivel de riesgo. |
| `workshops` | Concesionarios, talleres de camión y tiendas de recambios por país. |
| `equipment` | Equipo obligatorio en el vehículo por país (`items` para todos, `heavy` además para más de 3,5 t, `winter` con fechas o «donde lo marca la señal»), de Your Europe (Comisión Europea) con su fecha de revisión (`checked`). Solo países con fuente oficial; lo genera `tools/equipo.py`. Lo usan Equipaje (Papeles) y Países (D-16). |
| `forum`, `feedback`, `stats` | Dirección y categorías del foro, correo de sugerencias y código de GoatCounter del contador anónimo: se cambian publicando otra base. |

### Un dato de `data`

```jsonc
{
  "id": "MA.economia.fx_eur",          // <país>.<categoría>.<clave>: lo que lee el cálculo con val()/datum()
  "country": "MA", "category": "economia", "key": "fx_eur",
  "label": "Tipo de cambio oficial (MAD por 1 EUR)",
  "value": 10.946, "unit": "MAD/EUR", "currency": "MAD",
  "nationality": "",                    // visados: para qué pasaporte vale
  "source": "mer_fx", "source_name": "…", "url": "https://…",
  "consulted": "2026-12-12", "valid_until": "",
  "source_type": "F", "reliability": "media", "status": "confirmado",
  "notes": "…", "history": []
}
```

**Tipos de fuente:** A oficial · B organismo internacional · C empresa u operador · D asociación profesional ·
E experiencia verificable de viajeros · F estimación estadística · U dato del usuario.

**Estados:** `confirmado` (fuente fiable y reciente), `estimado`, `contradictorio` (las fuentes no cuadran: sale
«Dato dudoso»), `pendiente` (sin fuente: el cálculo usa el valor por defecto de Ajustes y lo avisa) y `usuario`
(corregido por el usuario; el original se conserva).

**Fiabilidad:** `alta`, `media` o `baja` (la baja también sale como «Dato dudoso», salvo que el dato sea del usuario).

### Cómo usa la app la base

1. `model.js` carga la base (`loadDB`), guarda en `S.dbHistory` los valores que cambian entre versiones y monta `DB`
   aplicando sobre una copia las correcciones del usuario (`applyUserEdits`).
2. El cálculo lee los datos con `val(id)` (valor utilizable o `null` si está pendiente) y `datum(id)` (el dato entero).
   Ambos anotan el id para que Presupuesto y Combustible enseñen de dónde sale cada cifra.
3. `doubt(dato)` da el motivo del aviso «Dato dudoso».

## Scripts de `tools/`

| Script | Qué genera | Cómo se lanza |
|---|---|---|
| `build_db.py` | `data/db.json` entero (Norte de África y lo común) | `python3 tools/build_db.py data/db.json` |
| `db_europa.py` | Italia, Balcanes, Turquía y combustible de la Península, Francia y Andorra | Lo importa `build_db.py` |
| `db_america.py` | Norteamérica: Estados Unidos, Canadá y México | Lo importa `build_db.py` |
| `db_gb_alpes.py` | Reino Unido, Suiza y Austria (viñetas por pases `vineta_dia`, `_10dias`, `_2meses`, `_anual` y tasa suiza de pesados `vineta_pesado_*`) | Lo importa `build_db.py` |
| `db_europa_resto.py` | Resto de Europa: Alemania, Bélgica, Países Bajos, Luxemburgo, Dinamarca e Irlanda (bloque 1) y Suecia, Finlandia, Noruega e Islandia (bloque 2, `add_norte`: puente de Øresund, ferris a Noruega, Finlandia e Islandia, tasa por km islandesa, rutas R_NORTE y R_IS) y Polonia, Chequia, Eslovaquia, Hungría y los bálticos (bloque 3, `add_este`: viñetas checa, eslovaca y húngara, autopistas privadas polacas con precio de moto aparte, ferri Tallin–Helsinki, rutas R_ESTE y R_BALTICO) y Rumanía, Moldavia, Chipre, Malta y microestados (bloque 4, `add_sur`: rovinieta y viñeta moldava, ferris a Malta y Chipre, ruta R_RUMANIA; los microestados copian del vecino lo que no tienen propio, con `copia`, como dato dudoso). Datos comunes (`basics`: gasóleo del Weekly Oil Bulletin, comida y hotel de Eurostat, camping de PiNCAMP), peajes y zonas ambientales, puente de Storebælt, ferris a Irlanda y Dinamarca y rutas base R_CENTRO y R_IE | Lo importa `build_db.py` |
| `db_asia_este.py` | Japón y Corea del Sur (región `asia`): Carnet de Passage y seguro japonés, permiso temporal coreano, envío Ro-Ro, peajes por km con la fórmula pública de cada país (`toll_jp`, `toll_kr`; motos gratis en Corea porque no pueden ir por autopista), ferris Aomori–Hakodate y Fukuoka–Busan (este sin tarifa publicada para coches) y ruta R_JAPON_COREA | Lo importa `build_db.py` |
| `db_caucaso.py` | Georgia, Armenia y Azerbaiyán (región `ruta_seda`): seguro obligatorio georgiano (tpl.ge) y armenio, impuesto ecológico armenio, visado electrónico azerí, fronteras cerradas de Azerbaiyán y de Turquía con Armenia, y ruta R_CAUCASO desde Ankara | Lo importa `build_db.py` |
| `db_asia_central.py` | Kazajistán, Uzbekistán, Kirguistán, Tayikistán y Turkmenistán (región `ruta_seda`): cambio cruzado desde el Banco Nacional de Kazajistán, seguro de cada país, tasas de entrada y visado de tránsito de Turkmenistán, drones prohibidos en Uzbekistán y ruta R_ASIA_CENTRAL desde Almaty | Lo importa `build_db.py` |
| `db_mongolia_iran.py` | Mongolia e Irán (región `ruta_seda`): exención de visado de Mongolia en 2026, Carnet de Passages y cambio de la calle (`fx_paralelo`) en Irán, drones prohibidos en Irán, fronteras de Irán con Armenia, Turquía, Turkmenistán y Azerbaiyán, y ruta R_MONGOLIA desde Ulán Bator (ninguna por Irán: el MAEC desaconseja viajar) | Lo importa `build_db.py` |
| `db_oriente_medio.py` | Jordania, Arabia Saudí, Emiratos Árabes Unidos y Omán (región `oriente_medio`): monedas atadas al dólar, aviso del MAEC (aplazar el viaje), seguro de cada país (sin Carta Verde), drones (Omán con cárcel), fronteras Durra, Al Batha, Empty Quarter y Hatta, ferri Nuweiba–Áqaba y rutas R_JORDANIA y R_OMAN |
| `db_subcontinente.py` | India, Nepal y Pakistán (región `subcontinente`): rupia nepalí atada a la india, Carnet de Passages con aviso a la FIAA, peajes sin efectivo (FASTag), aviso del MAEC sobre Pakistán y el tramo Abbottabad–Gilgit, Wagah cerrada, Taftan desaconsejado, drones (prohibidos en Pakistán) y rutas R_RAJASTAN, R_NEPAL y R_KARAKORUM |
| `db_sudeste.py` | Tailandia, Malasia, Laos, Camboya, Vietnam e Indonesia (región `sudeste_asiatico`): permiso FVP de Tailandia por agencia, frontera Tailandia–Camboya cerrada (a Camboya desde Laos), Carnet en Laos y Camboya como dato dudoso, Vietnam sin ruta (no reconoce el permiso internacional español) e Indonesia solo por barco, avisos del MAEC, drones (CAAT en Tailandia, permiso previo en Vietnam) y rutas R_MALASIA_TAILANDIA, R_TAILANDIA_LAOS y R_LAOS_CAMBOYA |
| `db_china.py` | China (región `asia`): solo con agencia, guía todo el viaje y matrícula y permiso chinos (coste de agencia como dato dudoso), permiso temporal para menos de 6 m (aviso en el plan si el vehículo es más largo), pasos de frontera restringidos, drones con registro real y rutas R_CHINA_PAMIR y R_CHINA_MEKONG |
| `db_oriente_resto.py` | Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria y Yemen (región `oriente_medio`), solo datos y avisos del MAEC, sin rutas: Golfo con la norma común de admisión temporal (Carnet o depósito), Israel con Carta Verde y sin Carnet, Irak con Carnet oficial y Kurdistán aparte, Siria y Yemen casi sin datos (pendientes). Costes de vida con Numbeo, Budget Your Trip, Travel with Hello y Kayak como datos dudosos; camping = hotel como cota alta. |
| `db_rusia.py` | Rusia, Bielorrusia y Ucrania (región `este`), solo datos y avisos del MAEC, sin rutas: rublo del Banco de Rusia (el BCE no lo publica), visado electrónico ruso y sus límites por frontera, prohibición de la UE de sacar turismos de más de 1.900 cm³, híbridos y eléctricos (Reglamento 833/2014), seguros OSAGO y bielorruso en la frontera, fronteras con la UE (Finlandia y Estonia cerradas) según Russiable. Costes de vida con Numbeo, Budget Your Trip y Travel with Hello como datos dudosos; camping = hotel como cota alta. |
| `db_comun.py` | Piezas comunes de los `db_<zona>.py`: alta de fuentes con su fecha (`registrar`), ficha del MAEC (`maec`, `fichas_maec`), coste de vida con la acampada acotada por el hotel (`vida_cota`) y países sin concesionario IVECO (`iveco_sin_red`) | Lo importan los `db_<zona>.py` |
| `paises.py` | Miembros de la UE y de Schengen (`EU`, `SCHENGEN`, `SCHENGEN_OPEN`), los mismos que `js/countries.js` | Lo importan `build_db.py` y `visados.py` |
| `visados.py` | Visados para pasaporte portugués, francés, italiano, alemán, británico y estadounidense (requisito y días de Wikipedia; coste del trámite, igual para todos) | Lo importa `build_db.py` |
| `seguridad.py` | Fichas del MAEC (`safety`) | Lo importa `build_db.py` |
| `talleres.py` | Talleres y recambios Iveco (`workshops`, con `brand: "iveco"`) | Lo importa `build_db.py` |
| `concesionarios.py` | Concesionarios de Mercedes-Benz, MAN, Renault, Ford, Toyota y Land Rover donde escasean o hay poca cobertura (se suman a `workshops`) | Lo importa `build_db.py` |
| `equipo.py` | Equipo obligatorio por país (`equipment`) | Lo importa `build_db.py` |
| `marcas.py` | Marcas: buscador oficial de concesionarios y asistencia 24 h (`brands`) | Lo importa `build_db.py` |
| `estaciones.py` | Estaciones climáticas añadidas para planificar | Workflow Clima + `build_db.py` |
| `clima.py` | `tools/clima_power.json` con NASA POWER (1991-2020) | Workflow Clima (`.github/workflows/clima.yml`) |
| `incendios.py` | `incendios.json` (EFFIS, últimos 7 días) para Hugging Face | Workflow Incendios (`.github/workflows/incendios.yml`) |
| `seguridad_cambios.py` | `seguridad.json` (cambios recientes en las fichas del MAEC, GOV.UK y EE. UU.) para Hugging Face; abre una incidencia si cambia una ficha del MAEC | Workflow Seguridad (`.github/workflows/seguridad.yml`) |
| `gasolineras.py` | `gasolineras/XX.json` (precio por gasolinera en la moneda del país: MITECO, prix-carburants, MIMIT, goriva.si, Gasvaktin y Fuel Finder) para Hugging Face | Workflow Gasolineras (`.github/workflows/gasolineras.yml`) |
| `pistas.mjs` | `v1/<estación>.json.gz` e `index.json.gz` (pistas de esquí y remontes por estación, de OpenSkiData) para Hugging Face | Workflow Pistas (`.github/workflows/pistas.yml`) |
| `build_offline.py` | `data/map.json` y `data/offline/<país>.json` (Natural Earth) | A mano, ver el README |
| `mapa_ligero_osm.py` | `data/offline/AD.json` y su entrada en `data/offline/index.json` (OpenStreetMap, ODbL) | Workflow Mapa ligero (`.github/workflows/mapa-ligero.yml`) |
| `mapas.json` | Zonas del mapa propio (PMTiles de Protomaps) | Workflow Mapas |
| `relieve.json`, `relieve.py` | Sombreado de relieve por zona (Copernicus DEM) | Workflow Relieve |
| `mapas_plan.mjs` | Qué zonas del mapa propio hay que recortar (nuevas o cambiadas) e índice publicado | Workflow Mapas |
| `sitios.sh`, `sitios.mjs`, `planeta.py` | Sitios útiles de OpenStreetMap de todo el mundo, por país y categoría, con la misma lectura que la app (`js/sites.js`) | Workflow Sitios |
| `sitios_publicado.mjs` | Nada: lee los sitios publicados con el código de la app y comprueba que están bien | Workflow Sitios publicados |
| `hf_fichas.py` | Descripción (README) de los mapas y del relieve en Hugging Face, con los países y zonas de `mapas.json` | Workflow Fichas HF (`.github/workflows/fichas-hf.yml`) |
| `videos.mjs` | Vídeos de los tutoriales con voz y subtítulos (`<idioma>/<tutorial>.mp4`, `.vtt`, `index.json`, `youtube.md`) para Hugging Face | Workflow Vídeos (`.github/workflows/videos.yml`) |
| `db_textos.mjs` | Qué textos de la base faltan por traducir | `node tools/db_textos.mjs` |
| `listas.mjs` | Pasa a viñetas (una frase por línea con «- ») los textos largos de la ayuda, la Guía y las notas, en los 5 idiomas | `node tools/listas.mjs ver` y luego `aplicar` |
| `apoyo.mjs` | Un código de apoyo o Pro firmado (Pro: para un móvil y, si se quiere, hasta una fecha; `--anula` añade el móvil viejo a `data/pro.json`) | `node tools/apoyo.mjs <clave privada> "Nombre"` |

### Añadir o corregir un dato

1. Cambia el script de `tools/` que lo contiene, con su fuente (`source`/`source_name`, `url`, `consulted`,
   `source_type`, `reliability`, `status`). Si dos fuentes no cuadran: `status: "contradictorio"` y el motivo en
   `notes` o `warning`.
2. Sube `meta.version` en `tools/build_db.py` (fecha del día + número) y regenera: `python3 tools/build_db.py data/db.json`.
3. Si hay textos nuevos, tradúcelos en `data/db.<idioma>.json` (en, fr, de, it) (`node tools/db_textos.mjs faltan`).
4. `npm test` pasa el cálculo y las pantallas con la base nueva (sin `NaN` ni `undefined`) y comprueba sus traducciones.

Un país nuevo necesita al menos su entrada en `countries` y los datos que usa el cálculo (moneda, combustible, visado,
días, importación del vehículo, seguro, Carta Verde, comida y camping): es la misma ficha que crea «＋ País» en la app
(`js/newcountry.js`).

### Revisión mensual

El día 1 de cada mes una tarea programada revisa gasóleo, visados, ferris, fichas del MAEC y pendientes, con fuente, y
publica una base nueva si algo cambió. Incluye los controles temporales en fronteras interiores Schengen (`TMP` en
`tools/build_db.py`): se comprueban en la lista de notificaciones de la Comisión Europea y se cambian las fechas.

La fecha de esa revisión es `REV` en `tools/build_db.py` y solo la llevan las fuentes y fichas consultadas de verdad (`SRC_REV`,
`SAFETY_REV` y los datos con `on=REV`). `HOY` no se sube: pondría fecha nueva a datos que nadie ha vuelto a mirar.

## Traducciones de la base

`data/db.<idioma>.json` (en, fr, de, it) son diccionarios `{"texto en español": "traducción"}`. `js/dbtext.js` traduce
solo textos: nunca identificadores, cifras, unidades ni URL. Un texto que cambia en español y aún no tiene traducción
sale en español.

## Por regiones: `data/db/`

`data/db.json` y sus traducciones son la base entera (la editan los scripts y la leen las pruebas). La app no la baja:
`tools/split_db.mjs` la parte en `data/db/` (lo hacen solos `build_db.py` y `db_textos.mjs añadir`; `npm test` falla
si no está al día):
- `core.json`: países, lugares, fronteras, rutas y todo lo que no va por país; `core.<idioma>.json` sus textos.
- `<región>.json` (`data`, `climate` y `workshops` de los países de esa región, `countries.<XX>.region`) y
  `<región>.<idioma>.json` con los textos que no están en el núcleo.

`js/regions.js` decide qué regiones bajar: siempre `europa`, las de los países de las rutas de todos los escenarios y
las que el usuario marca en Ajustes › Regiones de datos. Sin red para una región, la app usa la copia guardada.

## `data/pro.json`

Configuración del administrador que la app lee al abrir con conexión (`js/apoyo.js`): `pro` (Pro para todos),
`anulados` (códigos Pro anulados, por ejemplo al cambiar de móvil) y `aviso` (mensaje en el Panel, o `null`). Se
prepara en Ajustes › Administrador (`js/admin.js`) o con `tools/apoyo.mjs --anula` y se publica editándolo en GitHub.
Como `data/` va por red primero, llega sin versión nueva de la app.

## `data/rutas.json`

Fichas de las rutas base de `db.json` › `routes` (`js/routeinfo.js`), por su id: `summary` (de qué va la ruta), `see`
(lugares de la ruta que merece la pena ver, con una frase) y `sources` (de dónde sale, con tipo, fiabilidad y fecha). Los
textos van en los cinco idiomas dentro del propio archivo (`{"es": …, "en": …}`), sin pasar por `db.<idioma>.json`. No
lleva cifras: km por tipo de vía, fronteras, ferris y mejor mes para salir los calcula la app con sus datos y fuentes.
`season` (opcional: `months`, con enero = 0, y `note`) pone los meses a mano cuando la ruta solo tiene sentido en una
temporada, como la del esquí, y no en los meses con menos avisos de clima (la ficha y Calendario).
Toda ruta base nueva necesita su ficha (lo comprueba `npm test`). Como `data/` va por red primero, una ficha corregida
llega sin versión nueva de la app.

## Mapas y relieve

| Qué | Dónde vive | Cómo se genera |
|---|---|---|
| Fronteras del mapa sin conexión | `data/map.json` (Natural Earth 1:50 m) | `tools/build_offline.py` |
| Carreteras y poblaciones por zona | `data/offline/<país>.json` (Natural Earth 1:10 m; Andorra, OpenStreetMap ODbL) | `tools/build_offline.py`, `tools/mapa_ligero_osm.py` |
| Mapa propio por zona | Hugging Face [`Laranxo/viajar-mapas`](https://huggingface.co/datasets/Laranxo/viajar-mapas), fuera de git | Workflow Mapas desde `tools/mapas.json` |
| Sombreado de relieve por zona | Hugging Face [`Laranxo/viajar-relieve`](https://huggingface.co/datasets/Laranxo/viajar-relieve) | Workflow Relieve desde `tools/relieve.json` |
| Pistas de esquí por estación | Hugging Face [`Laranxo/viajar-pistas`](https://huggingface.co/datasets/Laranxo/viajar-pistas) | Workflow Pistas, `tools/pistas.mjs` |

Los mapas no van en git ni en GitHub Pages (límite de 1 GB). Los workflows necesitan el secreto `HF_TOKEN` (token de
Hugging Face con permiso de escritura) y dejan solo la última copia. Con «publicar» desmarcado solo miden las zonas.

## Datos que el usuario trae o descarga

| Dato | Dónde queda | Nota |
|---|---|---|
| Km reales y trazado | `S.live.osrm` | Al abrir con conexión, para la ruta activa |
| Gasolineras, sitios útiles y talleres de OpenStreetMap | `S.live.osmFuel`, `S.live.osmSites`, `S.live.osmShops` | De los archivos por país del workflow Sitios (o de Overpass si fallan). Los sitios se renuevan si cambia la ruta o pasan 30 días |
| Sitios de iOverlander | `S.ioSites` | CSV que el usuario baja de su web (uso personal); nunca en `db.json` |
| Tipos de cambio | `S.live.fx`, `S.live.fxHistory` | Diarios, con histórico |
| Correcciones y datos propios | `S.overrides`, `S.edit`, `S.custom*` | Se aplican sobre la base; el original se conserva |

## Precio por gasolinera: qué países están

Revisado el 26-12-2026. La clase de cada país está en `KINDS` (`js/pumpprices.js`) y sale en el aviso de precios de Combustible y Presupuesto.

| País | Clase | Fuente y condiciones |
|---|---|---|
| España, Francia, Italia | Oficial | Ministerio para la Transición Ecológica; prix-carburants.gouv.fr (Licence Ouverte 2.0); MIMIT (IODL 2.0) |
| Eslovenia | Oficial, copia pública | goriva.si permite reutilizarlo citando «Vir: goriva.si»; se lee de github.com/stefanb/goriva-data, porque su servicio pide clave |
| Reino Unido | Oficial, copia pública | Fuel Finder (Open Government Licence v3.0); se lee de fuelpricetoday.co.uk/data, porque bloquea a los servidores de GitHub |
| Islandia | No oficial | Gasvaktin (licencia MIT) lee las webs de las petroleras |
| Alemania, Austria, Portugal, Lituania, Corea del Sur | No se pueden usar | Tankerkönig prohíbe la copia en bloque; E-Control solo da las 5 más baratas por consulta; DGEG, sin uso comercial; todos los derechos reservados; Opinet, sin redistribución |
| México, Croacia, Chipre, Canadá (solo Quebec) | Por aclarar | Publicados, sin confirmar su licencia |
| Dinamarca | Por aclarar | Cada marca publica los suyos, en sitios distintos y sin condiciones de reutilización claras |
| Los demás | No consta | No se han encontrado datos abiertos por gasolinera (no revisados uno a uno) |

## Licencias de los datos

Cada fuente de terceros sigue con su licencia (OpenStreetMap ODbL, Copernicus, NASA POWER dominio público, Natural
Earth dominio público, Wikipedia CC BY-SA…). La tabla completa está en [LICENSE.md](../LICENSE.md).
