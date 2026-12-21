# Cáucaso (Georgia, Armenia y Azerbaiyán) para data/db.json: primer PR de la ruta de la seda (lote 2, elegido por Manu el
# 2026-12-21). Lo llama tools/build_db.py con add(globals()). Mismo formato que tools/db_asia_este.py: cada dato con fuente,
# URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «ruta_seda» (Cáucaso y Asia central): fuera de la Carta Verde automática de la UE (isEurope), así que la app pregunta
# si tu Carta Verde cubre el país o suma el seguro de frontera. Se llega por carretera desde Turquía (Sarpi). Azerbaiyán tiene
# cerradas todas sus fronteras terrestres (MAEC, 2026): está para los datos y los avisos, y ninguna ruta base entra.

SRC = {
 "maec_ge": ("MAEC – Recomendaciones de viaje Georgia (vigentes a 27-10-2026, act. 30-04-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Georgia", "A"),
 "maec_am": ("MAEC – Recomendaciones de viaje Armenia (vigentes a 15-12-2026, act. 29-10-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Armenia", "A"),
 "maec_az": ("MAEC – Recomendaciones de viaje Azerbaiyán (vigentes a 21-12-2026, act. 12-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Azerbaiyan", "A"),
 "nbg_fx": ("Banco Nacional de Georgia – Cambio oficial del 19-12-2026 (2,7712 GEL el euro)", "https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json", "A"),
 "cba_fx": ("Banco Central de Armenia – Cambio oficial del 16-12-2026: 384,46 AMD el euro (vía Armenpress)", "https://armenpress.am/en/article/1268507", "C"),
 "cbar_fx": ("Banco Central de Azerbaiyán – Cambio oficial del 18-12-2026 (1,824 AZN el euro)", "https://www.cbar.az/currencies/18.12.2026.xml", "A"),
 "ipn_ge_fuel": ("Interpressnews – Precios de los carburantes en Georgia (26-03-2026)", "https://www.interpressnews.ge/en/article/146576-fuel-prices-are-rising-again-in-georgia-prices-have-increased-by-5-to-50-tetri-over-the-past-two-weeks/", "C"),
 "gt_ge_infl": ("Georgia Today – Inflación de noviembre de 2026: gasóleo +60 % y gasolina +38 % en un año (Geostat, 03-12-2026)", "https://georgiatoday.ge/georgias-annual-inflation-reaches-5-9-in-november-as-fuel-and-utility-costs-rise/", "C"),
 "gpp_am": ("GlobalPetrolPrices – Armenia: gasóleo 710 AMD (19-10-2026) y gasolina 490 AMD (09-02-2026)", "https://www.globalpetrolprices.com/Armenia/diesel_prices/", "D"),
 "az_fuel": ("Trend – Azerbaiyán sube el gasóleo a 1,10 AZN desde el 01-01-2026 (Consejo de Tarifas)", "https://www.trend.az/business/4137300.html", "C"),
 "az_fuel92": ("Report.az – La gasolina AI-92 a 1,15 AZN desde el 01-01-2026 (30-12-2025)", "https://api.report.az/en/energy/azerbaijan-raises-gasoline-price-by-5-gapiks-from-january-2026", "C"),
 "tpl_ge": ("Centro de Seguro Obligatorio de Georgia (tpl.ge) – Seguro obligatorio de vehículos extranjeros: precios", "https://tpl.ge/en/product-details", "A"),
 "src_am": ("Comité de Ingresos del Estado de Armenia – Importación de vehículos (guía para viajeros)", "https://src.am/storage/menu_contents_266/tv_importation_of_vehicles_670fb8cfa42df.pdf", "A"),
 "iov_am": ("iOverlander – Frontera Sadakhlo–Bagratashen: lo que pagaron los viajeros en Armenia", "https://app.ioverlander.com/places/11059-border-sadakho", "E"),
 "evisa_az": ("República de Azerbaiyán – Visado electrónico (ASAN Visa, evisa.gov.az)", "https://evisa.gov.az/en/", "A"),
 "byt_ge": ("Budget Your Trip – Georgia: gasto medio de los viajeros (act. 14-10-2022)", "https://www.budgetyourtrip.com/georgia", "E"),
 "byt_am": ("Budget Your Trip – Armenia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/armenia", "E"),
 "byt_az": ("Budget Your Trip – Azerbaiyán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/azerbaijan", "E"),
 "cinfo_ge": ("camping.info – Georgia: precio medio de una noche de camping", "https://camping.info/en/country/georgia", "E"),
 "cc_am": ("Campercontact – Kanchaqar Camping RV (Haghpat, Armenia): 6.000 AMD la noche para 2 personas (opinión de 09-2026)",
           "https://www.campercontact.com/en/armenia/lori-province/haghpat/84278/kanchaqar-camping-rv", "E"),
 "iveco_ge": ("IVECO Georgia – Nota de prensa: GT Group, socio de IVECO en Georgia, da el servicio y los recambios (07-2019)",
              "https://www.iveco.com/georgia/press-room/release/Documents/2019/IVECO-delivers-15-Eurocargo-to-Tbilservice-in-Georgia.pdf", "B"),
 "spyur_am": ("Spyur – IVECO Service Armenia, representante oficial de IVECO (Masis)", "https://www.spyur.am/am/companies/iveco-service-armenia/55890", "D"),
 "fcdo_az": ("GOV.UK – Azerbaijan: entry requirements (act. 15-12-2026)", "https://www.gov.uk/foreign-travel-advice/azerbaijan/entry-requirements", "A"),
 "caliber_az": ("Caliber.az – Az-Tex-Import planea fabricar camiones IVECO en Sumgait (16-08-2024)", "https://caliber.az/en/post/azerbaijan-to-launch-iveco-truck-production", "C"),
}
HOY = "2026-12-21"
GE, AM, AZ = "GE", "AM", "AZ"
COUNTRIES = {GE: {"name": "Georgia", "cur": "GEL", "region": "ruta_seda"}, AM: {"name": "Armenia", "cur": "AMD", "region": "ruta_seda"},
             AZ: {"name": "Azerbaiyán", "cur": "AZN", "region": "ruta_seda"}}


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    for c, cur, v, src, note in [
            (GE, "GEL", 2.7712, "nbg_fx", "Lleva euros o dólares y cambia en bancos o casas de cambio oficiales (con pasaporte). Fuera de Tiflis, efectivo (MAEC)."),
            (AM, "AMD", 384.46, "cba_fx", "Cajeros en las ciudades; fuera, efectivo."),
            (AZ, "AZN", 1.824, "cbar_fx", "El dólar es la divisa más aceptada (MAEC).")]:
        d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cur} por 1 EUR)", v, f"{cur}/EUR", cur, src, "confirmado", "alta",
          "Se actualiza automáticamente al abrir la app con conexión. " + note)
    d(GE, "economia", "divisas", "Dinero en frontera", "Declarar a la entrada más de 30.000 GEL (unos 10.000 €); lo no declarado se puede confiscar", "", "", "maec_ge",
      "confirmado", "alta", "")
    d(AM, "economia", "divisas", "Dinero en frontera", "Sin límite, pero hay que declarar más de 10.000 USD (o su valor) con el formulario sellado en la aduana", "", "", "maec_am",
      "confirmado", "alta", "Más de 100.000 USD, con papeles del origen. Al salir, lo no justificado se puede confiscar.")
    d(AZ, "economia", "divisas", "Dinero en frontera", "Declaración obligatoria al entrar (guarda el formulario); al salir, hasta 1.000 € en efectivo sin pagar, y un 1,5 % por encima", "", "",
      "maec_az", "confirmado", "alta", "Prohibido entrar drones si no eres residente: los requisan en la aduana (MAEC).")

    # ---------- Combustible ----------
    ge_fuel = ("Precio de Gulf el 26-03-2026 (Wissol 3,67, Rompetrol 3,60, Socar 3,50). Dato dudoso: Geostat da el gasóleo un 60 % más caro en noviembre de 2026 "
               "que un año antes y la gasolina un 38 % más (Georgia Today), así que hoy puede estar bastante más caro.")
    d(GE, "combustible", "gasoleo", "Gasóleo (precio por litro)", 3.57, "/l", "GEL", "ipn_ge_fuel", "contradictorio", "baja", ge_fuel)
    d(GE, "combustible", "gasolina", "Gasolina normal (precio por litro)", 3.27, "/l", "GEL", "ipn_ge_fuel", "contradictorio", "baja", ge_fuel)
    d(AM, "combustible", "gasoleo", "Gasóleo (precio por litro)", 710, "/l", "AMD", "gpp_am", "estimado", "media", "Precio del 19-10-2026.")
    d(AM, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 490, "/l", "AMD", "gpp_am", "estimado", "baja", "Precio del 09-02-2026: puede haber subido.")
    d(AZ, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.10, "/l", "AZN", "az_fuel", "confirmado", "alta", "Precio fijado por el Estado desde el 01-01-2026.")
    d(AZ, "combustible", "gasolina", "Gasolina AI-92 (precio por litro)", 1.15, "/l", "AZN", "az_fuel92", "confirmado", "alta", "Precio fijado por el Estado desde el 01-01-2026.")

    # ---------- Visado (pasaporte español) ----------
    d(GE, "visados", "visado", "Visado", "No, hasta un año; vale el DNI (mejor pasaporte)", "", "", "maec_ge", "confirmado", "alta",
      "Entra y sal con el mismo documento. Desde el 01-01-2026 hace falta un seguro médico de viaje con al menos 30.000 GEL de cobertura.", nat="ES")
    d(GE, "visados", "coste", "Coste del visado", 0, "", "GEL", "maec_ge", "confirmado", "alta", "", nat="ES")
    d(GE, "visados", "dias_max", "Estancia máxima", 365, "días", "", "maec_ge", "confirmado", "alta", "", nat="ES")
    d(AM, "visados", "visado", "Visado", "No, hasta 180 días al año, con pasaporte", "", "", "maec_am", "confirmado", "alta",
      "Para quedarte más, pide la prórroga con tiempo en el Ministerio del Interior.", nat="ES")
    d(AM, "visados", "coste", "Coste del visado", 0, "", "AMD", "maec_am", "confirmado", "alta", "", nat="ES")
    d(AM, "visados", "dias_max", "Estancia máxima", 180, "días", "", "maec_am", "confirmado", "alta", "", nat="ES")
    d(AM, "visados", "ventana", "Periodo en el que se suman las estancias", 365, "días", "", "maec_am", "confirmado", "alta", "", nat="ES")
    d(AZ, "visados", "visado", "Visado", "Sí: visado electrónico (evisa.gov.az) antes de viajar, con pasaporte de al menos 3 meses de validez tras la salida", "", "", "maec_az",
      "confirmado", "alta", "Lleva una copia impresa. Si te quedas 15 días o más, regístrate en el Servicio de Migración en los 5 primeros días hábiles; "
      "pasarse del visado cuesta 300-400 AZN de multa.", nat="ES")
    d(AZ, "visados", "coste", "Coste del visado electrónico (estándar)", 26, "", "USD", "evisa_az", "estimado", "media",
      "Precio del visado estándar de 30 días (unos 3 días hábiles); el urgente cuesta más. El MAEC no da el precio.", nat="ES")
    d(AZ, "visados", "dias_max", "Estancia máxima", 30, "días", "", "evisa_az", "estimado", "media", "", nat="ES")

    # ---------- Aduanas ----------
    d(GE, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 90 días con la matrícula europea; más tiempo, registro en Rustavi", "", "", "maec_ge",
      "confirmado", "alta", "Permiso de circulación, documento de propiedad y seguro georgiano (desde 15 días). El carné de la UE vale un año, con traducción al inglés.")
    d(GE, "aduanas", "coste", "Coste de importación temporal", 0, "", "GEL", "maec_ge", "estimado", "media", "Solo el seguro obligatorio (ver Seguros).")
    d(GE, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "maec_ge", "confirmado", "alta", "")
    d(AM, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 1 año con la declaración de aduana; sin fianza", "", "", "src_am", "confirmado", "alta",
      "Hay que pagar el impuesto ecológico en cada entrada y llevar el seguro armenio. Algunos viajeros cuentan que les dieron 6 meses, o 30 días con un camión.")
    d(AM, "aduanas", "coste", "Impuesto ecológico al entrar", 10000, "", "AMD", "iov_am", "estimado", "baja",
      "Oficial: turismos 3.750 AMD (7.500 si contaminan más del límite) y camiones de hasta 5 t, 5.000 (Comité de Ingresos). Los viajeros cuentan que pagaron unos "
      "10.000 AMD con las tasas de la aduana, y una autocaravana de más de 5 t, 83.500 en total (iOverlander). Las motos, a veces, nada.")
    d(AM, "aduanas", "dias_max", "Días máximos del vehículo", 365, "días", "", "src_am", "confirmado", "alta", "")
    d(AZ, "aduanas", "importacion", "Importación temporal del vehículo", "Fronteras terrestres cerradas: solo se entra en avión o en ferri", "", "", "maec_az",
      "confirmado", "alta", "Cerradas con Armenia, Rusia, Georgia e Irán desde la pandemia, sin fecha de reapertura. El ferri del Caspio (desde Kazajistán o Turkmenistán) "
      "es la única vía con vehículo: confirma antes que lo dejen entrar.")

    # ---------- Seguro ----------
    d(GE, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "tpl_ge", "confirmado", "alta",
      "Seguro obligatorio georgiano para vehículos extranjeros: se compra en la frontera o en tpl.ge. Sin él, 100-200 GEL de multa.")
    d(GE, "seguros", "coste", "Seguro obligatorio georgiano (turismo, 30 días)", 50, "/30 días", "GEL", "tpl_ge", "confirmado", "alta",
      "Turismo: 30 GEL 15 días, 50 un mes, 90 tres meses. Camión, 100 GEL al mes; moto, 35; autobús, 75; remolque, 25 más.")
    d(AM, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "src_am", "confirmado", "alta",
      "Seguro armenio de responsabilidad civil (CMTPL) obligatorio; sin él, 100.000 AMD de multa. Se compra por internet o en oficinas junto a la frontera.")
    d(AM, "seguros", "coste", "Seguro armenio de responsabilidad civil (30 días)", 10000, "/30 días", "AMD", "iov_am", "estimado", "baja",
      "Los viajeros pagaron de 2.000 a 10.000 AMD por 10 días y 5.000 por dos meses comprado por internet; los vendedores de la carretera piden hasta 33.000 por 15 días.")
    d(AZ, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "maec_az", "estimado", "baja", "El MAEC no habla del seguro del vehículo: pregunta al llegar.")
    P(AZ, "seguros", "coste", "Seguro del vehículo en Azerbaiyán", "/30 días", "AZN", "Sin fuente oficial para viajeros con vehículo extranjero.")

    # ---------- Carreteras ----------
    d(GE, "carreteras", "peajes", "Peajes y normas", "Sin peajes ni viñeta", "", "", "maec_ge", "estimado", "media",
      "Neumáticos de invierno obligatorios del 01-12 al 01-03. Mejor no conducir de noche fuera de las ciudades (MAEC).")
    d(AM, "carreteras", "peajes", "Peajes y normas", "Sin peajes ni viñeta", "", "", "maec_am", "estimado", "media",
      "Carreteras principales en buen estado; las secundarias, malas, sobre todo de noviembre a febrero (MAEC).")
    d(AZ, "carreteras", "peajes", "Peajes y normas", "Sin peajes; alcohol cero", "", "", "maec_az", "estimado", "media",
      "Mejor no conducir de noche ni, en invierno, fuera de Bakú (MAEC).")

    # ---------- Coste de vida ----------
    for c, food, hotel, cur, src, note in [
            (GE, 19, 51, "GEL", "byt_ge", "Gasto medio de los viajeros de 2022: con la inflación de 2023-2026, hoy más."),
            (AM, 5011, 10035, "AMD", "byt_am", "Gasto medio de los viajeros, sin fecha en la fuente."),
            (AZ, 44, 126, "AZN", "byt_az", "Gasto medio de los viajeros, sin fecha; Bakú es bastante más cara que el resto.")]:
        d(c, "vida", "comida_pp_dia", "Comida por persona y día", food, "/persona/día", cur, src, "estimado", "baja", note)
        d(c, "vida", "hotel_noche", "Hotel, habitación doble por noche", hotel, "/noche", cur, src, "estimado", "baja", note)
    d(GE, "vida", "camping_noche", "Camping por noche", 9, "/noche", "EUR", "cinfo_ge", "estimado", "baja",
      "Media de camping.info sin fecha ni detalle de vehículo; hay pocos campings y muchos viajeros duermen en casas de huéspedes.")
    d(AM, "vida", "camping_noche", "Camping por noche", 6000, "/noche", "AMD", "cc_am", "estimado", "baja",
      "Un camping de Haghpat (2 personas); en Yeghegnadzor los viajeros pagaron 3.000-4.000 AMD por persona con su vehículo (iOverlander).")
    d(AZ, "vida", "camping_noche", "Camping por noche", 9, "/noche", "EUR", "cinfo_ge", "estimado", "baja",
      "Sin cifra de Azerbaiyán: es la media de Georgia, su vecino. Casi no hay campings fuera de los glampings de Bakú y Gabala.")

    # ---------- Mantenimiento ----------
    d(GE, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "GT Group (Tiflis), socio oficial de IVECO: servicio y recambios", "", "", "iveco_ge",
      "estimado", "media", "Nota de 2019: confirma el taller antes de ir. Tegeta Motors (Tiflis) tiene talleres de camión de varias marcas.")
    d(AM, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "IVECO Service Armenia (Masis, junto a Ereván): taller y recambios, +374 44 072111", "",
      "", "spyur_am", "estimado", "media", "De lunes a viernes de 9 a 18 h y los sábados de 9 a 16 h (Spyur).")
    d(AZ, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red oficial con fuente", "", "", "caliber_az", "estimado", "baja",
      "Az-Tex-Import anunció en 2024 que montaría camiones IVECO en Sumgait; usa «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    # ---------- Lugares ----------
    rows = [
        ("TZX", "Trabzon", "TR", 41.00, 39.72, "puerto"),
        ("BUS", "Batumi", GE, 41.64, 41.64, "puerto"), ("KUT", "Kutaisi", GE, 42.27, 42.70, "ciudad"), ("MES", "Mestia (Svanetia)", GE, 43.05, 42.73, "ciudad"),
        ("TBS", "Tiflis", GE, 41.72, 44.79, "ciudad"), ("STE", "Stepantsminda (Kazbegi)", GE, 42.66, 44.64, "ciudad"), ("SIG", "Sighnaghi (Kajetia)", GE, 41.62, 45.92, "ciudad"),
        ("DIL", "Dilijan", AM, 40.74, 44.86, "ciudad"), ("EVN", "Ereván", AM, 40.18, 44.51, "ciudad"), ("GYU", "Gyumri", AM, 40.79, 43.85, "ciudad"),
        ("SEV", "Lago Sevan", AM, 40.56, 45.00, "ciudad"), ("GYD", "Bakú", AZ, 40.41, 49.87, "puerto"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b("TR", GE, "Sarpi (Hopa – Batumi)", "abierta", "maec_ge", "Paso principal entre Turquía y Georgia, abierto día y noche; requisitos estrictos para los vehículos (MAEC)."),
        b(GE, AM, "Sadakhlo – Bagratashen y Ninotsminda – Bavra", "abierta", "maec_ge",
          "Sadakhlo abierto 24 h; cuidado con el tráfico. En Armenia, impuesto ecológico y seguro (iOverlander)."),
        b(GE, AZ, "Puente Rojo (Krasny Most)", "cerrada", "maec_ge", "Cerrada al turismo desde 2020; Azerbaiyán no deja entrar a quien haya estado en Nagorno-Karabaj sin su permiso."),
        b(AM, AZ, "Toda la frontera", "cerrada", "maec_am", "Cerrada y muy militarizada, con incidentes armados: no te acerques a menos de 5 km (MAEC)."),
        b("TR", AM, "Toda la frontera", "cerrada", "maec_am", "Cerrada: de Turquía a Armenia se pasa por Georgia."),
        b("TR", AZ, "Dilucu – Sadarak (Najicheván)", "cerrada", "fcdo_az",
          "La entrada en Azerbaiyán por tierra está restringida (GOV.UK). Ni el MAEC ni GOV.UK nombran este paso: confirma antes de ir.", rel="baja"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_GE_INV", "name": "Invierno en Georgia y Armenia", "months": [12, 1, 2], "countries": [GE, AM], "region": "", "level": "warn",
                         "text": "Neumáticos de invierno obligatorios en Georgia del 01-12 al 01-03. Las carreteras de montaña (Svanetia, Kazbegi) y las secundarias de Armenia "
                                 "empeoran mucho de noviembre a febrero.",
                         "source": "maec_ge", "source_name": SRC["maec_ge"][0], "url": SRC["maec_ge"][1], "consulted": HOY, "source_type": "A", "status": "confirmado"})

    # ---------- Ruta base ----------
    g["routes"].append({"id": "R_CAUCASO", "name": "Georgia y Armenia (Ankara … Trabzon … Batumi … Svanetia … Tiflis … Kazbegi … Ereván … Gyumri … Ankara)", "legs": [
        ["ANK", "TZX", "autopista"], ["TZX", "BUS", "convencional"], ["BUS", "KUT", "convencional"], ["KUT", "MES", "montana"], ["MES", "KUT", "montana"],
        ["KUT", "TBS", "autopista"], ["TBS", "STE", "montana"], ["STE", "TBS", "montana"], ["TBS", "SIG", "convencional"], ["SIG", "TBS", "convencional"],
        ["TBS", "DIL", "convencional"], ["DIL", "SEV", "montana"], ["SEV", "EVN", "convencional"], ["EVN", "GYU", "convencional"], ["GYU", "TBS", "convencional"],
        ["TBS", "BUS", "convencional"], ["BUS", "TZX", "convencional"], ["TZX", "ANK", "autopista"]],
        "days": {"TR": 6, GE: 30, AM: 14}})

    # ---------- Seguridad ----------
    g["safety"][GE] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_ge"][1], "source_type": "A", "updated": "2026-04-30", "consulted": HOY, "worst": "alto",
        "summary": "Se desaconseja firmemente ir a Abjasia y Osetia del Sur (ocupadas por Rusia, con minas; entrar sin permiso, hasta 5 años de cárcel) ni acercarse a sus "
                   "líneas. Vigilancia en el valle de Pankisi. Protestas en Tiflis desde 2024: evita las manifestaciones. No cruces a Rusia por Verkhni Lars. "
                   "Perros callejeros (rabia). Emergencias 112.",
        "status": "confirmado"}
    g["safety"][AM] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_am"][1], "source_type": "A", "updated": "2026-10-29", "consulted": HOY, "worst": "alto",
        "summary": "Evita la frontera con Azerbaiyán (incidentes armados). Viajes no esenciales desaconsejados en Tavush (carreteras H36 y H37), el este de Vardenis, "
                   "Yeraskh (sin parar) y Syunik (Jermuk, Goris, Kapan, Kornidzor). El resto, con precauciones; poca delincuencia. Terremotos. Emergencias 112 y 911.",
        "status": "confirmado"}
    g["safety"][AZ] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_az"][1], "source_type": "A", "updated": "2026-06-12", "consulted": HOY, "worst": "alto",
        "summary": "Fronteras terrestres cerradas. No vayas a Karabaj ni a sus alrededores sin permiso del Gobierno, ni a menos de 5 km de la frontera con Armenia (minas). "
                   "Bakú, sin problemas; de noche, evita las afueras. Alcohol cero al volante. Policía 102, ambulancia 103, bomberos 101.",
        "status": "confirmado"}
    g["HOY"] = prev
