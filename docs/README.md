# Documentación de Xeito Overland

Qué documentación hay, para quién es y dónde vive cada una.

## Para quien usa la app

Vive **dentro de la app**, en todos sus idiomas (español, inglés, francés, alemán e italiano; textos en `locales/`), porque es donde se consulta sin conexión:

| Qué | Dónde |
|---|---|
| «?» de cada bloque: qué es y cómo se usa | Junto al título de cada bloque |
| Ayuda de cada pantalla, Ayuda completa con buscador, glosario e impresión | Botón «?» de la cabecera |
| Primeros pasos y tutoriales guiados | En la Ayuda |
| Novedades de cada versión | Ajustes › Acerca de, y «Qué trae» en el aviso de versión nueva (de [`CHANGELOG.md`](../CHANGELOG.md)) |
| Política de privacidad | Página pública [`privacidad/`](../privacidad/index.html), en los cinco idiomas; enlazada en Ajustes › Privacidad y Acerca de |
| Aviso sobre los datos | Panel (una vez), Países › Fuentes y Ajustes › Acerca de |

Fuera de la app, el [README](../README.md) explica qué es, cómo instalarla en Android e iPhone, las fuentes de datos y
la licencia.

## Para quien cambia el código

Vive **en el repositorio**, junto al código, para que cada PR la cambie a la vez que el código y se revise con él:

| Documento | Contenido |
|---|---|
| [ARQUITECTURA.md](ARQUITECTURA.md) | Capas, arranque y pintado, eventos, modelo `DB`/`S`, dónde se guarda cada cosa, *service worker* y actualizaciones, servicios en línea, idiomas, ayuda, pruebas y workflows |
| [MODULOS.md](MODULOS.md) | Los módulos de `js/` agrupados por capa, con qué hace cada uno |
| [DATOS.md](DATOS.md) | `data/db.json` (secciones, formato de un dato, fuentes, estados), scripts de `tools/`, traducciones, mapas y relieve |
| [DISENO.md](DISENO.md) | Sistema de diseño: temas, colores, tipografía, estructura de pantalla, piezas y reglas del móvil |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Reglas y recetas: pantalla, bloque, módulo, ajuste, migración, texto, servicio, versión y lista antes del PR |
| [auditoria/](auditoria/README.md) | Auditoría integral del 18-12-2026: hallazgos P0-P3 con evidencia, matriz de funciones, backlog y hoja de ruta, riesgos y pruebas en el móvil |
| [CHANGELOG.md](../CHANGELOG.md) | Cambios de cada versión |
| [LICENSE.md](../LICENSE.md) | Licencia del código y de cada fuente de datos |
| Comentario al principio de cada módulo de `js/` | Para qué sirve y por qué está hecho así |
| `/** … */` encima de cada función exportada | Qué hace, qué recibe y qué devuelve |
| `tests/` | Las pruebas también son especificación: dicen qué debe pasar en cada caso |

## Cómo se mantiene al día

- `npm test` (`tests/docs.test.js`) falla si un módulo de `js/` no está en [MODULOS.md](MODULOS.md), si un workflow
  de `.github/workflows/` o una sección de `data/db.json` no aparecen en la documentación, o si un enlace entre
  documentos apunta a un archivo que no existe. También falla si una función exportada de `js/` no lleva encima su
  comentario `/** … */`.
- `tests/help.test.js` obliga a que cada «?» tenga su texto y cada texto su «?»; `tests/i18n.test.js`, a que estén en
  todos los idiomas.
- `tests/version.test.js` obliga a que cada versión tenga su apartado en `CHANGELOG.md`.

GitHub enseña estos archivos ya formateados (con los diagramas) en
[github.com/laranxo/viajar/tree/main/docs](https://github.com/laranxo/viajar/tree/main/docs). No van en la caché de
la app: no ocupan sitio en el móvil.
