# Resto de Europa para data/db.json (pedido por Manu el 2026-12-21, lote 1 de «añadir Rusia, Europa y Asia»).
# Lo llama tools/build_db.py con add(globals()). Mismo formato que tools/db_gb_alpes.py: cada dato con fuente, URL,
# fecha de consulta, tipo (A-F), fiabilidad y estado.
# Bloque 1 (este PR): Alemania, Bélgica, Países Bajos, Luxemburgo, Dinamarca e Irlanda, todos de la UE («ue»).
# Lo común de un país de la UE (moneda, efectivo, visado, aduana, Carta Verde, combustible, comida y hotel) sale de
# fuentes europeas comunes con ue_basics(); lo propio de cada país (peajes, zonas ambientales, puentes, camping,
# seguridad del MAEC) va aparte.

from db_europa import ES_FOOD_DAY, ES_PLI, ES_HOTEL, ES_PLI_HOT, hotel_note

HOY = "2026-12-21"
SRC = {
 # Comunes
 "wob_1412": ("Comisión Europea – Weekly Oil Bulletin, semana del 14-12-2026 (vía fuel-prices.eu)", "https://www.fuel-prices.eu/14-12-2026/", "A"),
 "ecb_1812": ("Banco Central Europeo – Tipos de cambio de referencia del euro (18-12-2026)", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", "A"),
 "pincamp_eu": ("PiNCAMP (ADAC) – Price Analysis 2026: media europea de 49 € la noche (no da cifra de este país)", "https://business.pincamp.com/news/pincamp-price-analysis-2026/", "C"),
 # Alemania
 "maec_de": ("MAEC – Recomendaciones de viaje Alemania (vigentes a 21-12-2026, act. 23-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Alemania", "A"),
 "adac_maut_wm": ("ADAC – Lkw-Maut ab 3,5 Tonnen: sind auch Wohnmobile betroffen? (17-08-2026)", "https://www.adac.de/news/wohnmobil-lkw-maut-ab-3-5-tonnen/", "D"),
 "adac_plak": ("ADAC – Umweltplakette: So kommt Ihr Auto in die Umweltzone (13-10-2026)", "https://www.adac.de/verkehr/tanken-kraftstoff-antrieb/fahrverbote-umweltzonen/umweltplaketten/", "D"),
 # Bélgica
 "maec_be": ("MAEC – Recomendaciones de viaje Bélgica (vigentes a 14-12-2026, act. 14-07-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Belgica", "A"),
 "viapass_wm": ("Viapass – Motorhomes and the kilometre charge (infografía)", "https://viapass.be/files/files/ressources/exceptions/Infographics-mobilhome-EN.pdf", "A"),
 "vs_be": ("Vansloth – Belgium by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/belgium/", "E"),
 # Países Bajos
 "maec_nl": ("MAEC – Recomendaciones de viaje Países Bajos (vigentes a 21-12-2026, act. 27-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Paises-Bajos", "A"),
 "adac_nl": ("ADAC – Maut in den Niederlanden (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/niederlande/", "D"),
 # Luxemburgo
 "maec_lu": ("MAEC – Recomendaciones de viaje Luxemburgo (vigentes a 14-12-2026, act. 15-04-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Luxemburgo", "A"),
 "vs_lu": ("Vansloth – Luxembourg by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/luxembourg/", "E"),
 # Dinamarca
 "maec_dk": ("MAEC – Recomendaciones de viaje Dinamarca (vigentes a 18-12-2026, act. 18-05-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Dinamarca", "A"),
 "sb_prices": ("Sund & Bælt – Storebælt, precios de 2026 para particulares", "https://storebaelt.dk/en/prices/", "A"),
 "or_prices": ("Øresundsbron – Prices (válidos hasta el 31-12-2026)", "https://www.oresundsbron.com/en/prices", "A"),
 "mz_dk": ("Miljøzoner i Danmark – Regulation for vans (zonas de bajas emisiones)", "https://www.miljoezoner.dk/en/regulations-and-vehicles/regulation-for-vans/", "A"),
 "af_rdb": ("AFerry – Puttgarden–Rødby, precios medios por mes (consultado 21-12-2026)", "https://www.aferry.com/puttgarden-rodby/", "C"),
 # Irlanda
 "maec_ie": ("MAEC – Recomendaciones de viaje Irlanda (vigentes a 16-12-2026, act. 10-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Irlanda", "A"),
 "tii_m50": ("TII (Transport Infrastructure Ireland) – M50 barrier free tolling, tarifas de 2026", "https://www.tii.ie/roads-tolling/tolling-information/toll-locations-and-charges/m50-barrier-free-tolling/", "A"),
 "vs_ie": ("Vansloth – Ireland by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/ireland/", "E"),
 "fh_bio_ros": ("Ferryhopper – Bilbao–Rosslare", "https://www.ferryhopper.com/en/ferry-routes/direct/bilbao-rosslare", "C"),
 "fh_cbg_ros": ("Ferryhopper – Cherbourg–Rosslare", "https://www.ferryhopper.com/en/ferry-routes/direct/cherbourg-rosslare", "C"),
 "fh_hhd_dub": ("Ferryhopper – Holyhead–Dublín", "https://www.ferryhopper.com/en/ferry-routes/direct/holyhead-dublin", "C"),
}

DE, BE, NL, LU, DK, IE = "DE", "BE", "NL", "LU", "DK", "IE"
COUNTRIES = {
 DE: {"name": "Alemania", "cur": "EUR", "region": "ue"},
 BE: {"name": "Bélgica", "cur": "EUR", "region": "ue"},
 NL: {"name": "Países Bajos", "cur": "EUR", "region": "ue"},
 LU: {"name": "Luxemburgo", "cur": "EUR", "region": "ue"},
 DK: {"name": "Dinamarca", "cur": "DKK", "region": "ue"},
 IE: {"name": "Irlanda", "cur": "EUR", "region": "ue"},
}
# Gasóleo y gasolina 95 (€/l con impuestos), Weekly Oil Bulletin del 14-12-2026
FUEL = {DE: (2.080, 1.925), BE: (2.041, 1.703), NL: (2.048, 2.082), LU: (1.748, 1.591), DK: (1.879, 2.029), IE: (1.917, 1.730)}
# Monedas propias: unidades por 1 EUR del BCE (18-12-2026)
FX = {"DKK": 7.4756}
# Nivel de precios (UE = 100) de alimentos y de restaurantes y hoteles, Eurostat-OCDE 2025 (fuentes pli_2025 y pli_2025_hot)
PLI_FOOD = {DE: 102, BE: 105, NL: 99, LU: 122, DK: 121, IE: 116}
PLI_HOTEL = {DE: 108, BE: 117, NL: 120, LU: 119, DK: 142, IE: 118}
# Camping: PiNCAMP 2026 (2 adultos + 1 niño, parcela de autocaravana, temporada alta); sin cifra del país, la media europea
CAMPING = {DE: 41, NL: 43, DK: 51}
CAMPING_EU = 49
# Nota del efectivo en frontera donde hay algo propio (la regla de la UE es la misma)
DIVISAS = {DK: "Corona danesa (DKK), casi fija al euro. El MAEC dice que los no residentes pueden sacar hasta 75.000 DKK (unos 10.000 €) sin declarar."}


def ue_basics(g, c):
    """Lo común de un país de la UE: moneda, efectivo, visado (pasaporte español), aduana, Carta Verde, combustible,
    comida y hotel por nivel de precios, y camping (PiNCAMP o, sin cifra del país, la media europea como dato dudoso)."""
    d, cur = g["d"], COUNTRIES[c]["cur"]
    if cur == "EUR":
        d(c, "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "ue_libre", "confirmado", "alta", "Euro.")
    else:
        d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cur} por 1 EUR)", FX[cur], f"{cur}/EUR", cur, "ecb_1812", "confirmado", "alta",
          "Se actualiza automáticamente al abrir la app con conexión. La tarjeta se acepta casi en todas partes.")
    d(c, "economia", "divisas", "Dinero en frontera", "Declarar 10.000 € o más en efectivo al entrar o salir de la UE", "", "", "ue_cash", "confirmado", "alta",
      DIVISAS.get(c, "Entre países de la UE no hay que declarar (salvo normas nacionales)."))
    diesel, petrol = FUEL[c]
    wk = "Precio medio nacional con impuestos, semana del 14-12-2026."
    d(c, "combustible", "gasoleo", "Gasóleo (precio por litro)", diesel, "/l", "EUR", "wob_1412", "confirmado", "alta", wk)
    d(c, "combustible", "gasolina", "Gasolina 95 (precio por litro)", petrol, "/l", "EUR", "wob_1412", "confirmado", "alta", wk)
    d(c, "visados", "visado", "Visado", "No: ciudadano de la UE (DNI o pasaporte)", "", "", "ue_libre", "confirmado", "alta", "", nat="ES")
    d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", "ue_libre", "confirmado", "alta", "", nat="ES")
    d(c, "aduanas", "importacion", "Importación temporal del vehículo", "No hace falta: vehículo matriculado en la UE", "", "", "ue_libre", "confirmado", "alta", "")
    d(c, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "ue_libre", "confirmado", "alta", "")
    d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta", "Con matrícula de la UE la propia matrícula prueba el seguro.")
    d(c, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * PLI_FOOD[c] / ES_PLI, 2), "/persona/día", "EUR", "pli_2025", "estimado", "media",
      f"Gasto medio en comida en casa en España, 6,18 €/persona/día (INE 2025), por el nivel de precios de alimentos de {c} ({PLI_FOOD[c]}) frente a España (95), Eurostat-OCDE 2025.")
    d(c, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", round(ES_HOTEL * PLI_HOTEL[c] / ES_PLI_HOT), "/noche", "EUR",
      "pli_2025_hot", "estimado", "media", hotel_note(c, PLI_HOTEL[c]))
    pc = "Media de PiNCAMP de 2026 en temporada alta para 2 adultos y 1 niño con parcela de autocaravana: para 2 adultos y fuera de temporada será menos."
    if c in CAMPING:
        d(c, "vida", "camping_noche", "Camping por noche", CAMPING[c], "/noche", "EUR", "pincamp", "estimado", "media", pc)
    else:
        d(c, "vida", "camping_noche", "Camping por noche", CAMPING_EU, "/noche", "EUR", "pincamp_eu", "estimado", "baja",
          "PiNCAMP no da cifra de este país: es su media europea de 2026 (temporada alta, 2 adultos y 1 niño). Tómalo como orientación.")


def add(g):
    d, b, f = g["d"], g["b"], g["f"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d(), b() y f() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)
    for c in COUNTRIES:
        ue_basics(g, c)

    # ---------- Carreteras ----------
    d(DE, "carreteras", "peajes", "Peajes y normas", "Autopistas gratis para coches y autocaravanas; el peaje de camiones (Lkw-Maut) es para los de mercancías de más de 3,5 t", "", "", "adac_maut_wm",
      "confirmado", "media",
      "Las autocaravanas de más de 3,5 t no pagan si se ven como autocaravana y la vivienda ocupa al menos la mitad del espacio útil. "
      "Pagan los camiones o autobuses camperizados que por fuera no parecen autocaravana, los matriculados como camión y los que llevan garaje de carga o remolque: "
      "se puede registrar el vehículo como autocaravana en Toll Collect (vale hasta 2 años). Sin límite general en autopista: 130 recomendado.")
    d(DE, "carreteras", "zbe", "Zonas ambientales (Umweltzonen)", "36 ciudades piden la pegatina verde (Umweltplakette), también a las matrículas extranjeras", "", "", "adac_plak",
      "confirmado", "alta",
      "Cuesta entre 5 y 20 €; se pide por internet a ADAC, TÜV, Dekra, GTÜ o KÜS antes de ir, con el permiso de circulación. Sin ella, 100 € de multa. Las motos no la necesitan.")
    d(BE, "carreteras", "peajes", "Peajes y normas", "Autopistas gratis; peaje por km (Viapass) solo para camiones de más de 3,5 t", "", "", "viapass_wm",
      "confirmado", "alta",
      "Una autocaravana de categoría M (transporte de personas) no paga; un vehículo matriculado como camión (categoría N) sí, aunque lleve vivienda. "
      "Si camperizas un camión, cambia antes la categoría en los papeles. Túnel de Liefkenshoek (Amberes) de pago.")
    d(BE, "carreteras", "zbe", "Zonas de bajas emisiones", "Bruselas, Amberes y Gante: hay que registrar antes la matrícula extranjera (gratis)", "", "", "maec_be",
      "confirmado", "alta",
      "Bruselas: los 19 municipios salvo el Ring; pase de día de 35 € si el vehículo no cumple (hasta 24 al año). Sin registrar, 150 € de multa (Vansloth). "
      "Gante dentro de la R40 y Amberes en el centro y parte de la orilla izquierda.")
    d(NL, "carreteras", "peajes", "Peajes y normas", "Casi sin peajes: conexión A24 Blankenburg (Róterdam) y túnel de Kil; camiones de más de 3,5 t, peaje por km desde el 01-07-2026", "", "", "adac_nl",
      "confirmado", "media",
      "A24 Blankenburg: 1,57 € coches, motos y autocaravanas de hasta 3,5 t; 9,49 € más de 3,5 t; se paga por internet hasta 72 h después (sin cabinas). "
      "Túnel de Kil: 2 € de menos de 2,30 m de alto, 5 € más alto. Túnel del Escalda Occidental gratis desde 2025 por debajo de 3 m. "
      "Las autocaravanas de más de 3,5 t no pagan el peaje de camiones (vrachtwagenheffing), pero el ADAC aconseja registrar la exención en vrachtwagenheffing.nl.")
    d(LU, "carreteras", "peajes", "Peajes y normas", "Sin peajes ni viñeta", "", "", "vs_lu", "confirmado", "media",
      "Gasóleo más barato que en los países vecinos: buen sitio para llenar. Transporte público gratis en segunda clase en todo el país.")
    d(DK, "carreteras", "peajes", "Peajes y normas", "Sin viñeta: solo se pagan los puentes de Storebælt y Øresund", "", "", "sb_prices", "confirmado", "alta",
      "Storebælt, un sentido en cabina: 235 DKK coche de 3-6 m, 645 DKK autocaravana o furgoneta alta de 6-10 m, 1.020 DKK de más de 10 m, 125 DKK moto. "
      "Øresund (a Suecia), en cabina: 470 DKK coche o autocaravana de hasta 6 m, 240 DKK moto; más barato por internet o con ØresundGO. "
      "Las tormentas de otoño e invierno pueden cerrar los puentes (MAEC).")
    d(DK, "carreteras", "zbe", "Zonas de bajas emisiones", "Copenhague, Frederiksberg, Aarhus, Odense y Aalborg: furgonetas y autocaravanas diésel, Euro 5 o filtro", "", "", "mz_dk",
      "confirmado", "media",
      "Una furgoneta diésel extranjera anterior al 01-09-2016 sin Euro 5 hay que registrarla por internet con la prueba del filtro antes de entrar. Multa de 1.500 DKK. "
      "Los vehículos extranjeros de más de 30 años están exentos.")
    d(IE, "carreteras", "peajes", "Peajes y normas", "Se circula por la IZQUIERDA. Peaje sin barreras en la M50 (Dublín) y cabinas en otras autopistas", "", "", "tii_m50",
      "confirmado", "alta",
      "M50 sin registrarse: 3,80 € coche, 4,90 € vehículo de hasta 2 t, 6,50 € de 2 a 10 t, 7,80 € de más de 10 t. Se paga en eflow.ie, por teléfono o en una tienda Payzone "
      "antes de las 20 h del día siguiente; si no, recargo de 4 € y luego mucho más. Carreteras rurales estrechas (MAEC).")

    # ---------- Seguridad del MAEC ----------
    maec = lambda k, upd, worst, txt: {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC[k][1], "source_type": "A", "updated": upd,
                                       "consulted": HOY, "worst": worst, "summary": txt, "status": "confirmado"}
    g["safety"].update({
        DE: maec("maec_de", "2026-06-23", "bajo", "Zona sin problemas, con las precauciones habituales. Hurtos en grandes ciudades, en zonas turísticas y junto a las estaciones "
                 "de tren principales. Multas de tráfico estrictas, sobre todo por alcohol. Emergencias 112; policía 110."),
        BE: maec("maec_be", "2026-07-14", "medio", "Alerta terrorista 3 de 4 (grave) desde octubre de 2023. Hurtos en transporte público, estaciones y zonas turísticas; "
                 "tiroteos ligados al narcotráfico en Bruselas (Anderlecht, Molenbeek): evitar de noche las estaciones Norte, Central y Midi. Inundaciones en Lieja, Namur y Luxemburgo belga."),
        NL: maec("maec_nl", "2026-11-27", "bajo", "Alerta terrorista 4 de 5 (sustancial), con controles reforzados en estaciones, aeropuertos y fronteras. "
                 "Más robos de objetos y bicicletas en zonas turísticas. Drogas prohibidas fuera de lo tolerado: multas de hasta 33.000 €. Emergencias 112."),
        LU: maec("maec_lu", "2026-04-15", "bajo", "Seguridad como en el resto de la UE, sin zonas que evitar. Precaución en la Ville-Haute y en la estación de tren de la capital. "
                 "Emergencias 112; policía 113."),
        DK: maec("maec_dk", "2026-05-18", "medio", "País tranquilo; carteristas en zonas turísticas de Copenhague. Alerta por posibles atentados tras quemas de libros sagrados: "
                 "evitar aglomeraciones. Riesgo medio de noche en Nørrebro, Tingbjerg y Nordvest (Copenhague), Vollsmose (Odense) y Gellerupparken (Aarhus). Emergencias 112."),
        IE: maec("maec_ie", "2026-06-10", "bajo", "País seguro, sin restricciones. Carteristas en zonas turísticas y robos en barrios de Dublín, Limerick y Cork; peleas nocturnas en "
                 "Temple Bar y O'Connell Street. Estafas con alquileres. Se circula por la izquierda. Emergencias 112 o 999."),
    })

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("BOD", "Burdeos", "FR", 44.84, -0.58, "ciudad"), ("PAR", "París", "FR", 48.86, 2.35, "ciudad"), ("SXB", "Estrasburgo", "FR", 48.58, 7.75, "ciudad"),
        ("CBG", "Cherburgo", "FR", 49.65, -1.62, "puerto"), ("HHD", "Holyhead", "GB", 53.31, -4.63, "puerto"),
        ("BLN", "Berlín", DE, 52.52, 13.40, "ciudad"), ("MUC", "Múnich", DE, 48.14, 11.58, "ciudad"), ("HAM", "Hamburgo", DE, 53.55, 10.00, "ciudad"),
        ("FRA", "Fráncfort", DE, 50.11, 8.68, "ciudad"), ("CGN", "Colonia", DE, 50.94, 6.96, "ciudad"), ("PUT", "Puttgarden", DE, 54.50, 11.23, "puerto"),
        ("BRU", "Bruselas", BE, 50.85, 4.35, "ciudad"), ("BRG", "Brujas", BE, 51.21, 3.22, "ciudad"),
        ("AMS", "Ámsterdam", NL, 52.37, 4.90, "ciudad"), ("RTM", "Róterdam", NL, 51.92, 4.48, "ciudad"),
        ("LUX", "Luxemburgo", LU, 49.61, 6.13, "ciudad"),
        ("CPH", "Copenhague", DK, 55.68, 12.57, "ciudad"), ("AAR", "Aarhus", DK, 56.16, 10.20, "ciudad"), ("RDB", "Rødby", DK, 54.65, 11.35, "puerto"),
        ("DUB", "Dublín", IE, 53.35, -6.26, "puerto"), ("ROS", "Rosslare", IE, 52.25, -6.34, "puerto"), ("ORK", "Cork", IE, 51.90, -8.47, "ciudad"),
        ("KIR", "Killarney", IE, 52.06, -9.51, "ciudad"), ("GWY", "Galway", IE, 53.27, -9.05, "ciudad"),
    ]]

    # ---------- Peajes por tramo (puentes daneses) ----------
    # classes = DKK por clase 1 (coche o moto), 2 (autocaravana o furgoneta alta de 6-10 m) y 3 (más de 10 m), en cabina
    g["tolls"].append({"a": "AAR", "b": "CPH", "classes": [235, 645, 1020], "by_length": [6, 10], "moto": 125, "cur": "DKK", "source": "sb_prices", "cost": 645,
                       "notes": "Puente de Storebælt, un sentido, pagando en cabina (con Brobizz o por internet, algo menos). Se cobra por el largo: hasta 6 m, de 6 a 10 m y de más de 10 m; moto, 125 DKK."})

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    g["borders"] += [
        b("FR", BE, "Rekkem – Lille y otros", "abierta", "ec_ctrl", sch + " Al entrar en Bruselas, Amberes o Gante, zona de bajas emisiones con registro previo."),
        b("FR", LU, "Zoufftgen – Dudelange", "abierta", "ec_ctrl", sch),
        b("FR", DE, "Estrasburgo – Kehl y otros", "abierta", "ec_ctrl", sch + " Pegatina verde para entrar en muchas ciudades alemanas."),
        b(BE, NL, "Hazeldonk – Meer y otros", "abierta", "ec_schengen", sch),
        b(BE, LU, "Steinfort – Arlon y otros", "abierta", "ec_schengen", sch),
        b(BE, DE, "Lichtenbusch – Aquisgrán", "abierta", "ec_ctrl", sch),
        b(NL, DE, "Venlo – Straelen, Bad Bentheim y otros", "abierta", "ec_ctrl", sch),
        b(LU, DE, "Schengen – Perl y otros", "abierta", "ec_ctrl", sch),
        b(DE, DK, "Flensburgo – Padborg (Frøslev)", "abierta", "ec_ctrl", sch + " En ferri, Puttgarden–Rødby o Rostock–Gedser."),
        b(DE, "AT", "Walserberg (Salzburgo) – Kiefersfelden y otros", "abierta", "ec_ctrl", sch),
        b(DE, "CH", "Basilea – Weil am Rhein y otros", "abierta", "ec_ctrl",
          sch + " Suiza no está en la unión aduanera de la UE: control de aduana, viñeta o tasa de pesados."),
        b("GB", IE, "Irlanda del Norte – Irlanda (Newry – Dundalk y otros)", "abierta", "maec_ie",
          "Sin controles: zona común de viaje entre el Reino Unido e Irlanda. Lleva pasaporte: al Reino Unido no vale el DNI. Cambian la moneda (libra y euro) y las señales (millas y km)."),
    ]

    # ---------- Ferris ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_BIO_ROS", "BIO", "ROS", "Brittany Ferries", 29, "1-2 semanales", 240, "fh_bio_ros",
          xeito + "Camper desde 240 €, coche desde 100 €; dos adultos y coche, 378 € (Ferryhopper, orientativo).", car=(100, "fh_bio_ros")),
        f("F_CBG_ROS", "CBG", "ROS", "Brittany Ferries", 17, "3-4 semanales", 225, "fh_cbg_ros",
          xeito + "Caravana o autocaravana desde 225 €, coche desde 120 € (Ferryhopper).", car=(120, "fh_cbg_ros")),
        f("F_HHD_DUB", "HHD", "DUB", "Irish Ferries, Stena Line", 3.25, "hasta 8 diarios", None, "fh_hhd_dub",
          xeito + "Coche desde 130 €, caravana desde 150 € (Ferryhopper); camper sin precio publicado.", car=(130, "fh_hhd_dub")),
        f("F_PUT_RDB", "PUT", "RDB", "Scandlines", 0.75, "cada media hora", None, "af_rdb",
          xeito + "Media de los últimos meses con coche: 61 € en noviembre, 129 € en agosto (AFerry); reservando 30 días antes, hasta la mitad.", car=(61, "af_rdb")),
    ]

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_CENTRO", "name": "Europa central (Bilbao … París … Bruselas … Ámsterdam … Copenhague … Berlín … Múnich … Estrasburgo)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "PAR", "autopista"], ["PAR", "LUX", "autopista"], ["LUX", "BRU", "autopista"], ["BRU", "BRG", "autopista"],
            ["BRG", "AMS", "autopista"], ["AMS", "HAM", "autopista"], ["HAM", "AAR", "autopista"], ["AAR", "CPH", "autopista"], ["CPH", "RDB", "autopista"],
            ["RDB", "PUT", "ferry"], ["PUT", "BLN", "autopista"], ["BLN", "MUC", "autopista"], ["MUC", "SXB", "autopista"], ["SXB", "BOD", "autopista"],
            ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, LU: 1, BE: 3, NL: 3, DE: 8, DK: 4}},
        {"id": "R_IE", "name": "Irlanda (Bilbao–Rosslare … Cork … Killarney … Galway … Dublín)", "legs": [
            ["BIO", "ROS", "ferry"], ["ROS", "ORK", "convencional"], ["ORK", "KIR", "convencional"], ["KIR", "GWY", "convencional"],
            ["GWY", "DUB", "autopista"], ["DUB", "ROS", "autopista"], ["ROS", "BIO", "ferry"]],
            "days": {IE: 14}},
    ]
    g["HOY"] = prev
