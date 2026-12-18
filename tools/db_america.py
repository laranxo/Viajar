# Norteamérica para data/db.json: Estados Unidos, Canadá y México (pedidos por Manu el 2026-12-17). Lo llama tools/build_db.py con add(globals()).
# Mismo formato que tools/db_europa.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «america»: se llega por barco Ro-Ro desde el norte de Europa (no hay ferri desde los puertos de la app), así que
# el envío va como dato del país (aduanas.envio): la ruta de EE. UU. empieza y acaba en Baltimore y la de Canadá empieza en Halifax.
# Los precios de EE. UU. van por galón: aquí se pasan a litros (1 galón = 3,785 l) para que el cálculo los use igual.

GAL = 3.78541
SRC = {
 "maec_us": ("MAEC – Recomendaciones de viaje Estados Unidos (vigentes a 14-12-2026, act. 24-07-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Estados+Unidos", "A"),
 "esta_fee": ("Federal Register – Tasa del ESTA de 21 a 40 USD desde el 30-09-2025 (vía VisasNews)", "https://visasnews.com/en/the-us-formalizes-the-increase-in-the-esta-fee-to-40/", "C"),
 "nhtsa_temp": ("NHTSA – Guidelines for temporary importations (exención de no residentes, formulario HS-7)", "https://www.nhtsa.gov/document/guidelines-temporary-importations", "A"),
 "sb_us": ("SeaBridge – Motorhome shipping USA & Canada (tarifas 2026, modificado 02-01-2026)", "https://www.seabridge-tours.de/en/motorhome-shipping/usa-canada/", "E"),
 "sb_ins": ("SeaBridge – Road insurance USA y Canadá (precios orientativos, modificado 21-04-2026)", "https://www.seabridge-tours.de/en/motorhome-shipping/road-insurance/", "E"),
 "ecb_usd": ("Banco Central Europeo – Tipo de cambio de referencia del dólar (17-12-2026)", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-usd.en.html", "A"),
 "agt_diesel": ("USDA AgTransport – Gasóleo de carretera, semana del 14-12-2026 (vía IndexBox)", "https://www.indexbox.io/blog/us-diesel-averages-5015-per-gallon-for-week-ended-dec-14/", "C"),
 "eia_gas": ("EIA – Gasoline and Diesel Fuel Update, semana del 07-12-2026 (vía Autonoción)", "https://www.autonocion.com/us/gas-prices-today/", "C"),
 "bls_food": ("BLS – Consumer Expenditures 2025: 6.491 USD por hogar en comida en casa (29-10-2026)", "https://www.bls.gov/news.release/cesan.htm", "A"),
 "ohpi_rv": ("Insider Perks – Outdoor Hospitality Pricing Index, mayo de 2026 (vía Modern Campground)", "https://moderncampground.com/usa/campground-prices-rise-2-7-in-may-but-rv-segment-lags-behind-surging-demand/", "C"),
 "blm_camp": ("Bureau of Land Management – Camping on Public Lands", "https://www.blm.gov/camping", "A"),
 "wp_ezpass": ("Wikipedia – E-ZPass (telepeaje del este de EE. UU.)", "https://en.wikipedia.org/wiki/E-ZPass", "B"),
 "wp_iveco": ("Wikipedia – Iveco (salida del mercado de camiones de Norteamérica en 1991)", "https://en.wikipedia.org/wiki/Iveco", "B"),
 "nps_fees": ("National Park Service – Nonresident fees (act. 08-12-2026)", "https://www.nps.gov/aboutus/nonresident-fees.htm", "A"),
 "noaa_hur": ("NOAA – Temporada de huracanes del Atlántico 2026 (1 de junio a 30 de noviembre)", "https://www.noaa.gov/news-release/noaa-predicts-below-normal-2026-atlantic-hurricane-season", "A"),
 "maec_ca": ("MAEC – Recomendaciones de viaje Canadá (vigentes a 17-12-2026, act. 26-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Canada", "A"),
 "maec_mx": ("MAEC – Recomendaciones de viaje México (vigentes a 15-12-2026, act. 18-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Mexico", "A"),
 "ecb_cad": ("Banco Central Europeo – Tipo de cambio de referencia del dólar canadiense (09-11-2026)", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-cad.en.html", "A"),
 "ecb_mxn": ("Banco Central Europeo – Tipo de cambio de referencia del peso mexicano (12-11-2026)", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-mxn.en.html", "A"),
 "bnn_fuel_ca": ("BNN Bloomberg – Media nacional de gasolina y gasóleo en Canadá (21-11-2026)", "https://www.bnnbloomberg.ca/markets/oil/2026/11/21/falling-fuel-prices-providing-relief-to-canadian-drivers-but-how-long-will-it-last/", "C"),
 "profeco_diesel": ("Profeco – Precio medio nacional del diésel al 09-10-2026 (vía La Crónica de Hoy)", "https://www.cronica.com.mx/negocios/2026/10/12/profeco-reporta-precio-promedio-del-diesel-en-2699-pesos-por-litro/", "C"),
 "profeco_gas": ("Profeco – Precios medios nacionales al 27-08-2026 (vía La Crónica de Hoy)", "https://www.cronica.com.mx/estados/2026/09/04/profeco-reporta-precios-promedio-de-gasolina-regular-y-diesel-en-mexico/", "C"),
 "cbsa_temp": ("CBSA – Memorandum D2-1-1, importación temporal de equipaje y vehículos de no residentes", "https://cbsa-asfc.gc.ca/publications/dm-md/d2/d2-1-1-eng.html", "A"),
 "tc_visit": ("Transport Canada – Visitantes que entran con vehículos extranjeros (act. 09-08-2018)", "https://tc.canada.ca/en/road-transportation/importing-vehicle/frequently-asked-questions-visitors-tourists-temporary-residents-entering-canada-foreign-owned-vehicles", "A"),
 "gob_tip": ("Gobierno de México – ¿Qué se necesita para tramitar un permiso de importación temporal? (Banjercito)", "https://www.gob.mx/cms/uploads/attachment/file/874489/_Que_se_necesita_para_tramitar_un_permiso_.cleaned.pdf", "A"),
 "sat_tip": ("SAT – Importación temporal de vehículos, casas rodantes y embarcaciones", "https://www.sat.gob.mx/gobmx/Paginas/SAT_06_018.html", "A"),
 "uno_dni": ("UnoTV – Derecho de no inmigrante 2026 para turistas (13-01-2026)", "https://www.unotv.com/turismo/actualizado-cuanto-paga-hoy-un-turista-extranjero-para-venir-al-mundial-en-mexico/", "C"),
 "statcan_shs": ("Statistics Canada – How Canadian households spent their money in 2023 (Survey of Household Spending)", "https://www150.statcan.gc.ca/n1/pub/11-627-m/11-627-m2025026-eng.htm", "A"),
 "inegi_enigh": ("INEGI – ENIGH 2024, presentación de resultados (gasto en alimentos dentro del hogar)", "https://en.www.inegi.org.mx/contenidos/programas/enigh/nc/2024/doc/enigh2024_ns_presentacion_resultados.pdf", "A"),
 "pc_banff": ("Parks Canada – Tarifas del parque nacional de Banff (act. 12-02-2026)", "https://www.parks.canada.ca/pn-np/ab/banff/visit/tarifs-fees", "A"),
 "on_crown": ("Gobierno de Ontario – Acampada de no residentes en tierras de la Corona", "https://www.ontario.ca/page/non-resident-crown-land-camping", "A"),
 "rt_baja": ("Roadtrippers – A Beginner’s Guide to Camping in the Baja Peninsula (act. 29-07-2025)", "https://roadtrippers.com/magazine/camping-guide-baja-peninsula/", "E"),
 "wandrly_mx": ("Wandrly – How to Survive Mexico for Vandwellers & RVers (act. 27-03-2021)", "https://wandrlymagazine.com/article/how-to-survive-mexico-vandwellers/", "E"),
 "wp_407": ("Wikipedia – Ontario Highway 407 (peaje electrónico por matrícula)", "https://en.wikipedia.org/wiki/Ontario_Highway_407", "B"),
 "capufe_2026": ("Excélsior – CAPUFE sube el costo de las casetas en México (2026)", "https://www.excelsior.com.mx/finanzas/capufe-sube-costo-casetas-mexico-quedaron-nuevas-tarifas-peaje", "C"),
 "qc_pneus": ("Gobierno de Quebec – Obligaciones sobre neumáticos de invierno", "https://www.quebec.ca/transports/circulation-securite-routiere/periode-hivernale/pneus-hiver", "A"),
 "cbsa_bwt": ("CBSA – Tiempos de espera en la frontera de Canadá", "https://www.cbsa-asfc.gc.ca/bwt-taf/menu-eng.html", "A"),
 "baja_ferries": ("Baja Ferries – Tarifas 2026 Mazatlán–La Paz (vía Luz Noticias, 15-07-2026)", "https://www.luznoticias.mx/2026-07-15/mexico/baja-ferries-2026-cuanto-cuesta-viajar-de-mazatlan-a-la-paz-bcs-/297061", "C"),
 "baja_ferries_carga": ("Baja Ferries – Tarifas de carga 2026 Mazatlán y Topolobampo–La Paz (vía Luz Noticias, 25-06-2026)", "https://www.luznoticias.mx/2026-06-25/mexico/cuanto-cuesta-transportar-tu-carga-en-baja-ferries-desde-mazatlan-y-topolobampo-a-la-paz-bcs/294484", "C"),
}
HOY = "2026-12-17"
US, CA, MX = "US", "CA", "MX"
# Pesos por euro (BCE, 12-11-2026): solo para pasar a euros la tarifa del ferri de Baja; la app actualiza sola el cambio
MXN_EUR = 20.7113


def add(g):
    d, cl = g["d"], g["cl"]
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"][US] = {"name": "Estados Unidos", "cur": "USD", "region": "america"}
    on = HOY

    # ---------- Moneda ----------
    d(US, "economia", "fx_eur", "Tipo de cambio oficial (USD por 1 EUR)", 1.0711, "USD/EUR", "USD", "ecb_usd", "confirmado", "alta",
      "Se actualiza automáticamente al abrir la app con conexión. Se paga con tarjeta casi en todas partes; en gasolineras el surtidor puede pedir un código postal de EE. UU.: paga dentro.", on=on)
    d(US, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD (o su valor en otras monedas) al entrar o salir", "", "", "maec_us", "confirmado", "alta", "", on=on)

    # ---------- Combustible (por litro: el galón son 3,785 l) ----------
    d(US, "combustible", "gasoleo", "Gasóleo (precio por litro)", round(5.015 / GAL, 3), "/l", "USD", "agt_diesel", "estimado", "media",
      "Media nacional de 5,015 USD el galón, semana del 14-12-2026 (la EIA daba 5,286 la semana anterior). Por zonas: golfo de México 4,71, "
      "Rocosas 4,89, Medio Oeste 4,83, costa este 5,16 y California 6,52 USD el galón, un 30 % más que la media.", on=on)
    d(US, "combustible", "gasolina", "Gasolina normal (precio por litro)", round(3.464 / GAL, 3), "/l", "USD", "eia_gas", "estimado", "media",
      "Media nacional de 3,464 USD el galón de gasolina normal (87 octanos), semana del 07-12-2026. En California, bastante más.", on=on)

    # ---------- Visado (pasaporte español) ----------
    d(US, "visados", "visado", "Visado", "No, con ESTA (permiso de viaje por internet) para turismo hasta 90 días", "", "", "maec_us", "confirmado", "alta",
      "Pídelo al menos 72 h antes en la web oficial (esta.cbp.dhs.gov); vale 2 años o hasta que caduque el pasaporte, que debe tener chip. "
      "Si has estado en Irán, Irak, Corea del Norte, Sudán, Siria, Libia, Somalia, Yemen o Cuba en los plazos que fija EE. UU., necesitas visado de turista en el consulado.",
      nat="ES", on=on)
    d(US, "visados", "coste", "Coste del ESTA", 40, "", "USD", "esta_fee", "confirmado", "media", "Desde el 30-09-2025 (antes 21 USD).", nat="ES", on=on)
    d(US, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_us", "confirmado", "alta",
      "El formulario I-94 marca la fecha límite: no la pases. Para quedarte más hace falta visado de turista en el consulado.", nat="ES", on=on)

    # ---------- Aduanas: importación temporal y envío ----------
    d(US, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 1 año para no residentes, sin aranceles ni CPD; no se puede vender", "", "", "nhtsa_temp", "confirmado", "alta",
      "En la aduana del puerto se rellenan el HS-7 de NHTSA (tu número de pasaporte en la casilla 5) y el 3520-1 de la EPA: el agente de la naviera suele hacerlo. "
      "El vehículo no tiene que cumplir las normas de EE. UU. si sale antes de un año; el plazo no se prorroga.", on=on)
    d(US, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", "sb_us", "estimado", "media", "", on=on)
    d(US, "aduanas", "coste", "Coste de importación temporal", 0, "", "USD", "nhtsa_temp", "estimado", "media",
      "Sin aranceles; el puerto y el agente cobran aparte (va en el envío).", on=on)
    d(US, "aduanas", "dias_max", "Días máximos del vehículo", 365, "días", "", "nhtsa_temp", "confirmado", "alta",
      "Ojo: tú solo puedes estar 90 días con ESTA. Si quieres dejar el vehículo y volver, pregunta a la aduana o a la naviera antes.", on=on)
    d(US, "aduanas", "envio", "Envío del vehículo desde Europa (barco Ro-Ro a Baltimore o Halifax)", 59, "/m³", "EUR", "sb_us", "estimado", "baja",
      "Tarifa 2026 de un agente: 59 € por m³ hacia la costa este (Halifax en Canadá o Baltimore) desde Hamburgo, Bremerhaven, Amberes, Zeebrugge o Liverpool, "
      "más unos 400 € de puerto y manipulación y quizá recargo de combustible. Se cobra por largo × ancho × alto: el Xeito (7,5 × 2,5 × 3,5 m = 65,6 m³) "
      "saldría por unos 3.870 € + 400 € por trayecto. Hacia la costa oeste (Los Ángeles, Seattle) por Panamá, 104-119 USD por m³. Un barco a la semana; "
      "no viajas a bordo. No se suma solo al presupuesto: añádelo como gasto. Pide cotización: el precio cambia cada año.", on=on)

    # ---------- Seguro ----------
    d(US, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "sb_ins", "confirmado", "alta",
      "El seguro europeo no vale en Norteamérica: hace falta un seguro de responsabilidad civil de EE. UU. y Canadá desde el día que recoges el vehículo en el puerto.", on=on)
    d(US, "seguros", "coste", "Seguro de responsabilidad civil para vehículo extranjero (30 días)", round(1700 / 6, 2), "/30 días", "USD", "sb_ins", "estimado", "baja",
      "Precio orientativo de 2026 de un agente para 6 meses en EE. UU. y Canadá: camper de más de 6,70 m, 1.700 USD con 200.000 USD de cobertura "
      "(2.475 con 500.000); hasta 6,70 m, 1.125 USD (1.900). Pólizas de 3, 6, 9 o 12 meses. Con un camión de 10 t pide precio: puede cambiar.", on=on)

    # ---------- Carreteras ----------
    d(US, "carreteras", "peajes", "Peajes y normas",
      "Peajes sobre todo en el este, Florida, Texas y California; muchos sin cabina, cobro por matrícula", "", "", "wp_ezpass", "estimado", "media",
      "La matrícula española no está en sus registros: busca cada autopista de peaje en la web de su operador para pagar por matrícula en pocos días o evítalas. "
      "Permiso internacional de conducción obligatorio, y algunos estados piden también el español; límites de alcohol muy bajos (MAEC). Las señales van en millas (1 milla = 1,6 km).", on=on)

    # ---------- Coste de vida ----------
    d(US, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(6491 / 2.4 / 365, 2), "/persona/día", "USD", "bls_food", "estimado", "media",
      "Gasto medio en comida en casa: 6.491 USD por hogar en 2025 (BLS) entre 2,4 personas por hogar, la media de esa encuesta en 2024.", on=on)
    d(US, "vida", "camping_noche", "Camping por noche", 72.79, "/noche", "USD", "ohpi_rv", "estimado", "media",
      "Media nacional de una parcela de autocaravana en mayo de 2026. Los campings de parques estatales y nacionales suelen costar menos (y se reservan con meses). "
      "Gratis: acampada libre en tierras del BLM y bosques nacionales, hasta 14 días en 28 en el mismo sitio (BLM).", on=on)
    d(US, "vida", "libre", "Acampada libre (dispersed camping)", "Gratis en tierras públicas del BLM y bosques nacionales: 14 días en 28 y luego a 40-50 km", "", "", "blm_camp", "confirmado", "alta",
      "A menos de 45 m de caminos existentes, a 60 m del agua y a más de 1,6 km de campings y áreas de picnic. Cada oficina puede tener sus normas: mira la del sitio.", on=on)

    d(US, "vida", "parques", "Pase anual de parques nacionales (no residentes)", 250, "/año", "USD", "nps_fees", "confirmado", "alta",
      "Desde el 01-01-2026 (80 USD para residentes): cubre el vehículo entero. En 11 parques (Acadia, Bryce Canyon, Everglades, Glacier, Gran Cañón, Grand Teton, "
      "Rocky Mountain, Sequoia y Kings Canyon, Yellowstone, Yosemite y Zion) los no residentes pagan además 100 USD por persona de 16 años o más; "
      "la página no aclara si el pase de 250 USD lo cubre: pregúntalo al comprarlo. Los días de entrada gratis son solo para residentes.", on=on)

    # ---------- Mantenimiento ----------
    d(US, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red Iveco: dejó de vender camiones en Norteamérica en 1991", "", "", "wp_iveco", "estimado", "baja",
      "Lleva filtros, correas y juntas de repuesto y pide lo demás a un concesionario de Europa con envío urgente. Para talleres de camión, usa «Buscar talleres en OpenStreetMap».", on=on)

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": US, "lat": p[2], "lon": p[3], "type": p[4], "region": ""} for p in [
        ("BWI", "Baltimore", 39.27, -76.58, "puerto"), ("WDC", "Washington D. C.", 38.90, -77.04, "ciudad"), ("NYC", "Nueva York", 40.71, -74.01, "ciudad"),
        ("CHI", "Chicago", 41.88, -87.63, "ciudad"), ("BNA", "Nashville", 36.16, -86.78, "ciudad"), ("MSY", "Nueva Orleans", 29.95, -90.07, "ciudad"),
        ("SAT", "San Antonio", 29.42, -98.49, "ciudad"), ("ELP", "El Paso", 31.76, -106.49, "ciudad"), ("ABQ", "Albuquerque", 35.08, -106.65, "ciudad"),
        ("GCN", "Gran Cañón (Grand Canyon Village)", 36.05, -112.14, "ciudad"), ("LAS", "Las Vegas", 36.17, -115.14, "ciudad"),
        ("LAX", "Los Ángeles", 34.05, -118.24, "ciudad"), ("SFO", "San Francisco", 37.77, -122.42, "ciudad"), ("SLC", "Salt Lake City", 40.76, -111.89, "ciudad"),
        ("YEL", "Yellowstone (West Yellowstone)", 44.66, -111.10, "ciudad"), ("RAP", "Rapid City (Black Hills)", 44.08, -103.23, "ciudad"),
        ("DEN", "Denver", 39.74, -104.99, "ciudad"), ("MOA", "Moab", 38.57, -109.55, "ciudad"), ("SEA", "Seattle", 47.61, -122.33, "ciudad"),
        ("MIA", "Miami", 25.76, -80.19, "ciudad"), ("ANH", "Anchorage", 61.22, -149.90, "ciudad"), ("FAI", "Fairbanks", 64.84, -147.72, "ciudad"),
    ]]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_US_HUR", "name": "Huracanes del Atlántico", "months": [6, 7, 8, 9, 10, 11],
        "countries": [US], "max_lat": 37.0, "region": "", "level": "warn",
        "text": "Temporada de huracanes del Atlántico (1 de junio a 30 de noviembre, lo peor de mediados de septiembre a octubre): Florida, golfo de México y costa sureste. "
                "Sigue los avisos del Centro Nacional de Huracanes y, si mandan evacuar, sal pronto: las autopistas se colapsan.",
        "source": "noaa_hur", "source_name": SRC["noaa_hur"][0], "url": SRC["noaa_hur"][1], "consulted": HOY, "source_type": "A", "status": "confirmado"})

    # ---------- Ruta predefinida ----------
    g["routes"].append({"id": "R_US", "name": "Estados Unidos de costa a costa (Baltimore … Gran Cañón … San Francisco … Yellowstone … Baltimore)", "legs": [
        ["BWI", "WDC", "autopista"], ["WDC", "BNA", "autopista"], ["BNA", "MSY", "autopista"], ["MSY", "SAT", "autopista"], ["SAT", "ELP", "autopista"],
        ["ELP", "ABQ", "autopista"], ["ABQ", "GCN", "convencional"], ["GCN", "LAS", "convencional"], ["LAS", "LAX", "autopista"], ["LAX", "SFO", "autopista"],
        ["SFO", "SLC", "autopista"], ["SLC", "YEL", "montana"], ["YEL", "RAP", "convencional"], ["RAP", "CHI", "autopista"], ["CHI", "BWI", "autopista"]],
        "days": {US: 80}})

    # ---------- Seguridad (MAEC) ----------
    g["safety"][US] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_us"][1], "source_type": "A", "updated": "2026-07-24", "consulted": HOY, "worst": "alto",
        "summary": "Sin restricciones para viajar por el país. Riesgo alto solo en algunos barrios de grandes ciudades, sobre todo de noche (Bronx sur y Harlem en Nueva York, "
                   "sur y oeste de Chicago, South L.A. y Compton, Tenderloin en San Francisco, partes de Boston y Houston). Sanidad carísima: seguro de viaje con repatriación.",
        "status": "confirmado"}
    canada(g)
    mexico(g)


def _places(g, c, rows):
    """Añade lugares (id, nombre, lat, lon, tipo) del país c."""
    g["places"] += [{"id": p[0], "name": p[1], "country": c, "lat": p[2], "lon": p[3], "type": p[4], "region": ""} for p in rows]


def _season(g, id_, name, months, c, src, text, status="confirmado"):
    g["seasons"].append({"id": id_, "name": name, "months": months, "countries": [c], "region": "", "level": "warn", "text": text,
                         "source": src, "source_name": SRC[src][0], "url": SRC[src][1], "consulted": HOY, "source_type": SRC[src][2], "status": status})


def canada(g):
    d, b, on = g["d"], g["b"], HOY
    g["countries"][CA] = {"name": "Canadá", "cur": "CAD", "region": "america"}

    d(CA, "economia", "fx_eur", "Tipo de cambio oficial (CAD por 1 EUR)", 1.5785, "CAD/EUR", "CAD", "ecb_cad", "confirmado", "alta",
      "Se actualiza automáticamente al abrir la app con conexión. Se paga con tarjeta casi en todas partes.", on=on)
    d(CA, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 CAD al entrar", "", "", "maec_ca", "confirmado", "alta",
      "Declara también alimentos y plantas: si no, te los quitan y la multa puede ser alta.", on=on)

    d(CA, "combustible", "gasoleo", "Gasóleo (precio por litro)", 2.287, "/l", "CAD", "bnn_fuel_ca", "estimado", "media",
      "Media nacional del 21-11-2026: 228,7 céntimos el litro, a la baja tras el máximo de octubre. Vancouver suele ser lo más caro "
      "(268,4 a finales de agosto, Kalibrate) y Saskatchewan lo más barato.", on=on)
    d(CA, "combustible", "gasolina", "Gasolina normal (precio por litro)", 1.501, "/l", "CAD", "bnn_fuel_ca", "estimado", "media",
      "Media nacional del 21-11-2026: 150,1 céntimos el litro.", on=on)

    d(CA, "visados", "visado", "Visado", "No para turismo de menos de 6 meses; en avión hace falta la eTA (autorización electrónica)", "", "", "maec_ca", "confirmado", "alta",
      "La eTA se pide en la web oficial del Ministerio de Inmigración de Canadá antes de comprar el billete. Por tierra (desde EE. UU.) no se pide. "
      "Si vuelas a Halifax a recoger el vehículo, la necesitas.", nat="ES", on=on)
    d(CA, "visados", "coste", "Coste de la eTA", 7, "", "CAD", "maec_ca", "confirmado", "alta", "Solo si llegas en avión.", nat="ES", on=on)
    d(CA, "visados", "dias_max", "Estancia máxima", 180, "días", "", "maec_ca", "confirmado", "media",
      "Hasta 6 meses de turismo; no te pases del plazo que te den en la frontera.", nat="ES", on=on)

    d(CA, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 12 meses para visitantes, sin aranceles; no se puede vender ni usar con fines comerciales", "", "", "cbsa_temp", "confirmado", "alta",
      "El agente puede pedir una fianza (a menudo simbólica) y darte un permiso E29B; un Carnet de Passage lo sustituye. El vehículo no tiene que cumplir "
      "las normas de Canadá si solo lo usas tú (Transport Canada). Antes del plazo tiene que salir del país: no se puede dejar.", on=on)
    d(CA, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario (sustituye al permiso E29B si lo llevas)", "", "", "cbsa_temp", "confirmado", "media", "", on=on)
    d(CA, "aduanas", "coste", "Coste de importación temporal", 0, "", "CAD", "cbsa_temp", "estimado", "media",
      "Sin aranceles; la fianza, si la piden, se devuelve al salir.", on=on)
    d(CA, "aduanas", "dias_max", "Días máximos del vehículo", 365, "días", "", "cbsa_temp", "confirmado", "alta",
      "12 meses o la fecha de salida que declares, lo que llegue antes; se puede ampliar a 18 meses solo si no es posible sacarlo.", on=on)
    d(CA, "aduanas", "envio", "Envío del vehículo desde Europa (barco Ro-Ro a Halifax)", 59, "/m³", "EUR", "sb_us", "estimado", "baja",
      "La misma tarifa 2026 que a Baltimore: 59 € por m³ desde Hamburgo, Bremerhaven, Amberes, Zeebrugge o Liverpool, más unos 400 € de puerto. "
      "El Xeito (65,6 m³) saldría por unos 3.870 € + 400 € por trayecto. No se suma solo al presupuesto: añádelo como gasto. Pide cotización.", on=on)

    d(CA, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "sb_ins", "confirmado", "alta",
      "El seguro europeo no vale: la póliza de responsabilidad civil para vehículos europeos cubre EE. UU. y Canadá a la vez.", on=on)
    d(CA, "seguros", "coste", "Seguro de responsabilidad civil para vehículo extranjero (30 días)", round(1700 / 6, 2), "/30 días", "USD", "sb_ins", "estimado", "baja",
      "Es la misma póliza que en EE. UU. (no se paga dos veces): 1.700 USD por 6 meses para camper de más de 6,70 m con 200.000 USD de cobertura. "
      "Con un camión de 10 t pide precio.", on=on)

    d(CA, "carreteras", "peajes", "Peajes y normas", "Casi sin peajes: la autopista 407 de Toronto (cobro por matrícula, sin cabinas) y algunos puentes", "", "", "wp_407", "estimado", "media",
      "Con matrícula extranjera, la 407 manda la factura por matrícula si puede: mejor evítala. Permiso internacional de conducción recomendado (va en inglés y francés, MAEC); "
      "cada provincia tiene sus normas. Las distancias van en kilómetros.", on=on)

    d(CA, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round((12046 - 3351) / 2.4 / 365, 2), "/persona/día", "CAD", "statcan_shs", "estimado", "media",
      "Gasto en comida por hogar en 2023: 12.046 CAD, de ellos 3.351 en restaurantes; queda 8.695 en tiendas, entre 2,4 personas por hogar (censo de 2021).", on=on)
    d(CA, "vida", "camping_noche", "Camping por noche", 40, "/noche", "CAD", "pc_banff", "estimado", "media",
      "Parcela con electricidad en los campings de Parks Canada en Banff (Tunnel Mountain y Lake Louise), 2026; sin servicios, 22-34 CAD; con agua y desagüe, 47,25. "
      "Los campings privados suelen costar más.", on=on)
    d(CA, "vida", "libre", "Acampada libre (tierras de la Corona)", "Se puede en muchas tierras públicas, con normas de cada provincia", "", "", "on_crown", "estimado", "media",
      "En Ontario, al norte de los ríos French y Mattawa, los no residentes necesitan permiso: 9,35 CAD por persona y día más impuestos (norma de 2008 en revisión). "
      "En Columbia Británica hay áreas recreativas gratis (Recreation Sites). Pregunta en la oficina de turismo de cada provincia.", on=on)
    d(CA, "vida", "parques", "Pase anual de parques nacionales (familia o grupo)", 167.5, "/año", "CAD", "pc_banff", "confirmado", "alta",
      "Discovery Pass de Parks Canada para un vehículo con hasta 7 personas; la entrada de un día cuesta 24,50 CAD por grupo. En Banff, permiso de fuego aparte.", on=on)

    d(CA, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red Iveco: dejó de vender camiones en Norteamérica en 1991", "", "", "wp_iveco", "estimado", "baja",
      "Como en EE. UU.: lleva filtros, correas y juntas y pide lo demás a Europa con envío urgente. Para talleres de camión, usa «Buscar talleres en OpenStreetMap».", on=on)

    _places(g, CA, [
        ("HAL", "Halifax", 44.65, -63.58, "puerto"), ("GAS", "Gaspé", 48.83, -64.48, "ciudad"), ("YQB", "Quebec", 46.81, -71.21, "ciudad"),
        ("MTL", "Montreal", 45.50, -73.57, "ciudad"), ("OTT", "Ottawa", 45.42, -75.70, "ciudad"), ("TOR", "Toronto", 43.65, -79.38, "ciudad"),
        ("TBY", "Thunder Bay", 48.38, -89.25, "ciudad"), ("WPG", "Winnipeg", 49.90, -97.14, "ciudad"), ("REG", "Regina", 50.45, -104.61, "ciudad"),
        ("CGY", "Calgary", 51.05, -114.07, "ciudad"), ("BAN", "Banff", 51.18, -115.57, "ciudad"), ("JAS", "Jasper", 52.88, -118.08, "ciudad"),
        ("PRG", "Prince George", 53.92, -122.75, "ciudad"), ("WHI", "Whitehorse", 60.72, -135.05, "ciudad"), ("DAW", "Dawson City", 64.06, -139.43, "ciudad"),
        ("INU", "Inuvik", 68.36, -133.72, "ciudad"), ("YZF", "Yellowknife", 62.45, -114.37, "ciudad"), ("VAN", "Vancouver", 49.28, -123.12, "ciudad"),
        ("SJN", "San Juan de Terranova", 47.56, -52.71, "ciudad"),
    ])

    g["borders"] += [
        b(US, CA, "Blaine – Douglas y Pacific Highway (Seattle–Vancouver)", "abierta", "cbsa_bwt", "Pacific Highway es el paso de camiones. Mira la espera en directo en la web de la CBSA."),
        b(US, CA, "Sweetgrass – Coutts (Montana–Alberta)", "abierta", "cbsa_bwt", "Autopista I-15 hacia Calgary."),
        b(US, CA, "Detroit – Windsor (puente Ambassador)", "abierta", "cbsa_bwt", ""),
        b(US, CA, "Buffalo – Fort Erie (Peace Bridge) y Niágara", "abierta", "cbsa_bwt", ""),
        b(US, CA, "Champlain – Lacolle (Nueva York–Montreal)", "abierta", "cbsa_bwt", "Autopista I-87."),
        b(US, CA, "Alcan – Beaver Creek (Alaska Highway)", "abierta", "cbsa_bwt", "Alaska–Yukón; muy lejos de todo: llena el depósito antes."),
        b(US, CA, "Poker Creek – Little Gold (Top of the World Highway)", "abierta", "cbsa_bwt", "Solo en verano y de día; pista de grava entre Dawson City y Alaska.", rel="baja"),
    ]

    _season(g, "S_CA_INV", "Invierno en Canadá", [11, 12, 1, 2, 3, 4], CA, "qc_pneus",
            "Nieve y hielo de noviembre a abril, y mucho más tiempo en el Yukón y el norte. En Quebec los neumáticos de invierno son obligatorios del 1 de diciembre al 15 de marzo "
            "para los vehículos matriculados allí (no para los extranjeros ni los camiones pesados), pero llévalos: sin ellos es peligroso.")

    g["routes"].append({"id": "R_CA", "name": "Canadá de costa a costa (Halifax … Montreal … Banff … Yukón … Vancouver)", "legs": [
        ["HAL", "YQB", "autopista"], ["YQB", "MTL", "autopista"], ["MTL", "OTT", "autopista"], ["OTT", "TOR", "autopista"], ["TOR", "TBY", "convencional"],
        ["TBY", "WPG", "convencional"], ["WPG", "REG", "autopista"], ["REG", "CGY", "autopista"], ["CGY", "BAN", "autopista"], ["BAN", "JAS", "montana"],
        ["JAS", "PRG", "convencional"], ["PRG", "WHI", "convencional"], ["WHI", "DAW", "convencional"], ["DAW", "WHI", "convencional"],
        ["WHI", "PRG", "convencional"], ["PRG", "VAN", "convencional"]],
        "days": {CA: 75}})

    g["safety"][CA] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_ca"][1], "source_type": "A", "updated": "2026-11-26", "consulted": HOY, "worst": "medio",
        "summary": "Sin restricciones ni zonas que evitar. Riesgo medio en Toronto, Montreal, Vancouver y Ottawa (robos en vehículos); bajo en el resto. "
                   "Incendios forestales y humo en verano, tormentas de nieve en invierno. Sanidad muy cara para no residentes: seguro de viaje con repatriación.",
        "status": "confirmado"}


def mexico(g):
    d, b, f, on = g["d"], g["b"], g["f"], HOY
    g["countries"][MX] = {"name": "México", "cur": "MXN", "region": "america"}

    d(MX, "economia", "fx_eur", "Tipo de cambio oficial (MXN por 1 EUR)", MXN_EUR, "MXN/EUR", "MXN", "ecb_mxn", "confirmado", "alta",
      "Se actualiza automáticamente al abrir la app con conexión. Lleva efectivo para casetas, gasolineras pequeñas y mercados.", on=on)
    d(MX, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD (o su valor) al entrar o salir", "", "", "maec_mx", "estimado", "media", "", on=on)

    d(MX, "combustible", "gasoleo", "Diésel (precio por litro)", 26.99, "/l", "MXN", "profeco_diesel", "estimado", "media",
      "Media nacional al 09-10-2026 según Profeco; lleva meses estable algo por debajo de 27 pesos por acuerdo con las gasolineras.", on=on)
    d(MX, "combustible", "gasolina", "Gasolina regular (precio por litro)", 23.68, "/l", "MXN", "profeco_gas", "estimado", "media",
      "Media nacional al 27-08-2026 según Profeco.", on=on)

    d(MX, "visados", "visado", "Visado", "No para turismo; te dan de 1 a 180 días a criterio del agente", "", "", "maec_mx", "confirmado", "alta",
      "Pasaporte válido toda la estancia. Lleva billete o plan de salida, reservas, itinerario y medios económicos: ha habido rechazos de españoles que no los acreditaron. "
      "El sello o el ticket de E-GATES marca los días: mira cuántos te dan. Si entras por tierra, pide la FMM (forma migratoria) en la frontera.", nat="ES", on=on)
    d(MX, "visados", "coste", "Derecho de no inmigrante (turista)", 983, "", "MXN", "uno_dni", "estimado", "media",
      "Tarifa de 2026 para estancias de hasta 180 días: en avión va en el billete; por tierra se paga al entrar.", nat="ES", on=on)
    d(MX, "visados", "dias_max", "Estancia máxima", 180, "días", "", "maec_mx", "confirmado", "media",
      "Máximo 180, pero el agente puede darte menos. Pasarte puede acabar en retención y expulsión.", nat="ES", on=on)

    d(MX, "aduanas", "importacion", "Importación temporal del vehículo (Banjercito)", "Permiso de importación temporal obligatorio fuera de la península de Baja California y la franja fronteriza", "", "", "gob_tip", "confirmado", "alta",
      "Se saca en los módulos de Banjercito de la frontera (y en el puerto de La Paz para el ferri), en consulados de EE. UU. o por internet de 10 a 60 días antes. "
      "Pasaporte, forma migratoria, título de propiedad y matrícula a tu nombre y tarjeta a tu nombre. Depósito que se devuelve al cancelarlo en la frontera al salir: "
      "400 USD modelos de 2007 en adelante, 300 de 2001 a 2006 y 200 de 2000 o antes. Si pasa de 3,5 t (como el Xeito), solo en oficinas de la frontera y con autorización de la aduana "
      "según el vehículo: pregunta antes.", on=on)
    d(MX, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No se usa: vale el permiso de Banjercito", "", "", "sat_tip", "estimado", "media", "", on=on)
    d(MX, "aduanas", "coste", "Coste del permiso de importación temporal", round(51 * 1.16, 2), "", "USD", "sat_tip", "confirmado", "alta",
      "51 USD más IVA en frontera o consulado (45 más IVA por internet), más el depósito de 200-400 USD que te devuelven al salir.", on=on)
    d(MX, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "gob_tip", "estimado", "media",
      "Los mismos días que te den a ti como turista. Cancélalo al salir por la frontera: si no, pierdes el depósito y no puedes pedir otro.", on=on)

    d(MX, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "sb_ins", "confirmado", "alta",
      "Ni la Carta Verde ni el seguro de EE. UU. y Canadá valen en México: hace falta un seguro mexicano de responsabilidad civil.", on=on)
    d(MX, "seguros", "coste", "Seguro mexicano de responsabilidad civil (30 días)", 50, "/30 días", "USD", "sb_ins", "estimado", "baja",
      "Precio orientativo de 2026 de un agente: 300 USD por 6 meses para camper con 500.000 USD de cobertura (220 con 100.000). "
      "Las pólizas de Baja no cubren pistas ni playas. Pide precio con tu vehículo.", on=on)

    d(MX, "carreteras", "peajes", "Peajes y normas", "Autopistas de cuota (casetas) caras: los camiones pagan por ejes", "", "", "capufe_2026", "estimado", "media",
      "Usa las de cuota: el MAEC las recomienda por seguridad. Paga en efectivo o con tarjeta. No conduzcas de noche, colabora en los controles del ejército "
      "y aparca en sitios vigilados (MAEC). Ángeles Verdes (078): auxilio gratis en carretera.", on=on)

    d(MX, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(14004 / 3.35 / 91.25, 2), "/persona/día", "MXN", "inegi_enigh", "estimado", "media",
      "Gasto en alimentos dentro del hogar en 2024: 14.004 pesos por trimestre y hogar, entre 3,35 personas por hogar. En zonas turísticas cuesta más.", on=on)
    d(MX, "vida", "camping_noche", "Camping por noche", 20, "/noche", "USD", "rt_baja", "estimado", "baja",
      "En Baja: de gratis a unos 40 USD, la mayoría 15-20 USD por noche (2025). Los RV parks de Cancún, Los Cabos o San Miguel de Allende pueden costar bastante más.", on=on)
    d(MX, "vida", "libre", "Pernocta libre", "Habitual en playas de Baja y del Pacífico; pide permiso", "", "", "wandrly_mx", "estimado", "baja",
      "Más difícil en el centro y en Yucatán. Se duerme en gasolineras Pemex preguntando antes. Mira las zonas que el MAEC pide evitar.", on=on)

    d(MX, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red Iveco confirmada en fuentes abiertas", "", "", "wp_iveco", "estimado", "baja",
      "Lleva filtros, correas y juntas. Hay muchos talleres de camión (Freightliner, International, Volvo, MAN): usa «Buscar talleres en OpenStreetMap».", on=on)

    _places(g, MX, [
        ("TEC", "Tecate", 32.57, -116.63, "ciudad"), ("ENS", "Ensenada", 31.87, -116.60, "ciudad"), ("GNO", "Guerrero Negro", 27.96, -114.06, "ciudad"),
        ("MUL", "Mulegé", 26.89, -111.98, "ciudad"), ("LOR", "Loreto", 26.01, -111.35, "ciudad"), ("LPZ", "La Paz (Baja California Sur)", 24.14, -110.31, "puerto"),
        ("CSL", "Cabo San Lucas", 22.89, -109.91, "ciudad"), ("MZT", "Mazatlán", 23.25, -106.41, "puerto"), ("GDL", "Guadalajara", 20.67, -103.35, "ciudad"),
        ("GTO", "Guanajuato", 21.02, -101.26, "ciudad"), ("MEX", "Ciudad de México", 19.43, -99.13, "ciudad"), ("OAX", "Oaxaca", 17.07, -96.73, "ciudad"),
        ("SCC", "San Cristóbal de las Casas", 16.74, -92.64, "ciudad"), ("PAL", "Palenque", 17.51, -91.98, "ciudad"), ("CPE", "Campeche", 19.85, -90.53, "ciudad"),
        ("COA", "Coatzacoalcos", 18.13, -94.46, "ciudad"), ("VSA", "Villahermosa", 17.99, -92.93, "ciudad"),
        ("MID", "Mérida", 20.97, -89.62, "ciudad"), ("CUN", "Cancún", 21.16, -86.85, "ciudad"), ("BAC", "Bacalar", 18.68, -88.39, "ciudad"),
        ("HMO", "Hermosillo", 29.07, -110.96, "ciudad"), ("CRE", "Creel (Barranca del Cobre)", 27.75, -107.64, "ciudad"),
    ])

    g["borders"] += [
        b(US, MX, "Tecate", "abierta", "maec_mx", "Paso pequeño, más tranquilo que Tijuana, hacia Ensenada; no abre de noche. En Baja no hace falta el permiso del vehículo."),
        b(US, MX, "San Ysidro y Otay Mesa – Tijuana", "abierta", "maec_mx", "Mucho tráfico. Las afueras y zonas no turísticas de Tijuana son zona a evitar (MAEC)."),
        b(US, MX, "Nogales (Arizona–Sonora)", "abierta", "maec_mx", "Hacia Hermosillo (riesgo medio, MAEC). Permiso del vehículo y forma migratoria en el control del km 21."),
        b(US, MX, "Lukeville – Sonoyta", "abierta", "maec_mx", "Hacia Puerto Peñasco (riesgo medio, MAEC)."),
        b(US, MX, "El Paso – Ciudad Juárez", "abierta", "maec_mx", "Ciudad Juárez y alrededores: zona a evitar; si hace falta, alójate en El Paso (MAEC).", rel="alta"),
        b(US, MX, "Laredo – Nuevo Laredo y pasos de Tamaulipas", "abierta", "maec_mx", "Norte de Tamaulipas y autopista Monterrey–Nuevo Laredo: zona a evitar (MAEC).", rel="alta"),
    ]

    # Ferri de Baja: tarifa por tamaño, en pesos; aquí en euros con el cambio del BCE
    eur = lambda mxn: int(round(mxn / MXN_EUR))
    g["ferries"].append(f("F_LPZ_MZT", "LPZ", "MZT", "Baja Ferries", 16, "3 semanales (miércoles, viernes y domingo)", eur(19500 + 2 * 2150), "baja_ferries",
        "Casa rodante hasta 11 m: 19.500 pesos + 2.150 por adulto (2026). Cabina 2.500 pesos. Como camión: doble rodado 14.950 y Thorton 21.300 pesos sin pasajeros "
        "(tarifa de carga). Con un camión camper pregunta qué tarifa te toca. Sale a las 16:00 y llega a las 8:00. Para seguir al continente necesitas el permiso del vehículo: se saca en el puerto.",
        basis="casa rodante hasta 11 m + 2 adultos, un sentido", ref_len=11, car=(eur(6850 + 2150), "baja_ferries")))

    _season(g, "S_MX_HUR", "Huracanes en México", [6, 7, 8, 9, 10, 11], MX, "noaa_hur",
            "Temporada de huracanes del 1 de junio al 30 de noviembre (lo peor de agosto a octubre) en el Caribe, Yucatán y el golfo, y también en el Pacífico (Baja California Sur, "
            "Mazatlán, Acapulco). Sigue los avisos del Servicio Meteorológico Nacional y sal pronto si mandan evacuar.")

    back = lambda legs: [[b_, a_, t_] for a_, b_, t_ in reversed(legs)]
    sur = [["TEC", "ENS", "convencional"], ["ENS", "GNO", "convencional"], ["GNO", "MUL", "convencional"], ["MUL", "LOR", "convencional"], ["LOR", "LPZ", "convencional"],
           ["LPZ", "MZT", "ferry"], ["MZT", "GDL", "autopista"], ["GDL", "GTO", "autopista"], ["GTO", "MEX", "autopista"], ["MEX", "OAX", "autopista"]]
    # Sin pasar por Chiapas (el MAEC pide no visitar por ahora sus zonas turísticas): al Yucatán por el istmo de Tehuantepec y Tabasco
    istmo = [["OAX", "COA", "montana"], ["COA", "VSA", "autopista"]]
    g["routes"].append({"id": "R_MX", "name": "México: Baja California, ciudades coloniales y Yucatán (Los Ángeles … La Paz … Oaxaca … Mérida … Los Ángeles)", "legs": [
        ["LAX", "TEC", "autopista"], *sur, *istmo, ["VSA", "CPE", "convencional"], ["CPE", "MID", "autopista"], ["MID", "CUN", "autopista"],
        ["CUN", "BAC", "convencional"], ["BAC", "VSA", "convencional"], *back(istmo), *back(sur), ["TEC", "LAX", "autopista"]],
        "days": {MX: 90, US: 2}})

    g["safety"][MX] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_mx"][1], "source_type": "A", "updated": "2026-11-18", "consulted": HOY, "worst": "alto",
        "summary": "Zonas que evitar: Sinaloa (sobre todo Culiacán), la franja fronteriza con EE. UU. y las zonas rurales de Chihuahua, Coahuila, Durango, Sonora y Tamaulipas, "
                   "Ciudad Juárez, norte de Tamaulipas, Michoacán al sur de Morelia, Guerrero, Colima y Manzanillo, varias ciudades de Guanajuato y tramos de carretera con asaltos "
                   "(Monterrey–Nuevo Laredo, México–Querétaro, Puebla–Córdoba). No visitar por ahora las zonas turísticas de Chiapas. Riesgo medio en Baja California, Veracruz, "
                   "Jalisco y Quintana Roo. No conduzcas de noche y usa autopistas de cuota.",
        "status": "confirmado"}
