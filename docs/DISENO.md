# Sistema de diseño

Cómo se ve la app y las reglas que mantienen su aspecto igual en todas las pantallas. Todo está en `app.css` (sin
preprocesador) y en las piezas de `js/components.js`.

## Principios

1. **El móvil primero, la pantalla al máximo.** Nada de huecos: márgenes, títulos y tarjetas compactos en pantallas de
   hasta 600 px, campos que llenan la fila y botones que se reparten el ancho y bajan de línea antes que salirse.
2. **Toques cómodos.** Botones de 44 px de alto (`.sm`, 34 px, solo en listas densas); el «?» y el plegado amplían
   su zona de toque a 40 px aunque se dibujen pequeños.
3. **Ayuda solo en «?».** Las pantallas no llevan párrafos de instrucciones: cada bloque tiene un «?» que abre su
   explicación, y las notas largas se pliegan en una línea con «más» (`foldNotes`).
4. **Menos que desplazar.** Al entrar en una pantalla, todo bloque con su «?» en el título sale plegado (`js/fold.js`);
   los de avisos salen abiertos (`OPEN`) y nunca se pliegan fuentes ni lo que se apunta a diario.
5. **Accesible.** Contraste suficiente en los dos modos, foco visible (`outline` de 3 px del acento), animaciones
   apagadas con `prefers-reduced-motion` y zona segura del iPhone respetada (`env(safe-area-inset-*)`).

## Temas y colores

| Modo | Nombre | Acento de serie |
|---|---|---|
| Claro | «Expedición moderna» | `#0e7c86` (verde azulado) |
| Oscuro | «Salpicadero nocturno» | `#ffb020` (ámbar) |

`js/theme.js` pone en `<html>`: `data-tema` (lo elegido; sin atributo = como el sistema), `data-modo` (`claro` u
`oscuro`, el que se ve) y `data-colores` (gama: sin atributo = «Mar»; `desierto`, `bosque`, `atlas`). Los colores se
declaran una vez con `light-dark()` y variables:

| Variable | Uso |
|---|---|
| `--bg`, `--card`, `--line` | Fondo de página, de tarjeta y bordes |
| `--ink`, `--mut` | Texto y texto secundario |
| `--acc`, `--on-acc` | Acento (botón principal, enlaces, foco) y texto sobre él |
| `--acc-l`, `--acc-d`, `--acc-deep`, `--acc-hi`, `--acc-soft`, `--acc-pale` | Acento de cada gama en claro y oscuro y sus variantes |
| `--acc2` | Segundo color (datos del usuario, avisos informativos) |
| `--ok`, `--warn`, `--bad` | Bien, aviso y error |
| `--sea`, `--land`, `--vis` | Mapa esquemático (mar, tierra, países visitados) |
| `--hdr-*` | Cabecera |

**Regla:** nunca un color suelto en un estilo nuevo; usa las variables para que funcione en los dos modos y en
todas las gamas.

## Tipografía

Fuente del sistema (`system-ui`), 16 px y línea 1,5. Texto secundario `.small` (13 px) con `.muted`. Cifras grandes
en `.kpi b` (24 px; 17 px en el móvil en oscuro). Números alineados a la derecha y sin partir con `.n`.

## Estructura de la pantalla

```
┌ header#top ─────────────────────────────────────┐  se pega arriba y se esconde al bajar (autoHideHeader)
│ .bar: marca · escenario ··· 💬 Foro · ⚙ Ajustes · ? │  la ayuda siempre la última, a la derecha
│ nav#tabs: pantallas de la sección (una línea)    │
└──────────────────────────────────────────────────┘
  main#main: la pantalla (view())
  ↑ ↓ y «Plegar todo» abajo a la derecha (scrollnav, fold)
┌ nav#secs ────────────────────────────────────────┐  fijo abajo (a la izquierda en tablet y ordenador)
│ Ruta · Viaje · Dinero · Vehículo · Países         │
└──────────────────────────────────────────────────┘
  #toast (mensajes breves: dos líneas como mucho, el resto con «Ver todo») · #ask (mapas que faltan) · #upd (aviso de versión nueva)
```

## Piezas

| Pieza | Clase o función | Cuándo |
|---|---|---|
| Tarjeta | `.card` | Agrupar un bloque con su título. `.card.welcome` para avisos de primera vez. |
| Cifras clave | `kpi(valor, etiqueta)` dentro de `.kpis` | Resumen arriba de una pantalla (rejilla que se adapta). |
| Bloque sin datos | `missing(id del «?», texto)` | En vez de quitar un bloque porque falta algo (ruta, apuntes, motor…): su título y una línea que dice qué hace falta. No se pliega. |
| Grupo de bloques | `group(id, respuesta, bloques)` | Una pantalla con más de 4 o 5 bloques: los de consulta van dentro de uno («Más detalle»). Dentro bajan a h3 y siguen plegados. |
| Respuesta en el título | `titled(id, respuesta)` o `ans(respuesta)` tras el «?» | El dato principal del bloque, a la derecha del título mientras está plegado. Corto y con su unidad («5 opciones», no «5»); vacío si no hay dato. |
| Botón principal | `button.pri` | Una acción principal por bloque. |
| Botón pequeño | `button.sm` | Acciones dentro de tablas y listas. |
| Menú «⋯ Más» | `moreMenu(botones, {text})`, `dangerItem(acción, texto)` | Lo que no hace falta a la vista, con frases completas; borrar o deshacer trabajo, el último y en rojo. Se cierra al elegir o tocar fuera (`closeMenus`). |
| Ventana de crear y corregir | `openForm({title, help, body, save})` (`js/formui.js`) | La misma para crear y para editar una cosa: `field` dentro, «Guardar» y «Cancelar» al pie. Hasta «Guardar» no se crea ni cambia nada; si falta algo, `save` avisa y devuelve `false`. Excepciones: los dos toques de «Apuntar gasto» y añadir una línea a una lista (partidas, equipaje). |
| Elegir país | `countryOptions(elegido, otros)` | La misma lista en todas partes: los de tu ruta primero, en su orden, y el resto por zonas. |
| Elegir cuál usas | `mineBtn(clase)` y `mineCard(clase, …)` (`js/mineui.js`) | «🗂 Mis rutas», «Mis vehículos» y «Mis diarios»: una lista con su resumen; tocar uno lo pone en uso. |
| Foto de una ficha | `photoMenu({…})` o `photoBtns({…})` | «📷 Foto»: hacerla o elegirla de la galería y, si ya hay, verla, cambiarla o borrarla. |
| Dónde estoy | `locate()` (`js/util.js`) y el botón «📍 Donde estoy» (`stops.hereBtn`) | El mismo aviso mientras busca y el mismo mensaje si no hay GPS. |
| Fila de botones | `.btns` | Botones que se reparten el ancho; el último se agrupa con el «?». |
| Fila de campos | `.row` (`.row.tight`) | Campos y botones en línea que bajan si no caben. |
| Barra de acciones | `actionBar(info, botones)` | Texto breve a la izquierda y botones a la derecha. |
| Campo | `field(clave, etiqueta, valor, tipo)`, `segField` | Campos con su etiqueta; los numéricos con su regla de `valid.js`. Un nombre o una dirección, tipo `long` (a todo el ancho); una nota, `area` (varias líneas). |
| Elegir una de varias | `.seg`; con 4 opciones o más, `.seg.many` | Botones con una sola opción marcada. `.many` los pone en dos columnas en el móvil para que ningún texto se salga ni se pise. |
| Botones al pie de una hoja | `.row.acts` | Tres o más: en el móvil, el principal a lo ancho y los demás repartidos. |
| Número en un campo | `inputNum(valor)` | Con el decimal del idioma y sin miles, como lo lee `toNum`; `field` ya lo hace. |
| Valor de un dato | `datumValue(dato)` | Con el decimal del idioma, su moneda y su unidad. |
| Importe en una tabla | `amount(paid(apunte))` en una celda `n amt` | La cifra y su equivalencia, sin partirse, en su propia línea en el móvil. |
| Aviso | `.warn`, `.warn.bad`, `.warn.info`; `warnings(R)` | Avisos del cálculo; borde a la izquierda con el color. |
| Estado de un dato | `badge(estado)` → `.st.st-<estado>` | Confirmado, estimado, pendiente, contradictorio, usuario. |
| Dato dudoso | `doubtNote(x)` | Motivo de duda junto al dato, con «💡 Avisar». |
| Fuentes | `sourcesTable(R)`, `aboutData(x)`, `.src` | De dónde sale cada cifra; las líneas `.src` nunca se pliegan. |
| Barras | `bars(filas)`, `costBars(coste)` | Comparar cantidades (desglose del presupuesto). |
| Gráfico | `chart(filas, tiempo, unidad)` | Gráficos del diario (el de fechas, en `.chartbox`, con ⛶). |
| Dos columnas | `cols2(top, side, rest, tipo)` | Pantallas con un mapa o resumen que conviene ver mientras se baja (Panel, Mapa, Presupuesto). En el móvil, uno tras otro. |
| Pantalla completa | `js/maxi.js` (`.maxable`, `.maxb`, `.max-on`) | Sale solo: ⛶ en tablas `.scroll` de 5 filas o más, el mapa del Panel y `.chartbox`. |
| Tabla | `table.stack` dentro de `.scroll` | En el móvil se apila en **fichas de 4 columnas** (etiqueta, valor, etiqueta, valor); la primera celda hace de título y `.wide` ocupa la fila. `main.js` pone a cada celda su `data-l`. |
| Ayuda | `hq('pantalla.clave')` | El «?» de un bloque: junto al título o, con `hq(id, true)`, en la esquina de `.card` o `.kpis`. Nunca dos juntos. |
| Sugerir | `feedbackBtn()` (`data-fb`) | «💡 Sugerir o avisar» en ayudas, avisos y Ajustes. |

## Botones

Reglas pedidas por Manu el 2026-12-21 (como OsmAnd, demasiados botones confunden):

1. Cada bloque, como mucho un botón principal (`.pri`) y dos más a la vista; el resto en «⋯ Más» (`moreMenu`). En una fila
   (`.row`), el último botón y su «⋯» van juntos con `withMenu(botón, menú)`, para que el «⋯» no baje solo de línea.
2. Verbo y cosa: «Guardar copia del roadbook», no «Archivo». La explicación larga, en el «?».
3. Solo icono, solo cinco: ✕ borrar, ✎ editar, ⋯ más, «?» ayuda y ⛶ ampliar, siempre con `aria-label` o `title`.
   Excepciones: mover (↑ ↓), pasar (◀ ▶), los de dentro de un campo (🧮 ⇄) y el parcial y el crono de Navegar (− + ⏸),
   que se tocan conduciendo.
4. Un icono por verbo: ＋ añadir · ✎ editar · ✕ borrar · 💾 guardar en archivo · 📂 abrir archivo · 📤 compartir o enviar · 🖨️ imprimir · 📍 donde estoy · ↻ actualizar o descargar datos.
   Los iconos de una cosa (📍 ubicación, 📷 foto, ⛽ repostaje, 📋 portapapeles, ☆ ★ favorito) pueden ir con cualquier verbo.
   `tests/botones.test.js` comprueba las reglas 3 y 4 en los botones del código y en lo que la ayuda cita entre «».
5. En las listas se toca la fila para abrirla; Editar y Borrar van dentro (`rowBtns`).
   Un gasto se pinta siempre con `expRow` (`js/expenseui.js`).
6. Lo que borra o deshace trabajo va el último del menú y en rojo (`dangerItem`), y borrar sigue preguntando.

## Reglas del móvil

- Pestañas de la sección siempre en **una línea**, repartiendo el ancho.
- Cabecera en una línea; la conexión pasa a ser un punto verde o rojo.
- Tablas `.stack` en fichas de 4 columnas por debajo de 600 px.
- El «?» nunca se queda solo en una línea (`glueHelp` lo pega a la última palabra o al último botón).
- Las pruebas de pantalla (`tests/e2e.mjs`) usan un móvil de 412 × 915 px y comprueban la cabecera a 320 px y el «?» a 412, 360 y 320 px en es, en, fr y de.

## Tablet y ordenador

Todo con `min-width` y `min-height`, al final de `app.css`: el móvil (también en horizontal, poco alto) no cambia.

- **Desde 760 × 600 px**: `#secs` pasa a una columna de 88 px a la izquierda (el cuerpo se aparta con
  `padding-left`), las pestañas dejan de repartirse el ancho, el mapa del planificador ocupa el alto de la ventana y,
  con ratón, hay efecto al pasar por encima.
- **Desde 1100 × 600 px**: las pantallas hechas con `cols2()` van a dos columnas. `.c-side` (el mapa o el resumen) se
  queda a la vista al bajar; `top` y `rest` van en la otra. Tipo `map`: el mapa a la izquierda y más ancho. Tipo
  `side-rest`: sin columna fija, `rest` a la derecha (Presupuesto). Ningún trozo es una tarjeta: sus títulos se
  pliegan uno a uno (`foldParts`).
- Lo principal de cada pantalla se puede ampliar a pantalla completa con ⛶ (`js/maxi.js`); el mapa del planificador
  tiene el suyo.
- La e2e lo comprueba a 820 × 1180 y 1366 × 768, y que a 850 × 400 y 400 × 850 sigue como en el móvil.

## Iconos e imágenes

Iconos de la app en `icon.svg`, `icon-192.png`, `icon-512.png` y `apple-touch-icon.png`. En la interfaz se usan
emojis (🗺️ 🧭 💶 🚚 🌍 en el menú) para no cargar una fuente de iconos.
