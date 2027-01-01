# Novedades

Qué cambia en cada versión de la app, de la más nueva a la más antigua. La app enseña esta lista en Ajustes › Acerca de › «Novedades» y, cuando hay una versión nueva esperando, en el aviso «¿Actualizar?» («Qué trae»).

Cómo se escribe (lo comprueba `npm test`):
- Cada versión nueva de `package.json` tiene aquí su apartado, arriba del todo: `## x.y.z · AAAA-MM-DD`.
- Debajo, una línea por cambio, empezando por `- `, contada para quien usa la app (qué ve o qué puede hacer), no para quien lee el código. Al final, entre paréntesis, el PR: `(PR 63)`. La app no enseña esa referencia.
- Si dos PR llegan con la misma versión, el segundo sube la suya y mueve su apartado arriba.
- Los cambios que no tocan la app (solo mapas o datos publicados por los workflows) van en la versión que estaba al fusionarlos.

## 2.379.0 · 2027-01-01
- Hoy, «El día»: todo a la vista, sin «Más». El sitio, el país, «📍 Donde estoy», «📷 Añadir fotos» y la nota salen seguidos, y «Guardar día» va al final. (PR 316)
- Al apuntar un gasto, en Hoy y en Gastos, «Más» separa las otras partidas (al tocar una, queda apuntado) de los datos opcionales. (PR 316)
- En Hoy, apuntar un gasto ya no borra lo que tenías a medio escribir en «El día», ni al revés. También puedes dejar vacío el sitio o la noche de un día ya guardado. (PR 316)

## 2.378.0 · 2027-01-01
- «Mis vehículos» y «Mis diarios» funcionan como «Mis rutas»: una lista con su resumen; toca uno y pasa a usarse. (PR 315)
- Siempre se dice «ruta»: la pantalla Escenarios se llama ahora «Comparar rutas». (PR 315)
- Elegir país es igual en todas partes: los de tu ruta primero y el resto por zonas. (PR 315)
- Fotos: en tickets, papeles, el día y los puntos marcados eliges entre cámara y galería, y puedes añadirla, verla, cambiarla o borrarla más tarde. (PR 315)
- «📍 Donde estoy» se llama y avisa igual en toda la app, también cuando no hay GPS. (PR 315)

## 2.377.0 · 2027-01-01
- Apuntar, crear y corregir se hace siempre en la misma ventana, con «Guardar» y «Cancelar»: gastos, repostajes, averías, tareas, papeles, talleres, diarios, vehículos y datos de Países. Hasta «Guardar» no se crea ni se cambia nada. (PR 314)
- Para corregir algo, toca su línea y «✎ Editar». Un gasto sale igual en Hoy y en Gastos, y ahí puedes cambiarlo todo: importe, moneda, fecha, litros, cuentakilómetros, noche, quién pagó… (PR 314)
- «Hecho hoy», en Mantenimiento, abre la ventana ya rellena para añadir el coste o el taller. Si luego corriges el coste del arreglo, cambia también en Gastos. Las tareas ya se pueden renombrar. (PR 314)

## 2.376.0 · 2027-01-01
- Datos de enero al día: precio del gasóleo y de la gasolina en la Unión Europea, Marruecos, Mauritania, Túnez y Egipto, visados y su coste, ferris a Marruecos, Túnez y Argelia, y 12 fichas de seguridad del Ministerio de Asuntos Exteriores. (PR 313)
- Aviso rojo si tu ruta pasa por Guerguerat: Exteriores no recomienda ir por tierra de Marruecos a Mauritania. (PR 313)

## 2.375.0 · 2027-01-01
- Cada ruta es ahora un viaje entero: lleva su diario, sus gastos, su presupuesto («Dinero disponible» y cómo duermes) y su vehículo. Al elegir otra, cambia todo; al volver, sigue como estaba. (PR 312)
- Lo que ya tenías apuntado no se mueve solo: la app te pregunta una vez de qué ruta es, en Hoy, Gastos y Diario. Si no son de ninguna, los dejas aparte. (PR 312)
- En «✎ Editar» de un gasto puedes pasarlo a otra ruta. (PR 312)

## 2.374.0 · 2027-01-01
- Visado de Mongolia y Bielorrusia al día: las dos han prorrogado la entrada sin visado de hasta 30 días, al menos hasta el 31-12-2027. En Mongolia sale como dato dudoso, porque las fuentes no coinciden en la fecha final. (PR 311)

## 2.373.0 · 2027-01-01
- El cuentakilómetros es uno solo: puesto en Hoy, en un repostaje o en Mantenimiento, cambia en todas partes, también en En ruta. Si corriges uno mal escrito, se corrige en todas. (PR 310)
- La misma ficha para cualquier punto del mapa y de las listas: «🎯 Ir aquí», «＋ Añadir a la ruta» y, en «⋯», guardarlo en «Mis sitios», avisar al grupo o abrirlo en tu app de mapas. Ahora también en gasolineras, fronteras, paradas y avisos del grupo. (PR 310)
- Borrar se hace siempre igual: dice «Borrar» y pregunta antes, también al volver al dato original. Puedes borrar los ferris, pasos y lugares que añadiste. (PR 310)

## 2.372.0 · 2027-01-01
- Nueva pantalla «Guardar y compartir», arriba de Ajustes: guardar una copia, pasar a otro móvil, enviar el viaje a alguien y abrir un archivo. «Abrir un archivo» reconoce cuál es (copia, diario, viaje, GPX, gastos…) y te dice qué va a cambiar antes de hacerlo. (PR 309)
- La ficha de cada país se lee en cuatro preguntas: seguridad, entrar, conducir y dinero. Cada una responde sin abrirla (días de visado y de aduana, precio del combustible, cambio) y lo tuyo está en «Mis datos propios». Toca un dato para corregirlo o avisar de un error; la fuente sigue siempre a la vista. (PR 309)

## 2.371.0 · 2027-01-01
- «＋ Nueva ruta» lleva siempre a la misma pantalla, elijas lo que elijas: nombre, salida y llegada, paradas de en medio, fecha y días. Solo cambia lo que viene relleno, y hasta «Crear ruta» no se guarda nada. (PR 308)
- Cada ruta tiene su propia fecha de salida: cambiarla en una ya no cambia las demás. Las que tienes conservan la de ahora. (PR 308)

## 2.370.0 · 2027-01-01
- Capa nueva «Pistas de esquí» en Mapa › Mapas y pistas: guarda las estaciones que quieras, una a una, y verás sus pistas con nombre y color y sus remontes, también sin conexión. Salen las cercanas a tu ruta y puedes buscar cualquier otra por su nombre. (PR 305)
- Eliges qué se ve: esquí alpino, remontes, esquí de fondo, y travesía y raquetas. (PR 305)

## 2.369.0 · 2027-01-01
- Apuntar un gasto en dos toques, en Hoy y en Gastos: importe, moneda y las 4 partidas que más usas; lo demás está en «Más». «El día» pide solo el cuentakilómetros y dónde dormís, y la lista de apuntes ocupa una línea por gasto, que se abre al tocarla, con «Editar» y «Borrar». (PR 306)
- Presupuesto sin multiplicadores: lo probable, si va bien y si va mal arriba, una línea por partida (sin las de 0 €) y los márgenes en palabras, como «gastos de vida, 10 % menos». Las casillas están en «Ajustar», en dos grupos. (PR 306)
- En ruta abre con «Ahora»: la siguiente parada, si llegas con el combustible, la próxima frontera y el tiempo de hoy, sin abrir nada. Debajo, «Dormir aquí», «Sitios cerca» y «Emergencia», y todo lo demás en «Más». En el plan de regreso, lo primero es el número de emergencias. (PR 306)
- Vehículo empieza por lo imprescindible: 8 datos (tipo, combustible, largo, ancho, alto, MMA, consumo y depósitos). El resto está en «Más datos», y lo que aún lleva el valor típico de tu tipo de vehículo sale marcado como «típico». (PR 306)

## 2.368.1 · 2027-01-01
- Al cambiar de ruta, «Apuntar gasto», Gastos, el historial de Mantenimiento y la calculadora de cambio proponen el país de salida y la moneda de la ruta nueva, no los del viaje anterior. (PR 307)
- Un gasto ya apuntado se puede corregir entero: en Gastos › Apuntes, «✎ Editar» cambia el importe, la moneda, el país, la partida, la fecha, el pago y la nota. (PR 307)
- Al elegir el país de un gasto, los de tu ruta salen los primeros y se propone su moneda. (PR 307)

## 2.368.0 · 2027-01-01
- Botón «Mis rutas» en Ruta: enseña todas las que tienes, con sus km y días. Toca una y toda la app pasa a usarla. (PR 304)

## 2.367.0 · 2027-01-01
- La ruta de esquí en Andorra es ahora para coche normal: cinco días, uno para ir y otro para volver, con parada en Pina de Ebro, y cuatro noches de hotel o apartamento en El Tarter. Si pones tu máximo de km al día, manda el tuyo. (PR 303)

## 2.366.0 · 2027-01-01
- «＋ Nueva ruta» tiene tres botones, cada uno con una línea que lo explica: «Ruta vacía», «Copiar la actual» y «Una ya hecha». (PR 302)

## 2.365.0 · 2027-01-01
- «Preparar sin conexión», un solo bloque en Mapa y en En ruta: dice qué falta guardar y lo baja todo con un botón, que enseña los MB y por dónde va. Los mapas y sitios de otros países están dentro, en «Elegir otros países». (PR 300)

## 2.364.0 · 2027-01-01
- Ruta nueva en «＋ Nueva ruta» › «Usar esta ruta»: esquí en Andorra, de Madrid a El Tarter y vuelta, con parada en el área de servicio de Pina de Ebro. Su ficha dice dónde se puede dormir y qué equipo de invierno piden. (PR 301)
- En una ruta de esquí, la ficha y Calendario recomiendan los meses de la temporada, no los de mejor tiempo. (PR 301)
- Andorra ya no sale con el visado pendiente para el pasaporte español: no hace falta. (PR 301)

## 2.363.0 · 2027-01-01
- Combustible pasa de once bloques a tres: «Tu plan» (cuánto cuesta, dónde paras y qué prefieres), «Comparar planes» y «Más detalle» (autonomía, agua, convoy, países y consumo real). No se pierde ningún dato. (PR 299)

## 2.362.0 · 2027-01-01
- Los títulos plegados ya dan la respuesta: a la derecha sale lo que cuesta el viaje, los km, las etapas, si llegas con el combustible o qué te falta para ir sin conexión, sin abrir nada. Todo sigue plegado al entrar. (PR 298)

## 2.361.0 · 2027-01-01
- «＋ Nueva ruta», en Ruta y en Escenarios: empieza con tus paradas (la app te pregunta de dónde sales y a dónde vas) o elige una ruta ya hecha. La que tenías no se toca. (PR 297)
- En una ruta nueva, el nombre y los días por país salen solos, hasta que los cambies. (PR 297)
- Con la ruta vacía, Ruta enseña solo lo que hace falta para empezar. (PR 297)

## 2.360.0 · 2026-12-26
- «Descargar precios» dice que está descargando y cuántos MB lleva, y al acabar avisa de qué países han llegado y cuáles no. (PR 294)
- Con poca cobertura, la descarga de los precios ya no se corta al minuto: sigue mientras vayan llegando datos. (PR 294)

## 2.359.0 · 2026-12-26
- ⛽ Precio de cada gasolinera también en Eslovenia, Islandia y Reino Unido, con el precio del surtidor y en euros: el plan de repostajes y el presupuesto usan las más baratas a menos de 10 km de tu ruta, y el Mapa las enseña. (PR 293)
- El aviso de precios de Combustible y Presupuesto dice, país a país, qué datos son oficiales, cuáles no y cuáles no están, y por qué. (PR 293)

## 2.358.0 · 2026-12-26
- ⛽ De serie, el combustible se calcula con las gasolineras más baratas a menos de 10 km de tu ruta en España, Francia e Italia, también entre parada y parada. Un aviso en Combustible y en Presupuesto dice qué precios se usan, de qué día son y dónde se usa la media del país. (PR 292)
- Los precios de las gasolineras de España vuelven a funcionar: el Ministerio cambió su dirección y no llegaban. Ocupan unos 12 MB: se bajan solos con wifi, o cuando pulses «Descargar precios». No cuentan las gasolineras solo para socios. (PR 292)
- En «Comparar opciones», el mapa enseña también las gasolineras de carretera de cada plan. (PR 292)

## 2.357.0 · 2026-12-26
- ⛽ Combustible: elige cómo repostar. Lo más barato, pocas paradas o llenar siempre, y cada botón dice cuánto ahorras y cuántas paradas haces en tu ruta. (PR 291)
- 🗺️ «Comparar opciones»: marca casillas y ve en qué se diferencian los planes, en dinero, paradas y sobre un mapa. «Usar este» elige uno. (PR 291)
- Marca los países o las paradas donde no quieres repostar y el plan se rehace. Si sin ellos no llegas, te lo dice. (PR 291)
- En España, Francia e Italia, el plan puede usar el precio de la gasolinera más barata cerca de cada parada en vez de la media del país. (PR 291)
- «Ruta de gasolineras» (antes «Repostajes simulados»): hasta dónde te da cada repostaje, qué paradas te saltas y qué ahorras. Toca la gasolinera para abrirla en tu app de mapas. (PR 291)
- El ahorro dice qué países cruzas sin repostar, con combustible de dónde y cuánto te ahorras en cada uno. (PR 291)
- El plan prueba todas las combinaciones de paradas y encuentra siempre la más barata; en moto y coche el repostaje mínimo se adapta al depósito. (PR 291)

## 2.356.0 · 2026-12-25
- 🔧 Plan de mantenimiento orientativo para todos los tipos de vehículo y todas las marcas: faltaba el de los camiones, y el camión camper lleva ahora el de un camión. Con un Iveco puedes cambiarlo por el del manual del Eurocargo. (PR 290)
- Ninguna sección desaparece sin decir por qué: si le falta algo (la ruta, un apunte, un plan…), deja su título con una línea que dice qué hace falta. En bici o a pie, Combustible y consumo explican que sin motor no hacen falta. (PR 290)
- En ruta y Fronteras, sin paradas, llevan un botón para ir a Ruta. (PR 290)
- En Países, las categorías sin datos dicen que no los hay; en Mantenimiento, dónde buscar talleres de tu marca. (PR 290)

## 2.355.0 · 2026-12-24
- 🗺️ En el mapa del Panel, del Cuaderno de ruta y de Mapa, un tramo estimado que haces de ida y de vuelta ya sale discontinuo. Antes parecía continuo, como si tuviera kilómetros reales. (PR 289)
- Al bajar por una pantalla, la pestaña activa ya no queda pegada al borde de arriba. (PR 289)
- El botón «⋯» ya no se queda solo en una línea en Avisos del grupo, Copia de seguridad y Vehículo activo. (PR 289)
- Todos los bloques que se despliegan llevan el mismo triángulo, también en iPhone, donde salía muy pequeño. (PR 289)
- En iPhone con Safari 26, la franja de la hora toma el color de la cabecera. (PR 289)

## 2.354.0 · 2026-12-24
- 🔒 Nueva página pública con la política de privacidad, en los cinco idiomas: qué se guarda en tu móvil, qué sale y a quién le llega, cómo borrarlo y tus derechos. Está en Ajustes › Privacidad y en Acerca de. (PR 288)
- «Qué sale de tu móvil, servicio a servicio» es más completo: dice también cuándo se manda tu posición, el trozo de mapa que miras y la fecha de un gasto. (PR 288)

## 2.353.0 · 2026-12-24
- 🚧 «Comprobar la ruta» (alturas, anchos, largos y pesos máximos, vías prohibidas, solo 4x4 y vados) ya no depende de los servidores públicos de OpenStreetMap: usa los archivos propios que se renuevan cada mes. Si fallan, los pide como hasta ahora. (PR 287)
- La lista de restricciones dice de qué fecha son los datos. (PR 287)
- Las entradas y los caminos de servicio privados pueden no avisarse. (PR 287)

## 2.352.0 · 2026-12-24
- 📴 Nuevo en Mapa, «Sitios sin conexión»: guarda países enteros (sitios útiles, gasolineras y talleres) y búscalos sin cobertura, aunque cambies de ruta. Dice lo que ocupa cada uno y de qué fecha son los datos, y se quitan cuando quieras. (PR 286)
- ⛽ Las gasolineras de zonas escasas y los talleres por país salen también de los archivos propios; los servidores públicos de OpenStreetMap quedan de reserva. (PR 286)
- En países con muchos talleres, la búsqueda guarda primero los de tu marca y los más cercanos a tu ruta, y dice cuántos hay en total. (PR 286)

## 2.351.0 · 2026-12-24
- ⛺ Los sitios útiles de la ruta (campings, agua, vaciado, hoteles, talleres…) ya no dependen de los servidores públicos de OpenStreetMap, que a menudo están saturados: la app baja unos archivos propios, solo los de los países de tu ruta, que se renuevan cada mes. (PR 285)
- Si esos archivos no se pueden bajar, los pide a los servidores públicos como hasta ahora. (PR 285)
- Para buscar sitios, tu ruta ya no sale del móvil, y la lista dice de qué fecha son los datos. (PR 285)

## 2.350.0 · 2026-12-23
- 🛰️ El fondo «Satélite» del mapa no sale por ahora: la forma en que se usaba no cumplía las condiciones de Esri. Volverá con una clave gratuita. Si lo tenías elegido, verás el callejero o el mapa propio. (PR 282)
- La búsqueda de sitios, talleres y límites en OpenStreetMap ya no usa el servidor de VK, empresa sancionada por la Unión Europea. Quedan dos servidores. (PR 282)

## 2.349.0 · 2026-12-23
- 📢 En «Aviso para el grupo», los 11 tipos de aviso ya no se pisan: salen en dos columnas, con su icono y su texto enteros. «Vale durante» ocupa una sola línea y «Cancelar» ya no queda suelto. (PR 281)
- Lo mismo en «Avisar a OpenStreetMap» y en los perfiles del menú (Ajustes): con letra grande o en pantallas estrechas, algún texto se salía de su botón. (PR 281)

## 2.348.0 · 2026-12-22
- Los créditos del mapa son iguales en todos los mapas: una línea pequeña abajo a la derecha, que ya no tapa el mapa ni la escala. Tócala para verlos enteros. (PR 278)
- En el mapa a pantalla completa, la escala y los créditos quedan encima de las pestañas de abajo; antes se escondían detrás. (PR 278)

## 2.347.0 · 2026-12-22
- 🗺️ Con mala cobertura, una zona del mapa o del relieve que no llegaba se quedaba en blanco hasta cerrar y volver a abrir el mapa. Ahora se vuelve a pedir sola mientras la miras y aparece al volver la conexión; lo que ya se veía no se borra. (PR 277)
- ⏹ En iPhone, el toque en «Parar» la grabación ya no se pierde si justo cambia el número de km. (PR 277)

## 2.346.0 · 2026-12-22
- Actualizar la app gasta menos de la mitad: solo baja los textos de tu idioma (y los del español, que son los originales), y los datos de países y fronteras solo cuando cambian. (PR 270)
- Instalarla por primera vez también gasta la mitad, y si una actualización se corta sigue por donde iba en vez de empezar de cero. (PR 270)
- Antes de bajar mapas de 10 MB o más con datos móviles o con el ahorro de datos, pregunta (en Android; en iPhone no se puede saber). (PR 270)
- «Descargar las de mi ruta» y «¿Listo para desconectar?» bajan solo los mapas de las zonas por las que pasas, no los de todo el país: de Algeciras a Tánger ya no entra Canarias. Las que quedan fuera lo dicen en la lista y se bajan una a una. (PR 270)
- Para cambiar a otro idioma hace falta conexión la primera vez; si no la hay, lo dice. (PR 270)
- Si la pantalla se actualiza mientras eliges un archivo o haces una foto (vuelve la cobertura, por ejemplo), ya no se pierde: vale para pistas, copias, tiques, fotos y papeles. (PR 270)
- Al añadir un país, los mapas detallados que ya tienes no piden «Actualizar»: se renuevan todos cada tres meses. (PR 265)

## 2.345.0 · 2026-12-22
- El aviso de mapas sin descargar ya no tapa la pantalla: al empezar a navegar, una línea («Te faltan 2 mapas de tu ruta») con «Descargar», que dice cuánto ocupan, y «Ahora no». Tocando la línea ves cuáles son. (PR 263)
- Sale hasta que contestas, una vez por viaje, y otra solo si la ruta pasa a necesitar otros mapas; si te quedas sin cobertura antes, te lo dice y te los ofrece al volver la conexión. Al salir de Navegar se quita. (PR 263)
- Cuenta solo los mapas de las zonas por las que pasa la ruta, no los de todo el país: de Algeciras a Tánger ya no pide el de Canarias. (PR 263)
- Todos los avisos breves ocupan dos líneas como mucho y usan el ancho de la pantalla; si el texto es más largo, «Ver todo» lo abre. (PR 263)
- En Navegar y en el mapa a pantalla completa los avisos breves quedaban escondidos detrás y solo se veían al salir: ahora salen encima, sin tapar «Llegué». (PR 263)
- En modo oscuro, «Ahora no» del aviso de versión nueva se lee bien. (PR 263)

## 2.344.0 · 2026-12-22
- 📖 Cuaderno de ruta más cómodo: sale con todo desplegado. En el móvil, las cifras van en una fila y el mapa, bajo (⛶ lo agranda), y al abrirlo ya se ve el viaje y no solo cifras y mapa. En el ordenador o la tableta, un índice arriba lleva a cada apartado, y el mapa va junto a las etapas y se queda a la vista al bajar por ellas (en la tableta, tras las etapas). Al imprimir, el mapa sigue saliendo grande. (PR 272)

## 2.343.0 · 2026-12-22
- ⏱ Horas de visita por parada: al tocar un tramo, «Visita (h)» apunta cuánto tiempo pasas en su parada de llegada. Las etapas lo cuentan (cada hora quita a ese día lo de una hora al volante); si no cabe, el día acaba allí y el resto de la visita va a la mañana siguiente. Sale en el tramo plegado, en cada etapa y en el paquete del viaje. (PR 275)

## 2.342.2 · 2026-12-22
- 🗺️ Al salir de Navegar o cerrar un mapa ya no aparece a veces el aviso de que algo ha fallado, y con mala cobertura el relieve que no llega deja de llenar el registro de errores de Ajustes. (PR 274)

## 2.342.1 · 2026-12-22
- 🧭 Navegar: lo que abren las capas, 📍 Marcar (tipo, foto y voz) y ⋯ sale en una hoja opaca abajo, con botones grandes y ✕, en vez de apretado y transparente dentro del mapa. Igual en horizontal, tablet, ordenador, «Sin mapa» y con guantes. En Planificar, la lista de capas va con los colores del tema. (PR 273)

## 2.342.0 · 2026-12-22
- ⛔ Evitar por tramo: al tocar un tramo de la ruta, «Evitar» deja que solo ese tramo evite autopistas o peajes (o nada), aunque toda la ruta diga otra cosa. Plegado, el tramo lo dice; «Como toda la ruta» lo quita. Al partir un tramo, los dos nuevos evitan lo mismo, y el paquete del viaje lo lleva. (PR 271)

## 2.341.0 · 2026-12-22
- 📱 Repaso de todas las pantallas en el móvil. Mantenimiento ya no enseña «<b>» en «Próximo a los…»; en Mapa, cada pista importada tiene su nombre y sus datos a todo el ancho; el aviso de seguridad del Cuaderno de ruta y las cifras de «¿De dónde sale cada dato?» van en su propia línea; y las partidas al apuntar, en 3 columnas, con «Combustible» entero. (PR 267)
- 🔢 Los números, siempre con el decimal de tu idioma, también dentro de los campos (Vehículo, Presupuesto, Países, Ajustes). El cambio ya no repite la moneda («10,95 MAD/EUR»), la gráfica del Diario pone «14 dic» y cada gasto enseña su importe y la equivalencia en euros sin partirlos. (PR 267)
- ✎ Más sitio para escribir: buscador de paradas, nombres, notas de varias líneas en Papeles y Países, y recambios. En Ajustes › Partidas, «Fusionar en…» pasa a su «⋯». El botón «Desplegar todo» y las flechas son más pequeños, y en Datos cada «Coste del visado» dice de qué pasaporte es. (PR 267)

## 2.340.0 · 2026-12-22
- 📋 Una pantalla con una sola sección, como el Roadbook de Mapa o el Foro, la abre ya desplegada: plegada parecía vacía. El resto sigue saliendo plegado al entrar. (PR 266)
- 📖 El Cuaderno de ruta se abre también desde la pantalla Ruta, arriba, junto al nombre del escenario (además de en el Panel). (PR 266)

## 2.339.0 · 2026-12-22
- 🧭 Navegar se abre mucho antes con conexión: el mapa prepara solo las zonas que se ven, y no las de todos los países a la vez. También se nota al abrir el Mapa. (PR 269)

## 2.338.0 · 2026-12-22
- ⚒️ Soldador y 🔵 AdBlue: dos categorías nuevas al buscar sitios útiles por la ruta (en «＋ N más»). Soldador: talleres de soldadura y cerrajería metálica de OpenStreetMap, para arreglar un chasis, un soporte o un enganche roto. AdBlue: gasolineras que lo venden (el aditivo de muchos diésel modernos); una gasolinera con GLP y AdBlue sale en las dos. (PR 268)

## 2.336.0 · 2026-12-22
- 🔎 Buscar sin conexión en lo guardado: «Añadir parada» busca también en lo que tienes en el móvil (lugares, ★ Mis sitios, también por su nota, sitios útiles descargados o de iOverlander, también por categoría como «agua» o «taller», puntos de tus pistas y viñetas de tus roadbooks), sin tildes ni mayúsculas. Sin conexión es lo único que busca; con ella, salen unos pocos debajo de los de OpenStreetMap. Cada resultado lleva 🎯 Ir aquí. (PR 264)

## 2.335.0 · 2026-12-22
- 🧭 Navegar con viñetas grandes y mapa: la siguiente parada y ⋯ ✕ van pegados arriba del todo, y el aviso «Pantalla apagada=no GPS», con el ⚠️ más pequeño, en el borde de abajo del mapa, en la misma línea que los créditos (al tocarlos se ven enteros). Sin barras de desplazamiento grises y sin que asome nada bajo Anterior/Llegué. (PR 262)

## 2.334.0 · 2026-12-22
- Por dentro: repaso del código de los países nuevos (piezas comunes para las fichas de Exteriores, los costes de vida y la lista de la UE y Schengen, avisos del plan por país en una tabla, mapa sin conexión que se genera más rápido) y pruebas que vigilan que cada país tenga teléfonos de emergencia, zona horaria y revisión automática de seguridad. No cambia nada de lo que ves. (PR 261)

## 2.333.0 · 2026-12-22
- Rusia, Bielorrusia y Ucrania, con moneda, gasóleo, visado, aduanas, seguro, coste de vida, fronteras y el aviso de Exteriores, pero sin rutas: el MAEC aconseja valorar no viajar a Rusia y no viajar a Ucrania bajo ninguna circunstancia, y la UE prohíbe llevar a Rusia y Bielorrusia turismos de más de 1.900 cm³, híbridos y eléctricos: el plan lo avisa en rojo. (PR 260)
- Mapa sin conexión ligero de los tres países; Kaliningrado cuenta como Rusia y Crimea como Ucrania, y la hora del sol sigue los once husos de Rusia. (PR 260)

## 2.332.0 · 2026-12-22
- Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria y Yemen, con moneda, gasóleo, visado, aduanas, seguro, coste de vida y el aviso de Exteriores, pero sin rutas: el MAEC pide aplazar el viaje a los tres del Golfo y desaconseja los otros cinco. (PR 259)
- Sus fronteras, con su estado (Israel con el Líbano y Siria, y Yemen, cerradas), los teléfonos de emergencia, los drones en el Líbano (con permiso del Ministerio de Defensa) y el mapa sin conexión. (PR 259)
- La libra siria y el rial yemení se quedan con el cambio de la base: los servicios de cambio en línea dan otra libra u otro rial. Baréin entra en la lista de la UE para volver con mascota sin análisis de la rabia. (PR 259)

## 2.331.0 · 2026-12-22
- China, con su moneda, gasóleo, visado (30 días sin visado hasta finales de 2028), aduanas, seguro, coste de vida, talleres, drones, clima y el aviso de Exteriores. (PR 258)
- Con vehículo propio, China solo se cruza con una agencia china y un guía todo el viaje: el plan lo avisa en cuanto la ruta pasa por China, y también si tu vehículo mide 6 m o más. (PR 258)
- Peajes estimados de las autopistas chinas por ejes, con su fuente. (PR 258)
- Dos rutas de ejemplo con agencia: por el Pamir (Osh … Kashgar … Khunjerab … Passu) y de Mongolia al Mekong (Ulán Bator … Pekín … Kunming … Luang Prabang). (PR 258)

## 2.330.0 · 2026-12-22
- Sudeste asiático: Tailandia, Malasia, Laos, Camboya, Vietnam e Indonesia, con su moneda, gasóleo, visados, aduanas, seguro, coste de vida, talleres, drones, clima y los avisos de Exteriores. (PR 257)
- Tres rutas base nuevas: Malasia y Tailandia (Kuala Lumpur … Bangkok), Tailandia y Laos (Bangkok … Vientián) y Laos y Camboya (Vientián … Angkor). Cada ficha empieza con el aviso de Exteriores. (PR 257)
- Tailandia solo deja entrar un vehículo extranjero con el permiso FVP, que pide una agencia; la frontera entre Tailandia y Camboya está cerrada, así que a Camboya se entra desde Laos. (PR 257)
- Vietnam e Indonesia, solo con datos: Vietnam no reconoce el permiso de conducir internacional español y a Indonesia solo se llega en barco. (PR 257)

## 2.329.0 · 2026-12-22
- 🧭 Navegar con viñetas grandes y mapa: arriba, la siguiente parada (sin el país) y ⋯ ✕; a la derecha, una columna con 📍 Marcar, ⏺ Grabar, capas y ◎, todos de 40 px y con el mismo estilo (en pantallas bajas, de dos en dos para que quepa ◎). El aviso de la pantalla apagada va pequeño abajo a la izquierda. Igual en horizontal y en tablet, por el ancho del mapa. (PR 256)

## 2.328.0 · 2026-12-22
- ▸ Al entrar en cualquier pantalla, todas sus secciones salen plegadas, solo con su título: toca la que quieras ver. Siguen abiertos los avisos, el cuentakilómetros de Mantenimiento y cualquier sección con algo urgente (reserva, regreso atrasado, papel caducado, mantenimiento vencido). (PR 254)

## 2.327.0 · 2026-12-22
- ✎ La flecha grande de cada viñeta (en 4x4 y moto) se cambia en «Editar viñetas › ✎ Flecha del cruce»: por dónde sigues (y de 15 en 15°), los otros caminos y rotonda; «↺ Automática» vuelve a la de la pista. Va con la viñeta y en el archivo del roadbook. (PR 255)
- ★ «Guardar como símbolo» guarda también tu flecha, aunque la viñeta no tenga texto: tus flechas, en «Mis símbolos» (Xeito Pro). (PR 255)

## 2.326.0 · 2026-12-22
- 🛕 Tres países nuevos en el subcontinente indio: India, Nepal y Pakistán, con gasóleo, cambio, visados, Carnet de Passages, peajes, coste de vida, talleres y teléfonos de emergencia. Ninguno tiene Carta Verde. (PR 253)
- ⚠️ El aviso de Exteriores sale claro: en Pakistán, «buena parte del territorio no es seguro», Baluchistán totalmente desaconsejado y el tramo de la carretera del Karakórum entre Abbottabad y Gilgit «especialmente desaconsejable», con un aviso en rojo en el plan si tu ruta pasa por él; en la India y Nepal, las zonas que conviene evitar, también en los avisos del plan. (PR 253)
- 🗺️ Tres rutas base nuevas: el Rajastán en dos semanas (Delhi, Agra, Jaipur, Udaipur), de Delhi a Katmandú por Varanasi, Lumbini, Pokhara y Chitwan, y la carretera del Karakórum de Lahore a Hunza, con el aviso al principio de su ficha. Con mapas sin conexión y clima. (PR 253)
- 🛂 Fronteras: Sunauli entre la India y Nepal, Wagah cerrada desde 2025 y Taftan con Irán, desaconsejado. Drones prohibidos en Pakistán, requisados en la India y con registro en Nepal. (PR 253)

## 2.324.0 · 2026-12-22
- 🗺️ Navegar con mapa: el aviso «La pantalla se apaga: sin GPS» va sin marco y la barra de arriba es más fina y más pegada al borde. (PR 252)
- ⬆️ En vertical con las viñetas grandes, todos los botones del mapa van arriba del todo en dos filas: ◎, el aviso, ⋯ y ✕; la siguiente parada, capas, 📍 y ⏺. ⋯ ✕ y 📍 ⏺ van alineados y más pequeños (40 px), y tu posición queda por debajo de ellos, sin taparse. (PR 252)

## 2.323.0 · 2026-12-22
- 🕌 Cuatro países nuevos en Oriente Medio: Jordania, Arabia Saudí, Emiratos Árabes Unidos y Omán, con gasóleo, cambio, visados, aduanas, seguro de cada país (ninguno tiene Carta Verde), coste de vida, talleres IVECO y teléfonos de emergencia. El aviso de Exteriores, que pide aplazar el viaje a los cuatro por el conflicto regional, sale en cada uno. (PR 250)
- 🗺️ Dos rutas base nuevas: Jordania en diez días (mar Muerto, Petra, Wadi Rum y Áqaba) y Emiratos y Omán en dos semanas y media (Dubái, Mascate, Sur, las dunas de Wahiba y Nizwa), con sus fichas, mapas sin conexión y clima. (PR 250)
- 🛂 Fronteras de Jordania con Arabia Saudí (Durra), de Arabia Saudí con los Emiratos (Al Batha) y con Omán (la carretera del Empty Quarter), de los Emiratos con Omán (Hatta) y el ferri de Nuweiba a Áqaba desde Egipto. (PR 250)
- 🚁 Drones: en Omán, sin permiso, cárcel; en Jordania, solo con permiso previo; en los Emiratos, registrándolos en la aviación civil. Las mascotas que vuelven de los Emiratos no necesitan el análisis de anticuerpos de la rabia. (PR 250)

## 2.322.0 · 2026-12-22
- 📱 Navegar en vertical con las viñetas grandes cabe entero sin deslizar, también con letra grande: las viñetas se reparten el alto que queda, sin encoger el km ni el dibujo. En pantallas bajas salen dos por delante. (PR 251)
- ◀ ▶ para pasar de viñeta van a los lados de «Siguiente casilla», separados de «◀ Anterior» y «Llegué ▶» (las paradas). La siguiente parada sube arriba y ya no tapa ◎. (PR 251)
- Lejos de la pista, «Siguiente casilla» dice «—» en vez de «0,00 km». (PR 251)

## 2.321.0 · 2026-12-22
- Por dentro: los cálculos del modo conducción (dónde estás, llegar con luz, hora de dar la vuelta y avisos por voz) pasan a su propio archivo, con más pruebas. No cambia nada de lo que ves. (PR 248)

## 2.320.0 · 2026-12-21
- 📦 La app baja solo los datos de los países que usas: siempre los de Europa occidental, y los de cada otra región (UE, Balcanes, norte de África, ruta de la seda, Asia oriental, Norteamérica…) cuando una ruta pasa por ella. Así la primera carga y cada actualización pesan menos, aunque la app tenga más países. (PR 249)
- ⚙ Ajustes › Regiones de datos: qué regiones tienes en el móvil, cuánto pesa cada una y casillas para bajar otras aunque no estén en tus rutas (para consultarlas sin conexión). (PR 249)
- 🌍 En Países, un país de una región que aún no tienes lo dice y trae un botón para bajarla. (PR 249)

## 2.319.0 · 2026-12-21
- 📋 Roadbook más sencillo: a la vista solo «✎ Editar viñetas» e «🖨️ Imprimir»; lo demás (rollo, PDF, crear viñetas automáticas, guardar o abrir una copia, GPX para otro GPS y borrar mis viñetas) en «⋯», con frases completas. (PR 243)
- 🔘 Mismos iconos para lo mismo en toda la app: 💾 guardar, 📂 abrir, 📤 enviar, ✕ borrar y ↻ actualizar; los botones que eran solo un dibujo (📍, ☆, 🎬, 📷) ya dicen qué hacen. (PR 243)
- ⋯ Pistas, sitios, partidas de gasto, apuntes de Gastos y copias de seguridad: lo de cada fila, en su «⋯». Si abajo no cabe, el menú se abre hacia arriba. (PR 243)

## 2.318.0 · 2026-12-21
- 🐎 Mongolia: gasóleo, cambio, exención de visado de 30 días en 2026, aduana sin Carnet de Passages, seguridad, clima y mapas sin conexión, cada dato con su fuente. Ruta base nueva de tres semanas desde Ulán Bator por Jarjorin, Tsetserleg y el lago Jövsgöl. (PR 240)
- 🇮🇷 Irán, solo con datos y avisos: el Ministerio de Asuntos Exteriores (MAEC) desaconseja completamente viajar. Carnet de Passages obligatorio, visado previo, tarjetas extranjeras que no funcionan, drones prohibidos y el cambio de la calle con el cambio «Paralelo» de Ajustes. Sin ruta base. (PR 240)
- 🛂 Fronteras de Irán con Armenia (Agarak – Norduz), Turquía (Gürbulak – Bazargan) y Turkmenistán, y la de Azerbaiyán, cerrada. (PR 240)

## 2.317.0 · 2026-12-21
- 📦 Paquete del viaje: en Mapa › OsmAnd, Organic Maps y archivos GPX, «Guardar paquete del viaje» hace un archivo con la ruta del escenario (paradas, tipo de vía, noches, peajes y ferris que pusiste, días por país) y las pistas que se ven, con sus puntos, su ruta y su roadbook, para repetir el viaje o pasárselo a otra persona. No lleva nada tuyo: ni gastos, ni diario, ni vehículo, ni notas, ni horas, ni fotos. «Abrir paquete» lo crea como escenario nuevo sin tocar los tuyos. (PR 247)

## 2.316.0 · 2026-12-21
- 🧭 GPX con ruta (rte): el GPX del escenario lleva también las paradas en orden como ruta, para OsmAnd, Garmin o Kurviger, que recalculan el camino. Al importar un GPX con ruta de otra app (Kurviger, Calimoto…), la ruta se guarda aparte de la pista, sale en Mapas y pistas («ruta de N puntos»), vuelve a salir en su GPX y «→ Paradas» la usa en su orden. (PR 246)

## 2.315.0 · 2026-12-21
- ✔ Comprobada por mí: en Mapa › Mapas y pistas, cada pista se puede marcar como recorrida por ti hoy, y en el editor del roadbook, cada viñeta como vista sobre el terreno (con su día). Lo que grabas sale ya marcado. En la tabla del roadbook y en Navegar, la viñeta lleva un ✔. Es tuyo: no viaja en el archivo de roadbook ni en el GPX que pasas a otra persona, ni al sincronizar con un compañero. (PR 245)

## 2.314.0 · 2026-12-21
- 🌊 Vados: en Vehículo › Medidas y peso puedes poner la altura de vadeo de tu vehículo (la del manual). Cada vado de una pista y de la ruta se compara con la profundidad que dice OpenStreetMap: más hondo, rojo; casi a tu límite o sin profundidad conocida, ámbar «mira antes». Salen en la lista de la pista, como un círculo en el mapa y, en Navegar, el siguiente por delante. Con convoy manda el que menos vadea. (PR 244)

## 2.313.0 · 2026-12-21
- ↪ El dibujo del cruce dice lo mismo que el texto: las viñetas propuestas en un giro van en la esquina, no 100 m antes o después (con el ruido del GPS el dibujo salía recto). El viaje de ejemplo se rehace solo con sus viñetas bien puestas. (PR 242)
- 📱 Navegar en vertical con el roadbook grande y mapa: 📍 Marcar y ⏺ Grabar, solo con su icono arriba a la derecha; la siguiente parada, en una línea abajo (no tapa tu posición); los créditos del mapa, en una línea que se despliega al tocarla; ⋯ y ✕ del mismo tamaño. (PR 242)

## 2.312.0 · 2026-12-21
- 🚦 ¿Apta para mi vehículo?: en Mapa › Mapas y pistas, cada pista dice cuántos km son aptos, dudosos o no aptos para tu vehículo y por qué (estado del firme, tipo de pista, ancho del camino, gálibo, peso, acceso y «solo 4x4»). Lo que el mapa no dice queda «sin dato». En el mapa, los trozos dudosos y no aptos van en ámbar y rojo, y en Navegar sale el siguiente. (PR 241)
- 🗺️ Los caminos de OpenStreetMap junto a una pista se encuentran también en rectas largas sin puntos en medio, y una acera junto a la carretera ya no se toma por el camino. (PR 241)

## 2.311.0 · 2026-12-21
- ↩ Al salirte de la pista que sigues, Navegar pregunta «¿Y ahora?»: volver a la pista por lo más corto, seguir hasta su siguiente punto sin volver al que te saltaste o no avisar hasta que vuelvas. (PR 238)
- 🎯 Ir aquí: toca un punto del mapa, un sitio o una parada y Navegar te dice hacia dónde girar y a cuántos km está en línea recta, también sin conexión y fuera de camino. Con conexión, «🛣 Por carretera» calcula el camino para tu vehículo y lo pinta a rayas. (PR 238)

## 2.310.0 · 2026-12-21
- 🏁 Viñetas grandes en moto y 4x4: Navegar enseña el roadbook como uno de rally (DMD2), con el km total enorme, su número, el parcial en recuadro, el dibujo del cruce, el texto y el CAP; debajo, a cuántos km está la próxima. En horizontal, el parcial, la brújula y lo demás van a la izquierda; con mapa, el mapa queda a un lado. (PR 239)
- ⚙ En Ajustes › Modo conducción eliges qué se ve en cada viñeta grande (número, parcial, dibujo, texto, nota, CAP, coordenadas, la próxima y la que acabas de pasar) y cuántas a la vez. (PR 239)
- ✍️ El editor de viñetas ya no enseña el dibujo del cruce con vehículos que no lo usan (como en la tabla y en Navegar: solo moto y 4x4). (PR 239)

## 2.309.0 · 2026-12-21
- 📷 Las fotos del diario se guardan con buena calidad para el libro impreso: hasta 2560 px (antes 1280) y con la fecha y el GPS de la foto dentro del archivo. (PR 235)
- 🗂 Ajustes › Fotos del diario: puedes guardar también el original tal cual, dentro de la app (va en la copia con fotos) o en una carpeta del móvil que eliges (Chrome y Edge), donde sigue aunque borres la app. (PR 235)
- 💾 Junto a las fotos y en Ajustes sale cuánto ocupa la app y cuánto le deja el navegador, y avisa si queda poco sitio. El libre real del móvil solo lo dicen sus ajustes (Almacenamiento). (PR 235)

## 2.308.0 · 2026-12-21
- 🏔️ Cinco países nuevos de la ruta de la seda: Kazajistán, Uzbekistán, Kirguistán, Tayikistán y Turkmenistán. Gasóleo, cambio, visado, aduana, seguro de cada país, tasas de entrada de Turkmenistán, seguridad, clima, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 230)
- 🗺️ Ruta base nueva: Asia central en unas siete semanas desde Almaty, con el lago Issyk-Kul, Song-Kul, Taskent, Samarcanda, Bujará y Jiva. (PR 230)
- 🚁 Los drones no entran en Uzbekistán; Turkmenistán solo con visado de tránsito de 5 días o con agencia. (PR 230)

## 2.307.0 · 2026-12-21
- 🔎 Revisión del roadbook antes de salir: al editar, la app señala giros fuertes de la pista sin viñeta, flechas que dicen el lado contrario, viñetas casi encima de otra, tramos largos sin ninguna, propuestas sin revisar y viñetas sin texto. «Ver» va a la viñeta y «＋ Añadir» pone la que falta. (PR 236)

## 2.306.0 · 2026-12-21
- ▸ Al volver a una pantalla, sus bloques salen otra vez como vienen de serie (los secundarios, plegados), aunque los abrieras la última vez. Lo que abres o pliegas, también los grupos por país, vale mientras sigues en ella. (PR 237)

## 2.305.0 · 2026-12-21
- 👆 Listas más limpias: en Diario toca un día para corregirlo, en Gastos toca un apunte para cambiar su partida y en Mantenimiento toca un apunte del historial para editarlo; borrar queda en su «⋯», en rojo. (PR 234)
- 🧾 Mantenimiento: un solo «＋ Apuntar avería o arreglo» (eliges el tipo dentro) y «💾 Guardar en Excel». (PR 234)
- ⇄ Escenarios: «＋ Escenario ▾» para copiar el activo o empezar desde una ruta base; usar o borrar cada uno, en el «⋯» junto a su nombre. (PR 234)
- 🚚 Vehículo: duplicar y borrar, en el «⋯» junto a «＋ Añadir mi vehículo». (PR 234)
- ✎ «Partidas» ya no va entre las partidas de Hoy, sino debajo; Diario › Ruta recorrida y Datos, con un botón principal y el resto en «⋯». (PR 234)

## 2.304.0 · 2026-12-21
- ⏺ Viñetas al grabar: en Navegar, mientras grabas, 📍 Marcar y luego «📋 Viñeta» (giro, peligro, vado…) con su peligro (! a !!!), foto y nota de voz. Al parar, la pista grabada trae su roadbook hecho. (PR 233)
- 📷 Al seguir un roadbook, Navegar enseña la foto y la nota de voz de la siguiente viñeta antes de llegar. (PR 233)

## 2.303.0 · 2026-12-21
- 🔘 Botones más claros: lo que no hace falta a la vista va en un menú «⋯» con frases completas, y borrar queda el último y en rojo. (PR 232)
- 🗺️ Paradas: cada parada lleva solo «⋯» (ver en el mapa, subir, bajar, recortar, vuelta circular y quitar); «Ordenar ▾» junta invertir, ida y vuelta y menos km. (PR 232)
- 📢 Avisos del grupo: cada aviso con su «⋯» (abrir en la app de mapas, enviar solo ese y quitar); «Pegar avisos recibidos», en el «⋯» de arriba. (PR 232)
- ⛺ Sitios útiles: hoteles, talleres, GLP y los demás menos usados, plegados en «＋ N más» hasta que eliges alguno. (PR 232)
- 🧭 Navegar: arriba solo ✕ y «⋯», con «Sin mapa», la voz y los datos de la pantalla escritos. (PR 232)

## 2.302.0 · 2026-12-21
- 🖨 Roadbook en papel: en Mapa › 📋 Roadbook, Imprimir lo saca en A4 con el dibujo de cada cruce, km, parcial, peligro, nota y CAP (gratis). Desde el diálogo se guarda también en PDF. (PR 227)
- 🧻 Rollo de 148 mm para los portarrollos de moto y 4x4, y 📄 PDF con las coordenadas y la foto de cada casilla (Xeito Pro). (PR 227)

## 2.301.0 · 2026-12-21
- ▸ Países: al cambiar de país ya no se abre un apartado de datos que no abriste. Cada categoría (Seguros, Visados…) se recuerda por su nombre; antes, por su puesto en la lista. (PR 231)
- ▾ «Desplegar todo» y «Plegar todo» valen solo mientras estás en la pantalla: al volver, sale como la dejaste y no con todo abierto. Lo que abres o pliegas tocando un título se sigue recordando. (PR 231)
- 🧹 Al actualizar, todas las pantallas vuelven a salir plegadas como de serie, una sola vez: lo que dejó abierto «Desplegar todo» no se distinguía de lo que abriste tú. (PR 231)

## 2.300.0 · 2026-12-21
- 🎓 Cada tutorial guiado trae «Con el viaje de ejemplo»: lo abre y sigue el tutorial con datos de muestra, sin tocar los tuyos. (PR 229)
- 📷 Los días del viaje de ejemplo traen fotos dibujadas, así ves cómo quedan en el Diario y en el Libro del viaje. (PR 229)
- 🔄 Si ya tenías abierto el viaje de ejemplo, se pone al día solo al abrir la app tras una versión nueva (antes solo cambiaba al día siguiente). (PR 229)

## 2.299.0 · 2026-12-21
- 🇬🇪 Tres países nuevos de la ruta de la seda: Georgia, Armenia y Azerbaiyán, en una región nueva, Cáucaso y Asia central. Gasóleo, cambio, visado, aduana, seguro obligatorio georgiano y armenio, impuesto ecológico armenio, seguridad, clima, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 228)
- 🚧 Azerbaiyán tiene cerradas sus fronteras terrestres: la app lo avisa y ninguna ruta base entra. (PR 228)
- 🗺️ Ruta base nueva: Georgia y Armenia en unas siete semanas desde Ankara, con Svanetia, Kazbegi, el lago Sevan y Ereván. (PR 228)
- ⛽ Combustible: si en tu ruta llenar sale mejor que el plan optimizado (ida y vuelta con la última gasolinera más cara), la simulación propone llenar y el ahorro ya no sale negativo. (PR 228)

## 2.297.0 · 2026-12-21
- 🗺️ El viaje de ejemplo trae ahora una pista por las dunas de Merzouga con su roadbook a medio revisar: viñetas con peligro (! a !!!) y nota, y giros propuestos por el generador esperando ✓ Vale o ✕ Descartar. Ábrelo en Mapa › 📋 Roadbook y prueba a editarlo. (PR 225)
- 📍 También puntos marcados por el camino y un paseo a pie grabado, colgado de un día del Diario. (PR 225)

## 2.296.0 · 2026-12-21
- 🇯🇵 Dos países nuevos fuera de Europa: Japón y Corea del Sur, en una región nueva, Asia. Gasóleo, cambio, visado, Carnet de Passages y seguro obligatorio japonés, peajes de autopista según tu vehículo, seguridad, clima, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 226)
- 🗺️ Ruta base nueva: Japón y Corea del Sur en unos tres meses, de Hokkaidō a Kyūshū y con el ferri Fukuoka–Busan. (PR 226)
- 🐕 Drones, radio y perros también para Japón (el perro necesita análisis de rabia y esperar 180 días). (PR 226)

## 2.295.0 · 2026-12-21
- ✍️ Dibujo del cruce: en 4x4 y moto, cada viñeta del roadbook lleva su dibujo como en un roadbook de rally (llegas desde abajo, la flecha es por dónde sigues y las líneas finas, los otros caminos de OpenStreetMap). Sale en la tabla, en el editor y en Navegar. (PR 224)
- ★ Mis símbolos (Xeito Pro): ☆ guarda una viñeta (icono, texto y peligro) para ponerla otra vez en un toque; viajan con tus ajustes. (PR 224)

## 2.294.0 · 2026-12-21
- 🇷🇴 Siete países nuevos: Rumanía, Moldavia, Chipre, Malta, Liechtenstein, Mónaco y San Marino, con gasóleo, cambio, visado, rovinieta rumana y viñeta moldava, seguridad, clima, equipo obligatorio, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 223)
- 🗺️ Ruta base nueva: Rumanía y Moldavia en unas cinco semanas, por Transilvania, Maramureș y Bucarest. (PR 223)
- ⛴ Ferris nuevos a Malta (Pozzallo–La Valeta) y a Chipre (El Pireo–Limasol), según el largo de tu vehículo. (PR 223)
- 🛂 Moldavia pide la Carta Verde (la app pregunta si la tuya la cubre) y cuenta 90 días en 180; Mónaco y San Marino, sin controles, van como Schengen. La viñeta moldava suma la del remolque. (PR 223)

## 2.293.0 · 2026-12-21
- 🎓 Viaje de ejemplo para aprender: «Ver un viaje de ejemplo» (en Ayuda › Tutoriales, Ajustes › Perfiles y al acabar el primer uso) abre un viaje inventado a Marruecos que va por el día 9. Trae ruta con noches, diario con gastos en euros y dírhams, repostajes, presupuesto, papeles que caducan, fronteras marcadas, mantenimiento con una avería, convoy con un segundo vehículo, gastos repartidos entre cuatro y avisos del grupo. (PR 219)
- 🔒 Va en un perfil aparte: tus datos no se tocan. Arriba, «Volver a mi perfil» te devuelve a ellos y «Empezar de nuevo» deja el ejemplo como al principio. (PR 219)

## 2.292.0 · 2026-12-21
- 🧭 Navegar con tus viñetas: la siguiente cambia al PASARLA, no al acercarte, así que dos cruces seguidos no se saltan; un salto del GPS (túnel, ida y vuelta) no la mueve. Aviso una vez al acercarte, con su peligro. (PR 222)
- ◀ ▶ y el mando (↑ ↓) mueven las viñetas a mano; en Ajustes › Modo conducción eliges avanzar con el GPS y a mano, solo con el GPS o solo a mano. (PR 222)

## 2.291.0 · 2026-12-21
- 🇵🇱 Siete países nuevos: Polonia, Chequia, Eslovaquia, Hungría, Lituania, Letonia y Estonia, con gasóleo, cambio, visado, viñetas (también para moto y autocaravana de más de 3,5 t), autopistas privadas polacas, seguridad, clima, equipo obligatorio, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 221)
- 🗺️ Dos rutas base nuevas: Europa del Este (Polonia, Chequia, Eslovaquia y Hungría) y el Báltico hasta Tallin, con el ferri Tallin–Helsinki. (PR 221)

## 2.290.0 · 2026-12-21
- 🗺 Cruces de OpenStreetMap en el roadbook: en ⚙️ Generar viñetas, «Descargar cruces de OpenStreetMap» trae, con conexión y una vez, los caminos junto a la pista. El generador sabe entonces dónde hay un cruce y si sigues recto, giras o tomas una bifurcación, y avisa de rotondas, vados, puentes, túneles, barreras y cambios de firme. Se guarda con la pista y funciona sin conexión. (PR 220)
- 🔎 Lo que sale del mapa lleva «OSM» y la fecha de descarga; un giro sin cruce cerca queda como Dudoso, porque es una curva. (PR 220)

## 2.289.0 · 2026-12-21
- 🇳🇴 Cuatro países nuevos: Noruega, Suecia, Finlandia e Islandia, con gasóleo, cambio, visado, peajes (AutoPASS, tasas de Estocolmo y Gotemburgo, tasa por km islandesa), seguridad, clima, equipo obligatorio, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 217)
- 🗺️ Dos rutas base nuevas: Escandinavia y el Cabo Norte, e Islandia con el ferri de Smyril Line desde Dinamarca. (PR 217)
- ⛴ Ferris nuevos a Noruega, Finlandia e Islandia y el puente de Øresund en peajes, según el largo de tu vehículo. (PR 217)

## 2.288.0 · 2026-12-21
- ⚙️ Generar viñetas: en Mapa › 📋 Roadbook, la app propone las viñetas de la pista que sigues según un perfil (Rally, Aventura, Overland, Carretera o Senderismo; de serie, el de tu vehículo): salida, llegada, puntos, gasolineras, giros y «Sigue» cuando pasan muchos km sin nada. Funciona sin conexión. (PR 216)
- 🔎 Cada propuesta dice su confianza (Seguro, Probable o Dudoso): un giro brusco suele ser un cruce y uno suave, una curva de la carretera. Revísalas con ✓ Vale o ✕ Descartar, o «Aceptar las seguras»; generar otra vez no toca lo ya revisado. (PR 216)

## 2.287.0 · 2026-12-21
- 🇩🇪 Seis países nuevos: Alemania, Bélgica, Países Bajos, Luxemburgo, Dinamarca e Irlanda, con gasóleo, cambio, visado, peajes y zonas ambientales (pegatina verde alemana, registro en Bruselas, Amberes y Gante), seguridad, clima, equipo obligatorio, fronteras y mapas sin conexión. Cada dato con su fuente. (PR 215)
- 🗺️ Dos rutas base nuevas: Europa central en un mes (París, Bruselas, Ámsterdam, Copenhague por el puente de Storebælt, Berlín y Múnich) e Irlanda en dos semanas con el ferri Bilbao–Rosslare. (PR 215)
- ⛴ Ferris nuevos Bilbao–Rosslare, Cherburgo–Rosslare, Holyhead–Dublín y Puttgarden–Rødby, y el puente de Storebælt en peajes, según el largo de tu vehículo. (PR 215)
- 🐕 Con perro a Irlanda, Reino Unido, Finlandia, Malta o Noruega, Papeles avisa del tratamiento contra la tenia de 1 a 5 días antes de entrar. (PR 215)

## 2.286.0 · 2026-12-21
- ✏️ Roadbook editable: en Mapa › 📋 Roadbook, «Hacer editable» convierte las casillas de la pista que sigues en tus viñetas. Cambia km, icono, texto, peligro (! a !!!) y nota; añade, duplica o borra, con deshacer y rehacer. La pista (el GPX) no se toca. (PR 214)
- 📌 Si le das la vuelta a la pista o cambia, la app lo avisa y «Recolocar» pone cada viñeta en su sitio por su posición. (PR 214)
- 📂 El roadbook se guarda en un archivo con su pista para otro móvil u otra persona, y sale en GPX con las viñetas como puntos para otras apps. Navegar enseña tus viñetas con su peligro y su nota. (PR 214)

## 2.285.0 · 2026-12-21
- 🏍️ Al cambiar el tipo de un vehículo a moto o coche, el combustible pasa a gasolina (y a gasóleo al volver a camión, furgoneta…), salvo que lo hubieras elegido tú. (PR 212)

## 2.284.0 · 2026-12-21
- 🥾 Navegar a pie tiene sus datos de serie: la hora para volver con luz, la subida que viene, el agua y el rumbo; sin combustible, límites ni velocidad. Avisa de que te sales de la senda a 50 m, y el roadbook va por horas y subidas. Si tenías algo elegido para a pie, se mantiene. (PR 210)
- 🌗 Nueva ficha «Volver» (de serie a pie; también en bici y 4x4): hasta qué hora puedes seguir y aún volver con luz por donde viniste a la parada de salida. (PR 210)
- ⛰️ La subida que viene en Navegar lleva una barra por colores, km a km según la pendiente, como el ClimbPro de Garmin. (PR 210)
- 🏍️ En moto, la nueva ficha «Curvas» dice dónde empieza el próximo trecho revirado y cuántos km dura. El dato se guarda con «Calcular km reales». (PR 210)
- Arreglado: el perfil de altura de un tramo guardado en sentido contrario ya no queda al revés al volver a calcularlo. (PR 210)

## 2.283.0 · 2026-12-21
- 🛸 Papeles › «Walkies, emisoras y drones»: para cada país de la ruta, si puedes llevar y volar un dron. En rojo, donde está prohibido sin permiso previo y la aduana lo requisa (Marruecos, Argelia, Egipto, Túnez); en verde, la UE (registro como operador si pesa 250 g o más o lleva cámara); en ámbar, Suiza, Reino Unido, EE. UU. (prohibido en los parques nacionales), Canadá, Serbia, Turquía y México, y «Dato dudoso» donde no hay norma oficial clara. Cada norma con su fuente oficial y la fecha en que se consultó. (PR 213)

## 2.282.0 · 2026-12-21
- 🗂️ El primer bloque de Presupuesto, Gastos, Calendario, Combustible, Diario, Escenarios, Mantenimiento, Datos y Papeles lleva título con su «?» y se pliega como el resto (abierto de serie). En Gastos, «Apuntar un gasto o ingreso» tiene su título y nunca se pliega. (PR 211)

## 2.281.0 · 2026-12-21
- 🛏️ El reparto de noches (camping, libre u hotel) pasa de Vehículo a Presupuesto › Parámetros, porque depende de cómo viajas: cambiar de vehículo ya no lo cambia. Se conserva el que tenías. El primer uso propone las típicas de tu tipo de vehículo. (PR 208)
- 🚚 Los datos del vehículo van en bloques plegables con su título y su «?», como el resto: Identificación, Medidas y peso (con la clase de peaje y de ferri), Consumo y depósitos, y Agua y víveres. (PR 208)
- ⬇️ Las actualizaciones vuelven a descargar solo los archivos que cambian (desde la 2.266.0 se bajaba la app entera cada vez). (PR 208)

## 2.280.0 · 2026-12-21
- 🔁 Vuelta circular: en Ruta o Mapa, ⋯ de una parada › «Vuelta circular de un día desde aquí» añade una vuelta de tus km por día que vuelve a esa parada sin repetir camino. Si no te gusta, «↶ Deshacer» y otra vez: gira hacia otro lado. Sin clave ni botones nuevos. (PR 197)

## 2.279.1 · 2026-12-21
- Por dentro: en Safari, las teselas de relieve que se dejan de ver al cambiar de pantalla ya no dejan errores sin capturar; y una prueba vigila que la app, al actualizarse, baje solo lo que cambia. (PR 209)

## 2.279.0 · 2026-12-21
- 🏍️ En moto (y en coche), «Evitar» tiene «buscar curvas»: la app compara hasta 3 rutas por tramo y se queda con la más revirada, y dice los metros de curva por km. (PR 196)
- 🧤 El equipo obligatorio por país incluye el de moto: en Francia, guantes homologados para piloto y pasajero. (PR 196)
- 📥 La ayuda del Mapa explica cómo importar rutas de autor (bikepacking.com, EuroVelo, Wikiloc) para uso personal. (PR 196)

## 2.278.0 · 2026-12-21
- 🚲 En bici y a pie, «Comprobar la ruta» dice cuántos km de cada tramo van por asfalto, tierra o sendero y la dificultad más alta (escala SAC de senderismo, T1 a T6), con datos de OpenStreetMap. (PR 195)
- 🛒 Nueva categoría de sitios «Tienda de comida» (supermercados y tiendas de barrio), encendida de serie en bici y a pie. (PR 195)
- ↗ Las etapas dicen cuántos metros se sube cada día. (PR 195)

## 2.277.0 · 2026-12-21
- 🥾 Nuevo tipo «A pie» en Vehículo y en el primer uso: la ruta va por caminos, senderos y calles peatonales; sin combustible, peajes, viñetas ni medidas del vehículo; unos 20 km al día de serie (a 4 km/h de media). (PR 194)
- A pie, el relieve suma una hora por cada 600 m de subida (regla de Naismith) y solo avisa de la altitud; el ferri se calcula como billete de pasajero. (PR 194)
- Sitios útiles: nueva categoría «Refugio de montaña» (de serie a pie) que también sirve para dormir en las etapas. El equipaje propone botas, bastones y mochila, y Mantenimiento trae un plan para el equipo de montaña. (PR 194)
- Los textos que antes decían «en bici» valen ahora para cualquier viaje sin motor. (PR 194)

## 2.276.0 · 2026-12-21
- 🚛 Nueva ficha «Gálibo y peso» en Navegar: la siguiente restricción de altura, anchura o peso de la ruta que afecta a tu vehículo y a cuántos km está, en rojo si no pasas. Sale de serie en camión y autocaravana. (PR 207)
- 📋 El roadbook marca también esas restricciones (⚠) en su km, para verlas antes de llegar. (PR 207)
- La ayuda de Ajustes › Modo conducción explica lo que cambia según tu vehículo. (PR 207)

## 2.275.0 · 2026-12-21
- 💨 Nueva ficha «Viento» en Navegar: dice si el viento te da de cara, de costado o de cola según tu rumbo, con su fuerza y rachas, y se pone en rojo si las rachas pasan del límite de tu vehículo (más bajo si te da de costado). Sale de serie en camión, autocaravana, moto y bici. (PR 206)

## 2.274.0 · 2026-12-21
- 📋 El roadbook se adapta al vehículo: en 4x4 y moto, estilo rally con el CAP (rumbo) de cada casilla; en camión y autocaravana, las bajadas fuertes; en bici, las subidas y la hora de paso a tu velocidad. (PR 205)
- 🎮 Con un mando Bluetooth de roadbook (o un teclado), en Navegar: ← y → (o − y +) corrigen el parcial 100 m, Intro lo pone a cero, y ↑ ↓ (o Re Pág y Av Pág) mueven las fichas. (PR 205)

## 2.273.0 · 2026-12-21
- 🛻 En 4x4, cuando vas por pista o sigues un GPX, Navegar sube solo lo del roadbook (la pista, el roadbook, el parcial y la brújula) justo debajo de la siguiente parada; en carretera vuelve tu orden. (PR 198)

## 2.272.0 · 2026-12-21
- 🥾 Salidas desde el vehículo parado: al parar de grabar o al importar una pista, la app pregunta «¿Es una salida de hoy?» con el medio que sugiere la velocidad (a pie, bici, moto, kayak u otro). Un toque la guarda en ese día, y el Diario la enseña con sus km y su tiempo en movimiento. (PR 204)
- Al importar un GPX con horas se guarda cuánto duró y el tiempo en movimiento, medidos con todos sus puntos. (PR 204)

## 2.271.0 · 2026-12-21
- Por dentro: una pista grabada o importada ya puede ir unida a un día del Diario con su medio (a pie, bici, moto, kayak u otro), para las salidas desde el vehículo parado. Si se borra el día, la pista se queda como estaba y, si el día vuelve al sincronizar, vuelve con él. Aún no cambia nada de lo que ves. (PR 203)

## 2.270.0 · 2026-12-21
- 📦 Ajustes › Mis datos › «Llevarme todo» baja un ZIP con todo lo tuyo en formatos abiertos: la copia completa, cada ruta en GPX y KML, cada diario (gastos y días en CSV, el recorrido en GPX) y tus pistas, con un LEEME que dice qué abre cada archivo. Sin cuenta y sin conexión. (PR 202)

## 2.269.0 · 2026-12-21
- 🔒 Ajustes › Privacidad empieza con «Nuestra promesa»: sin cuenta, tus datos solo en tu móvil, sin anuncios, lo gratis sigue gratis y te llevas todo cuando quieras. Debajo, «Qué sale de tu móvil, servicio a servicio» dice qué se envía, a quién y cuándo. (PR 201)

## 2.268.0 · 2026-12-21
- 📊 Las estadísticas anónimas cuentan también cuántos móviles usan cada día algunas funciones (crear un viaje, hacer una copia, importar un GPX, grabar un recorrido o activar Pro), como mucho una vez al día y sin decir cuántas veces. Se apagan en Ajustes › Privacidad, como siempre. (PR 200)

## 2.267.0 · 2026-12-21
- ⚠ Los sitios que nadie ha revisado en OpenStreetMap en más de 3 años lo avisan en rojo, en su propia línea, y en el mapa salen más claros: pueden estar cerrados. (PR 199)

## 2.266.0 · 2026-12-21
- 📅 Las fechas salen igual en toda la app, cortas y con el mes en letras en tu idioma («20 dic 2026»; con hora, «20 dic 2026, 18:30»). Antes unas pantallas ponían «20/12/2026», otras «20/12/26» y en las fuentes de algunos datos salía «2026-12-20». (PR 190)

## 2.265.0 · 2026-12-20
- 🚐 En los sitios útiles, «Tu vehículo › Solo donde cabe» quita los que, según OpenStreetMap o iOverlander, no admiten tu altura, tu largo, tu peso o las autocaravanas. Con convoy cuenta el más grande, y tus ★ siguen a la vista. (PR 193)
- «No admite autocaravanas» ya no sale como aviso si viajas en coche, moto o bici. (PR 193)

## 2.264.0 · 2026-12-20
- ♿ Nuevo en Ajustes › Accesibilidad: tamaño de letra del 100 % al 200 % (las pantallas se recolocan para que todo se siga viendo), contraste alto, menos movimiento, 🔊 leer en voz alta las ventanas de ayuda y el modo guantes. La app también sigue lo que ya tenga puesto el móvil: letra grande, contraste alto y menos animaciones. (PR 189)
- La app funciona mejor con TalkBack y VoiceOver (los lectores de pantalla de Android e iPhone) y con teclado: dice en qué pestaña estás, cada bloque plegable tiene su nombre, los «?» de los títulos plegables se pueden tocar aparte, las ventanas de ayuda no pierden el foco y los botones de elegir archivo se alcanzan con el tabulador. (PR 189)
- Textos y enlaces con más contraste en modo claro, y la declaración de accesibilidad en Ajustes › Accesibilidad. (PR 189)

## 2.262.0 · 2026-12-20
- 🧭 Al seguir una pista, el aviso de fuera de pista y el de punto cercano van según tu vehículo: en camión o autocaravana avisan antes (unos 90 o 75 segundos a tu velocidad, al menos 2 o 1,5 km), en bici o a pie de más cerca. Si escribes tus propios valores en Ajustes › Modo conducción, mandan los tuyos. (PR 188)
- ⏺ Si estabas grabando y la pantalla se apagó, al volver Navegar te dice cuántos minutos estuvo parada la grabación. (PR 188)
- 🗺️ Si usas mapas sin conexión y falta el de algún país de la ruta, Navegar te lo dice al entrar, para que lo descargues mientras tengas cobertura. (PR 188)

## 2.261.0 · 2026-12-20
- 📢 Avisos del grupo: marca en un punto lo que veas (gasolinera sin combustible, cola, solo efectivo, límite de litros, cerrado, carretera cortada, frontera lenta, peligro, agua, buen sitio para dormir u otra cosa) y mándalo a tu grupo por WhatsApp, SMS o correo, sin servidor ni cuentas. Caducan solos. (PR 191)
- Al abrir el enlace del mensaje (o pegarlo en Mapa › Sitios), los avisos salen en el mapa, en la ficha de la gasolinera o el sitio y en Navegar, que avisa al acercarte a 2 km. (PR 191)
- 🔊 Avisos por voz en Navegar (apagados de serie): dice los avisos de la pista y del grupo, la llegada a la parada, la última gasolinera antes de la reserva, la frontera y si no llegas con luz. Usa la voz del móvil, gratis y sin conexión. (PR 191)

## 2.260.0 · 2026-12-20
- Por dentro: el Mapa se reparte en piezas más pequeñas («Mapas y pistas» y los fondos y capas, aparte). No cambia nada de lo que ves. (PR 186)

## 2.259.0 · 2026-12-20
- 🎬 Vídeos de los tutoriales: con conexión, en Ayuda sale 🎬 junto a cada tutorial que tiene vídeo; lo abre con voz, en el idioma de la app (o en español si aún no está en el tuyo). No se guardan en el móvil. (PR 185)

## 2.258.0 · 2026-12-20
- 🗺️ En Ruta › Mapa, los créditos del mapa ocupan una sola línea pequeña, igual que en Navegar (sin «Leaflet»). (PR 187)
- En modo claro, los botones que están sobre el fondo de la pantalla (fuera de una tarjeta) se ven como botones, igual que los de dentro: antes parecían texto suelto. (PR 187)
- Todos los campos de números con decimales admiten la coma (la distancia de aviso al seguir una pista y el combustible al salir), y los de números enteros sacan el teclado numérico (días por país). (PR 187)
- 🗑️ Borrar se hace igual en toda la app: antes de borrar algo con datos (un gasto, una pista o un punto del mapa, un archivo de Papeles, un escenario, un mapa descargado…) pregunta «¿Borrar…? No se puede deshacer.» con la ventana del móvil. Antes unas cosas preguntaban, otras pedían tocar dos veces y otras se borraban sin preguntar. (PR 187)
- Los botones que crean algo nuevo empiezan todos por «＋» (ahora también «＋ Tarea propia» en Mantenimiento), y los ejemplos de los campos dicen siempre «p. ej.». (PR 187)

## 2.257.0 · 2026-12-20
- 🧭 Navegar se ajusta a tu vehículo: camión, autocaravana (y furgoneta, caravana y camión camper), coche, 4x4, moto y bici traen cada uno sus datos de serie. Por ejemplo, la autocaravana enseña dónde dormir y el agua; el coche, solo lo justo; la bici, subidas y agua, sin combustible ni límites. (PR 183)
- 🏍️ En moto, las fichas de Navegar van de 2 en fila y con letra más grande, para mirarlas de reojo. (PR 183)
- Lo que eliges en Ajustes › Modo conducción se guarda para el tipo de vehículo de ahora: si un día vas en moto y otro en autocaravana, cada uno conserva lo suyo. Lo que ya tenías elegido sigue igual en tu vehículo. (PR 183)

## 2.256.0 · 2026-12-20
- Arreglado: con el cambio «paralelo», lo que se paga en otra moneda (por ejemplo, un visado de Libia en dólares) ya no se calcula al cambio paralelo de la moneda del país; el de Libia salía a unos 7 € en vez de unos 58 €. (PR 184)
- Arreglado: si al «Deshacer» una restauración no se puede guardar, la copia de antes ya no se borra y el botón sigue ahí para volver a intentarlo. (PR 184)

## 2.255.0 · 2026-12-20
- 📱 En el móvil cabe más en cada pantalla: la cabecera va en una sola fila (la marca, corta, «XO», al lado del escenario), los títulos son más pequeños y los resúmenes de cifras van en una tira más baja. (PR 180)
- Al apuntar un gasto, importe, moneda y 🧮 van en la misma fila, y las partidas en botones de 4 en 4 (3 en pantallas muy estrechas): se ven todas sin bajar. (PR 180)
- En Navegar, el aviso de que con la pantalla apagada se para el GPS dice ahora que se está trabajando en ello. (PR 180)

## 2.254.0 · 2026-12-20
- Por dentro: Ajustes se reparte en piezas más pequeñas (Mis datos y Conexión y privacidad aparte). No cambia nada de lo que ves. (PR 182)

## 2.253.0 · 2026-12-20
- Por dentro: el modelo de datos se reparte en tres archivos más pequeños (estado y guardado, valores de serie y países). No cambia nada de lo que ves. (PR 181)

## 2.252.0 · 2026-12-20
- ▶ 7 tutoriales guiados nuevos en Ayuda: Navegar (GPS, pistas GPX, marcar, grabar y roadbook), sitios para dormir y mapas sin conexión, Hoy, Fronteras y Papeles, Calendario con Escenarios y Cuaderno de ruta, Mantenimiento y Ajustes. (PR 178)
- El tutorial de Países enseña también la ficha de seguridad, y los Primeros pasos tienen un capítulo nuevo de Navegar y cada uno lleva sus tutoriales. (PR 178)

## 2.249.0 · 2026-12-20
- Por dentro: las cuentas de Gastos, En ruta, copias y sincronización salen de las pantallas a sus propios módulos, con sus pruebas. No cambia nada de lo que ves. (PR 179)

## 2.248.0 · 2026-12-20
- 🧭 Navegar aprovecha más la pantalla: la siguiente parada va arriba, sobre el mapa, y 📍 Marcar y ⏺ Grabar flotan abajo a la derecha del mapa; los datos van en fichas pequeñas de 3 en fila (2 en «solo los datos»), así se ven unos 8 a la vez en lugar de 2. (PR 177)
- Los datos de Navegar tienen nombres cortos que caben en una línea: Llegada, Luz, Litros, Repostar antes, Gasolinera, Frontera, Trámites, Subida, Velocidad. (PR 177)
- Sin mapa, arriba va la misma barra corta que con mapa (aviso con ? y botones 🗺️ ⚙ ✕), y las fichas son más grandes. (PR 177)

## 2.247.0 · 2026-12-20
- Por dentro: código más ordenado y una prueba que vigila que siga así (cálculos separados de las pantallas, sin importaciones en círculo). No cambia nada de lo que ves. (PR 176)

## 2.246.0 · 2026-12-20
- ✕ Las ventanas de ayuda «?», Novedades y sugerencias se cierran con una ✕ arriba a la derecha que sigue a la vista aunque bajes por una ayuda larga; ya no hace falta llegar al final para encontrar «Cerrar». (PR 174)

## 2.245.0 · 2026-12-20
- ⚡ Potencia del mapa (Ajustes › Idioma y apariencia): Ligero, Normal o Completo. En Automático (de serie) la app lo elige con el móvil: memoria, núcleos, ahorro de datos, batería y, sobre todo en iPhone, si el mapa va a tirones al abrirlo (entonces pasa a Ligero y lo dice). (PR 175)
- Ligero quita el relieve sombreado y las animaciones, pinta como mucho 150 sitios a la vez (más tus ★) y en Navegar mueve el mapa cada 3 s; Completo dibuja las líneas con más detalle. (PR 175)
- En Navegar, con poca batería fuera del cargador, el mapa va en Ligero y te recuerda que 🗺️ (solo los datos) gasta mucho menos. (PR 175)
- Navegar gasta menos por dentro: el roadbook de la pista no se rehace con cada lectura del GPS, la brújula no vuelve a buscar dónde vas en la pista, las fotos del diario solo leen el principio del archivo para el EXIF y el parcial y la grabación se guardan juntos cada 20 s. (PR 175)

## 2.244.0 · 2026-12-20
- 📷 Fotos del Diario en su sitio (fase 7 de Navegar): al añadir una foto en Hoy, si trae el GPS de la cámara sale en Mapa, en la capa del recorrido real; si no lo trae (iPhone y el selector de fotos de Android suelen quitarlo), se coloca por su hora en lo que grabaste con ⏺. (PR 173)
- Si la foto es de otro día del viaje que ya tienes en el Diario, va a ese día y te lo dice. (PR 173)
- Una nota de voz ya no empieza si cerraste el punto o saliste de Navegar mientras el móvil pedía permiso para el micrófono. (PR 173)

## 2.243.0 · 2026-12-20
- 📋 Roadbook (fase 6 de Navegar): Mapa › 📋 Roadbook enseña la ruta como casillas de roadbook (km desde la salida, desde la anterior, icono y nombre: paradas, fronteras, puertos y gasolineras a menos de 2 km) o la de la pista GPX que sigues, y 🖨 la imprime. (PR 172)
- En Navegar, el dato opcional «Roadbook» enseña la siguiente casilla en grande, a cuántos km, y las dos de después; por una pista avanza con el GPS. (PR 172)

## 2.242.0 · 2026-12-20
- 📍 Navegar, fase 5: «Marcar» guarda donde estás con un toque; luego puedes ponerle un icono (⛺ 💧 ⛽ ⚠️ 🔧 📷 ⭐), una foto o una nota de voz de hasta 1 minuto. (PR 171)
- ⏺ «Grabar» guarda tu recorrido mientras la pantalla está encendida (con la pantalla apagada se corta y sigue en una línea nueva). Lo grabado y los puntos quedan en Mapa › Mapas y pistas, y ⬇ GPX los exporta con la hora de cada punto. (PR 171)
- Al sincronizar, cada pista viaja por separado: si los dos móviles graban o marcan, se conservan las de los dos. Las fotos y notas de voz se quedan en el móvil que las hizo (van en la copia con fotos). (PR 171)
- El parcial ya no suma un rebote del GPS después de un rato parado. (PR 171)

## 2.241.0 · 2026-12-20
- 🧭 Navegar, fase 4: cuentakilómetros parcial con − y + para corregirlo de 100 en 100 m (como con un roadbook) y 0 para ponerlo a cero, con cronómetro al lado. Suma con el GPS y no cuenta saltos ni lo que pasó con la app cerrada. (PR 170)
- Brújula opcional (Ajustes › Modo conducción): tu rumbo y hacia dónde queda el siguiente punto de la pista que sigues o la siguiente parada, con una flecha de cuánto girar. (PR 170)

## 2.240.0 · 2026-12-20
- 🗺️ Navegar con más mapa: el mapa ocupa casi dos tercios de la pantalla; el aviso pasa a una línea corta («⚠️ Pantalla apagada = sin GPS» con su «?») y el texto completo sale una vez como aviso la primera vez. (PR 169)
- Los botones 🗺️ ⚙ ✕ van pequeños sobre el mapa; abajo, datos más compactos y ◀ Anterior / Llegué ▶ siempre a mano; créditos del mapa más cortos. (PR 169)

## 2.239.0 · 2026-12-20
- 👋 Primer uso en 3 pasos: un aviso corto, con qué viajas (tipo y medidas) y por dónde (una ruta preparada o empezar en blanco); al final, el tutorial. Solo cambia vehículo y ruta en una app recién instalada, y se puede deshacer. (PR 168)
- 📋 Listas largas resumidas: el clima de Calendario en filas cortas (máx/mín, días de lluvia y riesgos) que se abren para ver el detalle; en Fuentes y datos, los pendientes y desactualizados se pliegan por país tras su resumen, con «Actualizar» encima; en Mantenimiento, las tareas sin dato van juntas. (PR 168)

## 2.237.0 · 2026-12-20
- 🧭 El Panel enseña arriba lo que toca según el momento del viaje: antes de salir, los siguientes pasos que faltan (vehículo, km reales, avisos graves, ferris, papeles, copia y sin conexión), cada uno lleva a su sitio; de viaje, el día, lo gastado hoy frente a lo previsto y la siguiente parada; de vuelta, días, km y gasto. La app elige el momento sola y se puede cambiar a mano. (PR 166)
- ❓ La ayuda en un solo sitio: la Guía (primeros pasos y tutoriales) pasa a la Ayuda, con el mismo buscador; arriba quedan 💬 Foro, ⚙️ Ajustes y ? Ayuda. Los enlaces viejos a la Guía abren la Ayuda. (PR 166)
- ⚙️ Ajustes en 4 grupos (Apariencia y menú, Mis datos, Cálculos y conducción, Conexión y privacidad), con un buscador que deja solo lo que coincide (también en su «?») y botones para saltar a cada grupo; instalar, apoyo y Acerca de, al final. (PR 166)

## 2.236.0 · 2026-12-20
- ⚡ Navegar (y el Mapa) se abre en menos de un segundo aunque la cobertura sea mala: ya no espera cada vez al índice de mapas de Hugging Face; usa el que ya tiene y lo pone al día por detrás. (PR 167)
- 🧭 Seguir una pista GPX en Navegar: en Mapa › Mapas y pistas, «🧭 Seguir» elige la pista; verás los km que quedan y el siguiente punto, también sin ruta planificada. (PR 167)
- 🔔 Avisos al seguir la pista, con mensaje, vibración y pitido: al salirte (de serie a 100 m), al ir al revés, al acercarte a sus puntos y a las gasolineras junto a ella (de serie a 1 km) y al llegar al final. Se ajustan en Ajustes › Modo conducción. (PR 167)
- Las pistas importadas guardan más detalle en las curvas (y menos en las rectas), para avisar con precisión. Las importadas antes avisan con más margen: vuelve a importarlas para afinar. (PR 167)

## 2.234.0 · 2026-12-20
- La Guía y la ayuda de Ajustes › Servicios en línea explican «Cambios en la seguridad», la página pública de avisos y el interruptor de EE. UU. (PR 165)

## 2.233.0 · 2026-12-20
- 🧭 Navegar va más fluido y gasta menos batería: el mapa ya no se vuelve a crear con cada aviso o tramo nuevo, y parado no se repinta con cada lectura del GPS. (PR 164)
- Las pistas importadas nuevas llevan colores distintos de los de la ruta, para no confundirlas. (PR 164)
- La pestaña elegida de la hoja del Mapa se ve igual que el modo elegido encima. (PR 164)

## 2.232.0 · 2026-12-20
- 📝 Un solo «Apuntar gasto»: Gastos usa el mismo apunte rápido que Hoy (importe y tocar la partida; ⛽ Combustible abre litros y km), con la fecha a la vista y, en «Más», el cuentakilómetros y la noche para el Diario. (PR 163)
- ⚠️ Avisos más claros: arriba y a la vista los graves y los de seguridad y papeles; el resto, plegado por tema (ruta, vehículo, combustible y agua, clima, dinero, datos por completar) con cuántos hay. Presupuesto ya no repite todos: solo los de dinero, con un enlace a los demás en el Panel. (PR 163)
- Ruta: los botones de la lista dicen lo que hacen (↶ Deshacer, ↷ Rehacer, ⇅ Invertir, ↺ Ida y vuelta, ⚡ Menos km) y el cálculo por carretera se elige como «Como coche» o «Según tu vehículo», sin siglas. (PR 163)
- Mantenimiento: cada tarea dice cada cuántos km toca (por ejemplo «10.000 km») en vez de «MI», «M2» o «M3». (PR 163)
- Los botones flotantes (↑ ↓ y «Desplegar todo») se apartan mientras bajas para no tapar lo que lees, y vuelven al parar o al subir. (PR 163)

## 2.231.0 · 2026-12-20
- 🗺️ Un solo Mapa con dos modos: ✏️ Planificar y 🧭 Navegar. A pantalla completa (⛶), una hoja con pestañas «Ruta», «Sitios» y «Mapas y pistas» (a la derecha en tablet y ordenador); se abre como lo dejaste. (PR 162)
- 🧭 El modo conducción se abre ahora en el Mapa, con tu posición (una flecha que gira con el rumbo) y el mapa siguiéndote; ◎ vuelve a seguirte si lo mueves. «🗺️ Sin mapa» deja solo los datos en grande. En horizontal, el mapa a la izquierda. (PR 162)
- ⚠️ El modo conducción avisa de que, con la pantalla apagada o en otra app, el GPS se para (es una app web). (PR 162)
- Pistas importadas (GPX o KML) con su color, «👁 Ocultar» sin borrarlas e «⇄ Invertir» para recorrerlas al revés. (PR 162)
- En el Panel, «🗺️ Abrir el mapa» bajo el mapa de la ruta. (PR 162)

## 2.230.0 · 2026-12-20
- Foro: ya no se ven dos líneas con texto de código («// i18n: no») debajo de los botones. (PR 161)
- Presupuesto en el móvil: las cifras optimista, probable y desfavorable van en tres columnas con su nombre encima; antes «Desfavorable» se montaba sobre la cifra. (PR 161)
- Escenarios: «Activar» y ✕ van justo debajo del nombre de cada escenario, y el activo pone «Activo» en vez de un botón que no hacía nada. (PR 161)
- Gastos: la previsión final y la desviación salen cuando hay 3 días con algún gasto apuntado; antes, sin apuntar nada, ya decía «desviación −1062 €». (PR 161)

## 2.229.0 · 2026-12-20
- 🛡 «Cambios en la seguridad», en En ruta y en el Panel: avisa cuando cambian las recomendaciones de viaje oficiales de los países de tu viaje (MAEC, Reino Unido y EE. UU.), con enlace a la ficha y «Visto» para quitarlo. Se revisan solas cada 6 horas. (PR 160)
- La de EE. UU. se puede apagar en Ajustes › Servicios en línea. (PR 160)
- Página pública con los avisos recientes de todos los países, para consultarla sin la app: laranxo.github.io/Viajar/avisos/. (PR 160)

## 2.228.0 · 2026-12-20
- 🇦🇱 Albania, en Seguridad: aviso de las manifestaciones en Tirana con actos vandálicos que cortan avenidas principales (MAEC); evita las concentraciones de gente. (PR 159)

## 2.227.0 · 2026-12-18
- ⛽ Precio de cada gasolinera en España, Francia e Italia (datos oficiales del día): en Combustible, debajo de cada repostaje, la más barata a menos de 15 km; en el Mapa, la capa «Precio por gasolinera» con las de tu ruta. Se baja con «Actualizar ahora» y sirve sin conexión. (PR 158)
- En tu propio país el visado sale como «No: es tu país» también en Fronteras. (PR 158)

## 2.226.0 · 2026-12-18
- 🛂 Visados también para pasaporte portugués, francés, italiano, alemán, británico y estadounidense, en los 28 países: si hace falta, cuántos días y cuánto cuesta (ESTA, eTA, ETA, visado electrónico…), cada uno con su fuente. Con pasaporte británico o estadounidense, 90 días en 180 en todo Schengen. (PR 157)
- 🏨 Precio de hotel en 16 países más: España con el dato del INE (127,7 € por habitación en 2025) y el resto de Europa por su nivel de precios de restaurantes y hoteles (Eurostat-OCDE 2025). (PR 157)
- En tu propio país ya no sale «coste de visado pendiente». (PR 157)

## 2.225.0 · 2026-12-18
- ⚡ La app abre antes: las librerías del mapa (unos 300 KB) y las pantallas que no son de cada día (Mapa, Diario, Papeles, Países, Ayuda…) se cargan la primera vez que las abres; sin conexión también, porque siguen guardadas en el móvil. (PR 156)
- Guardar es más ligero con viajes largos: lo que llega de la red (sitios, rutas, la traza) va aparte y solo se reescribe cuando cambia, no con cada apunte. (PR 156)
- Si una pantalla no se puede cargar, lo dice y te devuelve al Panel. «Descargar mis datos» del aviso de arranque incluye también lo que llegó de la red. (PR 156)

## 2.224.0 · 2026-12-18
- 🎒 Equipo obligatorio por país en Equipaje (Papeles): chaleco, triángulos, botiquín, extintor (más de 3,5 t en España) o bombillas se añaden solos según los países de tu ruta, con «obligatorio en FR, ES», la fuente oficial de cada país (Comisión Europea) con su fecha y lo de invierno; donde no hay fuente oficial, lo dice. (PR 155)
- 💸 Gastos repartidos con peso por persona (una familia de 3 y una pareja: 3 y 2), «✓ Hecho» para apuntar una transferencia ya pagada y «📤 Compartir resumen» por WhatsApp o correo. (PR 155)
- ⚑ Avisar a OpenStreetMap desde un sitio: cerrado, prohibido pernoctar, sin agua u otra cosa, como nota anónima en el punto del sitio; sin conexión sale sola al volver la red. (PR 155)
- 📨 En Países, «Mandarlos al autor» envía de una vez todos los datos que has corregido, con tu nota. (PR 155)
- Restricciones para tu vehículo: también el peso para camiones, el peso por eje, el acceso prohibido y los gálibos en pies; con una ruta de OpenRouteService se comprueban sus calles, no las de la ruta de coche. (PR 155)
- Importar CSV: «1.200» y «1,200» bien según el resto de la columna (también la de euros), «(25,00)» como negativo y fechas que no existen fuera. (PR 155)
- Tipos de cambio: solo números válidos; un salto de más del 50 % se aparta como posible error y se acepta si se repite otro día. (PR 155)
- Consumo real sin tramos imposibles por una errata, y pregunta antes de cambiar tu consumo más de un 30 %. (PR 155)
- Km estimados × 1,4 en pista, arena o barro; alturas y anchuras en pies y pulgadas; «Dato dudoso» en precios de hace más de 2 años, con su fecha. (PR 155)
- Si el servicio de rutas llega a su límite o no acepta la clave, el cálculo para y lo dice. (PR 155)

## 2.223.0 · 2026-12-18
- Diario más ágil con viajes largos: enseña los 100 días más recientes y «Ver más» los siguientes, como Gastos. (PR 153)
- Las pantallas con muchos bloques (Panel, Presupuesto, Escenarios…) calculan la ruta una vez por pintado en vez de una por bloque. (PR 153)
- El comprobador de conexiones de Ajustes vuelve a probar las alturas de Open-Meteo. (PR 153)
- El histórico de cambios de datos guarda los 500 últimos (antes crecía sin límite). (PR 153)

## 2.222.0 · 2026-12-18
- 🚐 Modo conducción a tu medida: en Ajustes › «Modo conducción: datos» eliges qué datos salen y en qué orden (⚙ lo abre desde el propio modo). (PR 154)
- Llegada con luz: hora estimada de llegada a la siguiente parada, horas de luz que quedan y aviso si llegas de noche, con la última parada a la que llegas con luz. (PR 154)
- Litros que quedan (desde el último lleno o lo apuntado, con el consumo de cada terreno), autonomía, próxima gasolinera y la última a la que llegas sin tocar la reserva. (PR 154)
- Próxima frontera con los trámites que faltan, próximo puerto o bajada fuerte con su desnivel y su %, y velocidad, rumbo y altitud del GPS. (PR 154)
- Límites de velocidad del país para tu tipo de vehículo, con su fuente oficial (Comisión Europea en la UE y Suiza, GOV.UK en el Reino Unido); donde no hay fuente oficial lo dice. (PR 154)
- Botón grande para llamar a emergencias del país y, si los quieres, siguiente sitio para dormir, punto de agua, hora local con el cambio de hora de la próxima frontera y «Enviar mi posición». (PR 154)

## 2.221.0 · 2026-12-18
- 📋 La ayuda se lee mejor: en el «?» de cada bloque, la ayuda de cada pantalla, la Ayuda completa, la Guía y las notas largas (aviso de datos, privacidad, sincronizar, perfiles, mapas, combustible…), los textos largos van en viñetas, una idea por línea, en los 5 idiomas. (PR 152)

## 2.220.0 · 2026-12-18
- ⚡ Las versiones nuevas solo descargan lo que cambió: el resto se copia de la que ya tienes (antes, unos 5 MB cada vez, también en itinerancia). (PR 151)
- «⚡ Optimizar orden» ya no congela la app con muchas paradas: con cientos tarda menos de medio segundo. (PR 151)
- La primera vez que se instala la app ya no pregunta «¿Actualizar?». (PR 151)
- Al sincronizar dos móviles, las fotos y los PDF de los papeles se quedan en el suyo (antes viajaba su lista sin los archivos). (PR 151)
- Traza importada: si el GPS empieza con un punto muy lejos, el resto del viaje cuenta igual. (PR 151)
- Historial del vehículo: el coste de una avería apuntada en Gastos sale del gasto, también si lo corriges allí; si lo borras, se puede volver a editar. (PR 151)
- iPhone con la app instalada: «Abrir PDF» lo enseña con la hoja de compartir (antes salía una página en blanco). (PR 151)

## 2.219.0 · 2026-12-18
- 🗺 En Mapa, «GPX (OsmAnd)» y «KML (Organic Maps)» llevan toda la ruta en grupos: paradas, ferris, repostajes, noches, ★ Mis sitios con tu nota, restricciones y fronteras, con colores en Organic Maps. (PR 150)
- 🛰 En Diario › Ruta recorrida, «Importar traza (GPX)» lee la grabación de OsmAnd u Organic Maps: km de verdad por día y por país, y la línea en el mapa. Los saltos imposibles del GPS no cuentan. (PR 150)
- 🔧 Historial del vehículo en Mantenimiento: cada «Hecho» queda apuntado, y puedes añadir averías y arreglos con km, taller, piezas y coste (que pasa a Gastos), editarlos y bajarlos en Excel. (PR 150)
- 📄 Papeles completos: varias fotos o páginas por documento (desde la galería), el PDF tal cual, el teléfono de asistencia con «Llamar» y «🛂 Enseñar» para mostrarlo a pantalla completa en un control. (PR 150)
- 🆘 Ficha de emergencia en Papeles: grupo sanguíneo, alergias, medicación, seguro y tres contactos con «Llamar»; imagen para la pantalla de bloqueo y la ficha del Ministerio de Exteriores de cada país de la ruta. Se queda en este móvil, no viaja al sincronizar. (PR 150)
- Las fichas abiertas (papeles, tareas, emergencia, sitios) siguen abiertas mientras escribes en ellas. (PR 150)

## 2.218.0 · 2026-12-18
- 🚐 Modo conducción en En ruta: con el móvil en el soporte del salpicadero, solo la siguiente parada y los km que faltan, la autonomía, la próxima gasolinera, el viento y los avisos de la ruta, en letra grande y a pantalla completa, con «Llegué ▶» grande. La pantalla se queda encendida mientras lo usas (si el móvil lo permite; lo dice arriba). «✕ Salir», Esc o cambiar de pantalla lo cierran. (PR 149)
- 🧤 Modo guantes en Ajustes › Idioma y apariencia: botones, casillas, campos y menú más grandes y separados, para tocarlos con guantes, con frío o en marcha. Se guarda en este móvil. (PR 149)
- Mapas, «¿Listo para desconectar?» y la descarga de sitios leen lo guardado de una vez y comparten la misma comprobación: la lista de mapas sale antes. (PR 149)

## 2.217.0 · 2026-12-18
- «Actualizar al abrir» y «Dibujar mi recorrido real» vienen apagados: la app no descarga nada sola al abrir ni manda tus puntos a OSRM. Se encienden en Ajustes › Privacidad; mientras tanto, «Actualizar ahora» en Fuentes lo pone al día. El Panel lo avisa una vez, en una línea. (PR 148)
- Recordatorios en el calendario del móvil: en Calendario, «📅 Recordatorios al calendario del móvil» crea un archivo con la caducidad de tus papeles, el último día de visado e importación del vehículo por país, la hora límite del plan de regreso y el mantenimiento con fecha, cada uno con su alarma. Suenan aunque la app esté cerrada y sin conexión. (PR 148)
- Mapas: si una descarga se corta (sin cobertura o con el móvil bloqueado), lo bajado se guarda y «Seguir descarga» continúa por donde iba; «Descartar lo bajado» la borra. (PR 148)

## 2.216.0 · 2026-12-18
- Diario con fotos: en Hoy › El día puedes añadir de 1 a 6 fotos de cada día y escribir un texto largo. Se guardan en el móvil, van en la copia «con fotos» y debajo ves cuánto ocupa la app. (PR 147)
- Al abrir, la app borra las fotos de días que ya no existen (por ejemplo, borrados en otro móvil y llegados al sincronizar), para que no ocupen sitio. (PR 147)

## 2.215.0 · 2026-12-18
- «¿Listo para desconectar?» en En ruta: antes de un tramo sin cobertura, una lista que se comprueba sola con lo que necesitas guardado para tu ruta (mapa detallado, relieve y mapa ligero, sitios, restricciones, tiempo, cambio de moneda, copia, plan de regreso y papeles con foto) y «Descargar lo que falta» para bajarlo de una vez. (PR 146)
- Mapas sin conexión: «Descargar las de mi ruta» incluye también los países de paso (por ejemplo Francia camino de los Balcanes). (PR 146)
- Si se publica una versión nueva de un mapa o relieve que tienes, sale «Actualizar (N MB)»; los mapas guardados que ya no se publican ya no se borran solos: se avisa y los borras tú. (PR 146)
- Las tareas de mantenimiento del ejemplo también salen en tu idioma en En ruta. (PR 146)
- Por dentro: código de los campos de números y de las cifras más sencillo. (PR 146)

## 2.214.0 · 2026-12-18
- Fichas de las 15 rutas base: al cargar una en Ruta (y en el Cuaderno de ruta) sale de qué va, qué ver (con enlace a Wikivoyage en tu idioma) y sus fuentes, más lo que calcula la app con tu ruta: km por tipo de vía, fronteras por tierra, ferris y el mejor mes para salir según el clima. Funcionan sin conexión. (PR 142)

## 2.213.0 · 2026-12-18
- Visados que suman estancias: en Turquía (90 días en cualquier periodo de 180) dos visitas en pocos meses avisan si juntas pasan de 90, también en rojo en el Calendario. Con un pasaporte de fuera de la UE, el Panel avisa si pasas de 90 días en 180 en el espacio Schengen. (PR 145)
- Antes de restaurar una copia, la app dice qué trae (fecha, apuntes, días del diario, escenarios y fotos) y lo que tienes ahora, y pregunta. (PR 145)
- La copia ya no lleva la identidad de sincronización de tu móvil: restaurada en otro, los dos siguen pudiendo sincronizarse. Tras restaurar, el siguiente intercambio solo añade y no borra nada en el otro móvil. (PR 145)
- Ajustes dice «✓ Lista para usar sin conexión (vX)» cuando el móvil tiene guardada toda la app, o cuántos archivos le faltan. (PR 145)
- Con varios perfiles, Ajustes avisa de que la copia es solo del perfil que tienes abierto. (PR 145)
- La copia con fotos se arma por partes: con cientos de fotos el iPhone ya no se queda sin memoria al hacerla. (PR 145)
- Nuevos interruptores en Ajustes › Privacidad: «Actualizar al abrir con conexión» y «Dibujar mi recorrido real por carretera». Con el ahorro de datos del móvil puesto, la app no actualiza sola. Son de cada móvil: una copia o un perfil no los vuelven a encender. (PR 145)
- El CSV de gastos pone entre comillas las notas con «;», comillas o saltos de línea, y una nota que empieza por «=» ya no se abre como fórmula en Excel. (PR 145)

## 2.212.0 · 2026-12-18
- En el móvil sin instalar, «Instalar app» es un botón redondo ⤓ y ya no empuja fuera de la pantalla ⚙ ni «?». En pantallas estrechas (o con la letra al 200 %) el escenario va en su propia línea y se lee entero. (PR 144)
- Importes, cambio y litros admiten coma o punto («12,5» o «12.5») sea cual sea el idioma de la app, y abren el teclado numérico; «1.200,50» también vale. Antes, con la app en inglés y el teclado en español, «12,5» se apuntaba como 125. (PR 144)
- Tema claro más legible al sol: gris, ámbar y naranja más oscuros, pestañas en blanco y campos con un borde que se ve. (PR 144)
- Toques más fáciles con guantes: ⚙, «?» y 💬 más grandes, el «+» de cada tramo del mapa con más zona para el dedo y «Corregir con dato propio» más alto. (PR 144)
- «Mi viaje» y las tareas de mantenimiento del ejemplo salen en tu idioma, también si se crearon en español. (PR 144)
- Presupuesto y Combustible se ven en fichas en el móvil, sin desplazarlas de lado; en Escenarios, una sombra avisa de que hay más columnas. (PR 144)
- La primera vez, el aviso sobre los datos y la bienvenida salen de uno en uno, las pestañas ya no hacen saltar la pantalla al cargar y los avisos salen por encima de ↑ ↓. (PR 144)
- Con el móvil en horizontal, la cabecera va en una sola línea y el menú de abajo es más bajo: queda más pantalla para la ruta. (PR 144)
- Por dentro: guardado y caché sin conexión más sencillos y fiables. (PR 144)

## 2.211.0 · 2026-12-18
- Al cargar una ruta base ya no sale el aviso de que las etapas y los días por país no cuadran: sus días por país se reparten en noches de descanso en las paradas, según tus km al día y tu vehículo, y los días de paso por otros países (al salir de España, por ejemplo) se suman a esos países. Si después llegan los km reales o cambias tus km al día o de vehículo, se vuelven a cuadrar solos; en cuanto cambias tú paradas, noches o días, la ruta es tuya y no se toca. (PR 143)

## 2.210.0 · 2026-12-18
- Las fronteras del espacio Schengen, como son: entre dos países Schengen (España, Francia, Portugal, Italia, Austria, Suiza, Eslovenia, Croacia, Grecia, Bulgaria…) Fronteras dice que no hay control fijo y que basta con llevar el DNI o el pasaporte. España–Francia, España–Portugal y Francia–Italia ya no salen como frontera «sin datos». (PR 141)
- Al entrar o salir de Schengen (por ejemplo, Croacia–Montenegro, Grecia–Albania o el ferri desde Marruecos) Fronteras pone el control de documentos y, al entrar en la UE, la aduana. Con pasaporte de fuera de la UE, del EEE y de Suiza, recuerda el registro en el EES (huellas y foto) y el límite de 90 días en 180. (PR 141)
- Controles temporales vigentes con su fecha y la fuente de la Comisión Europea: Francia en sus fronteras con España, Italia y Suiza (hasta el 30-04-2027), Italia con Eslovenia (hasta el 18-06-2027) y Austria con Eslovenia (hasta el 15-03-2027). Pasada la fecha dejan de salir. Eslovenia quitó los suyos con Croacia en junio de 2026. (PR 141)
- Países dice si el país está en Schengen y desde cuándo (Croacia desde 2023, Bulgaria desde 2025), y hay pasos nuevos con Andorra, que no está en Schengen ni en la unión aduanera. (PR 141)

## 2.209.0 · 2026-12-18
- La autonomía de En ruta y los litros gastados desde tu último lleno se calculan con lo que gasta cada tramo (terreno, relieve y carga), no con el consumo medio del viaje: en arena o subiendo un puerto ya no promete más kilómetros de los reales. (PR 140)
- «Comprobar la ruta» compara los límites de peso con la MMA de tu vehículo, no solo con el peso en marcha. Un puente entre los dos avisa de que depende de la carga, y en convoy cuenta el más pesado. (PR 140)
- Un gálibo, un ancho o un largo iguales a los de tu vehículo (o con menos de 10 cm de margen) avisan como «justo». (PR 140)
- Si OSRM no encuentra carretera en un tramo (pistas, desierto), ese tramo sale como «sin comprobar» en vez de «nada prohibido». (PR 140)
- Si tu vehículo cuenta como camión y la ruta salió de OSRM, que es de coche, Panel y Ruta te avisan de que no tiene en cuenta tu altura ni tu peso, y te dicen cómo pedirla como camión con OpenRouteService. (PR 140)
- Salir con poco combustible desde un lugar sin gasolinera avisa en rojo con los litros que faltan, en vez de quedarse en 0 l sin decir nada. (PR 140)
- La salida y la puesta de sol salen en la hora del país en Reino Unido, Suiza, Austria, EE. UU., Canadá y México (en estos tres últimos, según la zona horaria del punto). (PR 140)
- Un tramo que apunta a un lugar que ya no existe ya no rompe Panel ni Presupuesto: se salta y se avisa. El calendario reparte bien los días de un país que visitas varias veces. (PR 140)

## 2.208.0 · 2026-12-18
- Nuevo «📖 Cuaderno de ruta», en el Panel: el viaje entero en un solo documento (fechas, tu vehículo con sus medidas, mapa, etapas por días con su clima, países y seguridad, fronteras paso a paso, avisos, dinero, papeles y fuentes) para leerlo, imprimirlo o guardarlo en PDF, también sin conexión. (PR 139)
- Cada escenario tiene ahora sus notas (contactos, reservas, ideas…), que se escriben en el Cuaderno de ruta y salen en el papel y en el PDF. (PR 139)
- Al imprimir la Ayuda completa o el Cuaderno de ruta salen también los bloques plegados, en negro sobre blanco aunque uses el tema oscuro. (PR 139)

## 2.207.0 · 2026-12-18
- Más seguridad: una copia, un archivo de sincronización, un diario recibido o un GPX preparados con mala intención ya no pueden meter código en la app. Los nombres de capas y escenarios y los ids se tratan siempre como texto, y la app solo ejecuta su propio código. (PR 141)
- Recordatorio de copia de seguridad: si llevas 14 días con apuntes nuevos sin copia (o 30 apuntes nuevos), Panel y Hoy te lo recuerdan con «Hacer copia», «Compartir copia» (al correo, a la nube o a otro móvil) y «Más tarde». Ajustes dice la fecha de la última copia. (PR 141)

## 2.206.0 · 2026-12-18
- Con la app abierta en dos sitios a la vez (instalada y en una pestaña del navegador, o dos pestañas), ya no se borra lo apuntado en una al guardar en la otra: la de antes deja de guardar y lo dice, con «Usar aquí» para volver a ella con todo al día. (PR 136)
- Con cobertura muy mala o el wifi lento de un camping, la app arranca en unos segundos con los datos guardados en vez de quedarse en «Cargando…» esperando a la red; la descarga sigue y queda para la próxima vez. (PR 136)
- Ninguna conexión se queda colgada: si un servicio no empieza a contestar en 30 s (2 minutos para los sitios de OpenStreetMap), se deja y se reintenta luego. (PR 136)
- Una base de datos descargada a medias o rota ya no sustituye a la buena. (PR 136)
- Si la app no termina de arrancar, al rato lo dice con «Reintentar» y «Descargar mis datos» (se restauran en Ajustes › Copia de seguridad), en vez de quedarse en «Cargando…». Antes de pasar tus datos a una versión nueva, se guarda una copia tal cual. (PR 136)

## 2.205.0 · 2026-12-18
- Cinco rutas base de invierno por Albania, Montenegro y Croacia para viajar en Navidad, por costa y valles: Albania del sur (Berat, Gjirokastër, Sarandë y el túnel de Llogara), Albania interior (Tirana, lago de Ohrid y Korçë), Montenegro (Ulcinj, bocas de Kotor, Cetinje y lago Skadar), Croacia del sur (Dubrovnik, Pelješac, Split y Šibenik) y las tres juntas en unas tres semanas, de Durrës a Durrës. Se cargan en Ruta › «Cargar ruta base». (PR 137)
- Avisos de invierno con su fuente si el viaje cae de noviembre a marzo: en Albania, carreteras de montaña cortadas (Theth, Valbona), el ferri de Koman y el puerto de Llogara; en Croacia, la bura, que cierra tramos de la A1, la costa y los puentes a caravanas, remolques y vehículos altos. (PR 137)

## 2.204.0 · 2026-12-18
- Tus datos, más a salvo: si al abrir la app el móvil no deja leerlos (un fallo puntual del almacenamiento, sobre todo en iPhone al volver de segundo plano), la app ya no arranca vacía ni guarda encima de ellos: avisa y ofrece «Reintentar». Antes, un solo fallo de lectura podía borrar todo. (PR 135)
- Si el iPhone cierra la conexión con el almacenamiento mientras la app está en segundo plano, la app abre otra sola y guarda igual, sin el aviso «No se ha guardado». (PR 135)
- Si la base de datos del navegador no abre, la app ya no guarda en otro sitio a escondidas (lo que luego podía sustituir a tus datos de verdad): lo dice y espera a que abra. (PR 135)
- Cambiar de perfil se guarda de una sola vez: si la app se cierra o falla a mitad, ningún perfil se pierde ni queda a medias. (PR 135)
- «Mi viaje» y los demás nombres de serie salen ya en tu idioma al crear el primer diario. (PR 135)

## 2.203.0 · 2026-12-18
- Tablet y ordenador: el menú de secciones pasa a una columna a la izquierda, las pestañas dejan de estirarse y el mapa ocupa el alto de la ventana. En el móvil no cambia nada. (PR 133)
- Tablet en horizontal y ordenador: Panel, Mapa y Presupuesto a dos columnas; el mapa o el resumen sigue a la vista mientras bajas por lo demás. (PR 133)
- ⛶ en las tablas, el mapa del Panel y los gráficos para verlos a pantalla completa; ✕ o Esc los devuelve a su sitio. (PR 133)

## 2.202.0 · 2026-12-18
- Recambios y talleres: concesionarios de Mercedes-Benz, MAN, Renault, Ford, Toyota y Land Rover donde escasean o hay poca cobertura, para tenerlos sin conexión: Marruecos, Mauritania, Argelia, Túnez, Egipto, Montenegro y Yukón, cada uno con su fuente (los dudosos, con su aviso). Salen solo si tu vehículo es de esa marca. (PR 132)

## 2.201.0 · 2026-12-18
- Mantenimiento › Recambios y talleres sirve para cualquier marca: la app la toma de «Marca y modelo» en Vehículo y enseña su asistencia 24 h y su buscador oficial de concesionarios (Iveco, MAN, Mercedes-Benz, DAF, Volvo Trucks, Scania, Renault Trucks, Stellantis —Fiat, Peugeot, Citroën…— y Volkswagen, cada uno con su fuente), un botón para buscar concesionarios de tu marca en la web en ese país y, en «Buscar en OpenStreetMap», los talleres que llevan el nombre de tu marca, los primeros. Las fichas de concesionarios Iveco y el plan del manual Iveco solo salen si tu vehículo es Iveco. (PR 131)

## 2.200.0 · 2026-12-18
- Papeles › Walkies y emisoras: para cada país de la ruta, qué radio se puede llevar y usar sin licencia (PMR446 en la UE; en el resto de la CEPT, como Suiza, Reino Unido, Andorra o Turquía, a confirmar; en EE. UU., FRS sin licencia y GMRS con licencia de la FCC, y el PMR446 europeo no vale) y dónde conviene declararlos en la aduana. Con la fuente de cada norma. (PR 129)

## 2.199.0 · 2026-12-18
- Presupuesto: si la ruta pasa por un país con pase de parques nacionales en los datos (hoy EE. UU., pase anual para no residentes de 250 USD, y Canadá, Discovery Pass de familia o grupo de 167,50 CAD; por vehículo), se suma a Generales una vez por año de estancia. En Parámetros generales, «Pase de parques nacionales» › «No lo compraré» lo quita. (PR 128)

## 2.198.0 · 2026-12-18
- Papeles › Con perro, gato o hurón: marca la casilla y verás lo que pide la UE (microchip, vacuna de la rabia y pasaporte europeo), si para volver a la UE desde los países de tu ruta hace falta el análisis de anticuerpos de la rabia (en rojo: se hace meses antes de salir; desde Marruecos, Túnez, Turquía, Albania…) o basta el certificado sanitario (Andorra, Suiza, Reino Unido, Balcanes de la lista, EE. UU., Canadá, México), las normas de los CDC para perros en EE. UU. y que confirmes la entrada en cada país. Con la fuente oficial de cada norma. (PR 127)

## 2.197.0 · 2026-12-18
- Sitios útiles, en todos los países: los campings que gestiona un organismo público (parques y bosques nacionales, BLM, parques estatales, ayuntamientos…) llevan 🏛 «público» con su gestor, si hay que reservar y el enlace a su web; en EE. UU., si no tiene web, a la búsqueda de Recreation.gov. Nuevo filtro «Para dormir › Solo públicos o gratis». Los sitios guardados se renuevan solos al abrir con conexión para traer estos datos. (PR 126)

## 2.196.0 · 2026-12-17
- En ruta y Mapa, en todos los países: «🏕 ¿Puedo dormir aquí?» dice de quién es el terreno donde estás o en el punto que toques del mapa (espacio protegido, parque nacional, zona militar o tierra indígena, de OpenStreetMap; en EE. UU., además, tierras públicas BLM, bosques y parques nacionales y zonas vírgenes del inventario PAD-US) y la norma general para pernoctar, en verde, ámbar o rojo y con su fuente. Ajustes › Conexiones prueba también los dos servicios. (PR 125)

## 2.195.0 · 2026-12-17
- Ruta › Restricciones para tu vehículo, en todos los países: «🔎 Comprobar la ruta» busca en OpenStreetMap, en las calles y pistas por las que pasa la ruta, gálibos de puentes y túneles, anchos, largos y pesos máximos, prohibido a camiones o a vehículos de motor y pistas solo 4x4, y dice cuáles no valen para tu vehículo (o el más grande del convoy), con el tramo y el km. En ruta avisa en rojo de lo que viene en los próximos 150 km. Si cambias de vehículo no hay que volver a comprobar. (PR 122)

## 2.194.0 · 2026-12-17
- Tres países nuevos: Reino Unido, Suiza y Austria, con sus datos y fuentes (combustible, ETA y pasaporte para el Reino Unido, aduana, seguro, viñetas, peajes, zonas de bajas emisiones de Londres, comida, camping, seguridad del MAEC, teléfonos de emergencia y talleres Iveco), pasos de frontera, mapa ligero sin conexión y mapas detallados y relieve por zonas. (PR 124)
- Ferris al Reino Unido desde Santander, Bilbao, Caen y Calais, y el tren por el túnel del canal (LeShuttle, que lleva autocaravanas de hasta 4,2 m y 25 t). Dos rutas base nuevas: Reino Unido de Portsmouth a las Highlands, y Suiza y Austria de Barcelona a Viena. (PR 124)
- Viñetas por días, 10 días, meses o año: el presupuesto elige la más barata para tu estancia (Austria, Suiza…). En Suiza, por encima de 3,5 t, suma la tasa de pesados por días; en Austria avisa de que se paga por km con la GO-Box. (PR 124)

## 2.193.0 · 2026-12-17
- La app en italiano: elígelo en Ajustes › Idioma y apariencia (o sale solo si el móvil está en italiano). Toda la app, la ayuda y los datos de los países (notas, trámites, fuentes, talleres y ferris) están traducidos; el importador de gastos reconoce también las columnas en italiano. (PR 123)

## 2.192.0 · 2026-12-17
- Países: Canadá y México, con su ficha completa y fuente en cada dato: entrada con pasaporte español (eTA de Canadá; en México hasta 180 días y derecho de no inmigrante), importación temporal del vehículo (en México, el permiso de Banjercito con su depósito; si pasa de 3,5 t solo en la frontera), seguro (la Carta Verde no vale; en México, seguro mexicano), gasóleo y gasolina, peajes, comida, camping, acampada libre, pase de parques de Canadá y seguridad del Ministerio de Exteriores. Sin red Iveco confirmada: sale con «Dato dudoso». (PR 121)
- Dos rutas base nuevas: Canadá de costa a costa desde Halifax (adonde llega el barco Ro-Ro) hasta Vancouver por el Yukón, y México desde Los Ángeles por Baja California, el ferri La Paz–Mazatlán (con precio de 2026), las ciudades coloniales y el Yucatán, sin pasar por las zonas que Exteriores pide evitar. (PR 121)
- 13 pasos fronterizos con Estados Unidos, temporada de invierno en Canadá y de huracanes en México, clima de 29 ciudades, teléfonos de emergencia de México (911 y 088) y enlace a los avisos del Servicio Meteorológico Nacional en En ruta. (PR 121)
- Mapa detallado sin conexión: 15 zonas de Canadá y 9 de México (unos 1.000 MB en total, de 8 a 85 MB cada una), con relieve. Mapa ligero sin conexión: Canadá y México. (PR 121)

## 2.191.0 · 2026-12-17
- Ajustes › Estado de las conexiones: en el móvil, el título con su resumen de colores y el estado y las fechas de cada servicio caben en una sola línea, con puntos de color más pequeños, fechas en números y etiquetas cortas («Bien» y «Fallo»). (PR 117)

## 2.190.0 · 2026-12-17
- Mapa ligero sin conexión: ya está Andorra, con sus carreteras principales y poblaciones de OpenStreetMap (Natural Earth no tiene ninguna carretera suya). La lista y el mapa dicen su fuente y licencia (ODbL). (PR 118)

## 2.189.0 · 2026-12-17
- Ajustes › Unidades: métricas o imperiales de EE. UU. Con imperiales, la app enseña millas, galones, libras, pies, °F, mph y millas por galón en todas las pantallas, la ayuda y el mapa (también la escala). Los campos para escribir siguen en km, litros, metros y kg, como dicen sus etiquetas. (PR 120)

## 2.188.0 · 2026-12-17
- En ruta, en todos los países: debajo del viento salen los incendios forestales a menos de 50 km de los próximos 300 km de ruta. En Europa, el norte de África y Turquía son los de los últimos 7 días de EFFIS (Copernicus), con fecha, lugar y hectáreas, en ámbar porque pueden estar apagados; en EE. UU. siguen los activos del NIFC. La franja solo cita las fuentes que usó. (PR 119)
- Ajustes › Conexiones prueba también los incendios de EFFIS. (PR 119)

## 2.187.0 · 2026-12-17
- En ruta › Plan de regreso («Si no vuelvo»): pon hasta qué hora esperas tener cobertura, por dónde vas y la matrícula, y «Enviar plan» se lo manda a quien elijas con tu posición, el vehículo y a quién llamar si no das señales. En ruta cuenta las horas que faltan y avisa en rojo si se pasa; «Estoy bien» lo cierra. Debajo, los teléfonos de emergencia del país donde estás (los 23 países de la app: general, policía, ambulancia, bomberos, gendarmería…) con su fuente, y qué hacer si te quedas tirado. (PR 113)
- Las horas de «De las…» en el viento y los avisos salen bien en inglés y francés. (PR 113)

## 2.186.0 · 2026-12-17
- Mapa: las dos secciones de mapas sin conexión se llaman ahora «Mapa detallado sin conexión» y «Mapa ligero sin conexión», y sus listas se ven igual: país por orden alfabético en el idioma de la app, «en tu ruta» y el botón a la derecha. (PR 116)
- Mapa detallado sin conexión: «Descargar las de mi ruta», arriba de la lista, baja de una vez el mapa y el relieve que faltan de los países de tu ruta y dice cuánto ocupa. (PR 116)
- Fuentes y datos (pendientes y desactualizados) y «¿De dónde sale cada dato?» en Presupuesto y Combustible: los datos van en bloques plegables por país, por orden alfabético; lo general (ferris, cambios y km) sigue arriba. (PR 116)
- Si la actualización de datos ya está en marcha (al abrir o al volver la cobertura), no se lanza otra a la vez. (PR 116)

## 2.185.0 · 2026-12-17
- Ajustes › 🔑 Administrador, más herramientas (solo en el móvil del autor): usuarios de hoy, esta semana y este mes con GoatCounter; lista de los códigos regalados para copiarlos o anularlos; encender Xeito Pro para todos y poner un aviso en el Panel de todos sin publicar versión nueva (data/pro.json); pedir un país nuevo, una corrección o marcar un dato dudoso con una incidencia de GitHub ya rellena; fecha de los datos y los mapas, actualizar todo, conexiones y registro de errores. (PR 115)
- Panel: si el administrador publica un aviso para todos (por ejemplo, una frontera cerrada), sale arriba del todo, en rojo si es grave, hasta su fecha. (PR 115)
- Los enlaces que llevan a un bloque plegado de Ajustes, como Conexiones, ahora lo abren. (PR 115)

## 2.184.0 · 2026-12-17
- La app, en alemán (Deutsch): elígelo en Ajustes › Idioma y apariencia, o sale solo si el móvil está en alemán. También van en alemán los datos de los 23 países (precios, normas, fronteras, fuentes, talleres…), la ayuda y la guía, y al importar gastos se reconocen las columnas en alemán (Datum, Betrag, Währung…). (PR 114)

## 2.182.0 · 2026-12-17
- Mapa › Mapa propio sin conexión: las zonas van agrupadas por país, que se pliega y despliega tocando su nombre (por orden alfabético en el idioma de la app; los de tu ruta salen abiertos), con cuántas zonas tiene, lo que ocupan y cuántas has descargado. En cada zona los botones van uno encima de otro y lo que abarca va debajo, a todo el ancho, para que no se amontone en pantallas pequeñas. (PR 110)

## 2.181.0 · 2026-12-17
- Versión gratis y Xeito Pro preparadas, con Pro apagada: hoy todo sigue abierto y no cambia nada al usarla. Cuando se active, la versión gratis tendrá 2 escenarios, 1 vehículo propio y 1 perfil, y exportar a Excel será de Pro. Lo que ya tengas no se quita nunca, y el uso sin conexión, los mapas, sincronizar y las copias seguirán gratis. (PR 111)
- Ajustes › ☕ Apoya: sale el código anónimo de este móvil, con «Copiar». Un código Pro vale en un solo móvil; si cambias de móvil, el autor te hace uno nuevo y el anterior deja de valer la próxima vez que se abra con conexión. (PR 111)
- Ajustes › 🔑 Administrador, solo en el móvil del autor (con su clave): ver la app como usuario gratis o Pro, crear códigos de apoyo, regalar Pro a un móvil y anular el anterior. (PR 111)
- Ajustes › Privacidad: dice que el código anónimo del móvil no sale de él salvo que lo mandes tú. (PR 111)

## 2.180.0 · 2026-12-17
- Ajustes › Privacidad, nuevo: qué sale de tu móvil (tus datos de viaje se quedan en él) y a qué servicios públicos pide datos la app. (PR 109)
- La app cuenta de forma anónima cuántos móviles la usan cada día, semana y mes, con GoatCounter (sin cookies, sin guardar la IP): un aviso como mucho por periodo, con la versión, el idioma y si está instalada. Nunca tu ruta, tus gastos ni dónde estás. Se apaga con la casilla «Enviar estadísticas anónimas», y no envía nada si el navegador pide no rastrear. (PR 109)

## 2.179.0 · 2026-12-17
- En ruta, en EE. UU. y Canadá: debajo del viento salen los avisos oficiales en vigor donde estás y hasta 150 km por delante (bandera roja por riesgo de incendio, crecidas, nieve, calor, tormentas…) del NWS y de Environment Canada, y los incendios forestales activos a menos de 50 km de los próximos 300 km de ruta (NIFC), con su tamaño y cuánto está contenido. En rojo, un aviso grave o un incendio a menos de 10 km. Se renuevan solos con conexión y quedan guardados. (PR 108)
- Ajustes › Conexiones prueba también estas tres fuentes. (PR 108)

## 2.178.0 · 2026-12-17
- Estados Unidos, país nuevo: ESTA (40 USD, 90 días), importación temporal del vehículo hasta un año, seguro (la Carta Verde no vale), gasóleo y gasolina por litro, peajes por matrícula, camping y acampada libre gratis en tierras del BLM, comida, seguridad del MAEC, pase de parques nacionales (250 USD), aviso de huracanes y clima de 18 ciudades, cada dato con su fuente. (PR 107)
- Se llega en barco Ro-Ro desde el norte de Europa: la ficha del país dice lo que cuesta (unos 59 € por m³ hasta Baltimore) y hay una ruta base de costa a costa que empieza y acaba en Baltimore. (PR 107)
- Mapas sin conexión de EE. UU. en 26 zonas (de 7 a 92 MB cada una, 1,6 GB en total; solo bajas las que quieras) con relieve, y mapa básico del país. (PR 107)

## 2.177.0 · 2026-12-16
- Vehículo › Viaje en grupo (convoy): marca los otros vehículos que van con el activo. Combustible compara la autonomía de todos en el tramo más largo sin gasolinera, el Panel avisa si alguno no llega o no es 4x4 en pista, y los sitios útiles dicen «No cabe» con las medidas del más grande. (PR 106)

## 2.176.0 · 2026-12-16
- Relieve: las subidas y bajadas llevan el nombre del puerto de montaña (⛰) y su altura cuando OpenStreetMap lo tiene, en Ruta › Relieve y en En ruta. Los puertos llegan con la descarga de sitios útiles, que se renueva sola una vez para traerlos; en el mapa salen si eliges «Puerto de montaña». (PR 105)

## 2.175.0 · 2026-12-16
- En ruta: aviso arriba con tus ★ Mis sitios en los próximos 150 km (a menos de 20 km de la ruta), con los km, el desvío, tu nota y 📍 para ir. Los marcados cerrados no avisan. (PR 104)

## 2.174.0 · 2026-12-16
- Combustible › Agua y víveres: el agua se calcula con el tramo más largo sin pueblo, gasolinera ni punto de agua, contando las fuentes, puntos de agua y campings con agua de los sitios descargados (OpenStreetMap, iOverlander y ★ Mis sitios) a menos de 5 km de la ruta. Los víveres siguen con el tramo más largo sin gasolinera segura. (PR 103)

## 2.173.0 · 2026-12-16
- En inglés y en francés, los datos de los países también salen traducidos: notas, trámites, visados, seguros, avisos «Dato dudoso», seguridad, ferris, fronteras, talleres, ciudades y unidades (p. ej. «/30 días»). Las cifras, las fechas de consulta y los enlaces a las fuentes son los mismos; un dato que acaba de cambiar sale en español hasta que se traduce. (PR 102)
- La fiabilidad de cada fuente (alta, media, baja) sale en el idioma elegido. (PR 102)

## 2.172.0 · 2026-12-16
- Datos revisados con fuentes oficiales: el seguro de frontera de Bosnia y Herzegovina (tarifa oficial vigente hasta finales de 2026), la comida en Kosovo (niveles de precios de Eurostat: unos 5,20 € por persona y día comprando en tiendas) y la importación temporal en Argelia (Titre de Passage en Douane, 3 meses prorrogables a 6) dejan de ser «Dato dudoso». Serbia, Montenegro, Turquía, la comida en Andorra y la pernocta en Libia siguen con el aviso, ahora con más detalle de por qué. (PR 101)

## 2.168.2 · 2026-12-16
- El «?» de ayuda ya no baja solo a la línea siguiente cuando un título o una fila de botones no cabe: va siempre junto a su última palabra o a su último botón, también en inglés y en francés. (PR 100)

## 2.168.1 · 2026-12-16
- Ajustes › Idioma y apariencia: el idioma, el modo claro u oscuro y los colores van juntos en un recuadro, cada uno con su título y separados entre sí. (PR 99)

## 2.168.0 · 2026-12-16
- La app ya está en inglés y en francés, además de en español. Sale en el idioma del móvil y se cambia en Ajustes › Idioma y apariencia. Los datos de los países (notas, trámites, fuentes) siguen en español por ahora; los nombres de los países salen en el idioma elegido. (PR 98)

## 2.167.0 · 2026-12-16
- Gastos repartidos: en Gastos escribe quiénes viajáis y, al apuntar un gasto (en Gastos o en Hoy), elige quién pagó y si es para todos o solo para uno. La app dice cuánto ha puesto cada uno, cuánto le toca y quién paga a quién para quedar en paz. Los gastos de antes se asignan de una vez. (PR 97)

## 2.166.0 · 2026-12-16
- «📤 Compartir el plan» en el Panel: manda por WhatsApp, correo o SMS un resumen del escenario activo con las fechas, los km, el vehículo, las paradas en orden, los países con sus días y el presupuesto probable. Sin conexión o sin hoja de compartir, lo copia para pegarlo. (PR 96)

## 2.165.0 · 2026-12-16
- ★ Mis sitios: toca ☆ en un sitio útil (lista o mapa) para guardarlo con tu nota. Sale más grande en el mapa, con tu nota en las listas, y se conserva aunque cambies la ruta, vuelvas a descargar o quites los de iOverlander. Están en Mapa › Sitios útiles › «★ Mis sitios». (PR 95)

## 2.164.0 · 2026-12-16
- Lista de equipaje en Papeles: lo que llevar, por grupos, con sugerencias según tu vehículo y tu ruta (en bici o moto, parches; con pistas, eslinga y pala; con arena, planchas; fuera de Europa, potabilizadora, repelente y adaptador de enchufe). Marca lo que ya llevas, quita y añade lo tuyo; «Desmarcar todo» la prepara para el siguiente viaje. (PR 94)
- La ayuda del Mapa explica cómo importar los sitios de iOverlander. (PR 94)

## 2.163.0 · 2026-12-16
- Preparación para otros idiomas terminada: todos los textos de la app (avisos, sitios útiles, conexiones, tutoriales, foro, errores, la Guía, la Ayuda completa y cada «?») salen ya del archivo de textos, listo para traducirlo. En español se ven igual. (PR 93)
- 🌐 Sugerir una traducción: si el mismo texto sale en una pantalla y en su ayuda, el mensaje lleva los dos sitios para corregirlo en todos. (PR 93)
- Arreglado: el aviso de agua del Panel y el «No cabe» de los sitios útiles escribían los decimales con punto («7.5 l», «3.2 m»); ahora con coma, como el resto de la app. (PR 93)

## 2.162.0 · 2026-12-16
- Importar sitios de iOverlander: descarga tú el CSV de un país en su web y elígelo en Mapa › Sitios útiles. Sus sitios (acampada libre, campings, agua, duchas, talleres y más) salen junto a los de OpenStreetMap en el mapa, En ruta y dónde dormir de las etapas. Se guardan solo en tu móvil (sus condiciones solo permiten el uso personal); los cerrados no se importan y volver a importar un país lo pone al día sin repetir. (PR 91)
- Si iOverlander dice que un sitio no es apto para vehículos grandes y el tuyo pasa de 3,5 t o 7 m, sale «No cabe». (PR 91)
- Datos que faltaban, con su fuente: comida y camping en España, Francia, Portugal y Andorra; comida en Kosovo; dónde dormir en Libia (hotel básico, no hay campings); precio del seguro de frontera en Bosnia, Serbia, Montenegro, Macedonia del Norte, Albania y Turquía; y concesionarios Iveco en Eslovenia, Croacia, Bosnia, Albania y Macedonia del Norte. Lo que no es seguro lleva «Dato dudoso». Llegan solos al abrir la app con conexión. (PR 92)

## 2.161.2 · 2026-12-15
- Un solo «?» en cada sitio: en Papeles, Presupuesto, Mapa y Ayuda completa salían dos juntos y ahora uno solo explica todo el bloque. (PR 90)

## 2.161.1 · 2026-12-15
- Al ocultar, mostrar o renombrar una partida en Ajustes, la pantalla ya no salta arriba del todo: el bloque Partidas sigue abierto y donde estabas. Pasaba al llegar desde «✎ Partidas» en Gastos o Hoy, y en cualquier bloque abierto por un enlace o un tutorial. (PR 89)

## 2.161.0 · 2026-12-15
- Aviso sobre los datos: salen de las fuentes citadas junto a cada uno, son orientativos y la app no se hace responsable de ellos. Se enseña una vez en el Panel (hasta pulsar «Entendido»), resumido arriba de Fuentes y entero en Ajustes › Acerca de. (PR 88)

## 2.160.0 · 2026-12-15
- La app se llama «Xeito Overland» en todas partes: bajo el icono del móvil (antes «Overland»), en Ajustes › ☕ Apoya Xeito Overland y en las sugerencias que envías (antes «Viajar»). La dirección web sigue siendo laranxo.github.io/Viajar. (PR 87)

## 2.159.1 · 2026-12-15
- El camión camper ya no es 4x4 por defecto: se llama «Camión camper» y el 4x4 se elige en Vehículo (4x4: sí). Su plan de mantenimiento orientativo es el de las autocaravanas, sin diferenciales ni reductora. (PR 86)

## 2.159.0 · 2026-12-15
- Dos tipos de vehículo nuevos en «＋ Añadir mi vehículo»: 🚛 Camión camper (célula sobre chasis de 7,5 t; se calcula como camión) y 🚲 Bicicleta. (PR 85)
- En bici: sin combustible, peajes, viñetas ni permiso de conducir; la ruta va por caminos y carreteras para bicis (sin autopistas) y el relieve suma horas de pedaleo y avisa de cuestas desde el 8 %. Combustible enseña solo el agua y los víveres, y En ruta no pide litros. (PR 85)
- Bici: ferri estimado con la tarifa de bicicleta de La Méridionale (15 €), talleres de bici de OpenStreetMap y plan de mantenimiento propio (cadena, frenos, ruedas, cables). (PR 85)
- Arreglado: el motor de rutas y «Evitar» autopistas o peajes elegidos encima de las paradas no se usaban al calcular los tramos nuevos. (PR 85)

## 2.158.1 · 2026-12-15
- Ida y vuelta más clara: en la lista de paradas, el lugar que se repite a la vuelta dice «otra vez, como la 1», y en el mapa lleva un solo número con las dos vueltas («1·13») en vez de dos números uno encima del otro. Al moverlo, se corrige en las dos. (PR 84)
- Arreglado: en el móvil la página se movía a los lados. El menú ⋯ de las paradas era más ancho que la pantalla y la ensanchaba; ahora cabe y nada puede ensanchar la página. (PR 84)

## 2.158.0 · 2026-12-15
- Una sola ruta: la del escenario activo. La «ruta planificada» del Mapa desaparece; si tenías una, pasa sola a un escenario nuevo con sus trazados. (PR 83)
- Ruta: la tabla de tramos pasa a ser una lista de paradas numeradas que se ordenan arrastrando ⠿, con su tramo plegado entre cada dos (km, tipo de vía, peaje o ferri y noches). ⋯ lleva a «Ver en el mapa» y a quitar las paradas de antes o de después. (PR 83)
- «Añadir parada», en Ruta y en el Mapa: un solo campo para pueblo, dirección, coordenadas o un enlace pegado de Google Maps, OpenStreetMap u OsmAnd, y 📍 para donde estás. Eliges si va donde menos alargue, al principio, al final o antes de una parada. Sin conexión, el país sale de las fronteras del mapa sin conexión. (PR 83)
- Encima de las paradas: motor (OSRM u OpenRouteService) y «Evitar», que antes estaban en el Mapa, y ↶ deshacer, ↷ rehacer, ⇅ invertir, ↺ ida y vuelta y ⚡ ordenar las paradas para hacer menos km. (PR 83)
- Mapa: paradas numeradas. Al tocar (o mantener pulsado) un punto, «Salir de aquí», «Parada aquí» o «Llegar aquí»; lugares, sitios útiles y puntos importados tienen «Añadir a la ruta». (PR 83)
- Mapa: los números se arrastran para mover la parada al sitio exacto y el «+» de mitad de cada tramo se arrastra para meter una. «Mover con el centro del mapa» pone una cruz para colocarla con una mano. Al tocar un tramo sale su ficha, que se cambia ahí mismo. ⛶ abre el mapa a pantalla completa con las paradas en una hoja abajo. (PR 83)
- Países › Lugares: «Ver en el mapa» enseña el lugar centrado; si no está en su sitio, arrastra el marcador y se corrige al soltarlo. Al corregir unas coordenadas se olvidan los km calculados de sus tramos. (PR 83)
- Mapa › GPX: «→ Paradas» pone los puntos de un GPX o KML importado (o el inicio y el final de su traza) al final de tu ruta. (PR 83)

## 2.157.0 · 2026-12-14
- Las fotos de tickets y documentos ocupan un 25 % menos en el móvil: se guardan en binario y no como texto. Las que ya tenías se pasan solas la primera vez que las abres o haces una copia; la copia de seguridad «con fotos» no cambia. (PR 82)

## 2.156.0 · 2026-12-14
- Ajustes › ☕ Apoya Viajar y su ayuda: texto retocado, «funciona sin conexión». (PR 81)

## 2.155.0 · 2026-12-14
- Los bloques de consulta (clima, gráficos, calculadora…) ya no se ocultan desde su «?», para no quitar uno sin querer: se ocultan en Ajustes › Menú › Bloques, con una casilla por bloque agrupadas por pantalla. (PR 80)
- Ajustes › Menú: «Todo» pasa a ser «Ver todo» y devuelve de una vez todas las pantallas y todos los bloques. (PR 80)

## 2.154.0 · 2026-12-14
- Ajustes › ☕ Apoya Viajar: texto más corto, solo con la invitación a un café. La línea ☕ del pie de las pantallas ya no se puede quitar, y vuelve a salir si la habías quitado. (PR 79)

## 2.153.0 · 2026-12-14
- Ajustes › Estado de las conexiones: lo que no es un fallo sale en ámbar 🟡 con una frase corta. Puede ser un respaldo caído mientras la fuente principal funciona («No afecta») o el cupo gratuito agotado (error 429), que se renueva solo. En ruta, si el tiempo no llega por el cupo, lo dice y recuerda que vale la última previsión guardada. (PR 78)

## 2.152.0 · 2026-12-14
- Los botones que actúan sobre todo un bloque salen debajo de su título, como «Calcular km reales», y no al final de la lista: «Probar conexiones ahora» y los de errores en Ajustes, «Actualizar el tiempo» en En ruta, «Trazar por carretera» en Diario y «Guardar las zonas de mi ruta» en Mapa. (PR 77)

## 2.151.0 · 2026-12-14
- ☕ «Invitar a un café» ya lleva a la página de Viajar en Ko-fi (tarjeta, Apple Pay, Google Pay o PayPal). Sale en Ajustes › Apoya Viajar, al final de Novedades y en una línea discreta al pie de cada pantalla. Sin conexión solo avisa. (PR 76)

## 2.150.0 · 2026-12-14
- Ajustes › ☕ Apoya Viajar: la app sigue gratis, sin anuncios y funciona sin conexión. Si te ayuda, puedes invitar a un café al autor; al pie de cada pantalla sale una línea discreta. (PR 74)

## 2.149.0 · 2026-12-14
- Relieve: las alturas salen primero de las teselas de altura de AWS, que no tienen límite, y Open-Meteo queda de respaldo. Antes, el perfil de una ruta larga gastaba el cupo gratuito de Open-Meteo y el tiempo en ruta daba «HTTP 429». Si Open-Meteo dice 429, la app deja de pedirle un rato en vez de insistir. (PR 75)

## 2.148.0 · 2026-12-14
- El botón de abajo a la derecha para abrir o cerrar todos los bloques ahora dice lo que hace: «▾ Desplegar todo» o «▸ Plegar todo». (PR 73)

## 2.147.0 · 2026-12-14
- Gasolineras, talleres y sitios útiles de OpenStreetMap: si un servidor de Overpass está caído (error 502), la app prueba los otros y recuerda el que contestó. «Probar conexiones» ya no marca fallo solo porque cae el primero. (PR 72)
- Relieve: si Open-Meteo no da las alturas, ahora salen de las teselas de altura del Open Data de AWS, que sí funcionan desde el móvil. OpenTopoData nunca llegaba: el navegador lo bloqueaba. (PR 72)

## 2.146.0 · 2026-12-14
- En todas las pantallas con varios bloques plegables, un botón abajo a la derecha (junto a ↑ ↓) los despliega todos a la vez, o los pliega todos si ya están abiertos. La app lo recuerda. (PR 71)

## 2.145.0 · 2026-12-14
- Ruta › Tramos: «Calcular km reales» está ahora encima de la tabla, con cuántos tramos tienen ya km por carretera y cuántos son estimados. Ya no hay que bajar hasta el final con muchos tramos. (PR 70)

## 2.144.0 · 2026-12-14
- Ajustes › Acerca de: la app tiene licencia PolyForm Noncommercial. Puedes usarla, cambiarla y compartirla gratis sin ánimo de lucro; para ganar dinero con ella hace falta permiso del autor. (PR 69)

## 2.143.0 · 2026-12-14
- Ruta: cada tramo tiene «Noches» para quedarte días en su destino, y Etapas por días trae la fecha de salida y el clima normal de donde acaba cada día (máxima/mínima y avisos de calor, frío, bochorno, lluvia y viento). Si las etapas no suman los días por país, un botón los iguala. (PR 67)
- Calendario › «Mejor época para salir»: cuántos avisos de clima tendría el viaje saliendo cada mes, con el mejor marcado (tócalo para elegir esa fecha), y cada zona de la ruta mes a mes. (PR 67)
- Clima de 29 lugares más: España, Portugal, Francia, Andorra, más Marruecos, Argelia, Túnez, Libia y Egipto (temperaturas de Wikipedia, CC BY-SA). (PR 67)

## 2.142.0 · 2026-12-14
- Ajustes preparado para otros idiomas: todos sus textos salen del archivo de idiomas, y los nombres de países del pasaporte los da el propio móvil. Sin cambios a la vista en español. (PR 66)

## 2.141.0 · 2026-12-14
- Sitios útiles en la ruta: nuevo botón «🛝 Parque infantil» (de OpenStreetMap), que se descarga solo si lo eliges, como hoteles, talleres y GLP. (PR 65)

## 2.140.0 · 2026-12-14
- Novedades: Ajustes › Acerca de enseña qué cambia en cada versión, y el aviso de versión nueva enseña qué trae antes de actualizar. (PR 63)

## 2.139.0 · 2026-12-14
- Vehículo: botón «＋ Añadir mi vehículo» con los tipos a la vista, y aviso mientras uses el vehículo de ejemplo. (PR 62)

## 2.138.0 · 2026-12-14
- Hoy: «Guardar y enviar parte» comparte el día (dónde dormís, km y nota) por WhatsApp, SMS o correo. (PR 61)
- Ajustes › Sincronizar con otro móvil: enviar y recibir el perfil por archivo, sin servidor ni internet. (PR 61)

## 2.137.0 · 2026-12-14
- Bloques plegables: las pantallas largas empiezan con sus bloques secundarios plegados; se abren tocando el título y la app recuerda cuáles abres. (PR 68)

## 2.135.0 · 2026-12-14
- Relieve: las alturas ya no fallan con rutas largas por el límite de Open-Meteo, y si fallan se ve el motivo. (PR 64)

## 2.134.0 · 2026-12-13
- Menú a medida: los bloques de consulta (clima, gráficos, calculadora, talleres…) se ocultan desde su «?» y vuelven desde Ajustes › Menú. (PR 60)

## 2.133.0 · 2026-12-13
- Idiomas, fase 0 (7): Países y Fuentes preparan sus textos para traducirse. En español no cambia nada a la vista. (PR 59)

## 2.132.0 · 2026-12-13
- Partidas de gasto e ingreso en Ajustes: crear, renombrar, ocultar, fusionar y quitar; ✎ en cada apunte de Gastos para cambiarle la partida. (PR 58)

## 2.131.0 · 2026-12-13
- Previsión de gasto: cada partida a su ritmo (el combustible ya no dispara la media diaria) y lleno a lleno con el km de la noche. (PR 57)

## 2.130.0 · 2026-12-13
- Relieve: perfil de altura por tramo, litros y horas de más por las cuestas, y sombreado del relieve sin conexión en el Mapa. (PR 56)

## 2.129.0 · 2026-12-13
- Hoy: tocar ⛽ Combustible abre el repostaje (litros, cuentakilómetros, lleno) en vez de apuntar al momento; 📷 Ticket y 📍 Guardar dónde estoy se ven sin desplegar «Más». (PR 55)

## 2.128.0 · 2026-12-13
- Perfiles: empezar de cero sin perder lo anterior y recuperarlo después. (PR 54)

## 2.127.0 · 2026-12-13
- Mapa en el móvil: un dedo mueve la página y dos mueven el mapa. El mapa del Panel ya no bloquea el desplazamiento. (PR 53)

## 2.126.0 · 2026-12-13
- Idiomas, fase 0 (6): la sección Vehículo prepara sus textos para traducirse. En español no cambia nada a la vista. (PR 51)

## 2.125.0 · 2026-12-13
- Menú a medida: perfiles de menú y casillas en Ajustes › Menú para ocultar pantallas que no usas. (PR 52)

## 2.123.0 · 2026-12-13
- Idiomas, fase 0 (5): la sección Dinero prepara sus textos para traducirse. (PR 50)

## 2.122.0 · 2026-12-13
- Idiomas, fase 0 (4): la sección Viaje prepara sus textos para traducirse. (PR 49)

## 2.121.0 · 2026-12-13
- Idiomas, fase 0 (3): el Mapa prepara sus textos para traducirse y guarda las capas elegidas por identificador. (PR 48)

## 2.120.0 · 2026-12-13
- Idiomas, fase 0 (2): piezas comunes, Panel, Ruta y Escenarios preparan sus textos para traducirse. (PR 47)

## 2.119.0 · 2026-12-13
- Idiomas, fase 0 (1): fechas y números según el idioma, y nuevo tipo «🌐 Traducción» en «Sugerir o avisar». (PR 45)

## 2.118.0 · 2026-12-13
- Foro: temas filtrados por tu tipo de vehículo y categorías nuevas. (PR 46)

## 2.116.0 · 2026-12-13
- Tu moneda: las cifras de cada país salen en su moneda y, entre paréntesis, en la tuya. Calculadora de cambio en Hoy y Gastos. (PR 43)

## 2.115.0 · 2026-12-13
- Arreglo interno: dos versiones salieron con el mismo número. (PR 44)

## 2.114.0 · 2026-12-13
- En ruta: línea de viento y tormentas con semáforo según tu vehículo, ahora y en las próximas 12 horas por delante. (PR 41)
- Flechas ↑ ↓ en las pantallas largas y «↑ Índice» en la Ayuda completa. (PR 42)

## 2.113.0 · 2026-12-13
- Botón «💡 Sugerir o avisar» para mandar ideas, fallos y datos erróneos por correo o al foro. (PR 40)

## 2.112.0 · 2026-12-13
- Arreglados 10 fallos encontrados al revisar el código, con más pruebas. (PR 39)

## 2.111.0 · 2026-12-13
- Ayuda completa: «?» en cada bloque y la ayuda entera en un documento con buscador. (PR 38)

## 2.110.0 · 2026-12-13
- Etapas por días con dónde dormir y horas de sol, aviso de sitios viejos o cerrados, perfil de viajero, evitar autopistas y tiempo en las próximas paradas. (PR 37)

## 2.102.0 · 2026-12-13
- Menús: la ayuda «?» a la derecha del todo; Foro y Ajustes pasan a la cabecera. (PR 36)

## 2.101.0 · 2026-12-13
- Normas según el vehículo: permiso de conducir, viñetas, Crit'Air y ZTL, alquiler y azufre del gasóleo. (PR 32)

## 2.100.0 · 2026-12-13
- Foro desde toda la app: botón 💬 y «Preguntar en el foro» en cada tema. (PR 33)

## 2.99.0 · 2026-12-13
- Tutoriales: arreglo en iPhone (no chocan con la cabecera). (PR 35)

## 2.96.0 · 2026-12-13
- Pestañas de arriba: se esconden al bajar y vuelven al subir. (PR 27)

## 2.95.0 · 2026-12-13
- Tutoriales que caben en la pantalla del móvil, en vertical y en horizontal. (PR 34)

## 2.70.0 · 2026-12-13
- Foro de la comunidad (Discourse). (PR 24)

## 2.65.0 · 2026-12-13
- Clima por zona: lluvia, viento, sol y bochorno además de máximas y mínimas. (PR 28)

## 2.61.0 · 2026-12-13
- Mantenimiento y talleres según el vehículo; sitios de hotel, taller y GLP en la ruta. (PR 31)

## 2.60.0 · 2026-12-13
- Dónde dormir (camping, libre u hotel), ferris por clase de vehículo y peajes de Marruecos por clase. (PR 29)

## 2.40.0 · 2026-12-13
- Mapas sin conexión de España, Portugal, Francia y Andorra. (PR 25, PR 30)

## 2.31.0 · 2026-12-13
- Tipo de vehículo (camión, autocaravana, coche, moto…), gasolina y ruta para camión o turismo. (PR 26)

## 2.30.1 · 2026-12-13
- Sitios útiles: la descarga aguanta servidores de OpenStreetMap saturados. (PR 23)

## 2.30.0 · 2026-12-13
- Sitios útiles de OpenStreetMap a lo largo de la ruta: campings, agua, vaciado, duchas, gas, cajeros… guardados para usar sin conexión. (PR 22)

## 2.29.0 · 2026-12-12
- La app se instala y funciona en iPhone y iPad (iOS 17.5 o posterior). (PR 18)

## 2.28.0 · 2026-12-12
- Gastos va fluido con miles de apuntes; las copias de una versión más nueva de la app se rechazan con aviso. (PR 20)

## 2.27.0 · 2026-12-12
- Si no se puede guardar, la app avisa; copias de seguridad más seguras y errores visibles en Ajustes. (PR 19)
- Mapas: nueva forma de publicarlos en Hugging Face. (PR 21)

## 2.26.0 · 2026-12-12
- Mapas propios sin conexión servidos desde Hugging Face; la dirección se puede cambiar en Ajustes. (PR 17)

## 2.25.0 · 2026-12-12
- El día se apunta solo en Hoy (Diario lo corrige) y En ruta avanza sola con el cuentakilómetros. (PR 16)

## 2.24.0 · 2026-12-12
- Cada pantalla se abre arriba del todo. (PR 14)

## 2.23.0 · 2026-12-12
- Pantalla Ajustes: todo lo que configura la app en un solo sitio. (PR 15)

## 2.22.0 · 2026-12-12
- La app ya no se actualiza sola: pregunta antes. «Buscar actualizaciones» en Acerca de. (PR 13)

## 2.21.0 · 2026-12-12
- Apariencia: modo claro, oscuro o como el sistema. (PR 12)

## 2.20.0 · 2026-12-12
- Ruta realmente recorrida trazada con las ubicaciones 📍 guardadas. (PR 10)
- Precio del gasóleo de España y Francia con fuente. (PR 11)

## 2.19.0 · 2026-12-12
- Medias del viaje: gasto, gasóleo, km y l/100 km por día y por partida. (PR 9)
- Mapas: zoom ajustado al tamaño real de cada zona. (PR 8)

## 2.18.0 · 2026-12-12
- Pantalla Hoy para apuntar cada gasto y los datos del día. (PR 5)

## 2.17.0 · 2026-12-12
- Recambios Iveco y talleres de camión por país. (PR 3)

## 2.16.0 · 2026-12-12
- Italia, los Balcanes y Turquía. (PR 4)

## 2.15.4 · 2026-12-12
- Aviso «Dato dudoso» cuando las fuentes se contradicen o un dato es poco fiable. (PR 6)

## 2.15.3 · 2026-12-12
- Ferris para vehículo alto, coste de vida, seguros fronterizos, Libia y Egipto. Mapas de Argelia en siete zonas. (PR 1, PR 2, PR 7)
