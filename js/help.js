// Ayuda de cada pantalla (qué es, cómo se usa y trucos), en la ventana del «?» de la cabecera, y ventana del «?» de cada bloque.
import {html} from './html.js';
import {item, itemContent} from './helpitems.js';
import {showPanel} from './panel.js';
import {blockToggle} from './menu.js';
import {feedbackLine} from './feedback.js';

/** Por pestaña: título, para qué sirve, pasos y consejos; tour = tutorial relacionado (ver tour.js). */
export const HELP = {
  panel: {
    what: 'Resumen del escenario activo: presupuesto probable, km, días, coste por persona, por día y por km, el mapa esquemático y los avisos.',
    steps: ['Elige el escenario arriba a la derecha (selector de ruta).', 'Mira los avisos en rojo y naranja: son lo que puede romper el viaje (fronteras cerradas, tramos sin combustible, datos pendientes).', 'Toca el nombre del vehículo para cambiar de vehículo o sus datos.'],
    tips: ['La horquilla «optimista – desfavorable» sale de las hipótesis de la pestaña Presupuesto.', 'En todas las pantallas, un bloque con ▸ delante del título está plegado: toca el título para verlo (▾) y otra vez para plegarlo. «▾ Desplegar todo», abajo a la derecha, abre todos los bloques de la pantalla a la vez; con todos abiertos, «▸ Plegar todo» los cierra. La app recuerda lo que abres o cierras. Los avisos y lo que apuntas a diario nunca salen plegados.'],
    tour: 'inicio'
  },
  mapa: {
    what: 'Mapa con capas a elegir y planificador de rutas «como un navegador». Necesita conexión para el callejero, el buscador y el cálculo de rutas; el mapa de fronteras funciona sin conexión.',
    steps: ['Busca un lugar (ciudad, puerto, camping) y pulsa «Añadir a la ruta» para meterlo como parada, o toca el mapa.', 'Ordena las paradas con ↑ y quítalas con ✕.', 'Pulsa «Calcular ruta». Con clave de OpenRouteService usa el perfil camión (altura, anchura, peso) o turismo según tu vehículo.', 'Pulsa «Guardar como escenario» para que entre en combustible, presupuesto y calendario.', '«Exportar escenario activo a GPX» para navegarlo en OsmAnd sin conexión.'],
    tips: ['En el móvil, el mapa se mueve y se acerca con dos dedos; con uno se desplaza la página.', '«Evitar» autopistas o peajes en el planificador: lo admiten OSRM y OpenRouteService.', 'En cada sitio útil sale cuándo se revisó o editó por última vez en OpenStreetMap; con más de 3 años, aviso de dato viejo. «✕» o «Marcar cerrado» lo oculta solo en tu móvil (va en la copia de seguridad).', 'El icono de capas (arriba a la derecha del mapa) enciende y apaga ruta, ferris, fronteras, precio del combustible, repostajes y gasolineras.', 'Mapa propio: mapa detallado de OpenStreetMap por país que se publica aparte, en un repositorio gratuito de Hugging Face. Descarga en «Mapa propio sin conexión» los países de tu ruta y lo tendrás sin cobertura (capa «Mapa propio»).', 'Sin conexión: en «Mapas sin conexión por zonas» guarda las carreteras y poblaciones de cada país de tu ruta; se ven sobre el mapa de fronteras. El callejero, el fondo «relieve» de OpenTopoMap y el satélite necesitan conexión (sus normas no permiten guardarlos); la capa «Relieve» (sombreado propio) se descarga por zona en «Mapa propio sin conexión». Para navegar sin cobertura, OsmAnd.', 'GPX = formato estándar de rutas y puntos que leen OsmAnd, Google Earth y los GPS.', 'Sitios útiles en la ruta: campings y áreas de autocaravanas, agua, vaciado, duchas, lavandería, gas y cajeros de OpenStreetMap a menos de 20 km de la ruta del escenario. Hoteles y albergues, talleres, gasolineras con GLP (gas licuado para el motor) y parques infantiles se descargan solo si los eliges, porque en Europa son miles. Se descargan solos al abrir con conexión (una vez al mes o si cambia la ruta) y quedan guardados sin conexión. Elige qué buscar y a cuántos km; la lista va por tramos y en el mapa es la capa «Sitios útiles». «No cabe» sale si OpenStreetMap indica altura o largo máximos menores que tu vehículo, autocaravanas no admitidas o pesados prohibidos; casi nunca lo indica, así que no es garantía. Un camping con agua o duchas sale también al buscar agua o duchas.'],
    tour: 'mapa'
  },
  ruta: {
    what: 'Los tramos del escenario activo, uno por fila: desde, hasta, tipo de vía, km y peaje o ferri.',
    steps: ['Cambia el nombre del escenario o carga una ruta base.', 'Edita cada tramo: lugar de salida, llegada y tipo de vía (el tipo cambia el consumo).', 'Si sabes los km o el precio real del ferri, escríbelos: mandan sobre las estimaciones.', 'Pulsa «Calcular km reales» (encima de los tramos) con conexión para tener los km por carretera y el perfil de altura (Relieve).', 'Pon los días que pasarás en cada país (abajo).'],
    tips: ['Un número gris dentro de la casilla es la estimación; si escribes tu dato, se usa el tuyo.', 'Puedes añadir lugares nuevos con coordenadas al final de la pantalla.', 'Etapas por días: parte la ruta según tu máximo de km al día (si no lo pones, 5 horas a tu velocidad media) y propone dónde dormir al final de cada etapa entre los sitios descargados: camping o área si duermes en el vehículo, hotel si duermes fuera (según el reparto de noches del vehículo). Si el final del tramo queda cerca, la etapa llega hasta el pueblo.', 'La salida y la puesta de sol se calculan sin conexión, en la hora local del país.'],
    tour: 'ruta'
  },
  combustible: {
    what: 'Cuánto combustible gastarás, dónde conviene repostar y cuánto ahorras frente a llenar sin mirar precios. Incluye dónde hay combustible en el Sáhara y Mauritania.',
    steps: ['Indica con cuánto combustible sales.', 'Mira la tabla «Repostajes simulados»: es dónde y cuánto repostar.', 'Revisa «Dónde repostar»: el tramo más largo sin gasolinera segura debe caber en tu capacidad útil.', 'Mira «Autonomía por tramo»: en rojo, llegas por debajo de la reserva.', '«Agua y víveres»: lo que necesitáis para el tramo más largo sin dónde reponer, frente a lo que llevas (ponlo en Vehículo).'],
    tips: ['Capacidad útil = suma de depósitos − reserva.', 'El consumo depende del tipo de vía y, si la ruta tiene perfil de altura, de las subidas según el peso del vehículo: ajusta los factores en Vehículo con tus consumos reales.', 'Agua: si no pones tu cifra se usan 7,5 l por persona y día, el mínimo del Manual Esfera (organismo humanitario); en calor de desierto bebe más.'],
    tour: 'combustible'
  },
  presupuesto: {
    what: 'Presupuesto completo por categorías en tres hipótesis (optimista, probable, desfavorable), por país, y los parámetros que lo mueven.',
    steps: ['Revisa las categorías: combustible, peajes, ferris, visados, aduanas, seguros, vida, mantenimiento.', 'Ajusta las hipótesis optimista y desfavorable (multiplicadores de combustible, vida y km, y un colchón fijo).', 'Indica si tu Carta Verde cubre Marruecos y Túnez: si sí, se quita el seguro fronterizo.', 'Pon tus valores por defecto de comida y camping: se usan donde falte el dato del país.'],
    tips: ['Carta Verde = certificado internacional del seguro del coche; mira que «MA» y «TN» no estén tachados.', 'Las garantías (Carnet de Passage) no son gasto: se devuelven.', 'El tipo de cambio (oficial o paralelo) y los precios que se usan cuando falta el dato de un país están en Ajustes.'],
    tour: 'presupuesto'
  },
  calendario: {
    what: 'Fechas de entrada y salida de cada país según la fecha de salida y los días por país, con los límites de visado e importación del vehículo, y el clima que tendrás en esas fechas: calor, frío, lluvia, viento, sol para las placas, bochorno y harmattan.',
    steps: ['Pon la fecha de salida.', 'Ajusta los días por país en la pestaña Ruta.', 'Comprueba que no pasas de los días máximos del visado (en rojo). Si te pasas de los de importación del vehículo, el aviso sale en el Panel y el Presupuesto.', 'Mira «Clima en tus fechas»: ⚠ calor de 35 °C o más (rojo desde 40 °C) y ❄ noches de 3 °C o menos. Prueba otras fechas de salida para encontrar la mejor época.', 'Lluvia: días con 1 mm o más y litros por m² del mes. En zona seca pocos días bastan para que un cauce (oued) baje de golpe; con muchos días las pistas se embarran.', 'Viento: media del mes y días de viento fuerte (39 km/h o más). En un vehículo alto empuja de lado y sube el gasto de gasóleo.', 'Sol: horas de sol pico (kWh/m² al día) y lo que daría cada 100 W de placa solar, contando un 25 % de pérdidas.', 'Bochorno: índice de calor, cómo se siente la máxima con la humedad. Solo aparece cuando pasa de 32 °C y supera a la temperatura (en el desierto seco no pasa).'],
    tips: ['Si un país aparece dos veces (ida y vuelta), sus días se reparten a partes iguales.', 'Son medias de muchos años, no una previsión: antes de cada etapa mira la previsión real.', 'Máximas y mínimas vienen de la estación; lluvia, viento, sol y bochorno, de NASA POWER, un modelo con cuadrícula de unos 50 km (fiabilidad media): en la costa y la montaña puede fallar más.'],
    tour: null
  },
  fronteras: {
    what: 'Lista de trámites de cada frontera de la ruta, en orden: salida (policía, aduana, moneda), el paso fronterizo y entrada (visado, importación del vehículo, seguro, cambio de dinero, escolta).',
    steps: ['Ábrela antes de llegar a la frontera para tener a mano papeles y efectivo.', 'Marca cada paso al hacerlo; se guarda sin conexión.', 'Si un dato ha cambiado, corrígelo en Países y la lista se actualiza.'],
    tips: ['TVIP = permiso de importación temporal del vehículo: al salir hay que cancelarlo.', 'En Marruecos, Túnez y Argelia la moneda no se puede sacar: cambia lo justo y guarda los recibos.'],
    tour: null
  },
  escenarios: {
    what: 'Varias versiones del viaje para comparar coste, km, días y riesgos lado a lado.',
    steps: ['«Duplicar el activo» para probar un cambio sin tocar el original.', '«Nuevo desde ruta» crea uno desde la primera ruta base y abre Ruta para cambiarlo (o carga allí otra ruta base).', 'Pulsa «Activar» para usar uno; ★ marca el activo.'],
    tips: ['El porcentaje compara cada escenario con el activo.'],
    tour: null
  },
  gastos: {
    what: 'Apunta gastos e ingresos del diario activo y compáralos con lo previsto.',
    steps: ['Elige la partida (las de ingresos van al final de la lista), importe, moneda, país y forma de pago, y pulsa «Apuntar».', 'Marca 📍 si quieres guardar dónde fue; «✎ Partidas» lleva a Ajustes para crear las tuyas (por ejemplo «Camping»), renombrarlas, ocultarlas o fusionarlas, y ✎ en un apunte cambia su partida.', 'Si pones el cuentakilómetros o eliges «Noche aquí» (camping, área, libre…), ese día del Diario se rellena solo con los km, el tipo de noche, el sitio y la ubicación, sin pisar lo que ya hubieras puesto.', 'Si repostas, pon en «Datos del repostaje» los litros y si llenaste (márcalo solo si llenas) y, si puedes, el cuentakilómetros: con dos llenos sale tu consumo real (en Combustible) y los km pasan a Mantenimiento.', 'Mira la previsión final (cada gasto a su ritmo: día a día por días, combustible por km, pagos de golpe con lo previsto) y la desviación.'],
    tips: ['«Real/día» y «Previsto/día»: lo gastado en cada partida entre los días de viaje, frente a lo previsto en el escenario entre sus días.', 'Medias por día: cuentan todos los días entre el primero y el último con algo apuntado (gasto o día del diario), también los días sin gasto. Es la misma cuenta en Hoy, Gastos y Diario.', '«Día a día» es la media sin combustible ni pagos de golpe (ferris, visados, aduanas, seguros, peajes, mantenimiento): un lleno de 400 € el segundo día ya no la dispara. La previsión final de Gastos prevé el combustible por km y los pagos de golpe con lo previsto.', '📷 Foto del ticket: abre la cámara; la foto se reduce y se guarda en el móvil. Toca 📷 en la lista para verla.', 'Con conexión se usa el cambio oficial del día del gasto; sin conexión, el guardado, y se corrige solo la próxima vez que haya conexión. Si pones tu cambio, manda el tuyo.', 'Puedes copiar los gastos en CSV (texto separado por comas) para una hoja de cálculo.', '«Importar Excel o CSV» trae gastos antiguos (tus Excel, TripCoin u otra app): reconoce las columnas por su título, te deja corregirlas y enseña una muestra antes de importar. Las partidas que no existan se crean como propias.'],
    tour: 'gastos'
  },
  paises: {
    what: 'Ficha de cada país: moneda, combustible, visados, aduanas, seguros, carreteras, coste de vida, fronteras, ferris y lugares. Cada dato lleva fuente, fecha y estado.',
    steps: ['Elige el país.', 'Si un dato está mal o tienes uno mejor, despliega «Corregir con dato propio» y guárdalo: queda marcado como «usuario» y el original se conserva.', 'Edita ferris, fronteras y lugares o añade nuevos.', '«Seguridad» resume la recomendación de viaje del Ministerio de Asuntos Exteriores (MAEC) por zonas, con la fecha de la ficha y el enlace. Si el MAEC la actualiza, el Panel te avisa hasta que pulses «Vista».'],
    tips: ['Estados: confirmado, estimado, contradictorio (fuentes que no cuadran), pendiente (sin fuente) y usuario (tuyo).', 'Los datos con fuentes que se contradicen o de fiabilidad baja llevan el aviso «Dato dudoso» aquí y en los avisos del Presupuesto.', 'Tipos de fuente: A oficial, B organismo internacional, C empresa, D asociación, E viajeros, F estadística.', '«＋ País» añade un país que no está: rellena lo que sepas (combustible, visado, seguro, comida, camping…) con su fuente y el cálculo lo usa al momento; lo vacío queda pendiente.'],
    tour: 'paises'
  },
  vehiculo: {
    what: 'Datos de tus vehículos: medidas, consumo, depósitos, reserva y factores de consumo por terreno. Todos los cálculos usan el vehículo activo.',
    steps: ['Pulsa «＋ Añadir mi vehículo» y elige su tipo (o duplica el actual). El bus Xeito que sale la primera vez es solo un ejemplo.', 'Revisa tipo, combustible y si es 4x4: deciden qué precio de combustible se usa, cómo se calcula la ruta y los avisos de pista.', 'Pon el consumo de referencia en carretera convencional.', 'Escribe los depósitos separados por + (por ejemplo 300 + 100 + 100) y la reserva.', 'Ajusta los factores de terreno con tus consumos reales.'],
    tips: ['Los valores típicos de cada tipo son supuestos para no empezar de cero, no medidas: pon los tuyos.', 'Ruta como camión si pasa de 3,5 t de MMA (masa máxima autorizada) o de 3 m de alto; si no, como turismo.', 'Sin 4x4, los tramos de pista, arena o barro salen como aviso rojo.', 'Con MMA de más de 3.500 kg avisa del permiso C1; con caravana de más de 750 kg, del B96 o el B+E (en «Coche con caravana» la MMA es la del conjunto).', '«De alquiler»: avisa si la ruta lleva ferri o sale de la UE, porque muchas compañías no lo permiten.', 'Viñetas de Eslovenia y Bulgaria: entran en Peajes según el vehículo (la moto paga menos o nada), aunque solo pases por el país.', 'Noches: el % en camping, libre y hotel decide el alojamiento del presupuesto. Hotel = habitación doble por noche (una por cada 2 ocupantes); si el país no tiene precio, el de Ajustes.', 'Peaje en Marruecos: clase 1 coches y motos, 2 furgonetas, autocaravanas y coche con caravana, 3 camiones de más de 2 ejes. Si en la autopista te cobran otra, cámbiala.', 'Ferris: motos y coches se estiman con la relación entre clases de la tarifa oficial de La Méridionale (moto ≈ la mitad de un coche, autocaravana alta ≈ 2,65 coches).', 'Largo y alto cuentan para el precio de los ferris; alto, ancho y peso, para las rutas de camión.', 'Depósito de agua, agua por persona y día y días de víveres se usan en Combustible › Agua y víveres.'],
    tour: 'inicio'
  },
  enruta: {
    what: 'La pantalla del día durante el viaje: el viento y las tormentas de ahora y por delante, dónde estás, la siguiente parada, si llegas a la próxima gasolinera segura, la próxima frontera y el mantenimiento que toca. Avanza sola con el cuentakilómetros que apuntas en Hoy.',
    steps: ['Apunta el cuentakilómetros en Hoy (o en un repostaje): En ruta suma los km hechos desde la salida y pasa sola de tramo.', 'Si te desvías del plan, elige en «Estoy en» el tramo donde estás o pulsa «Llegué ▶»: desde ahí sigue contando con el cuentakilómetros.', 'Si sabes los litros que llevas, apúntalos; si no, se usa tu último lleno apuntado o, sin él, la simulación.', 'Mira el aviso de combustible: verde llegas con margen, naranja justo, rojo no llegas.'],
    tips: ['Se guarda por escenario y funciona sin conexión.', 'Viento y tormentas (la línea de arriba): rachas, tormentas y polvo de ahora y de las próximas 12 h aquí y hasta 150 km por delante, con semáforo según tu vehículo. Se renueva sola al abrir con conexión; «📍 Actualizar» usa el GPS; «Avisos oficiales» abre los del país.', '«Ver el tiempo»: previsión de 5 días en las próximas 4 paradas de Open-Meteo (gratis, sin clave) con rachas y polvo sahariano, y aviso de rachas fuertes, tormenta, polvo, 20 mm de lluvia, 40 °C o helada. Queda guardada para verla sin conexión.', 'Sin tramo elegido, se cuenta desde el último cuentakilómetros apuntado antes del día de salida (o el primero del viaje).', 'Un ferri no se da por cruzado hasta 30 km después del puerto, porque el cuentakilómetros no sabe si ya embarcaste: al bajar del barco, pulsa «Llegué ▶».', 'Litros estimados = los apuntados (a mano o el último lleno) − km hechos desde entonces × consumo medio de la ruta.', 'Autonomía = litros por encima de la reserva ÷ consumo medio de la ruta.', 'Sitios por delante: los 8 siguientes en los próximos 400 km (pernocta, agua… lo que elijas tocando la línea de iconos), con los km hasta su altura en la ruta y el desvío. 📍 lo abre en OsmAnd o tu app de mapas. Salen de OpenStreetMap y se guardan para usarlos sin conexión.'],
    tour: 'enruta'
  },
  hoy: {
    what: 'Todo lo del día en una pantalla: apuntar cada gasto en dos toques y guardar los km, dónde dormís y la nota del día. Va al diario activo.',
    steps: ['Escribe el importe (la moneda es la del país en el que estás) y, si quieres, una nota.', 'Toca la partida (Gastos de vida, Combustible…): queda apuntado al momento. Las que más usas salen primero.', 'En «Más» están el país, la forma de pago, la foto del ticket, la ubicación, los litros del repostaje y los ingresos.', 'Al final del día, en «El día», pon el cuentakilómetros, dónde dormís (📍 toma la ubicación) y una nota, y pulsa «Guardar día». Si vuelves a guardarlo, se corrige; no se duplica. Con el cuentakilómetros, En ruta avanza sola.', 'Abajo ves lo apuntado ese día y puedes borrar un apunte con ✕.', '«Guardar y enviar parte» guarda el día y lo manda a quien elijas (WhatsApp, SMS, correo) con dónde dormís, el mapa y los km. Para que te sigan en directo, usa la ubicación en tiempo real de Google Maps, Buscar de Apple o WhatsApp.'],
    tips: ['Acceso directo: mantén pulsado el icono de la app en Android y elige «Apuntar hoy».', 'Cambia la fecha arriba para apuntar lo de ayer. Desde Diario, ✎ abre aquí cualquier día pasado para corregirlo.', 'Con conexión se usa el cambio oficial del día; sin conexión, el guardado, y se corrige solo después.', 'Los km del cuentakilómetros también ponen al día Mantenimiento.', 'Medias del viaje: el día que miras frente a la media, la última semana y lo previsto en el escenario, en total y por partida.', 'Medias por día: cuentan todos los días entre el primero y el último con algo apuntado (gasto o día del diario), también los días sin gasto. Es la misma cuenta en Hoy, Gastos y Diario.', '«Día a día» es la media sin combustible ni pagos de golpe (ferris, visados, aduanas, seguros, peajes, mantenimiento): un lleno de 400 € el segundo día ya no la dispara. La previsión final de Gastos prevé el combustible por km y los pagos de golpe con lo previsto.', 'l/100 km reales: método de lleno a lleno (dos repostajes marcados «lleno»; los parciales de en medio suman sus litros, y si un repostaje no lleva cuentakilómetros se usa el de esa noche en Hoy). En «Día a día» salen en el día en que se cierra cada tramo; lo repostado un día no es lo gastado ese día.'],
    tour: null
  },
  diario: {
    what: 'Diario de cada viaje: los km de cada día, dónde dormís, cuánto gastáis e ingresáis, con gráficos que configuras tú y exportación a Excel.',
    steps: ['Elige el diario o crea uno con «＋ Diario» (uno por viaje).', 'Cada día se apunta en Hoy (Viaje › Hoy): gastos, km, noche y nota. Para corregir un día pasado, toca ✎ en la lista de días: se abre Hoy con esa fecha.', 'Los gastos e ingresos van al diario activo, se apunten en Hoy o en Gastos.', 'En Gráficos elige qué ver (gastos, ingresos o balance), cómo agrupar (partida, país, día, semana, mes, forma de pago) y la medida (total, € por día o %). «＋ Gráfico» añade otro.', '«Excel» descarga días, apuntes y resumen por país para analizarlos.', 'En «Ruta recorrida», «Trazar por carretera» pide a OSRM los tramos que falten (al abrir la app con conexión se trazan solos hasta 30).'],
    tips: ['Km del día = cuentakilómetros de hoy − el del último día apuntado.', 'Gasto por km y combustible por km salen de los km del diario.', 'Día a día: gasto, combustible, km y l/100 km de cada día, más la media de los últimos 7 días y el día más caro.', 'Medias por día: cuentan todos los días entre el primero y el último con algo apuntado (gasto o día del diario), también los días sin gasto. Es la misma cuenta en Hoy, Gastos y Diario.', '«Día a día» es la media sin combustible ni pagos de golpe (ferris, visados, aduanas, seguros, peajes, mantenimiento): un lleno de 400 € el segundo día ya no la dispara. La previsión final de Gastos prevé el combustible por km y los pagos de golpe con lo previsto.', 'l/100 km reales: método de lleno a lleno (dos repostajes marcados «lleno»; los parciales de en medio suman sus litros, y si un repostaje no lleva cuentakilómetros se usa el de esa noche en Hoy). En «Día a día» salen en el día en que se cierra cada tramo; lo repostado un día no es lo gastado ese día.', 'El cuentakilómetros del día también pone al día Mantenimiento.', '«Ruta recorrida» une en orden todas las ubicaciones guardadas (📍 de los gastos y de las noches) y, con conexión, la traza por carretera: compara sus km con el cuentakilómetros y avisa si no cuadran. En el Mapa es la capa «Ruta recorrida»; el GPX la lleva a OsmAnd.', '«Compartir con otro móvil»: «Enviar este diario» lo manda (sin fotos) por WhatsApp, correo, etc.; en el otro móvil, «Recibir un diario» añade solo lo que falta, sin duplicar ni borrar.'],
    tour: 'diario'
  },
  papeles: {
    what: 'Documentos del viaje con su caducidad: pasaportes, permisos, ITV, seguro, Carta Verde, vacunas... Avisa si alguno caduca antes de volver o con poco margen.',
    steps: ['Pon la fecha de caducidad de cada documento y de quién es.', 'Añade una foto: queda guardada en el móvil por si lo pierdes.', '«＋ Documento» añade los que falten.'],
    tips: ['Muchos países piden pasaporte con 6 meses de validez al entrar: el margen se cuenta desde el final del viaje.', 'Las fotos de documentos entran en la copia de seguridad «con fotos».']
  },
  mantenimiento: {
    what: 'Avisos de mantenimiento por kilómetros del vehículo activo, con el plan del manual Iveco y los recambios de cada tarea. Te dice qué toca antes de salir y en qué km del viaje. Abajo, «Recambios y talleres»: concesionarios Iveco, talleres de camión y tiendas de recambios de cada país, con su fuente.',
    steps: ['Apunta los kilómetros del cuentakilómetros de hoy.', 'En cada tarea pon a qué km (y fecha) se hizo por última vez.', 'Al hacer una tarea, pulsa «Hecho hoy».', 'Mira «Toca durante el viaje»: en qué km y tramo vence cada tarea y qué recambios llevar.', 'En «Recambios y talleres» elige el país (primero salen los de tu ruta). «Buscar en OpenStreetMap» trae, con conexión, los talleres de camión y tiendas de recambios que haya en el mapa libre (OSM) y los guarda para usarlos sin conexión.'],
    tips: ['Plan H = uso gravoso o todo terreno; R = carretera (manual, pág. 3-4).', 'MI, M2 y M3 son los servicios del manual Iveco: MI el básico (aceite y filtros), M2 añade prefiltro y controles, M3 cambia fluidos de transmisión, frenos y refrigeración.', 'Con gasóleo de más de 0,5 % de azufre el manual manda cambiar el aceite a la mitad de km.', 'Todo es editable: intervalos, recambios y tareas propias.', 'Los vehículos que no son el camión empiezan con un plan orientativo de su tipo (moto, coche, furgoneta, caravana…): intervalos habituales supuestos, no del fabricante. Cámbialos por los de tu manual.', '«Buscar talleres» busca en OpenStreetMap talleres de camión, de coche o de moto según el vehículo activo.', 'IANS (Iveco Assistance Non-Stop) es la asistencia 24 h de Iveco: 00800 48326 000, gratis desde Europa.', 'Corrige cualquier taller o añade los tuyos con «＋ Taller propio»: quedan en tu copia de seguridad.', '«Dato dudoso» marca los talleres en los que las fuentes no coinciden o no estamos seguros: llama antes de ir.']
  },
  datos: {
    what: 'Estado de la base de datos, actualización con conexión, datos pendientes, desactualizados e histórico de cambios.',
    steps: ['Pulsa «Actualizar ahora» con conexión para traer divisas, km reales, gasolineras y sitios útiles de la ruta y la última base de datos.', 'Revisa «Pendientes de investigar» y «Desactualizados» antes de salir.'],
    tips: ['Desactualizados = datos más viejos de lo recomendable (7 días para divisas, 30 para combustible, 180 para el resto).', 'Copias de seguridad, conexiones, apariencia y versión de la app están en Ajustes (⚙️ arriba a la derecha).'],
    tour: 'datos'
  },
  ajustes: {
    what: 'Cómo se ve y se comporta la app: apariencia, pantallas del menú, valores de cálculo, servicios en línea, perfiles, sincronizar con otro móvil, copias de seguridad, instalación, apoyar la app y versión.',
    steps: ['«Apariencia»: modo claro, oscuro o como el sistema del móvil; se guarda en este móvil.', '«Menú»: deja solo las pantallas que usas, con un perfil (Planificar desde casa, De viaje, Solo gastos) o casilla a casilla. No borra datos; «Todo» lo vuelve a mostrar. Los bloques de consulta de cada pantalla se quitan desde su «?» («Ocultar este bloque») y vuelven desde aquí.', '«Cálculos»: tipo de cambio oficial o paralelo, y los precios que se usan cuando falta el dato de un país.', '«Servicios en línea»: pega la clave gratuita de OpenRouteService para la ruta de camión; la tabla dice qué servicio respondió y cuándo, o el error, y «Probar conexiones ahora» los prueba todos. «Dirección de los mapas propios» se deja vacía salvo que los mapas cambien de sitio.', '«Perfiles»: «Empezar de cero» crea un perfil vacío y guarda el que usabas; vuelves a él eligiéndolo en «Perfil en uso». Cada perfil tiene sus viajes, gastos, vehículos y ajustes. «Borrar este perfil» lo borra para siempre (si es el único, la app queda como recién instalada).', '«Sincronizar con otro móvil»: para viajar dos con los mismos datos. Cada uno pulsa «Enviar mis datos», se lo manda al otro (WhatsApp, Quick Share, Bluetooth) y el otro lo abre con «Recibir datos»: se juntan los cambios y los borrados de los dos, sin internet.', 'Descarga una copia de seguridad antes de viajar y de vez en cuando («con fotos» incluye las de los tickets). Si cambias de móvil, usa «Restaurar copia»: lo que había se guarda aparte y «Deshacer» lo recupera. La copia no lleva la clave de OpenRouteService.', '«Datos en el móvil»: si los datos están protegidos frente a borrados por falta de espacio, cuánto ocupan y los errores apuntados; «Avisar del fallo» los manda con tu mensaje.', 'Versión nueva de la app: se descarga sola con conexión, pero no se instala hasta que pulsas «Actualizar» en el aviso. En «Acerca de» ves tu versión, puedes «Buscar actualizaciones» y en «Novedades» qué cambió en cada versión; el aviso tiene «Qué trae» para verlo antes de actualizar.', '¿Una idea, algo que falla, un dato mal o un texto mal traducido? «💡 Sugerir o avisar de un fallo», en «Acerca de», lo envía por correo o al foro. También está al final de cada ayuda «?», en los datos de Países y en los avisos de error.', '«☕ Apoya Viajar»: la app es gratis y sin anuncios; si te ayuda, invita a un café al autor. Si tienes un código de apoyo, se pega ahí; se comprueba en el móvil sin conexión, y sin él todo funciona igual.'],
    tips: ['La copia guarda vehículos, escenarios, diario, gastos, papeles y tus correcciones de datos.', 'El tipo de cambio paralelo solo cambia algo en los países que lo tienen en la base (Argelia, Libia).'],
    tour: 'datos'
  },
  foro: {
    what: 'Foro de la comunidad de viajeros: noticias de la ruta (fronteras, pistas, gasóleo), opiniones e ideas para la app. Necesita conexión.',
    steps: ['Desde cualquier pantalla, el botón 💬 de arriba trae aquí.', 'Mira los últimos temas aquí mismo; toca uno para leerlo en el foro.', 'Para escribir, toca «Abrir el foro» y crea una cuenta gratuita. Se abre el foro completo (leer, responder, crear temas, avisos y, si administras, su panel); con la app instalada sale encima de ella y se vuelve con ✕.', '«＋ Tema nuevo» abre directamente el formulario de tema nuevo, con la etiqueta de tu tipo de vehículo ya puesta (salvo camión o bus, donde eliges «camiones» o «buses»).', 'En el foro, cada tema lleva una etiqueta obligatoria con cómo se viaja (motos, campers, todoterrenos 4x4, camiones, buses…), que hace de «subforo». «Temas de…» lleva a los del tipo de tu vehículo activo; se cambia en Vehículo.', 'En Fronteras, Países, Mantenimiento, Mapa (sitios útiles), Ruta, Vehículo y Diario hay un enlace 💬 a la categoría del foro de ese tema y, al lado, «Solo…» con los temas de esa categoría para tu tipo de vehículo.', 'Para una idea para la app o un fallo, «💡 Sugerir o avisar» deja elegir entre el foro (público) y el correo (privado).'],
    tips: ['Lo que escribes en el foro es público y lo guarda el servicio del foro (Discourse), no esta app: no pongas datos personales ni dónde duermes si no quieres que se sepa.', 'Lee las normas antes de publicar; un mensaje que las incumpla se denuncia con la bandera del propio mensaje.', 'Sin conexión la pestaña solo avisa: el foro no se guarda en el móvil.']
  },
  guia: null,
  ayuda: null
};

/** Contenido de la ayuda de una pestaña (se muestra en el panel del botón «?» de la cabecera). */
export function helpContent(tab) {
  const h = HELP[tab];
  return html`<h2>❓ Ayuda</h2>
    ${h ? html`<p>${h.what}</p>
    <ol>${h.steps.map(s => html`<li>${s}</li>`)}</ol>
    ${h.tips.length ? html`<p class="small"><b>Trucos:</b></p><ul class="small">${h.tips.map(s => html`<li>${s}</li>`)}</ul>` : ''}` : html`<p>Guía de uso, tutoriales y glosario.</p>`}
    <p class="small muted">Cada bloque de la pantalla tiene su propio <b>?</b> con qué es y cómo se usa.</p>
    <div class="row">${h?.tour ? html`<button class="sm pri" data-help="tour" data-t="${h.tour}">▶ Ver tutorial</button>` : ''}
      <a class="btn sm" href="#ayuda" data-help="close" data-goto="ay-${tab}">📖 Ayuda completa</a>
      <a class="btn sm" href="#guia" data-help="close">Guía y tutoriales</a><button class="sm" data-help="close">Cerrar</button></div>
    ${feedbackLine()}`;
}

/** Punto de la Ayuda completa al que ir al abrirla (id de su ancla), o null. */
export const helpTarget = {id: null};

/** Ventana de ayuda: los enlaces a la Ayuda completa la abren en el punto de este bloque o pantalla. */
function showHelp(content, onTour) {
  showPanel(content, onTour);
  document.getElementById('helpPanel').addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (!b) return;
    if (location.hash === '#ayuda') { e.preventDefault(); document.getElementById(b.dataset.goto)?.scrollIntoView(); }
    else helpTarget.id = b.dataset.goto;
  }, true);
}

/** Abre la ayuda de la pantalla actual. */
export const openHelp = (tab, onTour) => showHelp(String(helpContent(tab)), onTour);

/** Abre la ayuda de un bloque (botón «?» con data-hq). */
export function openItem(id) {
  const x = item(id);
  if (x) showHelp(String(itemContent(x, blockToggle(id))));
}
