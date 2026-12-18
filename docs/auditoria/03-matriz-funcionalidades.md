# 03 · Matriz de funcionalidades

Auditoría integral de Xeito Overland, 18-12-2026 (v2.201.0). Volver al [resumen](01-resumen-ejecutivo.md).

Inventario **real**: cada función se buscó en el código, en las pruebas y, cuando se pudo, se probó en el navegador.
Sirve para no proponer como nuevo lo que ya existe y para ver qué no tiene prueba.

## Cómo se comprobó

- `npm test`: 382 de 382 en verde. `tests/e2e.mjs` en Chromium: 87 pruebas en verde.
- WebKit (el motor de Safari, el del iPhone) **no se pudo ejecutar en el contenedor** (falta el navegador). Sí corre en
  GitHub Actions en cada PR (`.github/workflows/pruebas.yml`).
- Sondas propias con Playwright (recorrer las 21 pantallas, recargar sin red, foto de documento, GPX, corregir un dato).
- Lo que necesita red (OSRM, ORS, Nominatim, Overpass, divisas, Open-Meteo, NWS, EFFIS, Hugging Face real, foro) solo se
  probó con respuestas simuladas: la red del contenedor está cerrada.

**Niveles:** **D** = documentada (CHANGELOG o ayuda) · **I** = implementada (hay código) · **V** = verificada (prueba
existente en verde o sonda propia) · **V-sim** = verificada con el servicio simulado · **V-yo** = verificada solo con
una sonda de la auditoría, sin prueba en el repositorio.

**Resultado:** ninguna función anunciada en el CHANGELOG o en la ayuda falta en el código. Desfases menores:
`docs/MODULOS.md:87` dice «25 países» (hay 28) y el acceso directo «Apuntar hoy» del manifiesto solo está en español.

Desde la auditoría, el PR 133 (v2.203.0) añadió el diseño de tablet y ordenador (menú a la izquierda, dos columnas y
⛶ pantalla completa) y el PR 132 concesionarios de más marcas: no salen en la matriz.

## Matriz

### Ruta (Panel, Mapa, Ruta, Calendario, Escenarios)

| Función | Pantalla | Módulos | Sin conexión | Prueba | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Resumen en cifras, «Dónde se va el dinero», avisos | Panel | views/panel, calc | Sí | fallos.test, e2e | D·I·V | — |
| Compartir el plan (texto) | Panel | share | Sí (copia si no hay hoja de compartir) | share.test, e2e | D·I·V | — |
| Mapa esquemático SVG | Panel | mapsvg | Sí | Solo «la pantalla se pinta» | D·I·V-yo | Sin prueba propia |
| Aviso del administrador para todos | Panel | apoyo, data/pro.json | Lo último leído | e2e admin | D·I·V-sim | — |
| Mapa con capas, leyenda, pantalla completa, dos dedos | Mapa | views/mapa, twofinger | Solo fronteras y zonas guardadas | e2e (3 pruebas) | D·I·V | Fondos de terceros sin conexión: no (es lo correcto por sus normas) |
| Añadir parada (pueblo, coordenadas, enlace de Google/OSM/OsmAnd, 📍) | Ruta y Mapa | stopsui, geo, online | Coordenadas y enlaces sí; buscar requiere red (Nominatim) | route.test, e2e | D·I·V-sim | Nominatim real no verificable aquí |
| Ordenar ⠿, deshacer y rehacer, invertir, ida y vuelta, ⚡ optimizar | Ruta | route | Sí | route.test, ruta.test, e2e | D·I·V | — |
| Km reales y trazado (OSRM, ORS camión o bici) | Ruta | online | Requiere red | e2e con OSRM simulado | D·I·V-sim | ORS necesita clave gratuita |
| Relieve: perfil, desnivel, litros y horas por cuestas, puertos ⛰ | Ruta, En ruta | relief, online | Cálculo sí; alturas requieren red | relief.test (16), e2e | D·I·V-sim | — |
| Restricciones para el vehículo (gálibos, pesos, solo 4x4) | Ruta, En ruta | limits, limitsui | Requiere red (OSRM + Overpass); guardado después | limits.test, e2e simulado | D·I·V-sim | Depende de lo etiquetado en OSM (huecos de datos) |
| Etapas por días, sol, dónde dormir, clima de cada noche | Ruta | stages, climate | Sí | stages.test, calc.test | D·I·V | — |
| Días por país, visado e importación temporal | Ruta, Calendario | calc | Sí | calc.test | D·I·V | — |
| Clima normal y «Mejor época para salir» | Calendario | climate | Sí | calc.test | D·I·V | 106 puntos de clima; cuadrícula NASA POWER de unos 50 km |
| Temporadas (huracanes, invierno…) | Calendario | db.seasons | Sí | e2e (se pinta) | D·I·V | — |
| Escenarios: nuevo, duplicar, comparar, variables que más pesan | Escenarios | views/escenarios, calc | Sí | Sin prueba unitaria; e2e solo lo menciona | D·I·V-yo | «Nuevo» y «Borrar» sin prueba |
| Mapa detallado sin conexión (PMTiles en Hugging Face) y «Descargar las de mi ruta» | Mapa | basemap | Sí, una vez descargado | e2e (Hugging Face simulado) | D·I·V-sim | 28 países; ocupa mucho (EE. UU. 1,6 GB) |
| Mapa ligero sin conexión (Natural Earth) | Mapa | offline | Sí | offline.test, e2e | D·I·V | — |
| GPX/KML: exportar el escenario, importar, «→ Paradas» | Mapa | gpx, views/mapa | Sí | Sin prueba de exportar ni importar | D·I·V-yo | El GPX no lleva ★ Mis sitios ni las noches de las etapas |

### Sitios y terreno

| Función | Pantalla | Módulos | Sin conexión | Prueba | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Sitios útiles OSM a lo largo de la ruta (pernocta, agua, vaciado…, opcionales) | Mapa, En ruta, Etapas | sites, sitesui, online | Descarga con red, uso sin ella | sites.test (12), e2e | D·I·V-sim | Overpass real sin probar (red) |
| Campings públicos 🏛 y filtro «públicos o gratis» | Mapa | sites | Sí, tras descargar | sites.test | D·I·V | — |
| Importar CSV de iOverlander (solo en tu móvil) | Mapa | ioverlander | Sí | ioverlander.test, e2e | D·I·V | Sin probar con un CSV real |
| ★ Mis sitios con nota y avisos a 150 km | Mapa, En ruta | sitesui | Sí | favs.test, e2e | D·I·V | No se exportan a GPX ni se comparten |
| «No cabe» por medidas (y del convoy) | Mapa | sitesui, convoy | Sí | convoy.test | D·I·V | — |
| ¿Puedo dormir aquí? (OSM is_in, PAD-US) | En ruta, Mapa | land, landui | Requiere red | land.test, e2e simulado | D·I·V-sim | — |
| Talleres por marca, asistencia 24 h, OSM por marca | Mantenimiento | workshops, brands | Fichas sí; OSM requiere red | brands.test, e2e | D·I·V | Fichas de concesionario solo Iveco |

### Viaje (Hoy, En ruta, Diario, Fronteras, Papeles)

| Función | Pantalla | Módulos | Sin conexión | Prueba | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Apuntar gasto en dos toques, 📷 ticket, 📍 | Hoy | views/hoy, journal, photos | Sí | e2e (3 pruebas) | D·I·V | — |
| Repostaje (litros, cuentakilómetros, lleno) | Hoy, Gastos | consumo | Sí | journal.test, e2e | D·I·V | — |
| El día: cuentakilómetros, noche, 📍, nota, «Guardar y enviar parte» | Hoy | journal | Sí (envías tú) | parte.test, e2e | D·I·V | **La nota es de una sola línea; no hay fotos del día** |
| Calculadora de cambio | Hoy, Gastos | fxcalc, money | Sí, con el último cambio | money.test, e2e | D·I·V | — |
| Medias del viaje | Hoy | journal | Sí | journal.test | D·I·V | — |
| En ruta: dónde estás (por cuentakilómetros), autonomía, siguiente parada, frontera | En ruta | trip | Sí | calc.test, e2e | D·I·V | La posición no sale del GPS (correcto para una PWA) |
| Viento y tormentas, tiempo en las próximas paradas, polvo | En ruta | meteo, online | Previsión guardada | meteo.test, e2e simulado | D·I·V-sim | — |
| Avisos oficiales (NWS, Environment Canada) e incendios (NIFC, EFFIS) | En ruta | alerts | Requiere red | alerts.test, e2e simulado (3) | D·I·V-sim | — |
| Plan de regreso «Si no vuelvo» y «Estoy bien» | En ruta | retplan | Sí (envías tú) | retplan.test, e2e | D·I·V | — |
| Teléfonos de emergencia de los 28 países, con fuente | En ruta | retplan | Sí | retplan.test | D·I·V | **Sin contactos ICE personales, sin datos médicos y sin embajada o consulado** |
| Diarios, cifras, gráficos configurables, por país | Diario | journal | Sí | journal.test, e2e | D·I·V | — |
| Ruta recorrida con las ubicaciones guardadas | Diario, Mapa | track | Sí; trazar por carretera requiere red | track.test, e2e | D·I·V | Sin importar traza GPX grabada en otra app |
| Exportar Excel y GPX recorrido; enviar el diario a otro móvil | Diario | xlsx, journal | Sí | e2e | D·I·V | **No hay PDF, libro ni web; el diario enviado no lleva fotos** |
| Trámites de cada frontera, marcables | Fronteras | formalities | Sí | calc.test (pasos) | D·I·V-yo | Comprobé que la casilla marcada se queda guardada; «Reiniciar» sin prueba |
| Documentos con caducidad, margen y foto | Papeles | docs, photos | Sí (foto visible sin red, comprobado) | calc.test (caducidad), e2e (aviso en el Panel) | D·I·V-yo | **Una sola foto, sin PDF; `capture="environment"` abre la cámara en Android y no deja elegir de la galería** |
| Con perro, gato o hurón | Papeles | pets | Sí | pets.test, e2e | D·I·V | — |
| Walkies y emisoras | Papeles | radio | Sí | radio.test | D·I·V | Sin E2E propia |
| Equipaje con sugerencias por vehículo y ruta | Papeles | packing | Sí | packing.test, e2e | D·I·V | Sin equipo obligatorio por país (pendiente de Manu) |

### Dinero y vehículo

| Función | Pantalla | Módulos | Sin conexión | Prueba | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Presupuesto optimista, probable y desfavorable, garantías, fuentes | Presupuesto | calc | Sí | calc.test (57), fallos.test | D·I·V | Ferris para vehículo grande con huecos de precio |
| Viñetas por duración, tasa suiza de pesados, pase de parques | Presupuesto | rules, calc | Sí | rules.test, e2e | D·I·V | — |
| Gastos: real frente a previsto, previsión al ritmo real | Gastos | journal | Sí | e2e | D·I·V | — |
| Gastos repartidos | Gastos, Hoy | split | Sí | split.test, e2e | D·I·V | Solo a partes iguales; no se pueden marcar pagos ya saldados |
| Importar Excel o CSV y copiar CSV | Gastos | importer, xlsx | Sí | calc.test, e2e | D·I·V | — |
| Partidas propias | Ajustes, Gastos | cats, catsui | Sí | cats.test, e2e | D·I·V | — |
| Tu moneda y divisas | Todas | money, online | El último cambio guardado | money.test, e2e | D·I·V | La actualización requiere red |
| Varios vehículos y tipos (camión, camper, moto, bici…) | Vehículo | vehicles | Sí | vehicles.test (15), e2e | D·I·V | — |
| Normas por vehículo (permiso, ZBE, azufre, antigüedad) | Vehículo, Países | rules | Sí | rules.test | D·I·V | — |
| Factores de consumo y «aplicar el consumo real» | Vehículo, Combustible | consumo | Sí | journal.test (cálculo) | D·I | El botón «aplicar» (`consApply`) no tiene prueba |
| Repostajes simulados, ahorro, tramo sin gasolinera, Sáhara | Combustible | calc, geo | Sí | calc.test | D·I·V | Precio por país, no por estación |
| Agua y víveres | Combustible | supplies | Sí | calc.test | D·I·V | — |
| Convoy (varios vehículos, sin servidor) | Vehículo, Combustible | convoy | Sí | convoy.test, e2e | D·I·V | Es de planificación: no comparte posiciones |
| Mantenimiento por km y planes | Mantenimiento | maint | Sí | vehicles.test, calc.test | D·I·V | **«Hecho» sobrescribe el último km: sin historial ni registro de averías**; «Hecho» y «Añadir» sin prueba |

### Países, datos, cabecera y Ajustes

| Función | Pantalla | Módulos | Sin conexión | Prueba | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Fichas de 28 países con fuente, estado y «Dato dudoso» | Países | views/paises, model | Sí | e2e (4) | D·I·V | 434 datos: 216 confirmados, 213 estimados, 5 contradictorios |
| Corregir un dato, la seguridad, lugares, fronteras, ferris; añadir país o dato | Países | paises, newcountry | Sí | e2e «añadir un país» | D·I·V-yo | Corregir un dato lo comprobé yo; los demás editores sin prueba |
| Seguridad del MAEC | Países, Panel | safety | Sí | calc.test, e2e | D·I·V | — |
| Fuentes y datos: pendientes, desactualizados, histórico | Datos | views/datos | Sí | e2e | D·I·V | — |
| Actualizar al abrir (base de datos, divisas, km) | — | online.updateAll | Requiere red | e2e (parcial) | D·I | No verificable aquí |
| Foro Discourse y últimos temas | Foro | forum | Requiere red | forum.test, e2e simulado | D·I·V-sim | — |
| 💡 Sugerir o avisar | Todas | feedback | Borrador sin red | feedback.test, e2e | D·I·V | — |
| Ayuda «?», Ayuda completa con buscador e impresión, Guía, tutoriales | Cabecera | help, helpitems, tour | Sí | help.test, e2e (5) | D·I·V | — |
| Menú a medida y bloques ocultos | Ajustes | menu | Sí | menu.test, e2e | D·I·V | — |
| Bloques plegables, flechas ↑ ↓ | Todas | fold, scrollnav | Sí | fold, scrollnav, e2e | D·I·V | — |
| 5 idiomas (2.909 claves en cada uno, ninguna falta) y unidades imperiales | Ajustes | i18n, dbtext, units | Sí | i18n.test, units.test, e2e | D·I·V | El acceso directo «Apuntar hoy» del manifiesto solo está en español |
| Tema claro u oscuro y colores | Ajustes | theme | Sí | e2e | D·I·V | — |
| Estado de las conexiones | Ajustes | netlog | — | e2e | D·I·V | — |
| Perfiles | Ajustes | profiles | Sí | profiles.test, e2e | D·I·V | — |
| Sincronizar por archivo (fusión a tres bandas) | Ajustes | sync | Sí | sync.test, e2e | D·I·V | Sin fotos (comprobado) |
| Copia de seguridad con y sin fotos, restaurar, deshacer | Ajustes | views/ajustes | Sí | e2e; fotos: sonda | D·I·V | **No avisa si hace mucho que no haces copia** |
| Privacidad y GoatCounter | Ajustes | stats | — | stats.test, e2e | D·I·V | — |
| Datos en el móvil (protección, ocupación, errores) | Ajustes | errors, store | Sí | e2e | D·I·V | — |
| Instalar, actualizar preguntando, Novedades | Ajustes | install, changelog | Sí | version.test, e2e | D·I·V | — |
| Indicador «sin conexión» y recarga sin red | Cabecera | main, sw.js | Sí | e2e; sonda (recarga sin red) | D·I·V-yo | No dice qué falta descargar para la ruta |
| ☕ Apoyo, códigos y Pro (apagada) | Ajustes | apoyo, apoyoui | Sí | apoyo.test, e2e | D·I·V | Pro choca con «todo gratuito»: hoy apagada y lo ya gratis sigue gratis (decisión de Manu) |
| 🔑 Administrador | Ajustes | admin, adminui | GoatCounter y GitHub requieren red | admin.test, e2e | D·I·V-sim | — |

**Funciones documentadas que no encontré en el código: ninguna.** «ZTL», «GO-Box», «HGS», «LeShuttle» o «Banjercito» no están en `js/` porque vienen de los datos (`db.json`), y así está bien. Hay pequeños desfases en la documentación:
- `docs/MODULOS.md:87` dice «los 25 países»; hay 28 en `db.json` y en `EMERGENCY`.
- `manifest.webmanifest` tiene el acceso directo solo en español.

## Funciones sin ninguna prueba (ni unitaria ni de pantalla)

| Función o acción | Dónde | Riesgo | ¿La verifiqué yo? |
|---|---|---|---|
| Exportar el GPX del escenario (`gpxScenario`) | Mapa | Alto: es la integración con OsmAnd | Sí (12 puntos y la traza) |
| Importar GPX/KML y «→ Paradas» (`gpxImport`) | Mapa | Medio | Importar sí; «→ Paradas» no |
| Foto de documento: guardar y ver (`docPhoto`, `docSee`) | Papeles | Alto: documentos sin conexión | Sí, también sin red |
| Añadir documento (`docAdd`) | Papeles | Bajo | No |
| Mantenimiento: «Hecho» y «Añadir tarea» (`mDone`, `mAdd`) | Mantenimiento | Medio | No (sin cuentakilómetros, «Hecho» avisa) |
| Corregir un dato, seguridad, lugar, frontera, ferri; añadir dato (`ovSave`, `safetySave`, `placeSave`, `borderAdd`/`Save`, `ferryAdd`/`Save`, `dataAdd`) | Países | **Alto: es la regla «todo editable»** | Solo `ovSave` |
| Escenario nuevo y borrar (`scnNew`, `scnDel`) | Escenarios | Medio | Solo «nuevo» |
| Aplicar el consumo real (`consApply`) | Combustible | Medio | No |
| Reiniciar las casillas de fronteras (`checksReset`) | Fronteras | Bajo | No (la casilla marcada sí se guarda) |
| Trazar la ruta recorrida por carretera (`jTrace`) | Diario | Bajo (lógica en track.test) | No (red) |
| Borrar un diario (`jDel`) | Diario | Medio (borra datos) | No |
| Equipaje: «Añadir lo que falta» (`packMissing`) | Papeles | Bajo | No |
| «Actualizar ahora» (`updateNow`) | Datos | Medio | No (red) |
| Mapa esquemático (`mapsvg`) | Panel | Bajo | Se pinta (1 SVG) |
| Acceso directo «Apuntar hoy» del manifiesto | Icono (Android) | Bajo | No |
| Todo en WebKit (iPhone) | — | Alto | No (no hay navegador aquí) |

## El ciclo del viaje, fase a fase

| Fase | Nota (1-5) | Qué hay | Qué falta (comprobado en el código) |
|---|---|---|---|
| **Preparar** | 4 | Vehículo y normas, papeles con caducidad y foto, mascotas, walkies, equipaje, mantenimiento «antes de salir», talleres, presupuesto | La lista de comprobación antes de salir solo existe como texto (Guía, capítulo 8): no es interactiva. Documentos con una sola foto y sin PDF. Ni ficha ICE ni embajadas. Ningún aviso de copia de seguridad |
| **Planificar** | 5 | Ruta, relieve, gálibos, etapas, clima, mejor época, escenarios, fronteras, ferris, fuentes | Precio del combustible por estación (solo hay precio medio por país). Ferris de vehículo grande con huecos (ya se sabía) |
| **Durante** (también sin cobertura) | 4 | Hoy, En ruta, autonomía, agua, plan de regreso, emergencias, viento, avisos, sitios por delante, «¿Puedo dormir aquí?», indicador «sin conexión», recarga sin red comprobada | Ningún «¿Listo para desconectar?» (mapas, relieve, sitios, tiempo, restricciones, copia). La pantalla se apaga (no usa Wake Lock, que la mantiene encendida). Sin registro de averías. Nada para meter la traza grabada en OsmAnd u Organic Maps |
| **Regreso** (cerrar el viaje) | 3 | Excel y CSV, «aplicar el consumo real», histórico de tus correcciones | Ningún «cierre del viaje». Las correcciones de datos no se pueden mandar al autor de una vez. Sin historial de mantenimiento del viaje |
| **Recordar / diario** | **2 (la más débil)** | Diario de cuentas, días con nota corta, ruta recorrida, GPX | **No hay exportación con fotos (libro, PDF ni web)**. No hay fotos del día ni texto largo. No hay imagen del mapa del viaje. El diario que se envía no lleva fotos |

Respuestas concretas a lo que pedía el encargo:
- **¿Diario con fotos exportable (libro, PDF, web)?** No. Solo Excel y GPX (`js/views/diario.js:65-66`); las únicas fotos son las de tickets. La única impresión que hay es la de la Ayuda completa.
- **¿Documentos (pasaporte, Carta Verde, seguros) guardados sin conexión?** Sí, una foto por documento, visible sin red (comprobado). Faltan: PDF, varias páginas, elegir de la galería y el teléfono de asistencia del seguro.
- **¿Lista de comprobación antes de salir?** Solo en la Guía (texto) y como avisos sueltos (caducidades, mantenimiento vencido, equipaje). Nada interactivo.
- **¿Registro de averías?** No. Tampoco historial de mantenimiento (`mDone` sobrescribe `lastKm` y `lastDate`).
- **¿Contactos de emergencia por país?** Sí, los números oficiales de los 28 países, con fuente. No hay contactos personales, ni datos médicos, ni embajadas.
- **¿Modo «sin cobertura» claro?** Hay indicador en la cabecera y cada servicio avisa al fallar, pero falta comprobar *antes* que tienes lo necesario.

## Comparativa con otras apps

Datos de memoria del proyecto y de mi conocimiento general hasta 2026. Desde aquí solo pude consultar la página de park4night: lo que encontré allí son los planes Premium para anunciantes (de 100 a 3.000 €/año) y un aviso de una versión «park4night+» de pago, sin detalle de qué incluye para el viajero. Los precios y funciones de las demás apps hay que confirmarlos antes de publicarlos.

| App | Fuerte en | Xeito lo hace mejor | A Xeito le falta | No copiar (por qué) |
|---|---|---|---|---|
| iOverlander | Sitios de la comunidad en todo el mundo, gratis | Presupuesto, fronteras, combustible, fuentes; ya importa su CSV legalmente | Reseñas y fotos recientes de la comunidad | Su base de datos (sus condiciones prohíben redistribuirla); reseñas con servidor |
| park4night | Áreas de autocaravana de Europa, fotos, comentarios | Sin suscripción ni cuenta; normas por vehículo; «¿Puedo dormir aquí?» | Comentarios recientes, fotos de cada sitio | Su modelo de pago y su base protegida |
| OsmAnd | Navegación sin conexión, grabar la traza, mapas `.obf` | Planificación, coste y papeles | Grabar la traza en segundo plano | Navegación giro a giro y GPS continuo (una PWA no puede hacerlo bien): integrar por GPX |
| Organic Maps | Mapas sin conexión sencillos, gratis y libres | Todo lo de planificar | Abrir la ruta y los sitios en Organic Maps con un toque (KML/KMZ) | Navegación |
| Gaia GPS / onX Offroad | Capas topográficas, tierras públicas, pistas | Gratis; más allá de EE. UU. | Capas de pistas por dificultad | Capas de pago y con licencia cerrada (onX), cuenta obligatoria |
| Polarsteps | Recuerdo del viaje: mapa, fotos, **libro impreso** | Cuentas, planificación y privacidad (sin cuenta) | **Diario con fotos y exportación como libro o web** | Seguimiento GPS continuo; libro impreso de pago con servidor |
| Furkot | Etapas automáticas con pernocta | Ya tiene etapas con sitios OSM, clima y sol | — (casi igualado) | — |
| Roadtrippers | Puntos de interés en ruta (EE. UU.) | Sin cuenta ni Premium | Rutas temáticas y puntos turísticos | Datos comerciales |
| Wikiloc | Rutas de la comunidad (pistas, senderos) | Planificación y vehículo | Importar trazas descargadas de Wikiloc al plan (ya posible por GPX) | Su base de rutas (licencia de cada autor) |
| Locus Map | GPS profesional, muchas capas | Sencillez, coste y papeles | — | Su complejidad |
| Overland Bound One | Comunidad overland, rutas, offline | Gratis, fuentes, presupuesto | Contenido de la comunidad | Suscripción, servidor |
| Trip Wallet / Tricount | Gastos y reparto | Integrado con presupuesto, combustible y diario; sin cuenta | Repartos ponderados y marcar lo ya saldado | Sincronización en la nube con cuenta |
