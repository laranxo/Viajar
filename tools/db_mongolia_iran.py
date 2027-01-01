# Mongolia e Irán para data/db.json: tercer y último PR de la ruta de la seda (lote 2, elegido por Manu el 2026-12-21). Lo llama
# tools/build_db.py con add(globals()). Mismo formato que tools/db_asia_central.py: cada dato con fuente, URL, fecha de consulta,
# tipo (A-F), fiabilidad y estado.
# Región «ruta_seda». Mongolia no tiene frontera con ningún país de la base (solo con Rusia y China): la ruta base empieza en
# Ulán Bator, como la de Asia central en Almaty. Irán: el MAEC desaconseja completamente viajar (guerra de 2026); se añaden los
# datos y las fronteras (Armenia, Turquía, Turkmenistán y Azerbaiyán) para quien lo necesite, sin ruta base.
from db_comun import fichas_maec, registrar

SRC = {
 "maec_mn": ("MAEC – Recomendaciones de viaje Mongolia (vigentes a 21-12-2026, act. 20-01-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Mongolia", "A"),
 "maec_ir": ("MAEC – Recomendaciones de viaje Irán (vigentes a 09-12-2026, act. 13-04-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Iran", "A"),
 "vn_mn": ("VisasNews – Mongolia prorroga la entrada sin visado a 34 países, España incluida (29-12-2026, cita la resolución 498 del 16-12-2026)",
           "https://visasnews.com/en/mongolia-extends-visa-free-entry-for-34-countries-through-2028/", "D"),
 "fcdo_mn": ("GOV.UK – Mongolia: entry requirements (act. 15-12-2026)", "https://www.gov.uk/foreign-travel-advice/mongolia/entry-requirements", "A"),
 "fcdo_mn_visa": ("GOV.UK – Mongolia: entry requirements (act. 30-12-2026)", "https://www.gov.uk/foreign-travel-advice/mongolia/entry-requirements", "A"),
 "ovc_mn": ("OpenVan.camp – Importación temporal de vehículos en Mongolia (26-07-2026, con la guía de aduanas de Caravanistan de 2019)",
            "https://openvan.camp/en/tools/vehicle-import/mongolia", "E"),
 "alanchand_ir": ("Alanchand – Cambio del rial en el mercado libre de Teherán, cierre del 04-12-2026 (3.275.000 IRR el euro)",
                  "https://alanchand.com/en/rates/2026-12-04", "D"),
 "gpp_mn": ("GlobalPetrolPrices – Mongolia: gasóleo 3.140 MNT (09-02-2026) y gasolina 95 4.054,63 MNT (13-04-2026)",
            "https://www.globalpetrolprices.com/Mongolia/diesel_prices/", "D"),
 "gpp_ir": ("GlobalPetrolPrices – Irán: gasóleo 3.000 IRR (09-02-2026) y gasolina 95 15.000 IRR los primeros 60 litros del mes, luego 30.000 (12-01-2026)",
            "https://www.globalpetrolprices.com/Iran/diesel_prices/", "D"),
 "voi_ir": ("Visit Our Iran – Viajar por Irán con tu propio coche (act. 07-09-2025)", "https://www.visitouriran.com/blog/traveling-through-iran-with-your-own-car/", "E"),
 "fia_ir": ("FIA – El TACI facilita la entrada de viajeros con su vehículo en Irán (06-05-2024)",
            "https://www.fia.com/news/taci-facilitates-entry-foreign-travelers-personal-vehicles-iran", "B"),
 "iati_ir": ("IATI Seguros – Cómo conseguir el visado de Irán para españoles (act. 03-2026)", "https://www.iatiseguros.com/blog/visado-iran/", "E"),
 "byt_mn": ("Budget Your Trip – Mongolia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/mongolia", "E"),
 "lp_mn": ("Lonely Planet – Mongolia con poco dinero", "https://www.lonelyplanet.com/articles/mongolia-on-a-budget", "E"),
 "hz_ir": ("Hostelz – Irán: presupuesto de mochilero (act. 12-2026)", "https://www.hostelz.com/en/backpacker-budget/iran", "E"),
 "iov_ir": ("iOverlander – Junto al parque Melli de Kashán: pernocta gratis", "https://app.ioverlander.com/places/175064-melli-park-kashan", "E"),
}
HOY = "2026-12-21"
MN, IR = "MN", "IR"
COUNTRIES = {MN: {"name": "Mongolia", "cur": "MNT", "region": "ruta_seda"}, IR: {"name": "Irán", "cur": "IRR", "region": "ruta_seda"}}
EUR_MNT = 3749.97  # ficha del MAEC
EUR_IRR = 3275000  # mercado libre de Teherán, 04-12-2026


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev = registrar(g, HOY, SRC)  # HOY de estos datos; se restaura al final
    for k in ("vn_mn", "fcdo_mn_visa"):  # prórroga de la exención de visado, mirada después
        g["sources"][k]["consulted"] = "2027-01-01"
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    d(MN, "economia", "fx_eur", "Tipo de cambio oficial (MNT por 1 EUR)", EUR_MNT, "MNT/EUR", "MNT", "maec_mn", "estimado", "media",
      "Se actualiza automáticamente al abrir la app con conexión. Se paga todo en tugrik; tarjetas y cajeros, casi solo en Ulán Bator (MAEC).")
    ir_note = ("Es el cambio de la calle, el que te darán: el oficial que trae la app al actualizar vale mucho menos. Elige el cambio «Paralelo» "
               "en Ajustes. Los precios se dicen a menudo en tomanes (1 toman = 10 riales).")
    d(IR, "economia", "fx_eur", "Tipo de cambio (IRR por 1 EUR)", EUR_IRR, "IRR/EUR", "IRR", "alanchand_ir", "estimado", "media", ir_note)
    d(IR, "economia", "fx_paralelo", "Cambio en mercado libre (IRR por 1 EUR)", EUR_IRR, "IRR/EUR", "IRR", "alanchand_ir", "estimado", "media", ir_note)
    d(MN, "economia", "divisas", "Dinero en frontera", "Declarar desde 10.000 USD y guardar el certificado para la salida", "", "", "fcdo_mn",
      "confirmado", "alta", "Sin el certificado, el dinero se puede confiscar al salir.")
    d(IR, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD al entrar; al salir, 5.000 USD como máximo", "", "", "maec_ir",
      "confirmado", "alta", "Las tarjetas extranjeras no funcionan ni en tiendas ni en cajeros: lleva todo el efectivo (MAEC).")

    # ---------- Combustible ----------
    d(MN, "combustible", "gasoleo", "Gasóleo (precio por litro)", 3140, "/l", "MNT", "gpp_mn", "estimado", "media",
      "Precio del 09-02-2026. En el campo a veces falta gasóleo y el Euro 5 casi no existe (MAEC): llena siempre que puedas.")
    d(MN, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 4054.63, "/l", "MNT", "gpp_mn", "estimado", "media", "Precio del 13-04-2026.")
    d(IR, "combustible", "gasoleo", "Gasóleo (precio por litro)", 3000, "/l", "IRR", "gpp_ir", "estimado", "baja",
      "Dato dudoso: es el precio subvencionado del 09-02-2026, con tarjeta de combustible iraní. Sin ella, los turistas pagan algo más "
      "(Visit Our Iran); aun así, casi nada en euros.")
    d(IR, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 30000, "/l", "IRR", "gpp_ir", "estimado", "baja",
      "Precio sin cupo del 12-01-2026; con la tarjeta, los primeros 60 litros del mes cuestan 15.000.")

    # ---------- Visado (pasaporte español) ----------
    d(MN, "visados", "visado", "Visado", "No, hasta 30 días (prorrogables otros 30) hasta el 31-12-2027", "", "", "vn_mn", "estimado", "media",
      "Dato dudoso: la exención se ha prorrogado, pero el Gobierno británico da como fin el 31-12-2027 y VisasNews, que cita la resolución 498 de Mongolia, el 31-12-2028. "
      "Sirve la fecha más corta. El MAEC aún no lo recoge. Los 30 días de más se piden al menos 5 días antes de que acabe la estancia. Más de 90 días, "
      "registro y visado de salida.", nat="ES", on="2027-01-01")
    d(MN, "visados", "coste", "Coste del visado", 0, "", "MNT", "maec_mn", "confirmado", "alta", "", nat="ES")
    d(MN, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_mn", "confirmado", "alta", "", nat="ES")
    d(IR, "visados", "visado", "Visado", "Sí: en la embajada (Madrid) o a la llegada en cinco aeropuertos; en frontera terrestre, no", "", "", "maec_ir",
      "confirmado", "alta", "El MAEC recomienda la presolicitud por internet. En la embajada hace falta antes un código de autorización de una agencia "
      "(29-35 €, IATI). Rechazan la entrada con sellos de Israel en el pasaporte.", nat="ES")
    d(IR, "visados", "coste", "Coste del visado", 50, "", "EUR", "iati_ir", "estimado", "media",
      "Visado de turista en la embajada de Madrid; urgente, 75 €. A la llegada en el aeropuerto, 75 € u 85 USD en efectivo.", nat="ES")
    d(IR, "visados", "dias_max", "Estancia máxima", 30, "días", "", "iati_ir", "estimado", "media", "El visado a la llegada da 30 días, prorrogables dentro de Irán.",
      nat="ES")

    # ---------- Aduanas ----------
    d(MN, "aduanas", "importacion", "Importación temporal del vehículo", "Declaración en la aduana de la frontera; sin Carnet de Passages", "", "", "fcdo_mn",
      "confirmado", "media", "Avisa antes a la aduana y a la guardia de fronteras. Si no sales con el mismo vehículo, pagas los impuestos de importación; "
      "abandonarlo se multa.")
    d(MN, "aduanas", "dias_max", "Días máximos del vehículo", 30, "días", "", "ovc_mn", "estimado", "baja",
      "Los del visado; para más, pide la ampliación en la aduana de Ulán Bator (hasta un año bajo control aduanero).")
    d(IR, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages obligatorio; hasta 3 meses con la matrícula de tu país", "", "",
      "maec_ir", "confirmado", "alta", "Lo emiten los clubes de la FIA y la AIT (en España, el RACE). Desde marzo de 2024 no hace falta la placa "
      "iraní de tránsito (FIA).")
    d(IR, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "voi_ir", "estimado", "media", "Según la duración del visado.")

    # ---------- Seguro ----------
    d(MN, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "fcdo_mn", "estimado", "media",
      "Mongolia no está en el sistema de la Carta Verde: lleva un seguro válido en el país; pregunta en la frontera.")
    P(MN, "seguros", "coste", "Seguro obligatorio del país", "", "MNT", "Sin precio con fuente.")
    d(IR, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "media",
      "Irán está en el sistema de la Carta Verde, pero muchas aseguradoras la excluyen: si la tuya no cubre Irán, en la frontera venden un seguro iraní.")
    P(IR, "seguros", "coste", "Seguro iraní en la frontera", "", "IRR", "Sin precio con fuente.")

    # ---------- Carreteras ----------
    d(MN, "carreteras", "peajes", "Peajes y normas", "Pocas carreteras asfaltadas; fuera de ellas, pistas sin señales", "", "", "maec_mn", "estimado", "media",
      "Permiso internacional de conducir obligatorio. El MAEC aconseja ir con guía fuera de la capital. A menos de 100 km de la frontera hace falta permiso.")
    d(IR, "carreteras", "peajes", "Peajes y normas", "Autopistas con peaje barato; una de las siniestralidades más altas del mundo", "", "", "maec_ir",
      "estimado", "media", "Vale el permiso internacional de conducir.")

    # ---------- Coste de vida ----------
    d(MN, "vida", "comida_pp_dia", "Comida por persona y día", 45855, "/persona/día", "MNT", "byt_mn", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(MN, "vida", "hotel_noche", "Hotel, habitación doble por noche", 74190, "/noche", "MNT", "byt_mn", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(MN, "vida", "camping_noche", "Camping por noche", 0, "/noche", "MNT", "lp_mn", "estimado", "media",
      "Se puede acampar casi en cualquier sitio sin dejar rastro; una noche en la yurta de una familia, desde 40 USD.")
    d(IR, "vida", "comida_pp_dia", "Comida por persona y día", 6, "/persona/día", "USD", "hz_ir", "estimado", "baja", "Presupuesto de mochilero.")
    d(IR, "vida", "hotel_noche", "Albergue, cama por noche", 5, "/noche", "USD", "hz_ir", "estimado", "baja",
      "Cama en dormitorio: de 3 USD en Isfahán a 7 en Teherán. Las habitaciones se cobran a menudo por persona.")
    d(IR, "vida", "camping_noche", "Camping por noche", 0, "/noche", "IRR", "iov_ir", "estimado", "baja",
      "Casi no hay campings: los viajeros duermen gratis junto a parques urbanos, donde también acampan las familias iraníes.")

    # ---------- Mantenimiento ----------
    d(MN, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red oficial con fuente: la más cercana, en Kazajistán", "", "", "iveco_kz",
      "estimado", "baja", "Usa «Buscar talleres en OpenStreetMap» en Mantenimiento.")
    d(IR, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red oficial con fuente: la más cercana, en Armenia (Masis)", "", "", "spyur_am",
      "estimado", "baja", "Usa «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    # ---------- Lugares ----------
    rows = [
        ("ULN", "Ulán Bator", MN, 47.92, 106.92, "ciudad"), ("KKN", "Jarjorin (Karakórum)", MN, 47.19, 102.83, "ciudad"),
        ("TSE", "Tsetserleg", MN, 47.48, 101.45, "ciudad"), ("MRN", "Mörön", MN, 49.64, 100.16, "ciudad"),
        ("KHT", "Jatgal (lago Jövsgöl)", MN, 50.44, 100.16, "ciudad"),
        ("THR", "Teherán", IR, 35.69, 51.39, "ciudad"), ("TBZ", "Tabriz", IR, 38.08, 46.29, "ciudad"), ("IFN", "Isfahán", IR, 32.65, 51.67, "ciudad"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b("AM", IR, "Agarak – Norduz (Meghri)", "abierta", "maec_ir", "Abierta según el MAEC; el espacio aéreo iraní está cerrado.", rel="media"),
        b("TR", IR, "Gürbulak – Bazargan (Doğubayazıt)", "abierta", "maec_ir", "Abierta según el MAEC. Carnet de Passages y visado en mano: aquí no se da.",
          rel="media"),
        b("TM", IR, "Sarahs y Bajgiran (Asjabad – Mashhad)", "abierta", "adv_tm",
          "Con visado de tránsito turcomano. El MAEC pide evitar la zona fronteriza con Turkmenistán (riesgo alto).", rel="baja"),
        b("AZ", IR, "Astara y Bilasuvar", "cerrada", "fcdo_az", "Azerbaiyán tiene cerradas todas sus fronteras terrestres; el MAEC dice que el lado iraní "
          "sigue abierto.", rel="baja"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_MN_INV", "name": "Invierno en Mongolia", "months": [11, 12, 1, 2, 3], "countries": [MN], "region": "", "level": "warn",
                         "text": "Invierno muy frío y contaminación alta en Ulán Bator. En el campo falta gasóleo a menudo: llena siempre que puedas.",
                         "source": "maec_mn", "source_name": SRC["maec_mn"][0], "url": SRC["maec_mn"][1], "consulted": HOY, "source_type": "A", "status": "confirmado"})

    # ---------- Ruta base ----------
    g["routes"].append({"id": "R_MONGOLIA", "name": "Mongolia (Ulán Bator … Jarjorin … Tsetserleg … lago Jövsgöl … Ulán Bator)", "legs": [
        ["ULN", "KKN", "convencional"], ["KKN", "TSE", "convencional"], ["TSE", "MRN", "pista"], ["MRN", "KHT", "convencional"], ["KHT", "MRN", "convencional"],
        ["MRN", "ULN", "convencional"]],
        "days": {MN: 21}})

    # ---------- Seguridad ----------
    safety = fichas_maec(g, SRC, HOY)
    safety(MN, "2026-01-20", "medio", "Viajar con precaución, sin zonas que evitar. Fuera de las ciudades ha habido robos y agresiones a extranjeros; carteristas en "
           "Tsagaan Sar y Naadam. A menos de 100 km de la frontera hace falta permiso. Policía 102, urgencias 103, bomberos 101.")
    safety(IR, "2026-04-13", "extremo", "Se desaconseja completamente viajar a Irán por el conflicto regional; quien esté allí, que se quede en casa. Riesgo alto en "
           "Kurdistán, Sistán-Baluchistán, las fronteras con Irak, Afganistán, Pakistán y Turkmenistán, cerca de Nagorno-Karabaj y en la costa del Golfo. "
           "Drones prohibidos (cárcel). Policía 110, ambulancia 115, bomberos 125.")
    g["HOY"] = prev
