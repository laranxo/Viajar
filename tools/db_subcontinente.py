# Subcontinente indio para data/db.json: India, Nepal y Pakistán (lote elegido por Manu el 2026-12-22; Pakistán con ruta base por el
# Karakórum y el aviso del MAEC bien visible, también elegido por él). Lo llama tools/build_db.py con add(globals()). Mismo formato que
# tools/db_oriente_medio.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «subcontinente». Por tierra desde Europa solo se llega cruzando Baluchistán (Irán–Pakistán por Taftan, que el MAEC desaconseja
# absolutamente) y la frontera India–Pakistán (Wagah) está cerrada desde el 23-04-2025: India y Nepal se recorren juntos, Pakistán aparte.
# Cambio: INR del BCE (Banca d'Italia, 18-12-2026); NPR atada a la INR (1 INR = 1,6 NPR, Nepal Rastra Bank); PKR del State Bank of Pakistan.

SRC = {
 "maec_in": ("MAEC – Recomendaciones de viaje India (vigentes a 22-12-2026, act. 04-09-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=India", "A"),
 "maec_np": ("MAEC – Recomendaciones de viaje Nepal (vigentes a 22-12-2026, act. 07-09-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=nepal", "A"),
 "maec_pk": ("MAEC – Recomendaciones de viaje Pakistán (vigentes a 22-12-2026, act. 27-11-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Pakistan", "A"),
 "bdi_inr": ("Banca d'Italia – Cambios de referencia del euro del 18-12-2026 (1 EUR = 98,813 INR)",
             "https://www.bancaditalia.it/compiti/operazioni-cambi/cambio/cambi_rif_20261218", "A"),
 "nrb_np": ("Nepal Rastra Bank – Cambios del día (14-12-2026: 1 EUR = 159,14-159,79 NPR)",
            "https://nepsetrading.com/news/dollar-steady-as-euro-and-pound-rates-fall-14-december-2026", "D"),
 "sbp_pk": ("State Bank of Pakistan – Cambios medios ponderados del 18-12-2026 (1 EUR = 296,12-296,55 PKR)",
            "https://www.sbp.org.pk/assets/document/weighted-average-customer-exchange-rates-18-Decemeber-2026.pdf", "A"),
 "hans_in": ("The Hans India – Gasolina y gasóleo en Delhi, Bombay, Chennai e Hyderabad (16-12-2026)",
             "https://www.thehansindia.com/business/market-compass/petrol-and-diesel-prices-today-in-hyderabad-delhi-chennai-and-mumbai-on-16-dec-2026-1152161", "D"),
 "ss_np": ("ShareSansar – Nepal mantiene el combustible a 200 rupias (17-12-2026)",
           "https://www.sharesansar.com/newsdetail/global-crude-oil-hits-a-four-month-low-but-nepals-fuel-prices-stay-at-rs-200-2026-12-17", "D"),
 "gari_pk": ("Gari.pk – Precio del combustible en Pakistán desde el 16-12-2026 (notificación de OGRA)",
             "https://www.gari.pk/news/petrol-price-in-pakistan-today-16-december-2026-5815/", "D"),
 "evisa_in": ("Gobierno de la India – Tasas del e-Tourist Visa", "https://indianvisaonline.gov.in/evisa/images/Etourist_fee_final.pdf", "A"),
 "ntb_np": ("Nepal Tourism Board – Visado de turista", "https://ntb.gov.np/plan-your-trip/before-you-come/tourist-visa", "A"),
 "wego_pk": ("Wego – Visado electrónico de Pakistán en 2026 (30-04-2026)", "https://blog.wego.com/pakistan-evisa/", "E"),
 "adac_cpd": ("ADAC – Carnet de Passages, el pasaporte del vehículo (18-11-2026)",
              "https://www.adac.de/reise-freizeit/reiseplanung/fahrzeug-weltreise/carnet-de-passages-english/", "C"),
 "cpd_in": ("Carnet de Passages – Nuevos requisitos para entrar en India con vehículo extranjero (abril de 2022)", "https://carnetdepassage.org/?p=7781", "E"),
 "br_pk": ("Business Recorder – Los turistas extranjeros pueden importar su vehículo tres meses (26-10-2024)",
           "https://www.brecorder.com/news/40329083/three-months-foreign-tourists-allowed-to-import-vehicles-temporarily", "D"),
 "ss_tiv": ("ShareSansar – Nepal abre el permiso por internet para vehículos extranjeros que entran por tierra (06-05-2026)",
            "https://www.sharesansar.com/newsdetail/nepal-launches-online-permit-system-for-foreign-vehicles-entering-via-land-routes-2026-05-06", "D"),
 "kp_np": ("The Kathmandu Post – Más de 2.000 vehículos indios entran cada día por seis pasos (22-06-2026)",
           "https://kathmandupost.com/national/2026/06/22/more-than-2-000-indian-vehicles-enter-nepal-daily-through-six-border-points", "D"),
 "bt_fastag": ("Business Today – Peajes de la India sin efectivo desde el 10-04-2026 (11-04-2026)",
               "https://www.businesstoday.in/latest/trends/story/fastag-upi-toll-cash-payment-india-2026-new-rules-525077-2026-04-11", "D"),
 "pp_gb": ("ProPakistani – Gilgit-Baltistán cobra la entrada a los vehículos de turistas (02-01-2025)",
           "https://propakistani.pk/2025/01/02/gilgit-baltistan-imposes-entry-fee-on-tourist-vehicles-and-motorcycles/", "D"),
 "gb_camp": ("Gobierno de Gilgit-Baltistán, Departamento de Turismo – Preguntas frecuentes", "https://tourismdept.gbit.gov.pk/pages/faqs?page=2", "A"),
 "tripoto_in": ("Tripoto – Todo sobre acampar en la India (2019)",
                "https://www.tripoto.com/india/trips/travel-tips-everything-you-need-to-know-about-camping-in-india-part-1-india-360-5decd1a646353", "E"),
 "ntb_camp": ("Nepal Tourism Board – Acampada", "https://ntb.gov.np/camping", "A"),
 "pp_drone": ("ProPakistani – Prohibición de los drones en todo el país (28-02-2026)",
              "https://propakistani.pk/2026/02/28/government-imposes-nationwide-ban-on-drones/", "D"),
 "caan_np": ("CAAN (Aviación Civil de Nepal) – Drones: registro temporal para extranjeros", "https://caanepal.gov.np/functions/general-aviation/drones", "A"),
 "tata_iveco": ("TrucksBuses – Tata Motors y la compra de IVECO (26-06-2026)",
                "https://www.trucksbuses.com/news/tata-motors-eyes-iveco-mining-tippers-and-daily-minibuses-for-india", "D"),
 "iveco_pk": ("Dawn – Master Motors montará camiones IVECO en Pakistán (10-01-2019)",
              "https://www.dawn.com/news/1456626/master-motors-to-assemble-iveco-trucks-in-pakistan", "D"),
 "byt_in": ("Budget Your Trip – India: gasto medio de los viajeros", "https://www.budgetyourtrip.com/india", "E"),
 "byt_np": ("Budget Your Trip – Nepal: gasto medio de los viajeros", "https://www.budgetyourtrip.com/nepal", "E"),
 "byt_pk": ("Budget Your Trip – Pakistán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/pakistan", "E"),
}
HOY = "2026-12-22"
IN, NP, PK = "IN", "NP", "PK"
REG = "subcontinente"
COUNTRIES = {IN: {"name": "India", "cur": "INR", "region": REG}, NP: {"name": "Nepal", "cur": "NPR", "region": REG},
             PK: {"name": "Pakistán", "cur": "PKR", "region": REG}}
INR_EUR = 98.813  # BCE, 18-12-2026
AVISO_PK = ("El MAEC avisa: «buena parte del territorio pakistaní no es seguro» y pide extremar la precaución. Desaconseja absolutamente "
            "Baluchistán (también la ruta por tierra desde Irán) y las antiguas áreas tribales, y en la carretera del Karakórum califica de "
            "«especialmente desaconsejable» el tramo por carretera entre Abbottabad y Gilgit.")


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    d(IN, "economia", "fx_eur", "Tipo de cambio (INR por 1 EUR)", INR_EUR, "INR/EUR", "INR", "bdi_inr", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. Se actualiza solo al abrir la app con conexión.")
    d(NP, "economia", "fx_eur", "Tipo de cambio (NPR por 1 EUR)", round(INR_EUR * 1.6, 2), "NPR/EUR", "NPR", "nrb_np", "estimado", "alta",
      "La rupia nepalí va atada a la india (1 INR = 1,6 NPR): el cambio del BCE por 1,6. El Nepal Rastra Bank daba 159,14-159,79 el 14-12-2026.")
    d(PK, "economia", "fx_eur", "Tipo de cambio (PKR por 1 EUR)", 296.33, "PKR/EUR", "PKR", "sbp_pk", "confirmado", "alta",
      "Media de compra y venta del 18-12-2026. Se actualiza solo al abrir la app con conexión.")
    d(IN, "economia", "divisas", "Dinero en frontera", "La rupia no es convertible: cambia lo que te sobre antes de salir", "", "", "maec_in", "confirmado",
      "alta", "Las casas de cambio aceptan euros; cambiar en la calle está castigado por la ley. La aduana pone límites a las divisas (MAEC).")
    d(NP, "economia", "divisas", "Dinero en frontera", "Guarda los recibos del cambio", "", "", "maec_np", "confirmado", "alta",
      "Lleva dólares en efectivo para el visado a la llegada (MAEC).")
    d(PK, "economia", "divisas", "Dinero en frontera", "Lleva efectivo: el cajero da como mucho 20.000 PKR cada vez", "", "", "maec_pk", "confirmado", "alta",
      "Entre 100.000 y 150.000 PKR al día y más de un 3 % de comisión. Se cambian euros, dólares y libras; los billetes viejos, peor (MAEC).")

    # ---------- Combustible ----------
    d(IN, "combustible", "gasoleo", "Gasóleo (precio por litro)", 95.20, "/l", "INR", "hans_in", "estimado", "media",
      "Delhi, 16-12-2026. Cambia por estados: Bombay 97,83, Chennai 99,55, Hyderabad 103,82.")
    d(IN, "combustible", "gasolina", "Gasolina (precio por litro)", 102.12, "/l", "INR", "hans_in", "estimado", "media",
      "Delhi, 16-12-2026. Bombay 111,21, Hyderabad 115,69.")
    d(NP, "combustible", "gasoleo", "Gasóleo (precio por litro)", 200, "/l", "NPR", "ss_np", "estimado", "media",
      "Precio de la Nepal Oil Corporation en Katmandú (17-12-2026); lo revisa cada mes.")
    d(NP, "combustible", "gasolina", "Gasolina (precio por litro)", 200, "/l", "NPR", "ss_np", "estimado", "media", "Precio en Katmandú (17-12-2026).")
    d(PK, "combustible", "gasoleo", "Gasóleo (precio por litro)", 319, "/l", "PKR", "gari_pk", "estimado", "media",
      "Desde el 16-12-2026 (OGRA, la autoridad del petróleo); se revisa cada quince días.")
    d(PK, "combustible", "gasolina", "Gasolina (precio por litro)", 311, "/l", "PKR", "gari_pk", "estimado", "media", "Desde el 16-12-2026.")

    # ---------- Visado (pasaporte español) ----------
    d(IN, "visados", "visado", "Visado", "Sí: e-Tourist Visa por internet (30 días, dos entradas)", "", "", "maec_in", "confirmado", "alta",
      "Para más tiempo, el de un año (40 USD). Pide el e-Visa solo en la web oficial (indianvisaonline.gov.in).", nat="ES")
    d(IN, "visados", "coste", "Coste del visado", 25, "", "USD", "evisa_in", "confirmado", "alta",
      "30 días de julio a marzo; de abril a junio, 10 USD. Más un 3 % de comisión del banco.", nat="ES")
    d(IN, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_in", "confirmado", "alta", "Con el e-Visa de 30 días.", nat="ES")
    d(NP, "visados", "visado", "Visado", "Sí: a la llegada (aeropuerto y pasos terrestres) o en la embajada", "", "", "maec_np", "confirmado", "alta",
      "Dos fotos de carné y dólares en efectivo. Prórrogas de un mes, sin pasar de 150 días al año.", nat="ES")
    d(NP, "visados", "coste", "Coste del visado", 50, "", "USD", "ntb_np", "confirmado", "alta", "30 días, varias entradas; 15 días, 30 USD; 90 días, 125 USD.",
      nat="ES")
    d(NP, "visados", "dias_max", "Estancia máxima", 30, "días", "", "ntb_np", "confirmado", "alta", "Con el visado de 30 días; el de 90 cuesta 125 USD.", nat="ES")
    d(PK, "visados", "visado", "Visado", "Sí: visado electrónico por internet (visa.nadra.gov.pk)", "", "", "maec_pk", "confirmado", "alta",
      "Pakistán solo da visado electrónico. El visado gratuito (VPA) está suspendido desde el 01-01-2026 (Wego).", nat="ES")
    d(PK, "visados", "coste", "Coste del visado", 35, "", "USD", "wego_pk", "estimado", "media", "Turista, una entrada, válido 3 meses (ciudadanos de la UE).",
      nat="ES")

    # ---------- Aduanas ----------
    d(IN, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages; avisa antes a la FIAA (federación de clubes del automóvil)",
      "", "", "cpd_in", "estimado", "media",
      "Manda a la FIAA el itinerario, una carta de tu club, y copias del Carnet, del permiso de conducir, del seguro y de la documentación del vehículo; "
      "sin ese aviso, la aduana retrasa la entrada. La aduana pide a menudo una confirmación del club emisor (ADAC): hasta 1-3 días de espera.")
    d(IN, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "cpd_in", "estimado", "media", "Con Carnet.")
    d(NP, "aduanas", "importacion", "Importación temporal del vehículo", "Permiso de la aduana (bhansar) por días, desde mayo de 2026 también por internet",
      "", "", "ss_tiv", "estimado", "baja",
      "Dato dudoso: las cifras publicadas son para coches indios (600 NPR al día y 2.500 por día de retraso, Kathmandu Post); para vehículos de "
      "otros países, los viajeros suelen usar el Carnet de Passages. Pregunta en la frontera.")
    d(PK, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages o garantía bancaria: 3 meses sin aranceles", "", "",
      "br_pk", "confirmado", "media",
      "Prorrogable otros 3 meses pidiéndolo al Collector de aduanas antes de que venza. Declaras que no venderás el vehículo (FBR, 2024).")
    d(PK, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "br_pk", "confirmado", "media", "Prorrogables otros 90.")

    # ---------- Seguro ----------
    for c in (IN, NP, PK):
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "race_cv", "estimado", "alta",
          "No está en el sistema de la Carta Verde: hay que contratar un seguro del país.")
        P(c, "seguros", "coste", "Seguro del país", "", COUNTRIES[c]["cur"], "Sin precio con fuente: pregúntalo en la frontera o a tu club.")

    # ---------- Carreteras ----------
    d(IN, "carreteras", "peajes", "Peajes y normas", "Peajes sin efectivo desde el 10-04-2026: FASTag o UPI (un 25 % más caro)", "", "", "bt_fastag",
      "confirmado", "media",
      "Sin pago digital te pueden negar el paso. Se conduce por la izquierda; el permiso de conducir español no vale en la India y el MAEC "
      "recomienda no conducir de noche.")
    d(NP, "carreteras", "peajes", "Peajes y normas", "El permiso español vale 3 meses con el internacional", "", "", "maec_np", "confirmado", "alta",
      "Carreteras muy malas: no conduzcas de noche. Se conduce por la izquierda.")
    d(PK, "carreteras", "peajes", "Peajes y normas", "Entrada a Gilgit-Baltistán: 2.000 PKR por vehículo de turista", "", "", "pp_gb", "estimado", "media",
      "Se conduce por la izquierda. En el Karakórum, los desprendimientos cortan la carretera durante horas (MAEC).")

    # ---------- Coste de vida ----------
    d(IN, "vida", "comida_pp_dia", "Comida por persona y día", 468, "/persona/día", "INR", "byt_in", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(IN, "vida", "hotel_noche", "Hotel, habitación doble por noche", 2350, "/noche", "INR", "byt_in", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(IN, "vida", "camping_noche", "Acampada por noche (como mucho, lo de un hotel)", 2350, "/noche", "INR", "tripoto_in", "estimado", "baja",
      "Dato dudoso: no hay normas sobre acampar ni apenas campings; en sitios públicos la policía o los guardas forestales pueden hacerte irte, y "
      "los terrenos privados cobran a veces lo mismo que una habitación. Se cuenta el precio medio del hotel (Budget Your Trip) para no quedarse corto.")
    d(NP, "vida", "comida_pp_dia", "Comida por persona y día", 880, "/persona/día", "NPR", "byt_np", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(NP, "vida", "hotel_noche", "Hotel, habitación doble por noche", 2818, "/noche", "NPR", "byt_np", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(NP, "vida", "camping_noche", "Acampada por noche (como mucho, lo de un hotel)", 2818, "/noche", "NPR", "ntb_camp", "estimado", "baja",
      "Dato dudoso: hay campings en Nagarkot, Pokhara, Chitlang o Shivapuri, pero sin precio publicado. Se cuenta el precio medio del hotel "
      "(Budget Your Trip) para no quedarse corto: cambia la cifra por lo que te cobren.")
    d(PK, "vida", "comida_pp_dia", "Comida por persona y día", 2975, "/persona/día", "PKR", "byt_pk", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(PK, "vida", "hotel_noche", "Hotel, habitación doble por noche", 10619, "/noche", "PKR", "byt_pk", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(PK, "vida", "camping_noche", "Acampada por noche (como mucho, lo de un hotel)", 5309, "/noche", "PKR", "gb_camp", "estimado", "baja",
      "Dato dudoso: en Gilgit-Baltistán solo en zonas de acampada y con permiso del Departamento de Turismo, que no publica el precio. Se cuenta "
      "el precio medio de una noche de hotel para una persona (Budget Your Trip) para no quedarse corto.")

    # ---------- Mantenimiento ----------
    taller = "Confirma el taller antes de ir; también puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento."
    d(IN, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red IVECO: Tata Motors está comprando IVECO", "", "", "tata_iveco",
      "estimado", "baja", "Dato dudoso: la compra esperaba la aprobación de las autoridades en junio de 2026. Lleva los recambios de desgaste. " + taller)
    d(NP, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red IVECO conocida", "", "", "tata_iveco", "estimado", "baja",
      "Dato dudoso: los camiones de Nepal son sobre todo Tata, Ashok Leyland, Eicher y BharatBenz. Lleva los recambios de desgaste. " + taller)
    d(PK, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Master Motors (Karachi), socio de IVECO desde 2019", "", "", "iveco_pk",
      "estimado", "baja", "Dato dudoso: noticia de 2019 sin confirmar hoy. Lejos de Karachi, no cuentes con recambios IVECO. " + taller)

    # ---------- Lugares ----------
    rows = [
        ("DEL", "Nueva Delhi", IN, 28.61, 77.21, "ciudad"), ("AGR", "Agra", IN, 27.18, 78.01, "ciudad"), ("JAI", "Jaipur", IN, 26.92, 75.79, "ciudad"),
        ("UDR", "Udaipur", IN, 24.58, 73.71, "ciudad"), ("VNS", "Varanasi", IN, 25.32, 82.97, "ciudad"),
        ("BWA", "Bhairahawa (frontera de Sunauli)", NP, 27.50, 83.45, "ciudad"), ("LUM", "Lumbini", NP, 27.48, 83.28, "ciudad"),
        ("PKR", "Pokhara", NP, 28.21, 83.99, "ciudad"), ("CTW", "Chitwan (Sauraha)", NP, 27.58, 84.50, "ciudad"),
        ("KTM", "Katmandú", NP, 27.71, 85.32, "ciudad"),
        ("LHE", "Lahore", PK, 31.55, 74.34, "ciudad"), ("ISB", "Islamabad", PK, 33.69, 73.05, "ciudad"), ("ABT", "Abbottabad", PK, 34.15, 73.21, "ciudad"),
        ("BSM", "Besham", PK, 34.93, 72.87, "ciudad"), ("CHL", "Chilas", PK, 35.42, 74.10, "ciudad"), ("GIL", "Gilgit", PK, 35.92, 74.31, "ciudad"),
        ("KRM", "Karimabad (Hunza)", PK, 36.32, 74.67, "ciudad"), ("PSU", "Passu", PK, 36.47, 74.89, "ciudad"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b(IN, NP, "Sunauli – Belahiya (Bhairahawa)", "abierta", "kp_np",
          "El paso más usado hacia Lumbini y Pokhara. Otros: Raxaul–Birgunj, Banbasa–Gaddachauki y Rupaidiha–Jamunaha. Visado de Nepal en la frontera.",
          rel="media"),
        b(IN, PK, "Attari – Wagah", "cerrada", "maec_in", "Cerrada por la India desde el 23-04-2025, tras el atentado de Pahalgam (MAEC).", rel="alta"),
        b("IR", PK, "Mirjaveh – Taftan", "restringida", "maec_pk",
          "Dato dudoso: el MAEC desaconseja absolutamente Baluchistán y cualquier ruta por tierra con Irán; hace falta un permiso especial (NOC) y "
          "sin él pueden negarte la entrada.", rel="baja"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_MONZON_SUR", "name": "Monzón en el subcontinente", "months": [6, 7, 8, 9], "countries": [IN, NP, PK],
                         "region": "", "level": "warn",
                         "text": "De junio a septiembre, lluvias del monzón: riadas y desprendimientos que cortan carreteras, sobre todo en Nepal y en el "
                                 "Karakórum.",
                         "source": "maec_np", "source_name": SRC["maec_np"][0], "url": SRC["maec_np"][1], "consulted": HOY, "source_type": "A",
                         "status": "confirmado"})

    # ---------- Rutas base ----------
    g["routes"].append({"id": "R_RAJASTAN", "name": "India: Rajastán (Delhi … Agra … Jaipur … Udaipur … Delhi)", "legs": [
        ["DEL", "AGR", "autopista"], ["AGR", "JAI", "autopista"], ["JAI", "UDR", "autopista"], ["UDR", "DEL", "autopista"]],
        "days": {IN: 14}})
    g["routes"].append({"id": "R_NEPAL", "name": "India y Nepal (Delhi … Varanasi … Lumbini … Pokhara … Chitwan … Katmandú)", "legs": [
        ["DEL", "VNS", "autopista"], ["VNS", "BWA", "convencional"], ["BWA", "LUM", "convencional"], ["LUM", "PKR", "montana"],
        ["PKR", "CTW", "montana"], ["CTW", "KTM", "montana"]],
        "days": {IN: 5, NP: 16}})
    g["routes"].append({"id": "R_KARAKORUM", "name": "Pakistán: carretera del Karakórum (Lahore … Islamabad … Gilgit … Hunza … Passu)", "legs": [
        ["LHE", "ISB", "autopista"], ["ISB", "ABT", "autopista"], ["ABT", "BSM", "montana"], ["BSM", "CHL", "montana"],
        ["CHL", "GIL", "montana"], ["GIL", "KRM", "montana"], ["KRM", "PSU", "montana"]],
        "days": {PK: 16}})

    # ---------- Seguridad ----------
    def safety(c, updated, worst, summary, avoid=None):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated,
                          "consulted": HOY, "worst": worst, "summary": summary, "status": "confirmado"}
        if avoid:  # tramo que el MAEC desaconseja en concreto: aviso rojo si la ruta pasa por esos lugares (js/safety.js)
            g["safety"][c]["avoid"] = avoid
    # «alto»: el MAEC señala zonas que hay que evitar (como en Turquía o México); sale como aviso en el plan.
    safety(IN, "2026-09-04", "alto",
           "El MAEC pide viajar con precaución y no ir a algunas zonas: el valle de Cachemira y Jammu (salvo la ciudad), Manipur (solo en avión, nunca "
           "por carretera), la franja de la frontera con Pakistán en Punjab, Rajastán y Gujarat, y las zonas rurales del noreste y de la guerrilla "
           "naxalita. Drones: si te descubren uno, te retienen el pasaporte, te lo confiscan y te multan. Policía 100 (112 desde el móvil), bomberos 101, ambulancia 102.")
    safety(NP, "2026-09-07", "alto",
           "El MAEC pide viajar con precaución y no ir a la zona de las inundaciones: Rasuwa, Gorkha, Nuwakot y Dhading, y las orillas del Bhote Koshi "
           "y el Trishuli. Hay protestas que empiezan de golpe (graves en septiembre de 2025): evítalas. Policía 100, bomberos 101.")
    safety(PK, "2026-11-27", "alto", AVISO_PK + " Islamabad es la zona de menos riesgo; Punjab, Sindh y Gilgit-Baltistán, de riesgo medio. "
           "Policía y ambulancia 15.",
           {"places": ["ABT", "BSM", "CHL", "GIL"],
            "text": "en la carretera del Karakórum, el tramo entre Abbottabad y Gilgit es «especialmente desaconsejable», y los desprendimientos "
                    "lo cortan durante horas."})
    g["HOY"] = prev
