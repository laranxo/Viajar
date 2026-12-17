# Estados Unidos para data/db.json (pedido por Manu el 2026-12-17). Lo llama tools/build_db.py con add(globals()).
# Mismo formato que tools/db_europa.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «america»: se llega por barco Ro-Ro desde el norte de Europa (no hay ferri desde los puertos de la app), así que
# el envío va como dato del país (aduanas.envio) y la ruta predefinida empieza y acaba en el puerto de Baltimore.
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
}
HOY = "2026-12-17"
US = "US"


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
