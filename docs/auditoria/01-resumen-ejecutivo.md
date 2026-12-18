# 01 · Resumen ejecutivo

Auditoría integral de Xeito Overland · 18-12-2026 · versión auditada v2.201.0 (commit `a33296d`). Durante la
auditoría se fusionaron los PR 132 y 133 (v2.203.0); ninguno toca los archivos de los fallos graves.

Documentos de la auditoría:

| Documento | Qué tiene |
|---|---|
| **01 · Resumen ejecutivo** (este) | Veredicto, lo más grave, notas por área y qué hacer |
| [02 · Hallazgos](02-hallazgos.md) | 77 hallazgos P0-P3 con su evidencia (`archivo:línea` y script) y su arreglo |
| [03 · Matriz de funcionalidades](03-matriz-funcionalidades.md) | Inventario real de funciones, pruebas que las cubren, fases del viaje y comparativa con 12 apps |
| [04 · Backlog y hoja de ruta](04-backlog-y-hoja-de-ruta.md) | Fases, PR, dependencias, hitos, escenarios y 22 propuestas nuevas |
| [05 · Riesgos y pruebas en dispositivo](05-riesgos-y-pruebas-en-dispositivo.md) | Lo que no se pudo comprobar, 12 pruebas para el móvil de Manu y registro de riesgos |

## Cómo se hizo

Cuatro auditorías en paralelo, sin tocar el código de la app: **(A)** arquitectura, PWA (aplicación web progresiva),
seguridad y uso sin conexión; **(B)** cálculos, mapas y modelo de datos; **(C)** experiencia de uso en móvil, tablet y
ordenador, accesibilidad e idiomas; **(D)** inventario de funciones, propuestas y comparativa.

- Se ejecutaron las pruebas del repositorio: **382 unitarias y 87 de pantalla en Chromium, todas en verde**.
- Se escribieron unos 70 scripts propios para reproducir cada fallo (con Node y Playwright en Chromium). Están en la
  carpeta del proyecto `auditoria/scripts/`, con los informes completos de cada parte y 15 capturas.
- Se midieron 21 pantallas en 19 combinaciones de tamaño (de 320 px a 1440 px), tema e idioma: unas 400 páginas.
- **Límites:** sin móviles reales, sin WebKit (el motor de Safari) en el contenedor y sin red hacia los servicios
  externos. Todo lo que depende de eso va marcado «pendiente de dispositivo» y está en la
  [lista de pruebas para Manu](05-riesgos-y-pruebas-en-dispositivo.md#pruebas-para-el-móvil-de-manu-lista-corta).

## Veredicto

Xeito Overland es una app **sólida y muy completa** para planificar y viajar. La arquitectura (módulos sin
compilación, lógica separada de la pantalla, datos con fuente) **se puede conservar y hacer crecer**: no hace falta
reescribir nada ni añadir dependencias. Funciona de verdad sin conexión (las 21 pantallas abren con la red cortada) y
las reglas de diseño se cumplen en el móvil.

Pero tiene **cuatro fallos graves (P0)** que hay que arreglar antes de añadir nada más: uno puede **borrar los datos
del usuario** y tres pueden dar **cifras peligrosas** para un camión de 3,5 m y 10 t en una pista sin gasolineras.

## Lo más grave

| | Qué pasa | Dónde |
|---|---|---|
| **P0** | Si el móvil falla **una sola vez** al leer los datos al abrir la app, esta arranca vacía y **sobrescribe** todo. Reproducido: se perdieron 50 gastos. | A-01, `js/store.js:27` |
| **P0** | En ruta, la **autonomía** usa el consumo medio de todo el viaje: en arena promete 422 km cuando son 284 (+49 %). | B-01, `js/trip.js:13` |
| **P0** | «Comprobar la ruta» compara los puentes con el **peso en orden de marcha (9 t) y no con la MMA (10 t)**: un puente de 9,5 t no avisa. | B-02, `js/limits.js:66` |
| **P0** | Vehículo dice «Ruta calculada como camión», pero **sin clave de OpenRouteService la ruta es de coche** (OSRM) y no tiene en cuenta altura ni peso. Nada lo avisa. | B-03, `js/online.js:76-93` |
| P1 | Otras tres formas de perder datos: cambio de perfil interrumpido, dos ventanas abiertas a la vez y una app que no recuerda nunca hacer copia. | A-02, A-03, A-06 |
| P1 | Con cobertura mala la app se queda en «Cargando…» (20 s en la prueba) porque espera a la red antes de pintar. | A-04 |
| P1 | Una copia, un archivo de sincronización o un GPX preparados con mala intención pueden ejecutar código dentro de la app. | A-05 |
| P1 | Cálculos: gálibo igual a la altura sin aviso, pistas «sin nada prohibido» cuando no se pudieron comprobar, un lugar borrado rompe el Panel, visados sin la regla de 90 en 180, hora del sol en UTC en 6 países, salir con medio depósito sin aviso. | B-04…B-09 |
| P1 | Lo primero que ve una persona nueva: el botón «Instalar app» empuja el «?» fuera de la pantalla. Y en el navegador de prueba, **«12,5 €» se guarda como 125 €**. | C-01, C-02 |

## Nota por área

Nota de 1 a 5, con lo comprobado en esta auditoría.

| Área | Nota | En una línea |
|---|---|---|
| Arquitectura y código | 4 | Capas claras, sin ciclos, todo documentado y comentado; el punto débil es la capa de almacenamiento |
| Funcionamiento sin conexión | 4 | Funciona de verdad; falta decir qué está listo y qué falta antes de desconectar |
| Persistencia y copias | **2** | Fallos que sobrescriben, copias sin verificar y sin recordatorio |
| Seguridad y privacidad | 3 | Escapado correcto casi siempre; 2 caminos de XSS y sin CSP; envía la ruta a terceros al abrir (explicado en Ajustes) |
| Cálculos | 3 | Distancias, fechas y monedas bien; 3 cifras peligrosas en combustible y restricciones |
| Datos (`db.json`) | 4 | 434 cifras con fuente y fecha; «Dato dudoso» bien aplicado; huecos en hotel y visados de otros pasaportes |
| Experiencia en el móvil | 4 | Rápida y ordenada; cabecera sin instalar, coma decimal, contraste del tema claro y toques pequeños |
| Accesibilidad | 3 | Tema oscuro perfecto; contraste del claro, toques de menos de 24 px, teclado y lector de pantalla mejorables |
| Pantallas grandes | — | Resuelto durante la auditoría por el PR 133; revisar en la próxima pasada |
| Funciones | 4 | Planificar (5) y durante el viaje (4) muy fuertes; **recordar el viaje (2)** la fase más débil |
| Pruebas | 4 | 469 pruebas en verde y CI con Chromium y WebKit; faltan pruebas de GPX del escenario, foto de documento y editores de Países |

## Qué hacer ahora

Recomendación: el **escenario recomendado** de la [hoja de ruta](04-backlog-y-hoja-de-ruta.md), unas 29-35 PR, en
este orden:

1. **Fase 0 · Que no se pierdan datos** (6-8 PR): almacenamiento robusto, perfiles en una transacción, varias
   ventanas, arranque sin esperar a la red, XSS y CSP, recordatorio de copia.
2. **Fase 1 · Que ninguna cifra ponga en peligro** (7-9 PR): autonomía, peso y altura, ruta de coche para camión,
   depósito al salir, visados y hora del sol.
3. **Fase 2 · Primer uso y uso en ruta** (8 PR): cabecera, coma decimal, contraste, toques, idiomas, tablas.
4. **Fase 3 · Copias completas y salir sin cobertura** (8-9 PR): copia v2 y «¿Listo para desconectar?».

Después, las grandes apuestas: **cuaderno y libro del viaje**, **paquete «Listo para desconectar»** y **convoy por
mensajes sin servidor**. Todas gratis, legales y sin cuenta.

Mientras tanto, conviene **no añadir funciones nuevas que no estén en el backlog hasta llegar al hito H2** (fases 0 y
1), y que Manu haga las [12 pruebas en su móvil](05-riesgos-y-pruebas-en-dispositivo.md#pruebas-para-el-móvil-de-manu-lista-corta),
sobre todo la 1 (cabecera sin instalar), la 2 (coma decimal) y la 3 (iPhone tras horas en segundo plano).
