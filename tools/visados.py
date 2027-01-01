# Visados para pasaportes de Portugal, Francia, Italia, Alemania, Reino Unido y Estados Unidos (B-19), además del
# español (que está en build_db.py, db_europa.py, db_america.py y db_gb_alpes.py). Lo importa build_db.py.
# - Requisito y estancia: la tabla de Wikipedia «Visa requirements for … citizens» de cada pasaporte (consultada el 18-12-2026).
# - Coste: el del propio trámite, que no depende del pasaporte (ESTA, eTA, ETA, visado electrónico de Mauritania, a la
#   llegada en Egipto…), con la misma fuente que el del pasaporte español.
# - En la UE y Schengen, los ciudadanos de la UE circulan libres (Directiva 2004/38/CE); británicos y estadounidenses,
#   90 días en 180 en todo Schengen (la app suma las estancias: calc.js schengenWarnings).

from paises import EU, SCHENGEN, SCHENGEN_OPEN

ON = "2026-12-18"
UE_NATS = {"ES", "PT", "FR", "IT", "DE"}
NATS = ["PT", "FR", "IT", "DE", "GB", "US"]
# El español está en los demás scripts; aquí, solo lo que le faltaba (su país, Francia y Portugal)
ES_EXTRA = ["ES", "FR", "PT"]
# Países de la UE en Schengen, y de Schengen sin ser de la UE (Suiza, Noruega, Islandia y Liechtenstein: libre circulación)
SCHENGEN_UE = EU & SCHENGEN.keys()
SCHENGEN_LIBRE = SCHENGEN.keys() - EU
# Donde un ciudadano de la UE entra sin trámite: la UE, Schengen, y Mónaco y San Marino (sin controles con Francia e Italia)
LIBRE_UE = EU | SCHENGEN.keys() | SCHENGEN_OPEN
BALCANES = ["BA", "RS", "ME", "XK", "AL", "MK"]
NAME = {"PT": "Portuguese", "FR": "French", "IT": "Italian", "DE": "German", "GB": "British", "US": "United_States"}
SRC = {f"wiki_visa_{n.lower()}": (f"Wikipedia – Visa requirements for {NAME[n].replace('_', ' ')} citizens",
                                  f"https://en.wikipedia.org/wiki/Visa_requirements_for_{NAME[n]}_citizens", "B") for n in NATS}
SRC["ircc_eta"] = ("Gobierno de Canadá – Electronic Travel Authorization (eTA): 7 CAD", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html", "A")
# Costes de la revisión mensual del 01-01-2027
REV = "2027-01-01"
SRC_REV = {
 "wiki_bh": ("Wikipedia – Visa policy of Bahrain (precios del visado)", "https://en.wikipedia.org/wiki/Visa_policy_of_Bahrain", "B"),
 "wiki_iq": ("Wikipedia – Visa policy of Iraq (precio del visado)", "https://en.wikipedia.org/wiki/Visa_policy_of_Iraq", "B"),
 "sg_sy": ("Syrian Guides – Precio del visado de Siria por nacionalidad (2026)", "https://syrianguides.com/syria-visa-fees-2025/", "E"),
 "cb_vn": ("China Briefing – Coste de los visados de Vietnam (07-04-2026)", "https://www.china-briefing.com/china-outbound-news/vietnam-visa-costs-types-guide", "C"),
 "vcv_cn": ("Visit China Visa – Tasas del visado chino en EE. UU. hasta el 31-12-2027 (25-12-2026)", "https://visitchinavisa.com/china-visa-fees-in-us/", "C"),
 "evr_ru": ("evisa-russia.info – Tasas consulares rusas por nacionalidad (28-10-2026)", "https://evisa-russia.info/russia-visa-fee/", "E"),
}
RU_COSTE = "Dato dudoso: Novika da 65 USD desde el 14-10-2026 y evisa-russia.info, 52 USD. Se toma el más caro: compruébalo en evisa.kdmid.ru."
# fuente del coste: (estado, fiabilidad, nota)
COSTE = {"wiki_bh": ("confirmado", "media", "Visado por internet de dos semanas y una entrada, con la tasa de solicitud; a la llegada, 5 BHD."),
         "wiki_iq": ("estimado", "media", "Precio aproximado del visado por internet del Irak federal."),
         "sg_sy": ("estimado", "baja", "Un mes y una entrada. Precio de guías no oficiales: confírmalo en la embajada."),
         "cb_vn": ("confirmado", "media", "Una entrada; varias entradas, 50 USD."),
         "vcv_cn": ("estimado", "media", "Tasa rebajada hasta el 31-12-2027, según una agencia que cita a la embajada."),
         "evr_ru": ("estimado", "baja", "Visado consular de una entrada, sin la comisión del centro de visados."),
         "novika_ru": ("contradictorio", "baja", RU_COSTE)}
# Días que da Wikipedia donde cambian según el pasaporte (el resto, los de REGLAS)
DIAS = {("TN", "DE"): 120, ("LY", "GB"): 90, ("AL", "US"): 365}
# Exenciones temporales ya prorrogadas que Wikipedia aún da por acabadas: (fuente, estado, consulta) según el pasaporte
PRORROGA = {"BY": lambda n: n != "US" and ("mfa_by", "confirmado", "2027-01-01"),
            "MN": lambda n: n not in ("DE", "US") and ("fcdo_mn_visa" if n == "GB" else "vn_mn", "estimado", "2027-01-01")}
ID_UE = "DNI o pasaporte"
# Fuente de los días donde Wikipedia no los da: la misma que el pasaporte español
DIAS_TRAMITE = {"DZ": "so_dz", "LY": "bdv_ly"}
# Costes que en el pasaporte español ya son estimados
DUDOSOS = {"so_dz", "so_ly", "uno_dni", "evisa_az", "adv_tm", "iati_ir", "wego_pk", "lao_voa"}


def reglas(c, n):
    """(texto, coste, moneda, fuente del coste, días, nota) del pasaporte n en el país c."""
    ue = n in UE_NATS
    doc = f" ({ID_UE})" if ue else " (pasaporte)"
    if c == n:
        return ("No: es tu país", 0, "EUR", None, None, "")
    if c in SCHENGEN_UE or c in SCHENGEN_LIBRE:
        if ue:
            return ("No: ciudadano de la UE" + doc, 0, "EUR", None, None, "")
        return ("No; 90 días en 180 contando todo Schengen (pasaporte)", 0, "EUR", None, 90,
                "Los días de todos los países Schengen se suman. Cuando empiece ETIAS hará falta pedirlo por internet antes de viajar.")
    if c in ("IE", "CY"):  # UE, pero fuera de Schengen (Irlanda, en zona común de viaje con el Reino Unido)
        if ue:
            return ("No: ciudadano de la UE" + doc, 0, "EUR", None, None, "")
        if (c, n) == ("IE", "GB"):
            return ("No: zona común de viaje con el Reino Unido", 0, "EUR", None, None, "")
        name = "Irlanda" if c == "IE" else "Chipre"
        return (f"No; 90 días (pasaporte). {name} no está en Schengen: sus días no cuentan en los 90 de Schengen", 0, "EUR", None, 90, "")
    if c in ("MC", "SM"):  # sin controles con Francia o Italia: vale lo de Schengen
        return ("No; se entra por " + ("Francia" if c == "MC" else "Italia") + doc, 0, "EUR", None, 90 if not ue else None, "")
    if c == "MD":
        return ("No necesario; 90 días en 180" + doc, 0, "EUR", None, 90, "")
    if c == "AD":
        return ("No; se entra por España o Francia" + doc, 0, "EUR", None, 90, "")
    if c == "MA":
        return ("No necesario; 90 días (pasaporte)", 0, "EUR", None, 90, "")
    if c == "TN":
        return ("No necesario" + (" (DNI solo en viaje organizado)" if ue else " (pasaporte)"), 0, "EUR", None, 90, "")
    if c == "MR":
        return ("Visado electrónico obligatorio antes de viajar", 55, "EUR", "so_mr", 30, "Precio del visado en la frontera, el mismo para todos los pasaportes (Sahara Overland).")
    if c == "DZ":
        return ("Obligatorio: consulado con circuito reservado, o visado a la llegada con agencia", 335, "EUR", "so_dz", 30,
                "Precio del visado a la llegada con agencia (Sahara Overland); en el consulado depende del pasaporte.")
    if c == "LY":
        return ("E-visa con invitación de agencia; circuito o escolta obligatorios", 63, "USD", "so_ly", 90, "Más el coste de la agencia.")
    if c == "EG":
        return ("Visado a la llegada o e-visa" + (" (vale el DNI con 2 fotos)" if ue else ""), 36, "USD", "maec_eg", 30, "")
    if c in BALCANES:
        reg = "Registro en la policía en 24 h si no duermes en hotel o camping que lo haga por ti."
        nota = "Con DNI solo 30 días: lleva pasaporte. " + reg if c == "ME" and ue else reg if c in ("RS", "ME", "MK") else ""
        if (c, n) == ("AL", "US"):
            nota = "Hasta un año; luego hay que salir 90 días."
        return ("No necesario" + doc, 0, "EUR", None, 90, nota)
    if c == "TR":
        return ("No necesario; 90 días en 180" + doc, 0, "EUR", None, 90, "")
    if c == "US":
        return ("No, con ESTA (permiso de viaje por internet) para turismo hasta 90 días", 40, "USD", "esta_fee", 90, "")
    if c == "CA":
        if n == "US":
            return ("No, y sin eTA", 0, "CAD", None, 180, "")
        return ("No para turismo de menos de 6 meses; en avión hace falta la eTA (autorización electrónica)", 7, "CAD", "ircc_eta", 180, "Solo si llegas en avión.")
    if c == "MX":
        return ("No para turismo; te dan de 1 a 180 días a criterio del agente", 983, "MXN", "uno_dni", 180, "Derecho de no inmigrante, el mismo para todos los pasaportes.")
    if c == "GB":
        return ("No, pero hace falta ETA (permiso de viaje por internet) y pasaporte", 20, "GBP", "ho_eta", 180, "")
    if c == "GE":
        return ("No, hasta un año" + doc, 0, "GEL", None, 365, "Desde el 01-01-2026 hace falta un seguro médico de viaje (30.000 GEL como mínimo).")
    if c == "AM":
        return ("No, hasta 180 días al año (pasaporte)", 0, "AMD", None, 180, "")
    if c == "AZ":
        return ("Sí: visado electrónico (evisa.gov.az) antes de viajar", 26, "USD", "evisa_az", 30,
                "Precio del visado estándar de 30 días. Las fronteras terrestres están cerradas: solo se entra en avión o en ferri.")
    if c == "KZ":
        return ("No, hasta 30 días seguidos y 90 en 180 (pasaporte)", 0, "KZT", None, 30, "")
    if c == "UZ":
        return ("No, hasta 30 días (pasaporte); registro en los 3 primeros días", 0, "UZS", None, 30, "")
    if c == "KG":
        return ("No, hasta 60 días (pasaporte)", 0, "KGS", None, 60, "")
    if c == "TJ":
        return ("No, hasta 30 días (pasaporte); el Pamir (GBAO) pide un permiso aparte", 0, "TJS", None, 30, "")
    if c == "TM":
        return ("Sí: de tránsito (5 días) con carta de invitación, o de turista con agencia", 20, "USD", "adv_tm", 5, "Más 14 USD de migración al llegar.")
    if c == "MN":  # exención temporal para la UE y el Reino Unido; Alemania (30 días) y Estados Unidos (90), sin fecha de fin
        if n == "US":
            return ("No, hasta 90 días (pasaporte); registro a partir de 30", 0, "MNT", None, 90, "")
        if n == "DE":
            return ("No, hasta 30 días (pasaporte)", 0, "MNT", None, 30, "")
        return ("No, hasta 30 días (pasaporte) hasta el 31-12-2027", 0, "MNT", None, 30,
                "Dato dudoso: el Gobierno británico da como fin el 31-12-2027 y VisasNews, que cita la resolución 498 de Mongolia, el 31-12-2028. Sirve la fecha más corta.")
    if c == "IR":
        if n in ("GB", "US"):
            return ("Sí, y solo con un guía autorizado todo el viaje", None, "EUR", None, None, "Rechazan la entrada con sellos de Israel en el pasaporte.")
        return ("Sí: en la embajada o a la llegada en cinco aeropuertos; en frontera terrestre, no", 50, "EUR", "iati_ir", 30,
                "Precio en la embajada de Madrid: en otras embajadas puede cambiar. Rechazan la entrada con sellos de Israel en el pasaporte.")
    if c == "JO":
        return ("Sí: por internet o en la frontera; con el Jordan Pass (3 noches o más) va incluido", 40, "JOD", "maec_jo", 30, "Una entrada.")
    if c == "SA":
        return ("Sí: visado de turista por internet (visitsaudi.com) o al llegar, también en frontera terrestre", 380, "SAR", "maec_sa", 90,
                "Un año de validez con varias entradas y hasta 90 días por viaje.")
    if c == "AE":
        if n in UE_NATS:
            return ("No, hasta 90 días en 180 (pasaporte)", 0, "AED", None, 90, "")
        return ("No: sello gratis a la llegada, 30 días (pasaporte)", 0, "AED", None, 30, "")
    if c == "OM":
        return ("No, hasta 14 días (pasaporte); para más, visado electrónico o a la llegada", 0, "OMR", None, 14, "")
    if c == "IN":
        return ("Sí: e-Tourist Visa por internet (30 días, dos entradas)", 25, "USD", "evisa_in", 30,
                "De abril a junio, 10 USD; más un 3 % de comisión del banco. Pídelo solo en la web oficial (indianvisaonline.gov.in).")
    if c == "NP":
        return ("Sí: a la llegada (aeropuerto y pasos terrestres) o en la embajada", 50, "USD", "ntb_np", 30,
                "30 días, varias entradas; 15 días, 30 USD; 90 días, 125 USD. Lleva dólares en efectivo.")
    if c == "PK":
        if ue:
            return ("Sí: visado electrónico por internet (visa.nadra.gov.pk)", 35, "USD", "wego_pk", None,
                    "Turista, una entrada, válido 3 meses. El visado gratuito (VPA) está suspendido desde 2026.")
        return ("Sí: visado electrónico por internet (visa.nadra.gov.pk)", 60, "USD", "wego_pk", None,
                "El visado gratuito (VPA) está suspendido desde 2026.")
    if c == "TH":
        return ("No, hasta 30 días (pasaporte); por tierra, como mucho 2 entradas al año", 0, "THB", None, 30, "Prorrogables otros 30 en Inmigración.")
    if c == "MY":
        return ("No, hasta 90 días (pasaporte); rellena la tarjeta digital MDAC en los 3 días antes de llegar", 0, "MYR", None, 90, "")
    if c == "LA":
        return ("Sí: e-Visa por internet (laoevisa.gov.la) o a la llegada en algunos pasos", 40, "USD", "lao_voa", 30,
                "A la llegada, entre 30 y 45 USD según el pasaporte y el paso.")
    if c == "KH":
        return ("Sí: e-Visa por internet (evisa.gov.kh) o en la frontera", 30, "USD", "kpmg_kh", 30, "Un mes, prorrogable una vez.")
    if c == "VN":
        if n in ("PT", "US"):  # fuera de la exención de 45 días
            return ("Sí: e-Visa por internet (evisa.gov.vn), hasta 90 días", 25, "USD", "cb_vn", 90, "")
        return ("No, hasta 45 días (pasaporte) hasta el 14-03-2028; para más, e-Visa", 0, "VND", None, 45, "")
    if c == "ID":
        return ("Sí: a la llegada o por internet (e-VoA), 30 días prorrogables otros 30", 500000, "IDR", "maec_id", 30,
                "Bali cobra además una tasa turística de 150.000 IDR.")
    if c == "CN":
        if n == "US":
            return ("Sí: visado en la embajada o el consulado", 140, "USD", "vcv_cn", None, "")
        return ("No, hasta 30 días (pasaporte) hasta el 31-12-2028", 0, "CNY", None, 30, "")
    if c == "KW":
        return ("Sí: a la llegada o por internet", 3, "KWD", "maec_kw", 90, "")
    if c == "QA":
        if n in UE_NATS:
            return ("No: permiso de entrada gratis a la llegada, 90 días (pasaporte)", 0, "QAR", None, 90, "Más de 30 días: seguro médico obligatorio.")
        return ("No: permiso de entrada gratis a la llegada, 30 días (pasaporte)", 0, "QAR", None, 30, "Más de 30 días: seguro médico obligatorio.")
    if c == "BH":
        return ("Sí: por internet (evisa.gov.bh) o en la frontera", 9, "BHD", "wiki_bh", 14, "")
    if c == "LB":
        return ("Sí: sello gratis de un mes a la llegada al aeropuerto de Beirut", 0, "LBP", None, 30, "Desde Siria por tierra, en general 48 horas.")
    if c == "IL":
        return ("No, hasta 90 días (pasaporte); antes, la autorización electrónica ETA-IL", 25, "ILS", "maec_il", 90, "")
    if c == "IQ":
        return ("Sí, por internet o a la llegada; para ir solo al Kurdistán, visado propio del Kurdistán", 160, "USD", "wiki_iq", None,
                "El visado del Kurdistán no vale para el resto de Irak.")
    if c == "SY":
        return ("Sí: visado electrónico (evisa.sy) o a la llegada", {"GB": 150, "US": 200}.get(n, 75), "USD", "sg_sy", None, "")
    if c == "YE":
        return ("Sí, antes de viajar en una embajada de Yemen", None, "USD", None, None, "Rechazan la entrada con sellos de Israel en el pasaporte.")
    if c == "RU":
        if n in ("GB", "US"):  # fuera de la lista del visado electrónico
            return ("Sí: visado en la embajada o el consulado", *((75.20, "EUR", "evr_ru") if n == "GB" else (None, "USD", None)), None, "")
        return ("Sí: visado electrónico por internet, una entrada y 30 días; solo por los pasos de la lista", 65, "USD", "novika_ru", 30,
                "No vale para entrar por Bielorrusia, Noruega ni Kazajistán.")
    if c == "BY":
        if n == "US":
            return ("Sí: visado electrónico por internet, 30 días", None, "USD", None, 30, "Comprueba por qué pasos de frontera vale antes de ir en tu vehículo.")
        return ("No, hasta 30 días (pasaporte) hasta el 31-12-2027", 0, "BYN", None, 30, "Registro en los 5 primeros días laborables. Máximo, 90 días al año.")
    if c == "UA":
        return ("No, hasta 90 días en 180 (pasaporte)", 0, "UAH", None, 90, "")
    if c == "JP":
        return ("No, para turismo de hasta 90 días (pasaporte)", 0, "JPY", None, 90, "")
    if c == "KR":
        return ("No, para turismo de hasta 90 días (pasaporte); mira si tu pasaporte necesita K-ETA, el permiso por internet", 0, "KRW", None, 90,
                "Corea dejó de pedir la K-ETA a algunos países por un tiempo: compruébalo en la web oficial (k-eta.go.kr) antes de viajar.")
    raise KeyError(c)


def fuentes(g):
    """Da de alta SRC_REV: la llama build_db.py antes que los db_<zona>.py, que también citan estos precios."""
    for k, v in SRC_REV.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": REV}


def add(g):
    d = g["d"]
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": ON}
    for n in NATS:
        wiki = f"wiki_visa_{n.lower()}"
        for c in g["countries"]:
            txt, eur, cur, src, days, note = reglas(c, n)
            libre = n in UE_NATS and c in LIBRE_UE
            base = "ue_libre" if libre else wiki
            src_v, status, on = PRORROGA.get(c, lambda n: None)(n) or (base, "confirmado", ON)
            d(c, "visados", "visado", "Visado", txt, "", "", src_v, status, "alta" if libre else "media", note, nat=n, on=on)
            if src in COSTE:
                st, rel, nt = COSTE[src]
                d(c, "visados", "coste", "Coste del visado", eur, "", cur, src, st, rel, nt, nat=n, on=REV)
            elif eur is None:  # sin precio con fuente (visado de Irán para británicos y estadounidenses)
                g["P"](c, "visados", "coste", "Coste del visado", "", cur, "Sin precio con fuente.", nat=n)
            else:
                d(c, "visados", "coste", "Coste del visado", eur, "", cur, src or base, "estimado" if src in DUDOSOS else "confirmado", "alta" if libre else "media", "", nat=n,
                  on=REV if src in ("maec_eg", "wego_pk") else ON)
            if days:
                days = DIAS.get((c, n), days)
                tramite = DIAS_TRAMITE.get(c) if (c, n) not in DIAS else None  # Wikipedia no da los días: los del visado, como el español
                d(c, "visados", "dias_max", "Estancia máxima", days, "días", "", tramite or wiki, "estimado" if tramite else "confirmado", "baja" if tramite else "media", "", nat=n, on=ON)
            if c == "TR" or (days and c in ("MD", "CY", "UA")):  # 90 días en 180
                d(c, "visados", "ventana", "Periodo en el que se suman las estancias", 180, "días", "", wiki, "confirmado", "media", "", nat=n, on=ON)
            elif c == "AM":  # 180 días al año
                d(c, "visados", "ventana", "Periodo en el que se suman las estancias", 365, "días", "", wiki, "confirmado", "media", "", nat=n, on=ON)
    for c in ES_EXTRA:  # mismas reglas que los demás pasaportes de la UE
        txt, eur, cur, *_ = reglas(c, "ES")
        base = "wiki_visa_es" if c == "ES" else "ue_libre"
        d(c, "visados", "visado", "Visado", txt, "", "", base, "confirmado", "alta", "", nat="ES", on=ON)
        d(c, "visados", "coste", "Coste del visado", eur, "", cur, base, "confirmado", "alta", "", nat="ES", on=ON)
