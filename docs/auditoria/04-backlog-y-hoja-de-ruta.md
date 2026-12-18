# 04 · Backlog y hoja de ruta

Auditoría integral de Xeito Overland, 18-12-2026. Volver al [resumen](01-resumen-ejecutivo.md).

Todo lo de aquí es **propuesta**: no se implementa nada hasta que Manu lo autorice. Las estimaciones van en **número de
PR** (cada entrega de código, con sus pruebas, su ayuda y su apartado del CHANGELOG) y en **lo que tendría que probar
Manu** en su móvil; no en horas. Los ids remiten a [02 · Hallazgos](02-hallazgos.md) (A, B, C) y a las propuestas
nuevas de este documento (D).

Todo respeta las reglas del proyecto: legal y gratis, sin cuenta ni servidor obligatorio, cada cifra con su fuente,
todo editable, funciona sin conexión. Lo que necesitaría servidor o pago va aparte, como «solo si es gratis y
opcional».

## Resumen de la hoja de ruta

| Fase | Objetivo | Qué entra | PR | Hito al terminar |
|---|---|---|---|---|
| **0** | Que no se pierdan datos | A-01, A-19, A-22, A-02, A-03, A-04, A-12, B-13, B-31, A-05, A-06 | 6-8 | **H1 · Datos a salvo** |
| **1** | Que ninguna cifra ponga en peligro | B-06, B-01, B-02, B-04, B-05, B-03, B-09, B-07, B-23, B-08 | 7-9 | **H2 · Cifras fiables** |
| **2** | Primer uso y uso en ruta en el móvil | C-01, C-04, C-19, C-02, C-03, C-09, C-10, C-05, C-06, C-07, C-11, C-14, C-18, C-13 | 8-9 | **H3 · Lista para anunciar** |
| **3** | Copias completas y salir sin cobertura | A-08…A-11, A-21, A-13 + D-01, D-10, B-15, B-16, A-16, A-18 | 8-9 | **H4 · Lista para expedición** |
| **4** | Recordar el viaje y cuidar el vehículo | D-06, D-08, D-09, D-05, D-03, D-04, D-07, D-15 | 13 | **H5 · Cuaderno del viaje** |
| **5** | Rendimiento y mantenimiento del código | A-07, A-15, A-14, A-17, B-14, A-23, pruebas que faltan | 10-12 | Base para crecer |
| **6** | Datos y comunidad sin servidor | B-19, B-30, B-10, B-11, B-12, B-17, B-18, B-20, B-21, D-11…D-14, D-16 | 14-16 | — |
| P3 | Detalles menores, en lotes | El resto de P3 de [02](02-hallazgos.md) y D-17…D-22 | 6-8 | — |

**Total:** unos 70-80 PR si se hiciera todo. Las fases 0 y 1 (13-17 PR) son las que de verdad importan.

## Fase 0 · Que no se pierdan datos (bloqueante)

Va primero porque los fallos de esta fase pierden datos sin aviso, y cualquier función nueva los hereda. Los PR 0.1 a
0.3 tocan `js/store.js`: van **de uno en uno**, no en paralelo.

| PR | Qué | Hallazgos | Depende de | Qué prueba Manu |
|---|---|---|---|---|
| 0.1 | Capa de almacenamiento robusta: un error de lectura no es «no hay datos», nunca guardar tras un fallo de lectura, copia `state:previo`, reabrir la conexión perdida, juntar lo guardado en `localStorage` | A-01, A-19, A-22 | — | iPhone: abrir tras horas en segundo plano y apuntar un gasto |
| 0.2 | Cambiar de perfil en una sola transacción | A-02 | 0.1 | Cambiar de perfil varias veces y comprobar los dos |
| 0.3 | Varias ventanas: número de revisión y aviso entre ventanas | A-03 | 0.1 | Android: app instalada y pestaña de Chrome a la vez |
| 0.4 | Arrancar sin esperar a la red, tiempo máximo en cada llamada, vigilante de arranque («Recargar» / «Descargar mis datos»), validar `db.json`, copia del estado antes de migrar | A-04, A-12, B-13, B-31 | — | Abrir con una raya de cobertura o el wifi de un camping |
| 0.5 | Escapar los 4 textos sin escapar, validar ids al importar, prueba que vigile `bindTooltip`/`innerHTML`, CSP | A-05 | — | Ninguna (lo cubren las pruebas) |
| 0.6 | Recordatorio de copia y «Compartir copia» | A-06 = D-02 | — | Ver el aviso, hacer copia y que se quite |

## Fase 1 · Que ninguna cifra ponga en peligro

Son cifras en las que el viajero confía para decidir (combustible, altura, peso, visados). Casi todos son PR pequeños,
con prueba unitaria del caso que falla.

| PR | Qué | Hallazgos | Depende de | Qué prueba Manu |
|---|---|---|---|---|
| 1.1 | Lugar inexistente: no romper el cálculo | B-06 | — | Ninguna |
| 1.2 | Autonomía con el consumo de los próximos tramos | B-01 | — | En pista o arena: autonomía frente a litros reales |
| 1.3 | Peso con la MMA, gálibo «justo», tramos sin comprobar | B-02, B-04, B-05 | — | Ruta con un puente de 7,5 t y un gálibo de 3,5 m; tramo de pista en Mauritania |
| 1.4 | Aviso «ruta de coche» para camión sin ORS y texto de Vehículo | B-03 | — | Sin clave de ORS, calcular una ruta por el centro de Oporto o Lisboa |
| 1.5 | Salir con el depósito a medias desde un lugar sin gasolinera | B-09 | — | Ninguna |
| 1.6 | Visados: 90 en 180 días por país y Schengen | B-07, B-23 | Lista Schengen con fuente en `db.json` | Un viaje con dos estancias en Turquía |
| 1.7 | Hora del sol con la zona horaria del país o del punto | B-08 | Zonas en `db.json` con fuente | Ver la hora del sol en la ruta de EE. UU. |

## Fase 2 · Primer uso y uso en ruta en el móvil

Lo que ve cualquier persona nueva. Conviene terminarla antes de anunciar la app en foros.

| PR | Qué | Hallazgos | Qué prueba Manu |
|---|---|---|---|
| 2.1 | Cabecera que se adapta: «Instalar» fuera de la fila, escenario legible, zoom 200 % | C-01, C-04, C-19 | Android e iPhone **sin instalar**: ver ⚙ y «?» |
| 2.2 | Coma decimal y teclado numérico en todos los campos de números | C-02, C-03 | Apuntar 12,5 € y 55,3 l en Android e iPhone |
| 2.3 | Contraste del tema claro y bordes de campos | C-09 | Al sol, tema claro |
| 2.4 | Toques grandes (y quizá «modo guantes» en Ajustes) | C-10 | Con guantes: «⚑ Avisar», «+» del mapa, ⚙ y «?» |
| 2.5 | Textos que salen en español en otros idiomas | C-05, C-06 | App en inglés: «Mi viaje» |
| 2.6 | Tablas de Presupuesto y Combustible en fichas de 4 columnas; Escenarios con 1.ª columna fija | C-07 (y C-08 si sigue tras el PR 133) | Presupuesto en un móvil pequeño |
| 2.7 | Sin saltos al cargar; primer uso en una tarjeta; flotantes que no tapen | C-11, C-14, C-18 | Primer arranque en un móvil limpio |
| 2.8 | Móvil en horizontal (soporte del salpicadero) | C-13 | En ruta y Hoy en horizontal |

## Fase 3 · Copias completas y salir sin cobertura

| PR | Qué | Hallazgos | Depende de | Qué prueba Manu |
|---|---|---|---|---|
| 3.1-3.2 | Copia v2: archivo por partes o ZIP con fotos en binario, metadatos y recuentos, confirmación al restaurar, todos los perfiles, sin identidad de sincronización; CSV con comillas | A-08, A-09, A-10, A-11, A-21 | 0.1 | Copia con 100-300 fotos en iPhone y restaurarla en otro móvil |
| 3.3 | «✓ Lista sin conexión (vX)» | A-13 | — | Ver el aviso tras instalar |
| 3.4-3.5 | **«¿Listo para desconectar?»**: comprueba mapas, relieve, sitios, tiempo, restricciones, divisas, copia, plan de regreso y documentos; «Descargar lo que falta» | D-01 | 3.3, 0.6 | Pulsarlo, modo avión, recorrer la app |
| 3.6 | Mapas: países de paso, no borrar sin preguntar, «Actualizar (N MB)» | B-15, B-16 | — | «Descargar los de tu ruta» en los Balcanes: ¿sale Francia? |
| 3.7 | Reanudar la descarga de mapas | A-16 | — | Bloquear el móvil a mitad de una descarga grande |
| 3.8 | Privacidad: interruptor «Actualizar al abrir», ahorro de datos, traza real solo con permiso | A-18 | 0.4 | Ninguna |
| 3.9 | Recordatorios en el calendario del móvil (.ics): caducidades, visados, plan de regreso, mantenimiento | D-10 | — | Importar el .ics en Android e iPhone y que suene |

## Fase 4 · Recordar el viaje y cuidar el vehículo

La fase «recordar» es la más débil de la app (nota 2 de 5 en [03](03-matriz-funcionalidades.md)).

| PR | Qué | Propuesta | Depende de |
|---|---|---|---|
| 4.1-4.2 | Diario de verdad: texto largo y 1-6 fotos por día, con aviso de espacio | D-06 | 3.1 (copia con fotos por partes) |
| 4.3-4.4 | Libro del viaje en un solo archivo HTML, imprimible a PDF | D-08 | 4.1 |
| 4.5 | Importar la traza grabada en OsmAnd u Organic Maps al Diario | D-09 | — |
| 4.6-4.7 | Historial de mantenimiento y registro de averías | D-05 | — |
| 4.8-4.9 | Documentos completos: varias fotos, PDF, galería, teléfono del seguro | D-03 | 3.1 |
| 4.10-4.11 | Ficha de emergencia (ICE) y embajadas o consulados con fuente | D-04 | Datos del MAEC por `tools/` |
| 4.12 | GPX completo (noches, ★ Mis sitios, gálibos, fronteras) y KML para Organic Maps | D-07 | — |
| 4.13 | Modo salpicadero en En ruta (pantalla encendida, letra grande) | D-15 | 2.8 |

## Fase 5 · Rendimiento y mantenimiento del código

No cambian lo que ve el usuario, pero permiten crecer sin que la app se vuelva lenta ni difícil de cambiar. La
arquitectura actual **se conserva**: no hace falta reescribir nada ni añadir dependencias.

| PR | Qué | Hallazgos |
|---|---|---|
| 5.1 | Actualizaciones que solo descargan lo que cambia | A-07 |
| 5.2-5.3 | Carga diferida de pantallas y de las librerías del mapa | A-15 |
| 5.4-5.5 | Repintado más ligero con muchos datos (Diario paginado, memoria del cálculo) | A-14 |
| 5.6-5.7 | Separar `S.live` (sitios, rutas, traza) del estado del usuario | A-17 |
| 5.8 | «Optimizar orden» sin congelar | B-14 |
| 5.9-5.10 | Partir `online.js` por servicio y límite de longitud de línea | A-23 |
| 5.11-5.12 | Pruebas de las funciones que no tienen ninguna (GPX del escenario, foto de documento, editores de Países, borrar escenario o diario, Mantenimiento) | [03](03-matriz-funcionalidades.md) |

## Fase 6 · Datos y comunidad sin servidor

| PR | Qué | Origen |
|---|---|---|
| 6.1-6.2 | Precio de hotel en los 24 países que faltan; visados para PT, FR, IT, DE, GB y US | B-19 |
| 6.3 | Fecha del dato aparte de la fecha de consulta; «Dato dudoso» si un precio tiene más de 2 años | B-30 |
| 6.4 | Más etiquetas de restricciones (`maxweight:hgv`, `maxaxleload`, pies) y comprobar la ruta de ORS | B-10 |
| 6.5 | Importar CSV con miles y fechas bien | B-11 |
| 6.6 | Tipos de cambio validados y con caducidad | B-12 |
| 6.7 | Consumo y factor de pista: descartar erratas, unidades imperiales, margen en pista | B-17, B-18, B-20 |
| 6.8 | Condiciones de uso de OSRM demo, ORS y Esri revisadas y citadas | B-21 |
| 6.9-6.16 | Propuestas D-11 a D-14 y D-16 (precio por gasolinera, repartos ponderados, avisar a OSM, enviar correcciones, equipo obligatorio) | Tabla de propuestas |

## Propuestas nuevas (D)

Antes de proponer cada una se comprobó que **no existe ya**. Diario, Hoy, En ruta, plan de regreso, equipaje,
★ Mis sitios, gastos repartidos, mantenimiento, talleres, convoy, perfiles, sincronizar e iOverlander ya están
hechos (ver [03](03-matriz-funcionalidades.md)).

Perfiles: **4x4** = overland 4x4 o camión · **AC** = autocaravana o camper · **M** = moto · **B** = bici · **C** = coche.

Perfiles: 4x4 = overland 4x4 o camión; AC = autocaravana o camper; M = moto; B = bici; C = coche. «Esfuerzo» en número de PR (*pull request*, cada entrega de código).

| Id | Prioridad | Propuesta | Problema que resuelve | Perfil | Datos libres (licencia) | Encaje con las reglas | Esfuerzo | Qué tendría que probar Manu |
|---|---|---|---|---|---|---|---|---|
| D-01 | P1 | **«¿Listo para desconectar?»**: lista que se comprueba sola (mapa detallado, relieve y mapa ligero de los países de la ruta; sitios descargados y su fecha; restricciones comprobadas; tiempo guardado y su hora; divisas de menos de 7 días; copia de hace menos de X días; plan de regreso; documentos con foto) con «Descargar lo que falta» | Salir a un tramo sin cobertura y descubrir que falta algo | Todos | Ninguno nuevo | Gratis, sin conexión, sin servidor | 2 | Activar el modo avión tras pulsarlo: que todo se vea |
| D-02 | P1 | **Recordatorio de copia** (fecha de la última; aviso en el Panel a los 14 días y antes de salir) y «Compartir copia» con la hoja del móvil (Drive, WhatsApp, Archivos) | Perder el viaje si se borra el navegador (iOS borra los datos de Safari sin instalar tras 7 días) | Todos | — | Sin servidor (tus propias apps) | 1 | Que el aviso salga y se quite al copiar; compartir en Android e iPhone |
| D-03 | P1 | **Documentos completos**: varias fotos (anverso y reverso), PDF guardado tal cual, elegir de la galería además de la cámara, teléfono de asistencia del seguro con botón para llamar, vista «control» a pantalla completa | Llevar los papeles de verdad sin conexión | Todos | — | Sin conexión; cuidar el espacio | 2 | Subir un PDF y verlo sin red; elegir de la galería en Android |
| D-04 | P1 | **Ficha de emergencia (ICE)**: tus contactos, grupo sanguíneo, alergias y medicación, seguro médico; **embajada o consulado de tu país en cada país de la ruta** (dirección, teléfono, fuente); imagen para ponerla de fondo en la pantalla de bloqueo | Que te puedan ayudar si no puedes hablar, sin cobertura | Todos | Embajadas: MAEC (fuente oficial con URL y fecha, como el resto de `db.json`) | Datos solo en el móvil; cada dato con fuente | 2 (datos + pantalla) | Generar la imagen y ponerla de fondo; números de 3 países contra su fuente |
| D-05 | P1 | **Historial de mantenimiento y registro de averías**: cada «Hecho» queda apuntado (fecha, km, taller, coste enlazado al gasto, foto); avería con síntoma, lugar, arreglo y recambio; exportar a Excel | Hoy «Hecho» borra lo anterior; para vender el vehículo o en la próxima avería no queda rastro | 4x4, AC, M | — | Sin conexión | 2 | Marcar «Hecho» dos veces y ver las dos entradas; exportar |
| D-06 | P1 | **Diario de verdad**: texto largo por día y de 1 a 6 fotos por día (reducidas como las de tickets), con aviso del espacio ocupado | La fase «recordar» es la más débil | Todos | — | Sin conexión | 2 | 30 días con fotos: espacio, velocidad, copia con fotos |
| D-07 | P1 | **GPX más completo y «Abrir en OsmAnd u Organic Maps»**: noches de las etapas, ★ Mis sitios con nota, gálibos y fronteras como puntos; KML para Organic Maps | Hoy el GPX no lleva ★ Mis sitios (comprobado) | Todos | — | Integra con navegadores sin copiar su navegación | 1 | Importar en OsmAnd y Organic Maps y ver los puntos |
| D-08 | P2 | **Libro del viaje**: un solo archivo HTML (fotos dentro, mapa SVG del recorrido, días, cifras y km por país) que se abre sin conexión en cualquier navegador e imprime o guarda en PDF con el diálogo del sistema, como ya hace la Ayuda completa | Exportar el diario con fotos; compartirlo con la familia | Todos | Fronteras de Natural Earth (dominio público) para el mapa | Sin dependencias ni servidor | 2 | Abrirlo en otro móvil y en el ordenador; «Guardar como PDF» |
| D-09 | P2 | **Importar traza grabada** (GPX de OsmAnd, Organic Maps, Wikiloc…) al Diario como ruta recorrida: km por día y por país | Una PWA no graba en segundo plano; así se aprovecha lo que graba otra app | Todos | — | Sin servidor | 1 | Importar un GPX de 3 días y ver los km por día |
| D-10 | P2 | **Recordatorios en el calendario del móvil (.ics)**: caducidades, último día de visado e importación por país, hora límite del plan de regreso con alarma, mantenimiento previsto | Una PWA no puede avisar con la app cerrada; el calendario del móvil sí, sin conexión | Todos | — | Sin servidor ni notificaciones push | 1 | Importar el .ics en Android e iPhone y que suene la alarma |
| D-11 | P2 | **Precio del combustible por estación** en ES, FR, IT, PT y AT con datos abiertos oficiales (MITECO; prix-carburants, Licence Ouverte; MIMIT, IODL 2.0; DGEG; E-Control): en Mapa y en la simulación de repostajes | Hoy solo hay precio medio por país | Todos menos B | Los citados (comprobar cada licencia y el CORS; si no lo hay, workflow de GitHub que publica un JSON en Hugging Face, como ya se hace con los mapas) | Gratis y con fuente; requiere red y se guarda | 3 | Comparar 5 gasolineras con su web oficial |
| D-12 | P2 | **Repartos mejores**: pesos por persona o familia, marcar transferencias como saldadas, resumen para compartir | Hoy solo a partes iguales | Grupos y convoy | — | Sin servidor | 1 | Viaje de 2 familias con pesos 2 y 3 |
| D-13 | P2 | **Avisar a OpenStreetMap** desde la ficha de un sitio («cerrado», «prohibido pernoctar», «sin agua») con una nota de OSM; en cola si no hay red | Datos viejos de los sitios; mejora la fuente libre en vez de crear reseñas propias | Todos | OSM (ODbL); nota anónima: comprobar la norma actual de la API de notas | «Solo si es gratis y opcional»: lo es; sin servidor propio | 1 | Crear una nota de prueba y verla en openstreetmap.org |
| D-14 | P2 | **Enviar mis correcciones al autor** de una vez (todas las de `S.overrides` con su nota, por correo o foro) | Las correcciones de los usuarios no llegan a `db.json` | Todos | — | Sin servidor (correo o foro) | 1 | Corregir 3 datos y que el mensaje los lleve todos |
| D-15 | P2 | **Modo salpicadero en En ruta**: pantalla siempre encendida (Wake Lock: Android e iOS desde 16.4), letras grandes, solo siguiente parada, autonomía, viento y próximo aviso | Usarla montada en el salpicadero | 4x4, AC, M | — | Sin conexión | 1 | Que la pantalla no se apague durante 30 minutos; consumo de batería |
| D-16 | P2 | **Equipo obligatorio por país** en Equipaje (chaleco, triángulos, extintor, botiquín, bombillas, alcoholímetro…) | Multas en carretera; ya estaba en los pendientes de Manu | 4x4, AC, M, C | Fuentes oficiales de cada país y Your Europe de la Comisión Europea | Cada dato con su fuente | 2 | 5 países contra su fuente |
| D-17 | P3 | **Revisión diaria del vehículo** (neumáticos, fluidos, amarres, gas, depósitos de agua): lista que se reinicia cada día y queda en el día | Averías que se ven venir | 4x4, AC, M | Plantilla editable (supuesto del usuario) | Sin conexión | 1 | Marcar 3 días y verlo en el Diario |
| D-18 | P3 | **Presión de neumáticos por terreno** (asfalto, pista, arena) como supuesto del usuario, con aviso al salir de la pista según el tipo de tramo | Desinflar en arena y olvidarse de volver a inflar | 4x4, AC | Supuesto del usuario, marcado como tal (no hay fuente libre fiable) | Editable | 1 | Ruta con arena: que avise al volver al asfalto |
| D-19 | P3 | **Esperas en la frontera EE. UU.–Canadá–México** (CBP Border Wait Times) | Elegir el paso más rápido | Todos (Norteamérica) | CBP (gobierno de EE. UU., dominio público) | Requiere red; se guarda | 1 | Ver la espera de 3 pasos contra la web del CBP |
| D-20 | P3 | **Guía corta de cada país** de Wikivoyage (entender, respetar, seguridad) guardada sin conexión | Contexto cultural sin otra app | Todos | Wikivoyage (CC BY-SA, citando la fuente) | Se genera con `tools/`; sin conexión | 2 | Leerla sin red en 3 países |
| D-21 | P3 | **Compartir ★ Mis sitios por archivo** (GPX o JSON con notas) e importar los de otros | Intercambio entre amigos o en el foro sin servidor ni reseñas públicas | Todos | Datos del propio usuario | Sin servidor | 1 | Exportar en un móvil e importar en otro |
| D-22 | P3 | **«Cierre del viaje»**: resumen final (gasto real frente al previsto, km, l/100 km, días por país), proponer aplicar el consumo real, mandar las correcciones (D-14) y hacer una copia final | La fase de regreso no tiene pantalla | Todos | — | Sin conexión | 1 | Cerrar un viaje de prueba |
### Grandes apuestas (ambiciosas pero realistas)

1. **Cuaderno y libro del viaje (D-06 + D-08 + D-09)**: diario con texto y fotos, traza importada de OsmAnd u Organic Maps y libro en un solo archivo HTML o PDF. Convierte la fase más débil en un punto fuerte frente a Polarsteps, sin servidor ni cuenta. Unos 5 PR. Riesgo: el espacio de las fotos en iPhone. Hay que medirlo con `navigator.storage.estimate()` y pedir la protección de los datos, que ya se hace.
2. **Paquete «Listo para desconectar» (D-01 + D-02 + D-10)**: un botón antes de un tramo sin cobertura que descarga lo que falta, lo comprueba, hace la copia y deja en el calendario la alarma del plan de regreso. Unos 4 PR. Es lo que más ayuda con la promesa «funciona sin conexión».
3. **Convoy por mensajes, sin servidor**: el «parte» de Hoy lleva además un enlace a la app con los datos dentro (posición, km, dónde dormís, combustible). Quien lo recibe por WhatsApp o SMS lo abre y la app pinta en el mapa dónde está cada vehículo del convoy y su último parte. No es posición en directo (eso necesitaría servidor): es el último parte de cada uno, legal y gratis. Unos 3 PR. Hay que probar el límite de longitud de los enlaces en SMS.
### Solo si es gratis y opcional, o no

- **Posición en directo del convoy:** necesita servidor. La alternativa sin servidor es la gran apuesta 3 (último
  parte de cada vehículo por WhatsApp o SMS); para el directo, la Guía ya recomienda la ubicación en tiempo real de
  WhatsApp o Google.
- **IA en la nube:** solo si es gratis, opcional y sin cuenta del usuario; hoy no hay una alternativa sin servidor que
  valga la pena.
- **Reseñas compartidas propias:** necesitan servidor y moderación. Alternativa: avisar a OpenStreetMap (D-13) y
  compartir ★ Mis sitios por archivo (D-21).
- **Grabar la traza en segundo plano o navegar giro a giro dentro de la PWA:** una PWA no lo hace de forma fiable
  (iOS la detiene con la pantalla apagada). Se integra con OsmAnd y Organic Maps (D-07, D-09).
- **Copiar bases de iOverlander, park4night, Furgoperfectos u onX:** sus condiciones lo prohíben.

## Dependencias

```mermaid
flowchart LR
  A01["0.1 Almacenamiento<br>A-01"] --> A02["0.2 Perfiles<br>A-02"]
  A01 --> A03["0.3 Varias ventanas<br>A-03"]
  A01 --> COPIA["3.1 Copia v2<br>A-08…A-11"]
  BK["0.6 Recordatorio de copia"] --> LISTO["3.4 ¿Listo para desconectar?<br>D-01"]
  OFF["3.3 Lista sin conexión<br>A-13"] --> LISTO
  ARR["0.4 Arranque sin esperar red<br>A-04"] --> PRIV["3.8 Privacidad<br>A-18"]
  ARR --> LAZY["5.2 Carga diferida<br>A-15"]
  COPIA --> DIARIO["4.1 Diario con fotos<br>D-06"]
  COPIA --> DOCS["4.8 Documentos<br>D-03"]
  DIARIO --> LIBRO["4.3 Libro del viaje<br>D-08"]
  HOR["2.8 Horizontal<br>C-13"] --> SALP["4.13 Modo salpicadero<br>D-15"]
```

Lo demás es independiente y puede ir en hilos en paralelo, siempre que no toquen el mismo archivo a la vez (cada PR
sube versión: la siguiente libre de `main` al fusionar).

## Hitos

| Hito | Cuándo | Qué significa |
|---|---|---|
| **H1 · Datos a salvo** | Fin de la fase 0 | Ningún fallo conocido pierde datos; la app recuerda hacer copia |
| **H2 · Cifras fiables** | Fin de la fase 1 | Autonomía, peso, altura, visados y sol sin errores conocidos |
| **H3 · Lista para anunciar** | Fin de la fase 2 | El primer uso en Android e iPhone es limpio; buen momento para anunciarla en foros |
| **H4 · Lista para expedición** | Fin de la fase 3 | Se puede salir semanas sin cobertura sabiendo que todo está descargado y copiado |
| **H5 · Cuaderno del viaje** | Fin de la fase 4 | El viaje se recuerda y se comparte, no solo se cuenta |

## Escenarios

| Escenario | Fases | PR | Para qué |
|---|---|---|---|
| **Mínimo** | 0 y 1, más 2.1 y 2.2 | 15-19 | Quitar todo lo que puede perder datos o dar una cifra peligrosa |
| **Recomendado** | 0 a 3 | 29-35 | App fiable para una expedición larga sin cobertura y lista para crecer en usuarios |
| **Ambicioso** | 0 a 6 y las 3 grandes apuestas | 70-80 | Herramienta completa de preparar a recordar, sin servidor ni cuenta |

Recomendación: **escenario recomendado**, en el orden de las fases, y aparcar funciones nuevas que no estén aquí hasta
llegar a H2.

## Decisiones que necesita Manu

1. Autorizar la fase 0 y la fase 1 (o el escenario que prefiera).
2. Privacidad (A-18): ¿quitar el espejo de Overpass de VK? ¿«Actualizar al abrir» encendido o apagado de serie?
3. Camión sin clave de ORS (B-03): ¿solo avisar, o pedir la clave gratuita al elegir un camión?
4. Esri World Imagery (B-21): mantenerlo tras revisar sus condiciones, o quitarlo.
5. Diario largo con fotos y libro del viaje (D-06, D-08): ¿entran en el producto? Ocupan espacio en el móvil.
6. «Modo guantes» (C-10): ¿ajuste aparte, o toques grandes para todos?
