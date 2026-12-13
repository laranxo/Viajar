// Ayuda de cada elemento: el «?» que sale junto a cada bloque de cada pantalla (qué es y cómo se usa).
// Los textos se han sacado del código de cada pantalla; si cambias lo que hace un bloque, cambia aquí su texto.
// Juntos forman la «Ayuda completa» (js/views/ayuda.js). npm test comprueba que cada «?» tiene texto y cada texto, su «?».
import {html} from './html.js';

/** Por pantalla, en el orden en que salen: [clave, título, qué es, cómo se usa]. La clave completa es «pantalla.clave». */
export const ITEMS = {
  app: [
    ['secciones', 'Menú de abajo (secciones)', 'Las 5 secciones de la app, siempre abajo: Ruta (Panel, Mapa, Ruta, Calendario, Escenarios), Viaje (Hoy, En ruta, Diario, Fronteras, Papeles), Dinero (Presupuesto, Gastos), Vehículo (Vehículo, Combustible, Mantenimiento) y Países (Países, Fuentes).', 'Toca una sección para ir a ella: se abre en la última pantalla que usaste de esa sección.'],
    ['pestanas', 'Pestañas de arriba', 'Las pantallas de la sección en la que estás, en una línea. Al bajar por la pantalla se esconde la cabecera; al subir vuelve solo esta línea, pegada arriba.', 'Toca una pestaña para cambiar de pantalla. Para ver la cabecera entera, sube del todo.'],
    ['escenario', 'Selector de escenario', 'El escenario activo: la versión del viaje (ruta, días y ajustes) que usan todos los cálculos.', 'Elige otro para que toda la app pase a calcular con él. Se crean y comparan en Ruta › Escenarios.'],
    ['instalar', 'Botón «Instalar app»', 'Sale cuando el navegador permite instalar la app, o en iPhone sin instalar.', 'En Android abre el diálogo de instalación; en iPhone lleva a los pasos de Ajustes › Instalar en el móvil.'],
    ['cabecera', '💬 Foro, ⚙️ Ajustes y ? Ayuda', 'Botones de la derecha de la cabecera. 💬 abre el foro de la comunidad (solo si la base de datos trae su dirección), ⚙️ los Ajustes y ?, el último, la ayuda de la pantalla en la que estás.', 'Desde ? llegas también a la Guía con los tutoriales y a esta Ayuda completa. Al abrir Foro, Ajustes, Guía o Ayuda, la línea de pestañas muestra esas pantallas.'],
    ['hq', 'Botones «?» de cada bloque', 'Cada bloque de cada pantalla lleva su «?» con qué es y cómo se usa. Todos juntos forman esta Ayuda completa.', 'Toca el «?» para leer la explicación; «Ver en la ayuda completa» te trae aquí, al mismo punto.'],
    ['aviso', 'Aviso «Hay una versión nueva»', 'La app no se actualiza sola: cuando descarga una versión nueva, pregunta.', '«Actualizar» la instala (tus datos se conservan); «Más tarde» la deja para cuando quieras, en Ajustes › Acerca de. Los datos (base de datos y mapas) sí se actualizan solos.'],
    ['estados', 'Estados de los datos y «Dato dudoso»', 'Cada dato lleva estado: confirmado, estimado, contradictorio (fuentes que no cuadran), pendiente (sin fuente) o usuario (tuyo). Si las fuentes se contradicen o la fiabilidad es baja, sale el aviso «Dato dudoso».', 'Ante un «Dato dudoso», compruébalo antes de fiarte; puedes corregirlo con tu dato en Países.']
  ],
  panel: [
    ['cifras', 'Resumen en cifras', 'El vehículo activo (consumo y litros de depósito) y las cifras del escenario: presupuesto probable, km y países, días y coste por día, por persona, por km, la horquilla optimista – desfavorable y, si pusiste el dinero disponible en Presupuesto, el saldo.', 'Toca el nombre del vehículo para ir a Vehículo. Las cifras cambian con el escenario elegido arriba.'],
    ['mapa', 'Mapa esquemático', 'Dibujo de la ruta del escenario sobre las fronteras, sin conexión. Línea continua: km reales por carretera; discontinua: tramo estimado o ferri.', 'Solo para ver; el mapa con capas y el planificador están en Mapa.'],
    ['dinero', 'Dónde se va el dinero', 'Barras con el coste probable de cada categoría (combustible, peajes, ferris, visados, aduanas, seguros, vida, mantenimiento, generales, imprevistos), de mayor a menor.', 'Mira qué pesa más; el detalle y las tres hipótesis están en Presupuesto.'],
    ['avisos', 'Avisos y datos pendientes', 'Lo que puede romper el viaje: estancias por encima del visado o de la importación del vehículo, tramos sin combustible, fronteras cerradas, clima extremo, mantenimiento que vence, papeles que caducan, cambios de seguridad del MAEC (Ministerio de Asuntos Exteriores), normas según el vehículo (permiso de conducir, zonas de bajas emisiones, viñetas, gasóleo con azufre, alquiler), datos dudosos y datos que faltan.', 'Los rojos son graves y los naranjas, a revisar. Los azules dicen qué cifras son estimadas o se calculan con tus valores por defecto.']
  ],
  mapa: [
    ['buscar', 'Buscador de lugares', 'Busca ciudades, puertos, fronteras o campings. Con conexión usa Nominatim (el buscador de OpenStreetMap); sin conexión, o si no encuentra nada, busca en los lugares guardados de la app.', 'Escribe y pulsa Buscar. En cada resultado, «Ver» centra el mapa y «Añadir a la ruta» lo mete como parada de la ruta planificada.'],
    ['mapa', 'Mapa y capas', 'Mapa interactivo. El icono de capas (arriba a la derecha) elige el fondo (callejero, relieve, satélite, mapa propio o solo fronteras) y enciende o apaga ruta, ruta planificada, lugares, ferris, fronteras, precio del combustible, repostajes, capas importadas, gasolineras conocidas, zonas guardadas, ruta recorrida y sitios útiles.', 'Toca el mapa para ver las coordenadas y añadir ese punto a la ruta planificada o abrirlo en OsmAnd. La app recuerda el fondo y las capas que elijas. Sin conexión, el callejero, el relieve y el satélite no cargan.'],
    ['leyenda', 'Leyenda de colores', 'Colores de la ruta del escenario, la ruta planificada, los ferris, las fronteras abiertas y cerradas, los repostajes y la ruta recorrida.', 'Úsala para leer el mapa.'],
    ['sitios', 'Sitios útiles en la ruta', 'Campings y áreas, agua, vaciado, duchas, lavandería, gas, cajeros y, si los eliges, hoteles, talleres y GLP (gas licuado para el motor) de OpenStreetMap a lo largo de la ruta, por tramos. «No cabe» sale si OpenStreetMap indica altura o largo máximos menores que tu vehículo, autocaravanas o pesados no admitidos. Cada sitio dice cuándo se revisó o editó por última vez; con más de 3 años, aviso de dato viejo.', 'Elige qué buscar tocando los botones y a cuántos km de la ruta (2, 5, 10 o 20). Se descargan solos al abrir con conexión (o con el botón) y quedan guardados. 📍 abre el sitio en tu app de mapas y ✕ (o «Marcar cerrado» en el mapa) lo oculta solo en tu móvil; «Volver a mostrar» los recupera. Son datos de cualquiera: compruébalos.'],
    ['paradas', 'Paradas de la ruta planificada', 'La lista de paradas que vas añadiendo desde el buscador o el mapa, con km y horas de cada tramo cuando la calculas.', '↑ sube una parada y ✕ la quita. Al cambiar el orden hay que volver a calcular.'],
    ['motor', 'Motor de rutas y botones', 'OSRM (perfil coche, sin clave) u OpenRouteService (ORS), que usa perfil camión (alto, ancho y peso) o turismo según tu vehículo y necesita tu clave gratuita en Ajustes. «Evitar» deja fuera autopistas o peajes.', '«Calcular ruta» traza los tramos (con conexión; avisa si un tramo no tiene carretera, por ejemplo un ferri). «Guardar como escenario» crea un escenario con esas paradas, 7 días por país fuera de Europa, y te lleva a Ruta. «Vaciar» borra el plan. Las horas son de coche: tu vehículo puede ir más lento.'],
    ['propio', 'Mapa propio sin conexión', 'Mapa detallado de OpenStreetMap por país, publicado aparte en un repositorio gratuito. Con conexión se ve sin descargar; descargado, también sin cobertura. Es el fondo «Mapa propio».', 'Pulsa «Descargar» en los países de tu ruta (salen primero) antes de salir; «✓ Quitar» libera el espacio.'],
    ['zonas', 'Mapas sin conexión por zonas', 'Carreteras principales y poblaciones de cada zona (Natural Earth, dominio público), muy ligeras, para verlas sobre el mapa de fronteras sin cobertura (capa «Carreteras y poblaciones»).', '«Guardar» en cada zona, o «Guardar las zonas de mi ruta» de una vez. Para navegar calle a calle sin conexión, usa OsmAnd con sus mapas.'],
    ['gpx', 'OsmAnd y archivos GPX', 'GPX es el formato estándar de rutas y puntos que leen OsmAnd, Google Earth y los GPS. El del escenario lleva la ruta y los puntos clave (lugares, repostajes, ferris).', '«Exportar escenario activo a GPX» o «Exportar ruta planificada a GPX» y ábrelo en OsmAnd. «Importar GPX o KML» añade al mapa tus pistas o favoritos como capa; ✕ la quita.']
  ],
  ruta: [
    ['nombre', 'Nombre y ruta base', 'El nombre del escenario activo y las rutas base que trae la app.', 'Cambia el nombre escribiendo. Elegir una ruta base sustituye los tramos, los días y el nombre del escenario activo: duplícalo antes en Escenarios si quieres conservarlo.'],
    ['tramos', 'Tramos', 'Una fila por tramo: desde, hasta, tipo de vía, km y peaje o precio del ferri. El tipo de vía cambia el consumo; «Ferri» lo cuenta como barco.', 'Cambia salida, llegada o tipo. El número gris es la estimación: si escribes tu dato (km, peaje o ferri cotizado), manda el tuyo. Al cambiar salida o llegada se borran los km escritos. ↑ sube el tramo, ✕ lo borra y «Añadir tramo» añade uno desde la última llegada. «Calcular km reales» pide a OSRM los km por carretera (perfil coche, sin altura ni peso).'],
    ['etapas', 'Etapas por días', 'La ruta partida en días según tu máximo de km al día (si no lo pones, 5 horas a tu velocidad media), con la fecha, los km, la salida y la puesta de sol (hora local, calculada sin conexión) y dónde dormir al final de cada etapa: camping o área si duermes en el vehículo, hotel si duermes fuera, a menos de 10 km de la ruta (hasta 40 km antes o 15 después). Un ferri de 8 horas o más es una noche a bordo.', 'Escribe tu máximo de km al día. Los sitios para dormir salen de los sitios útiles descargados en Mapa o En ruta; si una etapa no tiene sitio conocido, sale en rojo: acórtala o busca en el mapa.'],
    ['dias', 'Días por país', 'Días que pasarás en cada país visitado. Mueven comida, camping, seguros por periodos, escoltas, el calendario y los límites de visado e importación del vehículo.', 'Escribe los días de cada país. Los países de la UE solo cuentan si les das días (como destino, no como paso al puerto).'],
    ['lugar', 'Lugar nuevo', 'Añade un lugar que no esté en la base (con nombre, país y coordenadas) para usarlo en los tramos.', 'Rellena nombre, país, latitud y longitud y pulsa «Añadir lugar». Sale en las listas de Desde y Hasta, entre los lugares de su país.']
  ],
  calendario: [
    ['salida', 'Fecha de salida', 'El día en que empiezas el viaje. De ella salen las fechas de cada país, el clima, los papeles y el mantenimiento.', 'Cámbiala para ver otra época del año.'],
    ['fechas', 'Entradas y salidas por país', 'Fecha de entrada, salida y días en cada país, con los días máximos del visado (para tu pasaporte) y de importación temporal del vehículo. Si un país sale dos veces (ida y vuelta), sus días se reparten a partes iguales.', 'Si el visado sale en rojo, te pasas de días: acórtalos en Ruta. El límite del vehículo no se pinta en rojo aquí; si te pasas, el aviso sale en el Panel y el Presupuesto.'],
    ['clima', 'Clima en tus fechas', 'Normales climáticas (medias de muchos años, no previsión) de la estación más cercana a cada lugar: máxima y mínima (⚠ desde 35 °C, en rojo desde 40 °C; ❄ noches de 3 °C o menos), bochorno, lluvia (días con 1 mm o más y mm del mes), viento (media y días de 39 km/h o más) y sol (horas pico y Wh por cada 100 W de placa). Si estarás varios meses, el peor.', 'Prueba otras fechas de salida para encontrar la mejor época. Antes de cada etapa, mira la previsión real.'],
    ['temporadas', 'Temporadas', 'Épocas del año que conviene conocer en los países de tu ruta (cuando la base las tiene), con su fuente.', 'Léelas al elegir las fechas.']
  ],
  escenarios: [
    ['botones', 'Duplicar y nuevo', 'Crear escenarios para comparar versiones del viaje.', '«Duplicar el activo» copia el escenario activo y lo activa, para probar cambios sin tocar el original. «Nuevo desde ruta» crea uno desde la primera ruta base y te lleva a Ruta para editarlo.'],
    ['tabla', 'Comparación lado a lado', 'Coste total, por persona, por día, por km, km, días, combustible, administrativos, ferris y peajes, vida y mantenimiento de cada escenario. Debajo de cada cifra, la diferencia en % con el activo (★).', '«Activar» usa ese escenario en toda la app; ✕ lo borra (pide confirmación tocando otra vez; siempre queda al menos uno).'],
    ['variables', 'Qué variables pesan más', 'Cuánto sube el total del escenario activo si sube un 10 % cada variable: consumo, precio del combustible, km, gastos de vida, ocupantes y días.', 'Te dice dónde merece la pena afinar el dato o ahorrar.']
  ],
  hoy: [
    ['dia', 'Fecha y resumen del día', 'La fecha que estás apuntando (hoy, salvo que la cambies), lo gastado ese día y los km recorridos.', 'Cambia la fecha para apuntar lo de ayer. Al salir de la pantalla vuelve a hoy.'],
    ['gasto', 'Apuntar gasto', 'Apunte rápido en el diario activo: importe, moneda (la del país en que estás) y nota. Las partidas que más usas salen primero.', 'Escribe el importe y toca la partida: queda apuntado al momento.'],
    ['mas', 'Más: país, pago, ticket, repostaje, ingreso', 'Datos opcionales del apunte: país, forma de pago, ciudad, tu cambio, litros, cuentakilómetros, si llenaste el depósito y el terreno desde el último lleno; foto del ticket y ubicación; y las partidas de ingreso.', 'Rellénalos antes de tocar la partida. Con litros y cuentakilómetros sale tu consumo real (lleno a lleno). La foto va con el próximo apunte. Para un ingreso, toca una partida «＋».'],
    ['eldia', 'El día', 'Cuentakilómetros, país, dónde dormís (tipo y sitio), ubicación 📍 y nota del día.', 'Pulsa «Guardar día». Si lo vuelves a guardar se corrige, no se duplica. El cuentakilómetros hace avanzar En ruta y pone al día Mantenimiento.'],
    ['lista', 'Apuntado ese día', 'Los gastos e ingresos de la fecha elegida, con su importe en moneda local y en euros.', '✕ borra un apunte (y su foto).'],
    ['medias', 'Medias del viaje', 'El día que miras frente a la media del viaje, la de los últimos 7 días y lo previsto en el escenario: € por día, combustible, km y l/100 km reales, en total y por partida. Los días de viaje son todos entre el primero y el último con algo apuntado, también los días sin gasto.', 'Te dice si vas por encima o por debajo de lo previsto. El escenario de comparación se elige en Diario.']
  ],
  enruta: [
    ['donde', 'Litros, tramo y «Llegué ▶»', 'Dónde estás en la ruta y con cuánto combustible. Avanza sola con el cuentakilómetros que apuntas en Hoy.', 'Si sabes los litros que llevas, escríbelos. Si te desvías del plan, elige el tramo en «Estoy en» o pulsa «Llegué ▶» / «◀ Anterior»: desde ahí cuenta con el cuentakilómetros, y los litros vuelven a la simulación.'],
    ['cifras', 'Km hechos y autonomía', 'Km hechos y los que quedan, y la autonomía: litros por encima de la reserva ÷ consumo medio de la ruta. Los litros salen de lo que escribiste, de tu último lleno apuntado o, sin ellos, de la simulación, menos lo gastado desde entonces.', 'Si los litros estimados no cuadran, escribe los reales arriba.'],
    ['siguiente', 'Siguiente parada', 'La llegada del tramo en que estás: km, tipo de vía, litros, peaje o ferri y km que faltan.', 'Al llegar, si el cuentakilómetros no la ha pasado solo, pulsa «Llegué ▶». Tras un ferri hay que pulsarlo, porque el cuentakilómetros no sabe si ya embarcaste.'],
    ['combustible', 'Combustible', 'Si llegas a la próxima gasolinera segura con lo que llevas: verde con margen, naranja justo (llena aquí), rojo no llegas (llena o lleva bidones).', 'Úsalo antes de dejar cada gasolinera.'],
    ['sitios', 'Sitios por delante', 'Los 8 siguientes sitios útiles de OpenStreetMap en los próximos 400 km, con los km hasta su altura y el desvío.', 'Toca la línea de iconos para elegir qué buscar y a cuántos km. 📍 lo abre en OsmAnd o tu app de mapas; ✕ lo marca como cerrado y deja de salir. Se descargan en Mapa o solos al abrir con conexión.'],
    ['frontera', 'Próxima frontera', 'El siguiente cruce de la ruta, a cuántos km y cuántos trámites llevas marcados.', '«ver» abre su lista de trámites en Fronteras.'],
    ['mantenimiento', 'Mantenimiento', 'Las tareas vencidas y las que tocan en lo que queda de viaje, con los km.', 'Para que salga, apunta los km y el último cambio de cada tarea en Mantenimiento.'],
    ['tiempo', 'Tiempo en las próximas paradas', 'Previsión de 5 días en las 4 próximas paradas, de Open-Meteo (gratis, sin clave): máxima y mínima, lluvia y viento, con aviso de viento de 60 km/h o más, 20 mm de lluvia, 40 °C o helada.', '«Ver el tiempo» la descarga (necesita conexión) y queda guardada para verla sin cobertura; «Actualizar el tiempo» la renueva.'],
    ['clima', 'Clima del mes', 'Normales del mes actual en la estación más cercana al tramo: máxima y mínima, lluvia, viento, sol y bochorno.', 'Son medias de muchos años: mira también la previsión real.']
  ],
  diario: [
    ['diario', 'Diario y escenario de comparación', 'Un diario por viaje: sus apuntes y días van aparte. El escenario de comparación es el que se usa para «previsto» en Hoy y Gastos.', 'Elige el diario activo o crea otro con «＋ Diario». ✕ borra el diario con sus apuntes y días (pide confirmación).'],
    ['cifras', 'Resumen y día a día', 'Gastado, media por día, ingresos y balance, km y km por día, gasto y combustible por km, lo pagado en efectivo, la media de los últimos 7 días, l/100 km reales y el día más caro. «Día a día» da gasto, combustible, km y l/100 km de cada día.', 'Los l/100 km reales salen el día en que se cierra cada tramo de lleno a lleno: lo repostado un día no es lo gastado ese día.'],
    ['graficos', 'Gráficos', 'Gráficos que configuras: gastos, ingresos o balance; agrupados por partida, país, día, semana, mes o forma de pago; en total, € por día o %.', 'Cambia los selectores de cada gráfico; elige una partida para verla sola. «＋ Gráfico» añade otro y ✕ lo quita.'],
    ['paises', 'Por país', 'Días, gasto, € por día, km, € por km, combustible por km y l/100 km de cada país.', 'Compáralo con el presupuesto por país.'],
    ['dias', 'Días', 'Los días guardados: km del día (cuentakilómetros de hoy − el del último día apuntado), cuentakilómetros, país, noche y nota.', 'Los días se apuntan en Hoy. ✎ abre Hoy con esa fecha para corregirlo; ✕ borra el día. 📍 abre la ubicación en tu app de mapas.'],
    ['recorrida', 'Ruta recorrida', 'Une en orden las ubicaciones guardadas (📍 de los gastos y de las noches) y, con conexión, las traza por carretera con OSRM. Compara sus km con el cuentakilómetros y avisa si no cuadran.', '«Trazar por carretera» traza lo que falte (al abrir con conexión se trazan solos hasta 30 tramos). «Ver en el mapa» la enseña en la capa «Ruta recorrida».'],
    ['exportar', 'Exportar', 'Excel con días, apuntes y resumen por país, y GPX con la ruta recorrida.', 'Pulsa el botón y se descarga el archivo.'],
    ['compartir', 'Compartir con otro móvil', 'Manda el diario (sin fotos) a otro móvil y junta el que recibas, sin duplicar ni borrar nada.', '«Enviar este diario» abre el menú de compartir (WhatsApp, correo…) o lo descarga. En el otro móvil, «Recibir un diario» y elige el archivo.']
  ],
  fronteras: [
    ['lista', 'Trámites de cada cruce', 'Cada frontera de la ruta, en orden, con sus pasos: salida (policía, aduana, moneda), el paso y entrada (visado, importación del vehículo, seguro, dinero, escolta), con la fuente de cada uno. ⛴ es un cruce en ferri y 🛂 por tierra.', 'Marca cada paso al hacerlo: se guarda en el móvil por escenario y funciona sin conexión. «Desmarcar este cruce» lo deja a cero. Si un texto está mal, corrígelo en Países.']
  ],
  papeles: [
    ['lista', 'Documentos', 'Pasaportes, permisos, seguros, Carta Verde, ITV, vacunas… con su caducidad, ordenados de más urgente a menos: caducado, caduca antes de volver, caduca en menos de 60 días, vigente y sin fecha.', 'Abre cada uno y pon de quién es, la fecha de caducidad, el número y notas. Los caducados o que caducan antes de volver salen en rojo y en los avisos del Panel.'],
    ['margen', 'Margen exigido', 'Meses de validez que debe tener el documento después de la vuelta, si un país lo pide (muchos piden 6 meses en el pasaporte).', 'Ponlo en meses; la app lo suma a la fecha de vuelta del escenario.'],
    ['foto', 'Foto, quitar y añadir', 'Foto del documento guardada solo en este móvil, para tenerla sin conexión.', '📷 hace o cambia la foto, «Ver» la abre, «Quitar» borra el documento y su foto, «＋ Documento» añade otro. Las fotos solo viajan en la copia «con fotos» de Ajustes.']
  ],
  presupuesto: [
    ['cifras', 'Totales', 'Presupuesto probable, por persona, por día y por km, separado en recurrente (combustible, peajes, vida, mantenimiento, generales) y puntual.', 'Cambia con el escenario, el vehículo y los parámetros de abajo.'],
    ['tabla', 'Categorías en tres hipótesis', 'El coste de cada categoría en optimista, probable y desfavorable, y el total.', 'Las hipótesis se ajustan justo debajo.'],
    ['hipotesis', 'Hipótesis', 'Multiplicadores de combustible, vida y km, y un «Extra» en euros (colchón para averías o retrasos) para los presupuestos optimista y desfavorable. No son datos: son supuestos tuyos.', 'Escribe los multiplicadores (1 = igual que el probable).'],
    ['parametros', 'Parámetros generales', 'Mantenimiento por km, seguro médico por persona y día, comisiones bancarias y de cambio (%), imprevistos fijos y el dinero disponible (da el saldo en Panel y Gastos). También si tu Carta Verde cubre los países donde puede valer y si incluyes la escolta de agencia en Argelia.', 'Si tu Carta Verde lleva el código del país sin tachar, elige «Sí» y se quita el seguro fronterizo de ese país.'],
    ['paises', 'Por país', 'Días, total, € por día y la categoría que más pesa en cada país (probable).', 'Úsalo para ver qué país encarece el viaje.'],
    ['garantias', 'Garantías', 'Dinero que se deja en garantía y se devuelve (por ejemplo el Carnet de Passage de Egipto): no cuenta como gasto.', 'Tenlo en cuenta en la liquidez.'],
    ['avisos', 'Avisos', 'Los mismos avisos del Panel: riesgos, datos dudosos y datos que faltan.', 'Revisa los rojos antes de dar el presupuesto por bueno.'],
    ['fuentes', '¿De dónde sale cada dato?', 'Todas las cifras que ha usado el cálculo con su valor, estado y fuente (tipo, enlace, fecha y fiabilidad), los ferris, los tipos de cambio y de dónde salen los km.', 'Despliégalo para comprobar una cifra. Para corregir un dato, ve a Países.']
  ],
  gastos: [
    ['cifras', 'Resumen', 'Gastado, real por día, previsto por día, previsión final al ritmo real, desviación y, si hay, balance con los ingresos y el dinero restante.', 'La previsión supone que sigues gastando a tu media diaria los días que quedan del escenario.'],
    ['apuntar', 'Apuntar un gasto o ingreso', 'Formulario completo: fecha, partida (gastos o ingresos), importe, moneda, país, pago, ciudad, tu cambio, cuentakilómetros, noche, observaciones, foto del ticket y ubicación.', 'Pulsa «Apuntar». Si pones el cuentakilómetros o «Noche aquí», ese día del Diario se rellena solo sin pisar lo que ya tuviera. Sin tu cambio, con conexión se usa el oficial del día del gasto; sin ella, el guardado, y se corrige solo después.'],
    ['repostaje', 'Datos del repostaje', 'Litros, si llenaste y el terreno desde el último lleno.', 'Con dos llenos seguidos con cuentakilómetros sale tu consumo real (en Combustible, Hoy y Diario).'],
    ['partidas', 'Partidas propias', 'Partidas de gasto tuyas además de las de serie (por ejemplo «Excursiones»).', 'Escribe el nombre y «Añadir». ✕ la quita; sus apuntes pasan a Imprevistos.'],
    ['real', 'Real frente a previsto', 'Por partida: lo real, lo previsto en el escenario de comparación, y ambos por día.', 'Mira dónde te desvías.'],
    ['apuntes', 'Apuntes', 'Los gastos e ingresos del diario activo, los más recientes primero (de 100 en 100), con su cambio, litros, cuentakilómetros, foto 📷 y ubicación 📍.', '✕ borra un apunte; «Ver más» enseña los siguientes.'],
    ['importar', 'CSV e importar', 'Copiar los apuntes en CSV (texto separado por punto y coma) o importar gastos de un Excel o CSV (tus hojas, TripCoin u otra app).', 'Al importar, revisa a qué columna va cada campo y la muestra; las partidas que no existan se crean como propias.']
  ],
  vehiculo: [
    ['activo', 'Vehículo activo', 'Todos los cálculos usan el vehículo elegido aquí. Puedes tener varios.', '«Nuevo» crea uno con los valores típicos del tipo que elijas y elige qué sitios útiles buscar en la ruta según ese tipo (perfil de viajero; se cambian en Mapa o En ruta). «Duplicar» copia el actual y «Borrar» quita el activo (si hay más de uno).'],
    ['tipo', 'Tipo, combustible, 4x4 y alquiler', 'Deciden el precio de combustible que se usa, el perfil de ruta (camión si pasa de 3,5 t de MMA, masa máxima autorizada, o de 3 m de alto; si no, turismo), los avisos de pista, la clase de peaje y de ferri y las viñetas (la moto paga menos o nada). «De alquiler» avisa si la ruta lleva ferri o sale de la UE, porque muchas compañías no lo permiten.', '«Valores típicos» pone medidas, consumo, depósitos, velocidad, agua, combustible y noches típicas del tipo (pide confirmación; no toca nombre, marca ni mantenimiento).'],
    ['datos', 'Datos del vehículo', 'Nombre, marca, año (avisa si un país limita la antigüedad y, en diésel desde 2011, del gasóleo con mucho azufre), motor y potencia; medidas, pesos, ejes y neumáticos (con más de 3.500 kg de MMA avisa del permiso C1 o C; en «Coche con caravana» la MMA es la del conjunto y se pide la de la caravana, para el B96 o el B+E); consumo de referencia, reserva, velocidad media, ocupantes y factor por carga; depósitos; agua y víveres.', 'Escribe los depósitos separados por + (por ejemplo 300 + 100). Largo y alto cuentan en los ferris; alto, ancho y peso en las rutas de camión; agua, agua por persona y víveres en Combustible › Agua y víveres.'],
    ['noches', 'Noches y clases', 'Reparto de noches en camping (al precio del país), libre (gratis) y hotel (habitación doble, una por cada 2 ocupantes), y la clase de peaje en Marruecos.', 'Pon los % de cada tipo de noche. Si en la autopista te cobran otra clase, cámbiala.'],
    ['factores', 'Factor de consumo por terreno', 'Multiplica el consumo de referencia según el tipo de vía. Los iniciales son supuestos.', 'Ajústalos con tus repostajes reales, o con «Usar el real» en Combustible.']
  ],
  combustible: [
    ['cifras', 'Litros y capacidad', 'Litros consumidos y repostados, coste, capacidad con la reserva, y litros al salir y al llegar.', 'Pon con cuánto combustible sales: cambia el primer repostaje y el ahorro.'],
    ['ahorro', 'Ahorro por repostar con cabeza', 'Compara la simulación optimizada con llenar cada vez que el siguiente tramo te dejaría bajo la reserva, sin mirar precios. Lo que sobra al final se valora al último precio.', 'Sigue la tabla de repostajes simulados para conseguir ese ahorro.'],
    ['repostajes', 'Repostajes simulados', 'Dónde, cuántos litros, precio local y en €/l, coste y estado del dato. Si hay una parada más barata al alcance, compra lo justo para llegar a ella; si no, llena. No reposta poco si llega con margen, ni donde no consta gasolinera.', 'Es tu plan de repostaje.'],
    ['donde', 'Dónde repostar (Sáhara y Mauritania)', 'El tramo más largo sin gasolinera segura y los tramos largos (250 km o más) donde escasea, con los litros, y las estaciones conocidas a menos de 15 km del trazado (40 km si aún no hay trazado real). Las dudosas se listan pero no cuentan.', 'Si los litros de un tramo superan tu capacidad útil (en rojo), lleva bidones o planifica otra parada.'],
    ['paises', 'Por país', 'Km, litros y coste del combustible en cada país.', 'Compara dónde gastas más.'],
    ['autonomia', 'Autonomía por tramo', 'Cada tramo con su tipo, km, litros y con cuánto llegas. En rojo, llegas por debajo de la reserva.', 'Ajusta los repostajes o el combustible al salir.'],
    ['agua', 'Agua y víveres', 'Lo que necesitáis para el tramo más largo sin gasolinera segura (que suele ser también sin agua ni tiendas): días a la media del escenario más 1 de margen, y agua para todos, frente a lo que llevas.', 'Pon en Vehículo tu depósito de agua, tus litros por persona y día (si no, 7,5 l, el mínimo del Manual Esfera) y los días de víveres.'],
    ['real', 'Consumo real', 'Tu consumo medido lleno a lleno con los repostajes apuntados, en total y por terreno, frente al que usa el cálculo.', '«Usar el real» ajusta el factor de ese terreno (o el consumo de referencia si es carretera convencional) en el vehículo activo.'],
    ['fuentes', '¿De dónde sale cada dato?', 'Los precios de combustible y tipos de cambio usados, con su fuente.', 'Despliégalo para comprobarlos.']
  ],
  mantenimiento: [
    ['km', 'Km de hoy y plan', 'Cuentakilómetros actual del vehículo y, si es el plan Iveco, el plan del manual (H uso gravoso o todo terreno, R carretera) y si el gasóleo tiene más de 0,5 % de azufre (el aceite se cambia a mitad de km).', 'Apunta los km; se ponen solos con el cuentakilómetros de Hoy y de los repostajes. Cambiar el plan aplica sus intervalos.'],
    ['plan', 'Cargar un plan', 'Si el vehículo no tiene tareas, puedes cargar el plan orientativo de su tipo, el plan Iveco Eurocargo 4x4 o empezar con una tarea propia.', 'El orientativo son intervalos habituales supuestos: cámbialos por los de tu manual.'],
    ['viaje', 'Toca en el viaje', 'Qué tareas vencen antes de salir o durante el viaje, en qué km y tramo, y qué recambios llevar.', 'Lleva esos recambios o planifica el taller.'],
    ['tareas', 'Tareas', 'Cada tarea con su estado (vencido, pronto, al día o sin dato) y lo que falta. Dentro: último km y fecha, cada cuántos km o meses, recambios y fluidos.', '«Hecho hoy» pone el km y la fecha de hoy; «Quitar» la borra; «Añadir tarea propia» crea otra. MI, M2 y M3 son los servicios del manual Iveco.'],
    ['talleres', 'Recambios y talleres', 'Concesionarios Iveco, talleres de camión y tiendas de recambios de cada país, con su fuente y el aviso «Dato dudoso» si no es seguro.', 'Elige el país (primero los de tu ruta). «Buscar en OpenStreetMap» trae, con conexión, talleres de camión, coche o moto según tu vehículo y los guarda. «Corregir» y «＋ Taller propio» guardan tus datos. IANS (asistencia Iveco 24 h): 00800 48326 000.']
  ],
  paises: [
    ['pais', 'País y añadir país', 'Elige la ficha de país, agrupados por región. «＋ País» añade uno que no está: lo que rellenes (combustible, visado, seguro, comida, camping…) entra en el cálculo al momento; lo vacío queda pendiente.', 'Para quitar un país añadido por ti, «Quitar país» en su ficha. España, Francia, Portugal y Andorra no salen aquí: se tratan como origen o paso.'],
    ['seguridad', 'Seguridad', 'La recomendación de viaje del MAEC por zonas: la peor zona, el resumen, la fecha de la ficha y el enlace. Si el MAEC la actualiza, el Panel avisa.', '«Vista» quita el aviso. «Corregir» guarda tu versión (peor zona, fecha y resumen).'],
    ['datos', 'Datos del país', 'Por categorías (economía y moneda, combustible, visados para tu pasaporte, aduanas, seguros, carreteras, coste de vida, mantenimiento), cada dato con su valor, estado, notas y fuente: tipo, enlace, fecha y fiabilidad.', '«Corregir con dato propio» guarda tu valor y de dónde sale: queda como «usuario», el original se conserva y «Volver al dato base» lo recupera.'],
    ['fronteras', 'Fronteras', 'Pasos fronterizos del país con su estado (abierta, restringida, cerrada o desconocida), notas y fuente.', '«Editar» cambia estado y notas; «Añadir paso fronterizo» crea uno con el país vecino.'],
    ['ferris', 'Ferris', 'Rutas de ferri del país: navieras, duración, frecuencia, precios «desde» y de vehículo alto, y el precio estimado para tu vehículo, con su método y fuente.', '«Editar ferri» cambia sus datos; «Añadir ferri» crea uno entre dos puertos. Pide cotización para tu vehículo y escríbela en Ruta.'],
    ['lugares', 'Lugares', 'Ciudades, puertos y fronteras del país con coordenadas, tipo y si hay combustible.', 'Corrige y pulsa «Guardar». «Combustible: no hay» hace que no se reposte allí.'],
    ['nuevo', 'Añadir dato nuevo', 'Un dato que no está en la base (categoría, qué es, valor, unidad, moneda y fuente).', 'Se guarda como tuyo; ✕ lo borra.']
  ],
  datos: [
    ['estados', 'Recuento de datos', 'Cuántos datos hay de cada estado (confirmado, estimado, contradictorio, pendiente, usuario) y cuántos están desactualizados.', 'Si hay muchos pendientes o viejos, actualiza.'],
    ['base', 'Base de datos y actualizar', 'Versión de la base de datos y última actualización con conexión.', '«Actualizar ahora» trae la base nueva si la hay, los tipos de cambio, los km reales y las gasolineras y sitios útiles de la ruta activa, corrige el cambio de los gastos y traza la ruta recorrida. Al abrir la app con conexión se hace solo.'],
    ['tipos', 'Tipos de fuente', 'A oficial, B organismo internacional, C empresa u operador, D asociación profesional, E experiencia verificable de viajeros, F estimación estadística, U dato tuyo.', 'Cuanto más cerca de A, más fiable.'],
    ['pendientes', 'Pendientes de investigar', 'Datos sin fuente todavía; el cálculo usa tus valores por defecto de Ajustes.', 'Si sabes alguno, corrígelo en Países.'],
    ['viejos', 'Desactualizados', 'Datos consultados hace más de lo recomendable: 7 días las divisas, 30 el combustible, 180 el resto.', 'Revísalos antes de salir.'],
    ['historico', 'Histórico de cambios', 'Tus correcciones de datos y los cambios de los tipos de cambio, con el valor antes y ahora.', 'Para saber qué ha cambiado y cuándo.'],
    ['notas', 'Notas generales', 'Advertencias de la base de datos sobre los datos.', 'Léelas una vez.']
  ],
  ajustes: [
    ['apariencia', 'Apariencia', 'Modo claro, oscuro o como el sistema del móvil.', 'Toca uno; se guarda en este móvil.'],
    ['calculos', 'Cálculos', 'Tipo de cambio oficial o paralelo (solo cambia algo en los países que tienen cambio paralelo en la base: Argelia y Libia) y los precios que se usan cuando falta el dato de un país: combustible, comida, camping, hotel y otros.', 'Pon tus valores; la app avisa en el Presupuesto cuando los usa.'],
    ['servicios', 'Servicios en línea', 'Tu clave gratuita de OpenRouteService (rutas de camión o turismo en Mapa) y la dirección de los mapas propios.', 'Pega la clave. La dirección de los mapas se deja vacía salvo que cambien de sitio.'],
    ['conexiones', 'Estado de las conexiones', 'Cada servicio en línea (base de datos, divisas, km, gasolineras, talleres, sitios, buscador, mapas) con su último acierto, su último fallo y el motivo.', '«Probar conexiones ahora» los prueba todos con una petición pequeña.'],
    ['copia', 'Copia de seguridad', 'Archivo con vehículos, escenarios, diarios, gastos, papeles y tus correcciones; «con fotos» lleva también las de tickets y documentos. No lleva la clave de OpenRouteService.', 'Descarga una antes de viajar y de vez en cuando. «Restaurar copia» la carga; lo que había se guarda aparte y «Deshacer» lo recupera. Un diario compartido no se restaura aquí: se recibe en Diario.'],
    ['movil', 'Datos en el móvil', 'Si los datos están protegidos frente a borrados por falta de espacio, cuánto ocupan y los errores apuntados.', 'Si algo falla, «Copiar» los errores y envíalos; «Borrar» los limpia.'],
    ['instalar', 'Instalar en el móvil', 'Cómo instalar la app en Android o iPhone, o si ya la usas instalada.', 'Sigue los pasos. En iPhone, sin instalar, Safari borra los datos si pasas 7 días sin abrirla.'],
    ['acerca', 'Acerca de', 'Versión de la app y si hay otra descargada sin instalar.', '«Buscar actualizaciones» la busca; «Actualizar la app» instala la descargada.']
  ],
  foro: [
    ['foro', 'Foro de la comunidad', 'Foro Discourse de viajeros: noticias de ruta, opiniones e ideas para la app. Necesita conexión y, para escribir, una cuenta gratuita.', '«Abrir el foro» lo abre completo; «＋ Tema nuevo», el formulario de tema; «Novedades», lo último. Lo que escribes es público y lo guarda el foro, no esta app.'],
    ['temas', 'Últimos temas', 'Los 15 temas más recientes del foro, aquí mismo.', 'Toca uno para leerlo en el foro.']
  ],
  guia: [
    ['tutoriales', 'Tutoriales', 'Recorridos guiados que te llevan control a control por la app.', 'Toca uno para empezar; se puede salir en cualquier momento.'],
    ['capitulos', 'Capítulos de la guía', 'Del primer arranque a la vuelta del viaje, en orden.', 'Despliega el capítulo; sus botones llevan a la pantalla de la que habla.'],
    ['glosario', 'Glosario', 'Siglas y términos de la app explicados.', 'Consúltalo cuando una palabra no esté clara.']
  ],
  ayuda: [
    ['buscar', 'Buscar en la ayuda', 'Filtra la ayuda completa por cualquier palabra.', 'Escribe y solo quedan los apartados que la contienen.'],
    ['indice', 'Índice e imprimir', 'Enlaces a la ayuda de cada pantalla y botón para imprimir o guardar en PDF.', 'Toca una pantalla del índice para ir a su ayuda. «Imprimir o guardar en PDF» abre el diálogo del navegador.']
  ]
};

/** Elemento de ayuda por su clave completa («pantalla.clave»): {screen, key, t, what, use} o undefined. */
export function item(id) {
  const [screen, key] = id.split('.'), x = ITEMS[screen]?.find(i => i[0] === key);
  return x && {screen, key, t: x[1], what: x[2], use: x[3]};
}

/** Botón «?» de un bloque. Va dentro de su título (h2, h3 o summary) o, con corner, en la esquina de su tarjeta o cifras. */
export function hq(id, corner = false) {
  const x = item(id);
  if (!x) throw new Error('Falta la ayuda de ' + id); // npm test lo detecta antes
  return html`<button type="button" class="hq${corner ? ' corner' : ''}" data-hq="${id}" aria-label="Ayuda: ${x.t}" title="¿Qué es?">?</button>`;
}

/** Contenido de la ventana de un «?». */
export const itemContent = x => html`<h3>${x.t}</h3><p>${x.what}</p><p><b>Cómo se usa:</b> ${x.use}</p>
  <div class="row"><a class="btn sm" href="#ayuda" data-help="close" data-goto="ay-${x.screen}-${x.key}">📖 Ver en la ayuda completa</a><button class="sm" data-help="close">Cerrar</button></div>`;
