// Guía completa: del primer arranque al viaje y la vuelta, con tutoriales guiados y glosario.
import {html} from '../html.js';
import {hq} from '../helpitems.js';
import {S, save} from '../model.js';
import {TUTORIALS, startTour} from '../tour.js';
import {on, commit} from '../events.js';
import {feedbackLine} from '../feedback.js';
import {tourMark} from '../menu.js';

const go = (tab, text) => html`<a class="btn sm" href="#${tab}">${text} →</a>`;
/** Botón de un tutorial; si pasa por pantallas que quitaste del menú, lo dice (las abre igual). */
const tut = name => html`<button class="sm pri" data-act="tour" data-t="${name}">▶ Tutorial: ${TUTORIALS[name].title}${tourMark(TUTORIALS[name].steps)}</button>`;

const CHAPTERS = [
  {t: '1. Instalar la app en el móvil', body: html`
    <p>Abre <b>https://laranxo.github.io/Viajar/</b> en Chrome, espera unos segundos y toca el botón naranja <b>«Instalar app»</b> de la cabecera. Si no sale: menú ⋮ → «Instalar aplicación» o «Instalar y crear acceso directo» → <b>Instalar</b>. Aparece como «Overland» en el cajón de aplicaciones.</p>
    <p>En <b>iPhone o iPad</b>: ábrela en Safari → <b>Compartir</b> (en iOS 26, dentro de ⋯) → <b>Añadir a pantalla de inicio</b> → <b>Añadir</b>. Instálala: en Safari sin instalar, iOS borra los datos si pasas 7 días sin abrirla.</p>
    <p>Ábrela una vez con conexión: guarda todo y desde entonces funciona sin cobertura (salvo el mapa callejero, el buscador y el cálculo de rutas).</p>`, links: [['ajustes', 'Estado de la instalación']]},
  {t: '1b. Moverse por la app', body: html`
    <p>Abajo hay 5 secciones, una por funcionalidad: <b>Ruta</b> (Panel, Mapa, Ruta, Calendario, Escenarios), <b>Viaje</b> (Hoy, En ruta, Diario, Fronteras, Papeles), <b>Dinero</b> (Presupuesto previsto y Gastos reales), <b>Vehículo</b> (Vehículo, Combustible, Mantenimiento) y <b>Países</b> (Países y Fuentes de los datos). Arriba salen las pantallas de la sección; cada sección recuerda la última que abriste. Si te sobran pantallas, quítalas en <b>Ajustes › Menú</b> con un perfil (Planificar desde casa, De viaje, Solo gastos) o una a una: no se borra nada. Dentro de cada pantalla, los bloques de consulta que no uses (clima, gráficos, calculadora…) se quitan también en <b>Ajustes › Menú</b>, y «Ver todo» lo devuelve todo.</p>
    <p>A la derecha de la cabecera: 💬 el foro de la comunidad, ⚙️ los Ajustes y, la última, <b>?</b> la ayuda de la pantalla en la que estés, desde la que se llega a esta guía. Además, cada bloque de cada pantalla lleva un <b>?</b> pequeño con qué es y cómo se usa; todos juntos forman la <b>Ayuda completa</b>, que se puede buscar e imprimir. En las pantallas largas salen abajo a la derecha las flechas <b>↑</b> y <b>↓</b> para ir arriba o abajo del todo.</p>
    <p><b>Diario</b> (en Viaje): un diario por viaje con los km de cada día, dónde dormís, gastos e ingresos, gráficos configurables y exportación a Excel y GPX.</p>
    <p>Durante el viaje, <b>En ruta</b> es la pantalla del día: pulsa «Llegué ▶» en cada parada y te dice si llegas a la próxima gasolinera segura, la próxima frontera y el mantenimiento que toca.</p>`, links: [['enruta', 'Ir a En ruta']]},
  {t: '2. Configurar el vehículo', body: html`
    <p>La primera vez sale el bus Iveco Xeito como <b>ejemplo</b>. Para usar el tuyo, en <b>Vehículo</b> pulsa «＋ Añadir mi vehículo» y elige su tipo (furgoneta, autocaravana, coche, moto…): se crea con valores típicos que luego cambias. Pon medidas, consumo de referencia (l/100 km en carretera convencional), depósitos separados por + y reserva mínima. Puedes guardar varios vehículos y elegir el activo: todos los cálculos usan ese.</p>
    <p>Los <b>factores de terreno</b> multiplican el consumo según el tipo de vía. Los iniciales son supuestos: ajústalos con tus consumos reales: en Gastos apunta cada repostaje con litros, km del cuentakilómetros y si llenaste; en Combustible, «Consumo real» te da tu l/100 km por terreno y «Usar el real» corrige el factor.</p>`, links: [['vehiculo', 'Ir a Vehículo']], tour: 'inicio'},
  {t: '3. Elegir o crear la ruta', body: html`
    <p>Hay tres maneras:</p>
    <ol><li><b>Ruta base:</b> en Ruta, «Cargar ruta base» (Marruecos, Mauritania, Túnez o la transahariana).</li>
    <li><b>Tramo a tramo:</b> en Ruta, añade tramos y elige salida, llegada y tipo de vía. Puedes crear lugares nuevos con coordenadas.</li>
    <li><b>En el mapa, como un navegador:</b> busca lugares, añádelos como paradas, calcula la ruta y guárdala como escenario.</li></ol>
    <p>Con conexión, «Calcular km reales» cambia las estimaciones por km de carretera. Pon los <b>días por país</b> al final de Ruta.</p>`, links: [['ruta', 'Ir a Ruta'], ['mapa', 'Ir a Mapa']], tour: 'mapa'},
  {t: '4. Combustible: autonomía, repostajes y ahorro', body: html`
    <p>En <b>Combustible</b> indica con cuánto sales. La app simula dónde y cuánto repostar según los precios de cada país y te dice cuánto ahorras frente a llenar sin mirar precios.</p>
    <p><b>Sáhara y Mauritania:</b> no se da por hecho que haya combustible. El apartado «Dónde repostar» muestra las estaciones conocidas y el tramo más largo sin gasolinera segura; si no cabe en tu capacidad útil (depósitos − reserva), lleva bidones o planifica otra parada.</p>
    <p><b>Agua y víveres:</b> para ese mismo tramo, la app calcula los días sin reponer (con un día de margen) y el agua para todos. Pon en Vehículo tu depósito de agua y para cuántos días llevas comida y te avisa si no llega.</p>`, links: [['combustible', 'Ir a Combustible']], tour: 'combustible'},
  {t: '5. Presupuesto, seguros y ferris', body: html`
    <p><b>Presupuesto</b> suma combustible, peajes, ferris, visados, aduanas y escoltas, seguros, vida (comida y camping), mantenimiento y gastos generales, en tres hipótesis: optimista, probable y desfavorable.</p>
    <ul><li><b>Carta Verde</b> (certificado internacional del seguro): vale en Marruecos y Túnez si «MA» y «TN» no están tachados; márcalo en Presupuesto. En Mauritania, Argelia, Libia y Egipto hay que comprar seguro en la frontera.</li>
    <li><b>Ferris:</b> motos y coches parten del «desde» de coche por la relación entre clases de una tarifa oficial; furgonetas, autocaravanas y camiones, del «desde» de autocaravana escalado por la longitud o de la tarifa de vehículo alto. Pide cotización y apúntala en Ruta: manda sobre la estimación.</li>
    <li>Donde falte un dato del país se usan tus valores por defecto y la app lo avisa.</li></ul>`, links: [['presupuesto', 'Ir a Presupuesto']], tour: 'presupuesto'},
  {t: '6. Calendario, visados y comparar escenarios', body: html`
    <p><b>Calendario</b> da las fechas de cada país desde la fecha de salida y avisa si pasas de los días del visado o de importación temporal del vehículo.</p>
    <p>En <b>Escenarios</b> duplica el activo para probar cambios (otra ruta, otro vehículo, más días) y compáralos lado a lado.</p>`, links: [['calendario', 'Ir a Calendario'], ['escenarios', 'Ir a Escenarios']]},
  {t: '7. Revisar y corregir los datos de cada país', body: html`
    <p>En <b>Países</b> cada dato lleva fuente, enlace, fecha, tipo de fuente y estado. Si tienes un dato mejor (un precio que has pagado, una frontera que ha cambiado), corrígelo: queda como «usuario» y el original se guarda.</p>
    <p><b>Seguridad:</b> cada país resume la recomendación de viaje del Ministerio de Asuntos Exteriores (MAEC) por zonas, con la fecha de la ficha y el enlace. La base se revisa cada mes; si el MAEC cambia una ficha, el Panel avisa hasta que la marques como vista.</p>`, links: [['paises', 'Ir a Países']], tour: 'paises'},
  {t: '8. Antes de salir', body: html`
    <ol><li>Con conexión, en Fuentes (sección Países), pulsa <b>«Actualizar ahora»</b>: divisas, km reales, gasolineras de OpenStreetMap y la última base de datos.</li>
    <li>En Mapa › «Mapa propio sin conexión», descarga los países del viaje; para navegar giro a giro, descarga también sus mapas en OsmAnd.</li>
    <li>Exporta la ruta a <b>GPX</b> (formato estándar de rutas) e impórtala en OsmAnd para navegar sin conexión.</li>
    <li>En <b>Ajustes</b>, descarga una <b>copia de seguridad</b>.</li>
    <li>Revisa los avisos del Panel y la lista de datos pendientes en Fuentes.</li>
    <li>En <b>Papeles</b>, pon las caducidades y fotos de pasaportes, permisos, seguro y Carta Verde.</li>
    <li>En Ajustes › Servicios en línea, pulsa «Probar conexiones ahora» para ver que todo responde.</li></ol>`, links: [['datos', 'Ir a Fuentes'], ['ajustes', 'Ir a Ajustes'], ['mapa', 'Ir a Mapa']], tour: 'datos'},
  {t: '9. Durante el viaje', body: html`
    <p>Antes de cada frontera abre <b>Fronteras</b>: tienes la lista de trámites (policía, aduana, seguro, dinero) para ir marcando.</p>
    <p>Apunta cada gasto en <b>Gastos</b> en moneda local (con los litros si es combustible). Verás el gasto real por día, la previsión final y la desviación. Cuando tengas cobertura, la app actualiza sola cambios y datos.</p>
    <p><b>Para la familia:</b> al acabar el día, en <b>Hoy</b>, «Guardar y enviar parte» manda por WhatsApp o SMS dónde dormís, el mapa y los km. Si quieren seguiros en directo, comparte la ubicación en tiempo real de Google Maps, Buscar de Apple o WhatsApp: es gratis, funciona con esta app cerrada y se quita con un toque.</p>`, links: [['fronteras', 'Ir a Fronteras'], ['gastos', 'Ir a Gastos'], ['hoy', 'Ir a Hoy']], tour: 'gastos'},
  {t: '10. A la vuelta', body: html`
    <p>Exporta el diario a Excel (en Diario) o copia los gastos en CSV (texto separado por comas), ajusta los factores de consumo con los reales y guarda una copia de seguridad final (en Ajustes). Los datos que corregiste te servirán para el próximo viaje.</p>`, links: [['gastos', 'Ir a Gastos']]}
];

export const GLOSSARY = [
  ['PWA', 'Aplicación web progresiva: una web que se instala como app y funciona sin conexión.'],
  ['GPX / KML', 'Formatos estándar de rutas y puntos (OsmAnd, Google Earth, GPS).'],
  ['OSRM / ORS', 'Servicios gratuitos de cálculo de rutas sobre OpenStreetMap; ORS (OpenRouteService) tiene perfil camión y turismo.'],
  ['OSM', 'OpenStreetMap, el mapa libre hecho por usuarios.'],
  ['MAEC', 'Ministerio de Asuntos Exteriores, Unión Europea y Cooperación: publica las recomendaciones de viaje por país.'],
  ['Manual Esfera', 'Normas mínimas de ayuda humanitaria; de él sale el mínimo de agua por persona y día.'],
  ['Carta Verde', 'Certificado internacional del seguro del vehículo.'],
  ['TVIP', 'Permiso de importación temporal del vehículo (Marruecos, Mauritania). Hay que cancelarlo al salir.'],
  ['CPD', 'Carnet de Passage en Douane: garantía aduanera del vehículo (Egipto). Se devuelve.'],
  ['MMA', 'Masa máxima autorizada del vehículo.'],
  ['Capacidad útil', 'Suma de depósitos menos la reserva mínima.'],
  ['Sincronizar', 'Juntar tus datos con los de otro móvil enviándoos un archivo (Ajustes › Sincronizar con otro móvil): cada uno ve lo que apunta el otro, sin servidor ni internet.'],
  ['Perfil', 'Juego de datos completo (viajes, gastos, vehículos, ajustes) separado de los demás en el mismo móvil. Se crean, cambian y borran en Ajustes › Perfiles.'],
  ['Estados del dato', 'confirmado, estimado, contradictorio (fuentes que no cuadran), pendiente (sin fuente) y usuario (tuyo).'],
  ['Tipos de fuente', 'A oficial · B organismo internacional · C empresa u operador · D asociación · E viajeros · F estadística · U tú.']
];

export function view() {
  return html`<h1>Guía de uso</h1>
  <p>De la instalación a la vuelta del viaje. El botón <b>?</b> de arriba muestra la ayuda de la pantalla en la que estés, y aquí tienes tutoriales guiados que te llevan control a control. Cada bloque de cada pantalla tiene además su propio <b>?</b>, y todos juntos están en la <a href="#ayuda">Ayuda completa</a>. ${hq('guia.capitulos')}</p>
  <div class="card"><h3>Tutoriales ${hq('guia.tutoriales')}</h3><div class="row">${Object.keys(TUTORIALS).map(tut)}</div></div>
  ${CHAPTERS.map(c => html`<details class="card"${c === CHAPTERS[0] && !S.settings.guideSeen ? ' open' : ''}><summary>${c.t}</summary>${c.body}
    <div class="row">${c.links.map(([t, x]) => go(t, x))}${c.tour ? tut(c.tour) : ''}</div></details>`)}
  <h2>Glosario ${hq('guia.glosario')}</h2>
  <dl class="small">${GLOSSARY.map(([k, v]) => html`<dt><b>${k}</b></dt><dd>${v}</dd>`)}</dl>
  ${feedbackLine()}`;
}

export function after() {
  if (!S.settings.guideSeen) { S.settings.guideSeen = true; save(); }
}

on('click', 'tour', el => startTour(el.dataset.t));
on('click', 'welcomeTour', () => { S.settings.welcomed = true; save(); startTour('inicio'); });
on('click', 'noticeOk', () => { S.settings.noticeOk = true; return commit(); });
on('click', 'welcomeClose', () => { S.settings.welcomed = true; return commit(); });
