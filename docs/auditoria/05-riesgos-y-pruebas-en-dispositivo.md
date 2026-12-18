# 05 · Riesgos y pruebas en dispositivo

Auditoría integral de Xeito Overland, 18-12-2026. Volver al [resumen](01-resumen-ejecutivo.md).

## Lo que esta auditoría no pudo comprobar

La auditoría se hizo en un contenedor, sin móviles reales y con la red casi cerrada. Por eso:

| No comprobado | Por qué | Qué se hizo en su lugar |
|---|---|---|
| **WebKit (Safari, el único motor del iPhone)** | El navegador WebKit de Playwright no está en el contenedor y no se pudo descargar | Las pruebas de pantalla de WebKit sí corren en GitHub Actions en cada PR. Lo de «iPhone 15» es Chromium imitando su pantalla |
| Almacenamiento y borrado de datos en iOS, memoria con muchas fotos, conexión a IndexedDB al volver de segundo plano | Solo se ve en un iPhone | Revisado en el código; marcado PENDIENTE DE DISPOSITIVO |
| GPS en segundo plano, batería, cámara, vibración, teclado real, muesca | Solo se ve en un móvil | Idem |
| Instalación real (icono, pantalla de inicio, acceso directo «Apuntar hoy») | Solo se ve en un móvil | Manifiesto revisado a mano |
| Servicios en línea reales (OSRM, ORS, Nominatim, Overpass, divisas, Open-Meteo, NWS, EFFIS, Hugging Face, foro, GoatCounter) | Red cerrada | Respuestas simuladas (las mismas que usan las pruebas e2e) y casos malos simulados (vacías, incompletas, 429) |
| Condiciones de uso vigentes de OSRM demo, ORS, Esri y Overpass | Red cerrada | Citadas de memoria: hay que leerlas en la web (B-21) |
| La web publicada (laranxo.github.io) | Red cerrada | Servidor local con la misma carpeta; sin compresión, así que los tiempos de primera visita son peores que los reales |
| Rendimiento en un móvil real | Sin móvil | Chromium con la CPU 4× y 6× más lenta. **Son simulaciones, no medidas en un móvil** |
| Comparativa con otras apps | Solo se pudo abrir park4night | Memoria del proyecto y conocimiento general: hay que verificar precios y funciones antes de publicar nada |
| Firefox | No instalado | Se sabe que necesita la versión 138 o posterior (*import attributes*) |

## Pruebas para el móvil de Manu (lista corta)

Doce pruebas, ordenadas por importancia. Cada una dice qué hallazgo confirma. Basta con apuntar «sí / no» y, si algo
falla, una captura.

| # | Móvil | Prueba | Qué confirma |
|---|---|---|---|
| 1 | Android e iPhone | Abrir la web **sin instalar**: ¿se ven ⚙ y «?» con el botón «Instalar app» en la cabecera? ¿Se lee el nombre del escenario? | C-01, C-04 |
| 2 | Android e iPhone | En Hoy, apuntar **12,5 €** en Peajes y un repostaje de **55,3 l**. ¿Se apunta 12,50 o 125,00? ¿55,3 o 553? | C-02 |
| 3 | iPhone (instalada) | Dejar la app horas en segundo plano, volver y apuntar un gasto. ¿Sale «No se ha guardado»? | A-19, A-01 |
| 4 | Android (instalada) | Con la app instalada **y** una pestaña de Chrome abierta en la web, apuntar un gasto en cada una y volver a abrir. ¿Están los dos? | A-03 |
| 5 | Los dos | Abrir la app con **una raya de cobertura** o el wifi de un camping. ¿Cuánto tarda en salir de «Cargando…»? | A-04 |
| 6 | iPhone (instalada) | Ajustes › Copia › «Descargar copia» **con fotos** (100 o más). ¿Termina? ¿Dónde queda el archivo? Restaurarla en otro móvil: ¿vuelven las fotos? | A-08, A-10 |
| 7 | Los dos | Modo avión desde el arranque en frío (tras **reiniciar el teléfono**). ¿Abre todo? ¿Se ve el mapa de una zona descargada? | Sin conexión |
| 8 | iPhone | Dejar la app instalada **10 días sin abrir**. ¿Siguen los datos? (Safari borra los datos de las webs sin usar en 7 días; las instaladas deberían quedar exentas) | Evicción en iOS |
| 9 | Los dos | Ajustes › Datos en el móvil: ¿«almacenamiento protegido» sí o no? ¿Qué espacio dice? | `persist()` |
| 10 | Camión | Sin clave de ORS, «Calcular km reales» en una ruta por el centro de Oporto o Lisboa: ¿pasa por túneles o puentes bajos? Repetir con la clave | B-03 |
| 11 | Los dos | En un tramo de pista o arena, comparar la autonomía de En ruta con los litros reales al llegar | B-01 |
| 12 | Los dos | Al sol con el tema claro y con guantes: ¿se ven los campos y la etiqueta «estimado»? ¿Se aciertan «⚑ Avisar», «+» del mapa, ⚙ y «?»? | C-09, C-10 |

## Más pruebas, por móvil (cuando haya tiempo)

**iPhone (Safari, app añadida a la pantalla de inicio)**
- Fotos desde la cámara (HEIC) en Gastos y Papeles: ¿se reducen y se ven luego?
- Tocar un campo de Vehículo (consumo, peso): ¿sale el teclado numérico? (C-03)
- Muesca, isla dinámica y barra de inicio: ¿tapan cabecera o menú, en vertical y en horizontal? ¿El teclado tapa «Apuntar repostaje»?
- Descarga de un mapa grande con el móvil bloqueado a mitad o al pasar de wifi a datos (A-16).
- GPS en En ruta con la pantalla apagada: ¿qué queda registrado?

**Android (Chrome, app instalada)**
- Instalar desde el botón y mirar el icono con distintas formas del lanzador (A-20). Probar el acceso directo «Apuntar hoy».
- Aceptar una actualización con datos móviles y ver cuánto consumió en Ajustes de Android (A-07).
- Llenar el almacenamiento del móvil y apuntar un gasto: ¿aviso claro?
- «Descargar copia» y «Enviar» de sincronizar: ¿dónde queda el archivo? ¿Lo abre la otra persona desde WhatsApp?
- Foto de documento: ¿abre la cámara directamente sin dejar elegir de la galería? (D-03)
- Una hora en En ruta con la pantalla encendida: consumo de batería.

**Con red real**
- Ajustes › «Probar conexiones ahora»: ¿responden todos los servicios?
- Descargar sitios de OSM en una ruta larga y un CSV real de iOverlander (pendientes desde los PR 22, 23 y 91).
- «Optimizar orden» con 60 y con 100 paradas: ¿cuántos segundos se congela? (B-14)
- «Descargar los de tu ruta» en los Balcanes: ¿sale Francia? (B-15)
- Exportar el GPX del escenario e importarlo en OsmAnd: ¿puntos, pista y «seguir la pista»?
- Importar un CSV de un banco español con importes de 1.000 € o más (B-11).

## Registro de riesgos

Riesgos del producto y del proyecto que no son un fallo concreto, con probabilidad e impacto estimados (no medidos).

| Riesgo | Prob. | Impacto | Por qué | Qué lo reduce |
|---|---|---|---|---|
| **Perder los datos del viaje en ruta** (robo, rotura, borrado de Safari, fallo de IndexedDB) | Media | Muy alto | Sin servidor, todo vive en un móvil; hoy nada recuerda hacer copia (A-06) y hay fallos que sobrescriben (A-01, A-02, A-03) | Fase 0 y copia v2 (fase 3) |
| **Diferencias de iOS** (borrado a 7 días sin instalar, memoria, conexión a IndexedDB, descargas con `<a download>`) | Media | Alto | WebKit no se ha podido probar en esta auditoría; solo corre en el CI | Pruebas 3, 6 y 8 de la lista corta; CI de WebKit siempre en verde antes de fusionar |
| **Cifras peligrosas** (autonomía, peso, altura) | Media | Muy alto | Hallazgos P0 B-01, B-02, B-03 | Fase 1; aviso de datos sin responsabilidad (ya existe, PR 88) |
| **Dependencia de servicios gratuitos de terceros** (OSRM demo, ORS, Overpass, Open-Meteo, Hugging Face, divisas) | Media | Medio | Pueden cambiar condiciones, limitar o cerrar; el servidor de demostración de OSRM no está pensado para apps | Revisar condiciones (B-21), tiempos máximos (B-13), alternativas ya presentes (FOSSGIS, 3 servidores de Overpass), todo se guarda para usar sin red |
| **Condiciones de uso** (Esri World Imagery, espejo de Overpass de VK) | Baja | Alto | Uso posiblemente fuera de lo permitido; privacidad | B-21, A-18 |
| **Datos que envejecen** (precios, seguros, visados, fichas del MAEC) | Alta | Medio | 58 cifras citan fuentes de 2023 o antes; fichas de seguridad de TN, RS y XK de 2024 | Fecha del dato (B-30); revisión mensual ya automática el día 1 |
| **Ritmo de versiones** (unas 40 en 30 días) | Alta | Medio | Cada versión descarga 4,7 MB (A-07); más riesgo de regresiones en iOS | Actualizaciones por diferencias (5.1); agrupar cambios pequeños |
| **XSS por archivos compartidos** (copias, sincronización, GPX) | Baja | Alto | Dos caminos confirmados y sin CSP (A-05) | PR 0.5 |
| **Crecimiento del código** (12.400 líneas, `online.js` de 37 KB, estado en una sola clave) | Media | Medio | Repintados lentos con muchos datos (A-14) y estado que crece (A-17) | Fase 5. La arquitectura sirve: no hace falta reescribir |
| **Un solo mantenedor** | Alta | Alto | Todo el conocimiento en Manu y en la documentación | `docs/`, pruebas que obligan a documentar, este backlog |
| **Regla «todo gratis» frente a la versión Pro** | Baja | Medio | Pro existe pero está apagada; lo ya gratis sigue gratis (decisión de Manu) | Mantener la regla escrita en `docs/` y en la ayuda |
| **Responsabilidad por los datos** | Baja | Alto | La app da cifras de seguridad, visados y restricciones | Aviso de datos sin responsabilidad (PR 88), fuentes y «Dato dudoso» en cada cifra |
