# Sudeste asiático para data/db.json: Tailandia, Malasia, Laos, Camboya, Vietnam e Indonesia (lote elegido por Manu el 2026-12-22).
# Lo llama tools/build_db.py con add(globals()). Mismo formato que tools/db_subcontinente.py: cada dato con fuente, URL, fecha de
# consulta, tipo (A-F), fiabilidad y estado. Región «sudeste_asiatico».
# Rutas base solo donde un vehículo extranjero puede circular con un español al volante: Malasia, Tailandia (con el permiso FVP, que
# tramita una agencia), Laos y Camboya (entrando desde Laos: los pasos con Tailandia están cerrados). Vietnam e Indonesia, solo datos:
# Vietnam no reconoce el permiso internacional español y pide agencia y permiso del Ministerio de Seguridad Pública; a Indonesia
# solo se llega en barco.
# Cambio: THB, MYR e IDR del BCE (Banca d'Italia, 18-12-2026); LAK, KHR y VND de cotizaciones de mercado (el BCE no las publica).

MAEC = "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc="
SRC = {
 "maec_th": ("MAEC – Recomendaciones de viaje Tailandia (vigentes a 22-12-2026, act. 03-09-2026)", MAEC + "Tailandia", "A"),
 "maec_my": ("MAEC – Recomendaciones de viaje Malasia (vigentes a 22-12-2026, act. 21-04-2026)", MAEC + "Malasia", "A"),
 "maec_la": ("MAEC – Recomendaciones de viaje Laos (vigentes a 22-12-2026, act. 22-07-2026)", MAEC + "Laos", "A"),
 "maec_kh": ("MAEC – Recomendaciones de viaje Camboya (vigentes a 22-12-2026, act. 22-07-2026)", MAEC + "Camboya", "A"),
 "maec_vn": ("MAEC – Recomendaciones de viaje Vietnam (vigentes a 22-12-2026, act. 09-07-2025)", MAEC + "Vietnam", "A"),
 "maec_id": ("MAEC – Recomendaciones de viaje Indonesia (vigentes a 22-12-2026, act. 27-05-2026)", MAEC + "Indonesia", "A"),
 "bdi_sea": ("Banca d'Italia – Cambios de referencia del euro del 18-12-2026 (THB 36,608; MYR 4,4807; IDR 19.717,36)",
             "https://www.bancaditalia.it/compiti/operazioni-cambi/cambio/cambi_rif_20261218", "A"),
 "fx_lak": ("Currency.me.uk – Euro a kip laosiano (22-12-2026)", "https://www.currency.me.uk/convert/eur/lak", "D"),
 "fx_khr": ("Currency.me.uk – Euro a riel camboyano (15-12-2026)", "https://www.currency.me.uk/convert/eur/khr", "D"),
 "fx_vnd": ("30rates – Euro a dong vietnamita (22-12-2026)", "https://30rates.com/eur-vnd", "D"),
 "tolls_asia": ("Tolls.eu – Precios medios del combustible en Asia (21-12-2026)", "https://www.tolls.eu/fuel/asia", "D"),
 "dlt_fvp": ("Gobierno de Tailandia – Permiso para usar vehículos extranjeros (FVP) del Departamento de Transporte Terrestre (11-08-2023)",
             "https://thailand.go.th/issue-focus-detail/001_01_228", "A"),
 "mn_fvp": ("Mad or Nomad – El permiso tailandés para vehículos extranjeros (23-09-2025, comentarios hasta julio de 2026)",
            "https://www.madornomad.com/thailand-foreign-vehicle-permit-for-overlanders-explained/", "E"),
 "vn_d30": ("Gobierno de Vietnam – Los turistas extranjeros pueden traer su vehículo desde mayo de 2024 (Decreto 30/2024)",
            "https://en.baochinhphu.vn/foreign-tourists-allowed-to-bring-motorized-vehicles-to-viet-nam-from-this-may-111240314162813126.htm", "A"),
 "cs_my": ("Caroline and Stephen – Malasia: frontera y papeles del vehículo (15-12-2013)", "https://caroline-and-stephen.com/?p=4396", "E"),
 "cs_la": ("Caroline and Stephen – Laos: frontera y papeles del vehículo (13-04-2014)", "https://caroline-and-stephen.com/?p=4393", "E"),
 "cs_kh": ("Caroline and Stephen – Camboya: frontera y papeles del vehículo (27-02-2014)", "https://caroline-and-stephen.com/?p=4394", "E"),
 "adac_cpd2": ("ADAC – Carnet de Passages (Tailandia e Indonesia)", "https://www.adac.de/reise-freizeit/fahrzeug-weltreise/carnet-de-passages/english/", "C"),
 "lao_evisa": ("Gobierno de Laos – e-Visa: pasos de entrada", "https://laoevisa.gov.la/info", "A"),
 "lao_voa": ("The Traveler – Visados de Laos en las fronteras terrestres (comprobado el 13-11-2026)",
             "https://www.thetraveler.org/laos-border-visa-guide-for-overland-travelers-in-2026/", "E"),
 "kpmg_kh": ("KPMG Camboya – El e-Visa de turista baja a 30 USD desde el 01-01-2025",
             "https://kpmg.com/kh/en/home/insights/2025/01/technical-update.html", "C"),
 "byt_th": ("Budget Your Trip – Tailandia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/thailand", "E"),
 "byt_my": ("Budget Your Trip – Malasia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/malaysia", "E"),
 "byt_la": ("Budget Your Trip – Laos: gasto medio de los viajeros", "https://www.budgetyourtrip.com/laos", "E"),
 "byt_kh": ("Budget Your Trip – Camboya: gasto medio de los viajeros", "https://www.budgetyourtrip.com/cambodia", "E"),
 "byt_id": ("Budget Your Trip – Indonesia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/indonesia", "E"),
 "byt_han": ("Budget Your Trip – Hanói: gasto medio de los viajeros", "https://www.budgetyourtrip.com/vietnam/hanoi", "E"),
 "iveco_sea": ("IVECO – Red de concesionarios y talleres del sudeste asiático", "https://www.iveco.com/asia/discover-iveco/dealer-networks-and-service-points", "C"),
 "iveco_my": ("IVECO Malasia", "https://www.iveco.com/MALAYSIA", "C"),
 "ssk_th": ("The Nation – SSK, distribuidor de IVECO en Tailandia", "https://nationthailand.com/tech/30243069", "D"),
 "odm_lakh": ("Open Development Mekong – Laos y Camboya abren su primer paso fronterizo internacional",
              "https://opendevelopmentmekong.net/news/laos-cambodia-open-first-official-international-border-crossing/", "D"),
}
HOY = "2026-12-22"
TH, MY, LA, KH, VN, ID = "TH", "MY", "LA", "KH", "VN", "ID"
REG = "sudeste_asiatico"
COUNTRIES = {TH: {"name": "Tailandia", "cur": "THB", "region": REG}, MY: {"name": "Malasia", "cur": "MYR", "region": REG},
             LA: {"name": "Laos", "cur": "LAK", "region": REG}, KH: {"name": "Camboya", "cur": "KHR", "region": REG},
             VN: {"name": "Vietnam", "cur": "VND", "region": REG}, ID: {"name": "Indonesia", "cur": "IDR", "region": REG}}
AVISO_TH_KH = ("El MAEC pide evitar la frontera entre Tailandia y Camboya: hay enfrentamientos armados y los pasos por tierra están "
               "cerrados.")
AVISO_VN = ("Vietnam no reconoce el permiso de conducir internacional español: un español no puede conducir legalmente allí (MAEC). "
            "Por eso la app no trae ruta base por Vietnam.")


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    auto = "Se actualiza solo al abrir la app con conexión."
    d(TH, "economia", "fx_eur", "Tipo de cambio (THB por 1 EUR)", 36.608, "THB/EUR", "THB", "bdi_sea", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. " + auto)
    d(MY, "economia", "fx_eur", "Tipo de cambio (MYR por 1 EUR)", 4.4807, "MYR/EUR", "MYR", "bdi_sea", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. " + auto)
    d(ID, "economia", "fx_eur", "Tipo de cambio (IDR por 1 EUR)", 19717.36, "IDR/EUR", "IDR", "bdi_sea", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. " + auto)
    d(LA, "economia", "fx_eur", "Tipo de cambio (LAK por 1 EUR)", 24240, "LAK/EUR", "LAK", "fx_lak", "estimado", "media",
      "Cotización de mercado del 22-12-2026 (el BCE no publica el kip). " + auto)
    d(KH, "economia", "fx_eur", "Tipo de cambio (KHR por 1 EUR)", 4376, "KHR/EUR", "KHR", "fx_khr", "estimado", "media",
      "Cotización de mercado del 15-12-2026 (el BCE no publica el riel). En Camboya se paga casi todo en dólares. " + auto)
    d(VN, "economia", "fx_eur", "Tipo de cambio (VND por 1 EUR)", 27959, "VND/EUR", "VND", "fx_vnd", "estimado", "media",
      "Cotización de mercado del 22-12-2026 (el BCE no publica el dong). " + auto)
    d(KH, "economia", "divisas", "Dinero en frontera", "Lleva dólares en efectivo: el visado de la frontera se paga en USD", "", "", "maec_kh",
      "confirmado", "alta", "En Camboya se usan a la vez el dólar y el riel.")
    d(LA, "economia", "divisas", "Dinero en frontera", "Lleva dólares en efectivo para el visado a la llegada", "", "", "lao_voa", "estimado", "media",
      "En algunos pasos aceptan baht o kip al cambio que fije el puesto.")

    # ---------- Combustible (Tolls.eu, media del 21-12-2026) ----------
    fuel = {TH: (38.80, 48.00), MY: (4.18, 3.34), LA: (29582, 34411), KH: (4549, 5151), VN: (24053, 20093), ID: (25412, 19597)}
    for c, (dsl, gas) in fuel.items():
        cur = COUNTRIES[c]["cur"]
        d(c, "combustible", "gasoleo", "Gasóleo (precio por litro)", dsl, "/l", cur, "tolls_asia", "estimado", "media",
          "Precio medio del país del 21-12-2026.")
        d(c, "combustible", "gasolina", "Gasolina (precio por litro)", gas, "/l", cur, "tolls_asia", "estimado", "media",
          "Precio medio del país del 21-12-2026.")

    # ---------- Visado (pasaporte español) ----------
    d(TH, "visados", "visado", "Visado", "No, hasta 30 días (pasaporte); por tierra, como mucho 2 entradas al año", "", "", "maec_th", "confirmado",
      "alta", "Desde el 15-09-2026, 30 días (antes 60), prorrogables otros 30 en Inmigración.", nat="ES")
    d(TH, "visados", "coste", "Coste del visado", 0, "", "THB", "maec_th", "confirmado", "alta", "", nat="ES")
    d(TH, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_th", "confirmado", "alta", "Prorrogables otros 30.", nat="ES")
    d(MY, "visados", "visado", "Visado", "No, hasta 90 días (pasaporte); rellena la tarjeta digital MDAC en los 3 días antes de llegar", "", "",
      "maec_my", "confirmado", "alta", "", nat="ES")
    d(MY, "visados", "coste", "Coste del visado", 0, "", "MYR", "maec_my", "confirmado", "alta", "", nat="ES")
    d(MY, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_my", "confirmado", "alta", "", nat="ES")
    d(LA, "visados", "visado", "Visado", "Sí: e-Visa por internet (laoevisa.gov.la) o a la llegada en algunos pasos", "", "", "maec_la",
      "confirmado", "alta", "El e-Visa solo vale en ciertos pasos (los puentes de la Amistad I, II y IV con Tailandia, Boten). Pídelo solo en "
      "la web oficial.", nat="ES")
    d(LA, "visados", "coste", "Coste del visado", 40, "", "USD", "lao_voa", "estimado", "baja",
      "Dato dudoso: a la llegada, entre 30 y 45 USD según el pasaporte y el paso; el e-Visa, parecido.", nat="ES")
    d(LA, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_la", "confirmado", "alta", "", nat="ES")
    d(KH, "visados", "visado", "Visado", "Sí: e-Visa por internet (evisa.gov.kh) o en la frontera", "", "", "maec_kh", "confirmado", "alta",
      "Un mes, prorrogable una vez. El e-Visa solo vale en algunos pasos; en la frontera se paga en dólares.", nat="ES")
    d(KH, "visados", "coste", "Coste del visado", 30, "", "USD", "kpmg_kh", "confirmado", "media", "e-Visa de turista desde el 01-01-2025.", nat="ES")
    d(KH, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_kh", "confirmado", "alta", "Prorrogable una vez.", nat="ES")
    d(VN, "visados", "visado", "Visado", "No, hasta 45 días (pasaporte) hasta el 14-03-2028; para más, e-Visa", "", "", "maec_vn", "confirmado",
      "alta", "", nat="ES")
    d(VN, "visados", "coste", "Coste del visado", 0, "", "VND", "maec_vn", "confirmado", "alta", "", nat="ES")
    d(VN, "visados", "dias_max", "Estancia máxima", 45, "días", "", "maec_vn", "confirmado", "alta", "", nat="ES")
    d(ID, "visados", "visado", "Visado", "Sí: a la llegada o por internet (e-VoA), 30 días prorrogables otros 30", "", "", "maec_id", "confirmado",
      "alta", "Bali cobra además una tasa turística de 150.000 IDR.", nat="ES")
    d(ID, "visados", "coste", "Coste del visado", 500000, "", "IDR", "maec_id", "confirmado", "alta", "", nat="ES")
    d(ID, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_id", "confirmado", "alta", "Prorrogables otros 30.", nat="ES")

    # ---------- Aduanas ----------
    d(TH, "aduanas", "importacion", "Importación temporal del vehículo", "Permiso FVP del Departamento de Transporte Terrestre: solo lo pide una agencia tailandesa",
      "", "", "dlt_fvp", "confirmado", "alta",
      "Sin él no pasas la frontera. Pídelo al menos 30 días hábiles antes (ADAC). Con agencia, unos 500 USD con el seguro (Mad or Nomad, "
      "dato de viajeros); la agencia responde de ti mientras estés en el país.")
    d(TH, "aduanas", "coste", "Coste de importación temporal", 500, "", "USD", "mn_fvp", "estimado", "baja",
      "Dato dudoso: precio de agencia que cuentan los viajeros, con el seguro, por un permiso de 30 días; para más días, un segundo permiso.")
    d(TH, "aduanas", "dias_max", "Días máximos del vehículo", 30, "días", "", "dlt_fvp", "confirmado", "alta",
      "30 días por permiso y como mucho 60 al año.")
    d(MY, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages y permiso de circulación (ICP) del Automobile Association of Malaysia",
      "", "", "cs_my", "estimado", "baja",
      "Dato dudoso: experiencia de viajeros de 2013 (ICP de 150 MYR para 3 meses, en Shah Alam). Confírmalo antes de ir.")
    d(MY, "aduanas", "coste", "Coste de importación temporal", 150, "", "MYR", "cs_my", "estimado", "baja",
      "Dato dudoso: el permiso ICP en 2013, para 3 meses.")
    d(LA, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages, sellado en la aduana de la frontera", "", "", "cs_la",
      "estimado", "baja", "Dato dudoso: experiencia de viajeros de 2014. No está claro que Laos haya firmado el convenio del Carnet; confírmalo en la frontera.")
    d(KH, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages", "", "", "cs_kh", "estimado", "baja",
      "Dato dudoso: experiencia de viajeros de 2014. " + AVISO_TH_KH + " Entra desde Laos.")
    d(VN, "aduanas", "importacion", "Importación temporal del vehículo", "Solo con una agencia de viajes vietnamita y la aprobación del Ministerio de Seguridad Pública",
      "", "", "vn_d30", "confirmado", "media", AVISO_VN + " Con volante a la derecha hace falta además una nota diplomática.")
    d(VN, "aduanas", "dias_max", "Días máximos del vehículo", 45, "días", "", "vn_d30", "confirmado", "media", "Excepcionalmente, 10 días más.")
    d(ID, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages; avisa al club IMI al menos una semana antes", "", "",
      "adac_cpd2", "estimado", "media", "A Indonesia solo se llega en barco: el ferri de pasajeros desde Malasia no lleva vehículos.")

    # ---------- Seguro ----------
    for c in COUNTRIES:
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "race_cv", "estimado", "alta",
          "No está en el sistema de la Carta Verde: hay que contratar un seguro del país.")
        P(c, "seguros", "coste", "Seguro del país", "", COUNTRIES[c]["cur"],
          "La agencia del permiso FVP incluye el seguro obligatorio." if c == TH else "Sin precio con fuente: pregúntalo en la frontera o a tu club.")

    # ---------- Carreteras ----------
    d(TH, "carreteras", "peajes", "Peajes y normas", "Se conduce por la izquierda; hace falta el permiso internacional", "", "", "maec_th",
      "confirmado", "alta", "Policía de autopistas 1193.")
    d(MY, "carreteras", "peajes", "Peajes y normas", "Lleva el permiso internacional y el español juntos", "", "", "maec_my", "confirmado", "alta", "")
    d(LA, "carreteras", "peajes", "Peajes y normas", "Carreteras muy malas: no conduzcas de noche; hace falta el permiso internacional", "", "",
      "maec_la", "confirmado", "alta",
      "Si hay un accidente con heridos, el extranjero puede acabar en la cárcel varias semanas aunque no tenga la culpa (MAEC). Cuidado en la "
      "época de lluvias (mayo a octubre).")
    d(KH, "carreteras", "peajes", "Peajes y normas", "Muchos accidentes: no conduzcas de noche, sobre todo con lluvia", "", "", "maec_kh",
      "confirmado", "alta", "Hace falta el permiso internacional.")
    d(VN, "carreteras", "peajes", "Peajes y normas", "El permiso internacional español no vale: no puedes conducir", "", "", "maec_vn", "confirmado",
      "alta", AVISO_VN)
    d(ID, "carreteras", "peajes", "Peajes y normas", "Se conduce por la izquierda; hace falta el permiso internacional", "", "", "maec_id",
      "confirmado", "alta", "")

    # ---------- Coste de vida ----------
    vida = {TH: ("byt_th", 472, 2022), MY: ("byt_my", 64, 327), LA: ("byt_la", 120610, 248277), KH: ("byt_kh", 48214, 101074),
            ID: ("byt_id", 188083, 670071), VN: ("byt_han", 331977, 1254792)}
    for c, (s, comida, hotel) in vida.items():
        cur = COUNTRIES[c]["cur"]
        d(c, "vida", "comida_pp_dia", "Comida por persona y día", comida, "/persona/día", cur, s, "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
        d(c, "vida", "hotel_noche", "Hotel, habitación doble por noche", hotel, "/noche", cur, s, "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
        d(c, "vida", "camping_noche", "Acampada por noche (como mucho, lo de un hotel)", hotel, "/noche", cur, s, "estimado", "baja",
          "Dato dudoso: no hay precios de acampada con fuente. Se cuenta el precio medio del hotel (Budget Your Trip) para no quedarse "
          "corto: cambia la cifra por lo que te cobren.")

    # ---------- Mantenimiento ----------
    taller = "Confirma el taller antes de ir; también puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento."
    d(TH, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "SSK, distribuidor de IVECO en Tailandia", "", "", "ssk_th",
      "estimado", "baja", "Dato dudoso: noticia sin fecha clara. " + taller)
    d(MY, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "IVECO tiene distribuidor en Malasia", "", "", "iveco_my",
      "estimado", "media", "Busca el taller más cercano en la web de IVECO Malasia. " + taller)
    for c in (LA, KH, VN, ID):
        d(c, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red IVECO conocida", "", "", "iveco_sea", "estimado", "baja",
          "Dato dudoso: IVECO dice tener más de 30 talleres en el sudeste asiático sin decir dónde. Lleva los recambios de desgaste. " + taller)

    # ---------- Lugares ----------
    rows = [
        ("KUL", "Kuala Lumpur", MY, 3.15, 101.69), ("CMH", "Cameron Highlands (Tanah Rata)", MY, 4.47, 101.38),
        ("PEN", "George Town (Penang)", MY, 5.41, 100.33),
        ("HDY", "Hat Yai", TH, 7.01, 100.47), ("KBV", "Krabi", TH, 8.09, 98.91), ("HHQ", "Hua Hin", TH, 12.57, 99.96),
        ("BKK", "Bangkok", TH, 13.75, 100.50), ("AYU", "Ayutthaya", TH, 14.35, 100.57), ("SKT", "Sukhothai", TH, 17.01, 99.82),
        ("CNX", "Chiang Mai", TH, 18.79, 98.98), ("CEI", "Chiang Rai", TH, 19.91, 99.84),
        ("HXI", "Huay Xai (puente de la Amistad IV)", LA, 20.28, 100.41), ("LPQ", "Luang Prabang", LA, 19.89, 102.14),
        ("VGV", "Vang Vieng", LA, 18.92, 102.45), ("VTE", "Vientián", LA, 17.97, 102.61), ("THK", "Thakhek", LA, 17.41, 104.83),
        ("PKZ", "Pakse", LA, 15.12, 105.80), ("DDT", "Si Phan Don (Don Det)", LA, 13.98, 105.92),
        ("STR", "Stung Treng", KH, 13.52, 105.97), ("KRT", "Kratie", KH, 12.49, 106.02), ("PNH", "Nom Pen", KH, 11.56, 104.92),
        ("REP", "Siem Reap (Angkor)", KH, 13.36, 103.86),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": "ciudad", "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b(MY, TH, "Bukit Kayu Hitam – Sadao", "abierta", "cs_my", "El paso principal de la autopista Norte-Sur. Para entrar en Tailandia, el permiso FVP.",
          rel="media"),
        b(TH, LA, "Chiang Khong – Huay Xai (puente de la Amistad IV)", "abierta", "lao_evisa",
          "Vale el e-Visa de Laos. Hay otros puentes con Tailandia: Nong Khai–Vientián (I) y Mukdahan–Savannakhet (II).", rel="alta"),
        b(TH, KH, "Aranyaprathet – Poipet y los demás pasos", "cerrada", "maec_kh", AVISO_TH_KH, rel="alta"),
        b(LA, KH, "Nong Nok Khien – Trapeang Kriel (Veun Kham – Dom Kralor)", "abierta", "maec_kh",
          "El único paso por tierra entre Laos y Camboya (MAEC). Lleva dólares en efectivo para los visados.", rel="media"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_LLUVIAS_SEA", "name": "Época de lluvias en Laos", "months": [5, 6, 7, 8, 9, 10], "countries": [LA],
                         "region": "", "level": "warn",
                         "text": "De mayo a octubre, lluvias: carreteras cortadas o embarradas. Extrema la prudencia al volante.",
                         "source": "maec_la", "source_name": SRC["maec_la"][0], "url": SRC["maec_la"][1], "consulted": HOY, "source_type": "A",
                         "status": "confirmado"})

    # ---------- Rutas base (Vietnam e Indonesia, sin ruta: ver arriba) ----------
    g["routes"].append({"id": "R_MALASIA_TAILANDIA", "name": "Malasia y Tailandia (Kuala Lumpur … Penang … Krabi … Bangkok)", "legs": [
        ["KUL", "CMH", "montana"], ["CMH", "PEN", "convencional"], ["PEN", "HDY", "autopista"], ["HDY", "KBV", "convencional"],
        ["KBV", "HHQ", "convencional"], ["HHQ", "BKK", "autopista"]],
        "days": {MY: 8, TH: 12}})
    g["routes"].append({"id": "R_TAILANDIA_LAOS", "name": "Tailandia y Laos (Bangkok … Chiang Mai … Luang Prabang … Vientián)", "legs": [
        ["BKK", "AYU", "autopista"], ["AYU", "SKT", "convencional"], ["SKT", "CNX", "convencional"], ["CNX", "CEI", "convencional"],
        ["CEI", "HXI", "convencional"], ["HXI", "LPQ", "montana"], ["LPQ", "VGV", "montana"], ["VGV", "VTE", "convencional"]],
        "days": {TH: 12, LA: 10}})
    g["routes"].append({"id": "R_LAOS_CAMBOYA", "name": "Laos y Camboya (Vientián … Pakse … Si Phan Don … Nom Pen … Angkor)", "legs": [
        ["VTE", "THK", "convencional"], ["THK", "PKZ", "convencional"], ["PKZ", "DDT", "convencional"], ["DDT", "STR", "convencional"],
        ["STR", "KRT", "convencional"], ["KRT", "PNH", "convencional"], ["PNH", "REP", "convencional"]],
        "days": {LA: 8, KH: 12}})

    # ---------- Seguridad ----------
    def safety(c, updated, worst, summary):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated,
                          "consulted": HOY, "worst": worst, "summary": summary, "status": "confirmado"}
    # «alto»: el MAEC señala zonas que hay que evitar; sale como aviso en el plan.
    safety(TH, "2026-09-03", "alto",
           AVISO_TH_KH + " En el sur profundo (Yala, Pattani y Narathiwat), no viajar salvo por razones excepcionales: atentados. "
           "Drones: regístralo en la CAAT; prohibidos en Pattani, Yala y Narathiwat. Policía turística 1155.")
    safety(KH, "2026-07-22", "alto",
           AVISO_TH_KH + " Evita también el templo de Preah Vihear y no salgas de los caminos marcados: quedan minas y explosivos de la guerra. "
           "Policía 117, bomberos 118, ambulancia 119.")
    safety(ID, "2026-05-27", "alto",
           "El MAEC desaconseja Papúa y Papúa Occidental y pide alejarse de los volcanes activos (Agung, Sinabung, Karangetang, Soputan). "
           "Policía 110, bomberos 113, ambulancia 118.")
    safety(MY, "2026-04-21", "medio",
           "El MAEC pide precaución en la costa este de Sabah (de Kudat a Tawau): secuestros. El resto, riesgo bajo. Policía y ambulancia 999, bomberos 994.")
    safety(LA, "2026-07-22", "medio",
           "Riesgo medio en Xaisomboun, en las zonas con bombas sin explotar (frontera con Vietnam, Xieng Khouang): no salgas de los caminos, y en la "
           "frontera con Myanmar. Policía 1191, bomberos 1190, ambulancia 1195.")
    safety(VN, "2025-07-09", "bajo",
           "El MAEC pide viajar con precaución, sin zonas de riesgo. " + AVISO_VN + " Drones: hace falta permiso previo. "
           "Policía 113, bomberos 114, ambulancia 115.")
    g["HOY"] = prev
