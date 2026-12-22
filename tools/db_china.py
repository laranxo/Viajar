# China para data/db.json (lote elegido por Manu el 2026-12-22: «China, con el aviso del guía»). Lo llama tools/build_db.py con
# add(globals()). Mismo formato que tools/db_sudeste.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «asia», con Japón y Corea del Sur.
# Con vehículo propio, China solo se cruza con una agencia china: guía todo el viaje, matrícula y permiso de conducir chinos temporales
# y la ruta aprobada de antemano (de 3 a 6 meses de trámite). El permiso internacional no vale. Dos rutas de ejemplo, las dos con agencia:
# el paso del Pamir (Kirguistán … Kashgar … Khunjerab … Pakistán) y de Mongolia al Mekong (Ulán Bator … Pekín … Kunming … Laos).

MAEC = "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc="
SRC = {
 "maec_cn": ("MAEC – Recomendaciones de viaje China (vigentes a 21-12-2026, act. 12-06-2026)", MAEC + "China", "A"),
 "bdi_cny": ("Banca d'Italia – Cambios de referencia del euro del 18-12-2026 (1 EUR = 7,1757 CNY)",
             "https://www.bancaditalia.it/compiti/operazioni-cambi/cambio/cambi_rif_20261218", "A"),
 "euronews_cn": ("Euronews – China amplía la entrada sin visado de los europeos hasta finales de 2028 (01-12-2026)",
                 "https://www.euronews.com/travel/2026/12/01/china-extends-visa-free-entry-for-europeans-until-the-end-of-2028", "D"),
 "dr_cn": ("Dangerous Roads – Conducir tu propio vehículo en China: logística y requisitos de frontera",
           "https://www.dangerousroads.org/asia/china/14052-driving-in-china-why-you-can-t-cross-the-border-alone.html", "E"),
 "yx_cn": ("Yunnan Exploration – Cruzar China con tu propio vehículo (28-06-2024)", "https://yunnanexploration.com/?p=62264", "E"),
 "yx_aduana": ("Yunnan Exploration – Declaración de entrada temporal de vehículos extranjeros en las aduanas chinas (29-06-2024)",
               "https://yunnanexploration.com/?p=62409", "E"),
 "cx_cn": ("Cathay Pacific – Guía para conducir en China continental (15-05-2026)",
           "https://www.cathaypacific.com/cx/en_CA/inspiration/travel/guide-driving-china.html", "D"),
 "dawn_khj": ("Dawn – El paso de Khunjerab abre todo el año al comercio y a los viajeros (23-04-2025)", "https://www.dawn.com/news/1906063", "D"),
 "byt_cn": ("Budget Your Trip – China: gasto medio de los viajeros", "https://www.budgetyourtrip.com/china", "E"),
 "cn_tolls": ("Sohu – Cobro por ejes de los camiones en las autopistas chinas: resumen de 22 provincias (2020)", "https://www.sohu.com/a/364985672_343156", "D"),
 "naveco": ("IVECO – NAVECO, la empresa conjunta de IVECO en Nankín (07-07-2017)",
            "https://www.iveco.com/global/Press/PressReleases/2017/IVECO-joint-venture-NAVECO-inaugurates-new-manufacturing-plant-in-Nanjing-China", "C"),
}
HOY = "2026-12-22"
CN = "CN"
AVISO_CN = ("Con vehículo propio, China solo se cruza con una agencia china: un guía va contigo todo el viaje, te dan matrícula y permiso de "
            "conducir chinos temporales y cada tramo de la ruta se aprueba antes (de 3 a 6 meses de trámite). El permiso internacional no vale.")


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"][CN] = {"name": "China", "cur": "CNY", "region": "asia"}

    d(CN, "economia", "fx_eur", "Tipo de cambio (CNY por 1 EUR)", 7.1757, "CNY/EUR", "CNY", "bdi_cny", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. Se actualiza solo al abrir la app con conexión.")
    d(CN, "economia", "divisas", "Dinero en frontera", "Se paga casi todo con WeChat Pay o Alipay: vincula tu tarjeta antes de llegar", "", "",
      "maec_cn", "confirmado", "alta", "Fuera de las ciudades grandes hay pocos cajeros y no siempre aceptan tarjetas extranjeras. Hay billetes "
      "falsos de 100 yuanes.")
    d(CN, "combustible", "gasoleo", "Gasóleo (precio por litro)", 7.70, "/l", "CNY", "tolls_asia", "estimado", "media", "Precio medio del país del 21-12-2026.")
    d(CN, "combustible", "gasolina", "Gasolina (precio por litro)", 8.63, "/l", "CNY", "tolls_asia", "estimado", "media", "Precio medio del país del 21-12-2026.")

    d(CN, "visados", "visado", "Visado", "No, hasta 30 días (pasaporte) hasta el 31-12-2028", "", "", "euronews_cn", "confirmado", "media",
      "El MAEC (junio de 2026) aún da como fin el 31-12-2026; China lo amplió el 01-12-2026. Para más de 30 días, visado.", nat="ES")
    d(CN, "visados", "coste", "Coste del visado", 0, "", "CNY", "maec_cn", "confirmado", "alta", "", nat="ES")
    d(CN, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_cn", "confirmado", "alta", "", nat="ES")

    d(CN, "aduanas", "importacion", "Importación temporal del vehículo", "Solo con una agencia china, con guía todo el viaje y matrícula china temporal",
      "", "", "dr_cn", "confirmado", "media",
      AVISO_CN + " Tíbet y Xinjiang piden permisos aparte. Dato dudoso: el permiso de conducir temporal solo vale para vehículos de menos de "
      "9 plazas y 6 m (Cathay Pacific, para coches de alquiler): con un camión o una autocaravana más larga, pregunta a la agencia.")
    d(CN, "aduanas", "coste", "Coste de importación temporal", 4500, "", "USD", "yx_cn", "estimado", "baja",
      "Dato dudoso: precio de una agencia en 2024 para un turismo de 5 plazas solo; baja si vais varios vehículos. Para cruzar en 5 días de "
      "Kirguistán a Pakistán, otra agencia pedía 18.780 CNY por vehículo solo, con guía, matrícula, permiso y 4 noches de hotel.")
    d(CN, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "yx_aduana", "estimado", "baja",
      "Dato dudoso: la matrícula temporal suele valer 3 meses, según una agencia.")

    d(CN, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "race_cv", "estimado", "alta",
      "No está en el sistema de la Carta Verde: hay que contratar un seguro del país.")
    P(CN, "seguros", "coste", "Seguro del país", "", "CNY", "Sin precio con fuente: lo tramita la agencia con la matrícula; pregúntale si va incluido.")
    d(CN, "carreteras", "peajes", "Peajes y normas", "El permiso internacional no vale: solo el chino; peajes electrónicos (ETC) en casi todas las autopistas",
      "", "", "maec_cn", "confirmado", "alta", "Usa AMap (Gaode) o Baidu Maps; Google Maps funciona mal (Cathay Pacific). Aparcar se paga con QR.")

    d(CN, "vida", "comida_pp_dia", "Comida por persona y día", 269, "/persona/día", "CNY", "byt_cn", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(CN, "vida", "hotel_noche", "Hotel, habitación doble por noche", 493, "/noche", "CNY", "byt_cn", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(CN, "vida", "camping_noche", "Acampada por noche (como mucho, lo de un hotel)", 493, "/noche", "CNY", "byt_cn", "estimado", "baja",
      "Dato dudoso: no hay precios de acampada con fuente, y la agencia decide dónde se duerme. Se cuenta el precio medio del hotel "
      "(Budget Your Trip) para no quedarse corto: cambia la cifra por lo que te cobren.")
    d(CN, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "NAVECO (Nankín), empresa conjunta de IVECO que fabrica la Daily",
      "", "", "naveco", "estimado", "baja",
      "Dato dudoso: la red es para la Daily china; para un Eurocargo, lleva los recambios de desgaste. Confirma el taller antes de ir; "
      "también puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    rows = [
        ("OSH", "Osh", "KG", 40.53, 72.80), ("SRY", "Sary-Tash", "KG", 39.73, 73.25),
        ("KHG", "Kashgar", CN, 39.47, 75.99), ("TXK", "Tashkurgan", CN, 37.77, 75.23), ("SST", "Sost", "PK", 36.69, 74.82),
        ("ZMU", "Zamyn-Üüd", "MN", 43.72, 111.90), ("ERL", "Erenhot", CN, 43.65, 111.98), ("PEK", "Pekín", CN, 39.90, 116.40),
        ("XIY", "Xi’an", CN, 34.34, 108.94), ("CTU", "Chengdú", CN, 30.66, 104.07), ("KMG", "Kunming", CN, 25.04, 102.71),
        ("JHG", "Jinghong (Xishuangbanna)", CN, 22.01, 100.80), ("MHN", "Mohan", CN, 21.18, 101.69), ("BTN", "Boten", "LA", 21.19, 101.67),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": "ciudad", "region": ""} for p in rows]

    agencia = "Solo con la agencia china esperándote en la frontera, con los permisos ya aprobados."
    g["borders"] += [
        b("KG", CN, "Irkeshtam (y Torugart)", "restringida", "dr_cn", agencia, rel="media"),
        b(CN, "PK", "Khunjerab (4.693 m)", "restringida", "dawn_khj",
          agencia + " Abierto todo el año desde 2025, pero con nieve en invierno.", rel="media"),
        b("MN", CN, "Zamyn-Üüd – Erenhot", "restringida", "yx_cn", agencia, rel="media"),
        b(CN, "LA", "Mohan – Boten", "restringida", "yx_cn", agencia, rel="media"),
    ]

    # Peajes de autopista: cada provincia fija su tarifa; se estima con 0,45 yuanes/km la clase 1 (turismo, o camión de 2 ejes de menos
    # de 6 m y 4,5 t) y las proporciones por ejes de Sichuan (1 : 2 : 3 : 3,9 : 4,7 : 5,4). Clase 2 = camión de 2 ejes de 6 m o 4,5 t o más.
    cn_note = ("Estimado: cada provincia fija su tarifa. Unos {km} km a 0,45 yuanes/km los turismos, 0,90 los camiones de 2 ejes de 6 m o "
               "4,5 t o más (como el Xeito), 1,35 los de 3 ejes, 1,76 los de 4, 2,12 los de 5 y 2,43 los de 6 o más; se paga con ETC o en "
               "la cabina. Las motos no pueden ir por autopista.")
    for a, bb, km in [("ERL", "PEK", 700), ("PEK", "XIY", 1100), ("XIY", "CTU", 720), ("CTU", "KMG", 850), ("KMG", "JHG", 520), ("JHG", "MHN", 190)]:
        cls = [round(km * r) for r in (0.45, 0.90, 1.35, 1.76, 2.12, 2.43)]
        g["tolls"].append({"a": a, "b": bb, "classes": cls, "moto": 0, "cur": "CNY", "source": "cn_tolls", "cost": cls[0],
                           "notes": cn_note.format(km=km)})

    g["routes"].append({"id": "R_CHINA_PAMIR", "name": "China por el Pamir (Osh … Kashgar … Khunjerab … Passu)", "legs": [
        ["OSH", "SRY", "montana"], ["SRY", "KHG", "montana"], ["KHG", "TXK", "montana"], ["TXK", "SST", "montana"], ["SST", "PSU", "montana"]],
        "days": {"KG": 2, CN: 5, "PK": 1}})
    g["routes"].append({"id": "R_CHINA_MEKONG", "name": "De Mongolia al Mekong (Ulán Bator … Pekín … Xi’an … Kunming … Luang Prabang)", "legs": [
        ["ULN", "ZMU", "convencional"], ["ZMU", "ERL", "convencional"], ["ERL", "PEK", "autopista"], ["PEK", "XIY", "autopista"],
        ["XIY", "CTU", "autopista"], ["CTU", "KMG", "autopista"], ["KMG", "JHG", "autopista"], ["JHG", "MHN", "autopista"],
        ["MHN", "BTN", "convencional"], ["BTN", "LPQ", "montana"]],
        "days": {"MN": 2, CN: 21, "LA": 2}})

    g["safety"][CN] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_cn"][1], "source_type": "A", "updated": "2026-06-12",
                       "consulted": HOY, "worst": "medio", "status": "confirmado",
                       "summary": "El MAEC no señala zonas de riesgo alto. Riesgo medio en Xinjiang (atentados en el pasado; muchos controles de policía a "
                                  "extranjeros) y en el Tíbet (solo en grupo organizado, con el permiso que tramita una agencia). " + AVISO_CN +
                                  " Policía 110, bomberos 119, ambulancia 120, tráfico 122."}
    g["HOY"] = prev
