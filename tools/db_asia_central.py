# Asia central (Kazajistán, Uzbekistán, Kirguistán, Tayikistán y Turkmenistán) para data/db.json: segundo PR de la ruta de
# la seda (lote 2, elegido por Manu el 2026-12-21). Lo llama tools/build_db.py con add(globals()). Mismo formato que
# tools/db_caucaso.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «ruta_seda»: fuera de la Carta Verde (ninguno es miembro), así que la app suma o pregunta el seguro de frontera.
# Cómo llega el vehículo: por Rusia (el MAEC pide valorar no ir) o, desde el lote siguiente, por Irán y Turkmenistán; el ferri
# del Caspio sale de Bakú y Azerbaiyán tiene las fronteras terrestres cerradas. La ruta base empieza en Almaty, como la de
# Japón empieza en Yokohama. Turkmenistán solo con visado de tránsito (5 días) o con agencia: ninguna ruta base entra.

SRC = {
 "maec_kz": ("MAEC – Recomendaciones de viaje Kazajistán (vigentes a 21-12-2026, act. 18-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Kazajstan", "A"),
 "maec_uz": ("MAEC – Recomendaciones de viaje Uzbekistán (vigentes a 21-12-2026, act. 29-10-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Uzbekistan", "A"),
 "maec_kg": ("MAEC – Recomendaciones de viaje Kirguistán (vigentes a 21-12-2026, act. 22-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Kirguistan", "A"),
 "maec_tj": ("MAEC – Recomendaciones de viaje Tayikistán (vigentes a 21-12-2026, act. 06-06-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Tayikistan", "A"),
 "maec_tm": ("MAEC – Recomendaciones de viaje Turkmenistán (vigentes a 21-12-2026, act. 29-10-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Turkmenistan", "A"),
 "fcdo_tm": ("GOV.UK – Turkmenistan: entry requirements (act. 15-12-2026)", "https://www.gov.uk/foreign-travel-advice/turkmenistan/entry-requirements", "A"),
 "nbk_fx": ("Banco Nacional de Kazajistán – Cambio oficial del 21-12-2026 (496,17 KZT el euro; UZS, KGS y TJS en tenges)",
            "https://nationalbank.kz/en/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut", "A"),
 "mt_kz_fuel": ("The Moscow Times – Precios medios de los carburantes en Kazajistán en noviembre de 2026 (Oficina Nacional de Estadística, 09-12-2026)",
                "https://ru.themoscowtimes.com/2026/12/09/roznichnye-ceny-na-motornoe-toplivo-v-kazahstane-vyrosli-na-2-v-noya-okt-byuro-a813947", "C"),
 "gpp_uz": ("GlobalPetrolPrices – Uzbekistán: gasóleo 12.369,6 UZS (09-03-2026) y gasolina 95 13.359 UZS (13-04-2026)", "https://www.globalpetrolprices.com/Uzbekistan/diesel_prices/", "D"),
 "gpp_kg": ("GlobalPetrolPrices – Kirguistán: gasóleo 78,77 KGS (09-03-2026) y gasolina 95 81,46 KGS (08-12-2025)", "https://www.globalpetrolprices.com/Kyrgyzstan/diesel_prices/", "D"),
 "ap_tj_fuel": ("Asia-Plus – La gasolina y el gasóleo suben un 8,9 % en Dusambé (24-04-2026)",
                "https://asiaplus.news/en/2026/04/24/gasoline-and-diesel-fuel-in-dushanbe-rose-in-price-by-8-9-due-to-the-war-in-the-middle-east/", "C"),
 "gpp_tm": ("GlobalPetrolPrices – Turkmenistán: gasóleo 1 TMT (11-05-2026) y gasolina 95 1,5 TMT (04-05-2026)", "https://www.globalpetrolprices.com/Turkmenistan/diesel_prices/", "D"),
 "adv_tm": ("Advantour – Tránsito por Turkmenistán con tu coche: visado, fronteras y tasas (act. 21-07-2025)", "https://www.advantour.com/turkmenistan/transit-by-car.htm", "E"),
 "kz_toll": ("Tengrinews – Cuánto cuestan los abonos de las carreteras de peaje de Kazajistán (04-02-2025)",
             "https://en.tengrinews.kz/kazakhstan_news/how-much-do-toll-road-passes-cost-in-kazakhstan-266599", "C"),
 "kz_osgpo": ("Halyk Insurance – Seguro obligatorio para vehículos en entrada temporal en Kazajistán", "https://skhalyk.kz/en/categories/auto/temporary-entry", "B"),
 "tca_kg_ins": ("The Times of Central Asia – El seguro de automóvil en Asia central: multa de 13.000 KGS a extranjeros sin seguro en Kirguistán desde el 01-07-2025 (19-06-2025)",
                "https://timesca.com/from-reform-to-roadblocks-the-uneven-evolution-of-motor-insurance-in-central-asia/", "C"),
 "hubb_ca": ("Horizons Unlimited – Obligaciones en cada país de Asia central con tu vehículo (foro, 05-2018)",
             "https://www.horizonsunlimited.com/hubb/northern-and-central-asia/obligations-in-each-country-road-95011", "E"),
 "byt_kz": ("Budget Your Trip – Kazajistán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/kazakhstan", "E"),
 "byt_uz": ("Budget Your Trip – Uzbekistán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/uzbekistan", "E"),
 "byt_tj": ("Budget Your Trip – Tayikistán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/tajikistan", "E"),
 "hz_kg": ("Hostelz – Kirguistán: presupuesto de mochilero (act. 12-2026)", "https://www.hostelz.com/en/backpacker-budget/kyrgyzstan", "E"),
 "jon_kg": ("Journal of Nomads – Cuánto cuesta viajar por Kirguistán en 2026 (act. 18-12-2026)", "https://www.journalofnomads.com/cost-travel-kyrgyzstan/", "E"),
 "ww_tm": ("Where and When – Presupuesto de viaje a Turkmenistán (media de un año, act. 21-12-2026)", "https://www.whereandwhen.net/budget/turkmenistan/", "E"),
 "cc_kz": ("Campercontact – Camp Sayram (región de Turkestán, Kazajistán): gratis", "https://www.campercontact.com/en/kazakhstan/turkistan-region/sayram/86839/camp-sayram", "E"),
 "iveco_kz": ("IVECO Kazakhstan – Posventa y buscador de concesionarios", "https://www.iveco.com/kazakhstan/services/pages/post-vendita-contratti-garanzie-estese.aspx", "B"),
 "iveco_uz": ("Automotive World – IVECO BUS firma acuerdos de montaje y distribución en Uzbekistán",
              "https://www.automotiveworld.com/news/iveco-bus-signs-ckd-and-distribution-deals-in-uzbekistan/", "C"),
}
HOY = "2026-12-21"
KZ, UZ, KG, TJ, TM = "KZ", "UZ", "KG", "TJ", "TM"
COUNTRIES = {KZ: {"name": "Kazajistán", "cur": "KZT", "region": "ruta_seda"}, UZ: {"name": "Uzbekistán", "cur": "UZS", "region": "ruta_seda"},
             KG: {"name": "Kirguistán", "cur": "KGS", "region": "ruta_seda"}, TJ: {"name": "Tayikistán", "cur": "TJS", "region": "ruta_seda"},
             TM: {"name": "Turkmenistán", "cur": "TMT", "region": "ruta_seda"}}
# Banco Nacional de Kazajistán (21-12-2026): tenges por 1 EUR, por 100 UZS, por 1 KGS y por 1 TJS; el resto, cruzado con el euro
EUR_KZT, KZT_100UZS, KZT_KGS, KZT_TJS, USD_KZT = 496.17, 3.81, 5.29, 50.22, 463.02


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    cross = "Cruzado con el euro a partir del cambio oficial en tenges del Banco Nacional de Kazajistán. "
    for c, cur, v, status, note in [
            (KZ, "KZT", EUR_KZT, "confirmado", "Cajeros en las ciudades; en la estepa, efectivo."),
            (UZ, "UZS", round(EUR_KZT / KZT_100UZS * 100), "estimado", cross + "Cambia solo en bancos, hoteles o casas de cambio oficiales (MAEC)."),
            (KG, "KGS", round(EUR_KZT / KZT_KGS, 2), "estimado", cross + "El som no se cambia fuera del país; euros y dólares se cambian en bancos y hoteles (MAEC)."),
            (TJ, "TJS", round(EUR_KZT / KZT_TJS, 2), "estimado", cross + "Solo en Dusambé y Juyand se paga con tarjeta o se saca dinero (MAEC)."),
            (TM, "TMT", round(3.5 * EUR_KZT / USD_KZT, 3), "estimado",
             "Cambio oficial fijo de 3,5 manat por dólar, pasado a euros con el cambio del Banco Nacional de Kazajistán. Lleva dólares en efectivo: "
             "se paga en manat y algunas tasas, en dólares (MAEC).")]:
        d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cur} por 1 EUR)", v, f"{cur}/EUR", cur, "nbk_fx", status, "alta",
          "Se actualiza automáticamente al abrir la app con conexión. " + note)
    d(KZ, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD al entrar o salir desde fuera de la Unión Aduanera", "", "", "maec_kz",
      "confirmado", "alta", "La aduana controla con rigor la salida de divisas y de tenges en efectivo (MAEC).")
    d(UZ, "economia", "divisas", "Dinero en frontera", "Declarar el efectivo y los objetos de valor desde 2.000 USD; lo no declarado se puede confiscar", "", "", "maec_uz",
      "confirmado", "alta", "Prohibido entrar drones (MAEC).")
    d(KG, "economia", "divisas", "Dinero en frontera", "Declarar al llegar más de 3.000 USD", "", "", "maec_kg", "confirmado", "alta", "")
    d(TJ, "economia", "divisas", "Dinero en frontera", "Declarar al entrar más de 3.000 USD; prohibido sacar somoni", "", "", "maec_tj", "confirmado", "alta", "")
    d(TM, "economia", "divisas", "Dinero en frontera", "Declarar toda la divisa al entrar y enseñar la declaración al salir; prohibido entrar o sacar manat", "", "",
      "maec_tm", "confirmado", "alta", "Lo que pase de lo declarado sin justificar se confisca (MAEC).")

    # ---------- Combustible ----------
    d(KZ, "combustible", "gasoleo", "Gasóleo (precio por litro)", 357, "/l", "KZT", "mt_kz_fuel", "confirmado", "media",
      "Media nacional del gasóleo de verano en noviembre de 2026; el de invierno, 600 KZT. Desde 2024 se habla de cobrar más a los vehículos extranjeros: "
      "fíjate en el surtidor.")
    d(KZ, "combustible", "gasolina", "Gasolina AI-92 (precio por litro)", 255, "/l", "KZT", "mt_kz_fuel", "confirmado", "media", "Media nacional; la AI-95, 316 KZT.")
    d(UZ, "combustible", "gasoleo", "Gasóleo (precio por litro)", 12370, "/l", "UZS", "gpp_uz", "estimado", "baja",
      "Precio del 09-03-2026. Hay pocas gasolineras de gasóleo (muchos coches van con gas): llena antes de ir al interior (MAEC).")
    d(UZ, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 13359, "/l", "UZS", "gpp_uz", "estimado", "media", "Precio del 13-04-2026.")
    d(KG, "combustible", "gasoleo", "Gasóleo (precio por litro)", 78.77, "/l", "KGS", "gpp_kg", "estimado", "media",
      "Precio del 09-03-2026. En el campo hay pocas gasolineras y a menudo sin combustible (MAEC).")
    d(KG, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 81.46, "/l", "KGS", "gpp_kg", "estimado", "baja", "Precio del 08-12-2025: puede haber subido.")
    d(TJ, "combustible", "gasoleo", "Gasóleo (precio por litro)", 11.3, "/l", "TJS", "ap_tj_fuel", "estimado", "media",
      "Precio de Dusambé en abril de 2026, tras subir un 8,9 % con la guerra de Oriente Medio. Hay escasez: Tayikistán importa casi todo.")
    d(TJ, "combustible", "gasolina", "Gasolina AI-92 (precio por litro)", 10.3, "/l", "TJS", "ap_tj_fuel", "estimado", "media", "Precio de Dusambé en abril de 2026.")
    d(TM, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1, "/l", "TMT", "gpp_tm", "estimado", "media",
      "Precio del 11-05-2026. Con vehículo extranjero se paga además en la frontera una tasa de combustible de unos 0,20 USD por km de la ruta (Advantour).")
    d(TM, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 1.5, "/l", "TMT", "gpp_tm", "estimado", "media", "Precio del 04-05-2026.")

    # ---------- Visado (pasaporte español) ----------
    d(KZ, "visados", "visado", "Visado", "No, hasta 30 días seguidos y 90 en 180", "", "", "maec_kz", "confirmado", "alta",
      "Desde 2026 llega la autorización electrónica QazETA (gratis, válida 180 días), por fases hasta el 01-07-2027. Para más de 30 días, visado y registro "
      "en la policía de migración.", nat="ES")
    d(KZ, "visados", "coste", "Coste del visado", 0, "", "KZT", "maec_kz", "confirmado", "alta", "", nat="ES")
    d(KZ, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_kz", "confirmado", "alta", "", nat="ES")
    d(UZ, "visados", "visado", "Visado", "No, hasta 30 días; registro en los 3 primeros días", "", "", "maec_uz", "confirmado", "alta",
      "Los hoteles te registran; si duermes en tu vehículo, regístrate en reg.emehmon.uz en cada ciudad. Pasaporte con 3 meses de validez tras la estancia.", nat="ES")
    d(UZ, "visados", "coste", "Coste del visado", 0, "", "UZS", "maec_uz", "confirmado", "alta", "", nat="ES")
    d(UZ, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_uz", "confirmado", "alta", "", nat="ES")
    d(KG, "visados", "visado", "Visado", "No, hasta 30 días (el MAEC también habla de 60)", "", "", "maec_kg", "contradictorio", "baja",
      "Dato dudoso: la ficha del MAEC dice «menos de 30 días, con un periodo de 60». Para más, visado en evisa.e-gov.kg. Pasaporte con 6 meses de validez.", nat="ES")
    d(KG, "visados", "coste", "Coste del visado", 0, "", "KGS", "maec_kg", "confirmado", "alta", "", nat="ES")
    d(KG, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_kg", "contradictorio", "baja", "", nat="ES")
    d(TJ, "visados", "visado", "Visado", "No, hasta 30 días; el Pamir (GBAO) pide un permiso aparte", "", "", "maec_tj", "confirmado", "alta",
      "El permiso de Gorno-Badajshán se pide marcando una casilla en evisa.tj. Registro en 10 días laborables en Dusambé (algunos hoteles lo hacen).", nat="ES")
    d(TJ, "visados", "coste", "Coste del visado", 0, "", "TJS", "maec_tj", "confirmado", "alta", "", nat="ES")
    d(TJ, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_tj", "confirmado", "alta", "", nat="ES")
    d(TM, "visados", "visado", "Visado", "Sí: de tránsito (5 días, por los pasos de la carta de invitación) o de turista con agencia", "", "", "maec_tm",
      "confirmado", "alta", "Tarda de 4 a 6 semanas (embajada en Berlín). Registro en 3 días. Al llegar se pagan 14 USD de migración y 2 USD por día de tasa "
      "turística (GOV.UK).", nat="ES")
    d(TM, "visados", "coste", "Coste del visado de tránsito", 20, "", "USD", "adv_tm", "estimado", "baja",
      "«Desde» 20 USD según la duración y la nacionalidad; urgente, hasta 210. Más 14 USD de migración al llegar (GOV.UK).", nat="ES")
    d(TM, "visados", "dias_max", "Estancia máxima (tránsito)", 5, "días", "", "adv_tm", "estimado", "media", "", nat="ES")

    # ---------- Aduanas ----------
    d(KZ, "aduanas", "importacion", "Importación temporal del vehículo", "Declaración en la frontera (Unión Económica Euroasiática) y seguro kazajo", "", "",
      "kz_osgpo", "estimado", "media", "Sal con el mismo vehículo con el que entraste (MAEC). Dentro de 25 km de la frontera, fuera de las carreteras, "
      "hace falta permiso.")
    d(UZ, "aduanas", "importacion", "Importación temporal del vehículo", "Permiso de importación temporal, seguro y permiso internacional de conducir", "", "",
      "maec_uz", "confirmado", "alta", "Las zonas fronterizas están cerradas a extranjeros salvo los pasos de tránsito (MAEC).")
    d(KG, "aduanas", "importacion", "Importación temporal del vehículo", "Formulario T6 en la frontera, hasta 1 año", "", "", "hubb_ca", "estimado", "baja",
      "Según un residente en un foro de 2018; sin impuesto ecológico. Confírmalo en la frontera.")
    d(KG, "aduanas", "dias_max", "Días máximos del vehículo", 365, "días", "", "hubb_ca", "estimado", "baja", "")
    d(TJ, "aduanas", "importacion", "Importación temporal del vehículo", "Tasa de entrada del vehículo; sal con el mismo", "", "", "maec_tj", "estimado", "media",
      "Las fronteras cierran sin aviso: crúzalas solo por los pasos oficiales.")
    d(TJ, "aduanas", "coste", "Tasa de entrada del vehículo", 30, "", "USD", "hubb_ca", "estimado", "baja",
      "Viajeros en 2018: de 10 a 50 USD según el tipo y el tamaño del vehículo.")
    d(TM, "aduanas", "importacion", "Importación temporal del vehículo", "Solo por la ruta y los pasos del visado; tasas en dólares en la frontera", "", "",
      "adv_tm", "estimado", "media", "GOV.UK habla de hasta 150 USD por entrar un coche. Además, unos 0,20 USD por km de tasa de combustible "
      "(de Farap a Turkmenbashi, unos 240 USD).")
    d(TM, "aduanas", "coste", "Tasas de entrada del vehículo (turismo)", 122, "", "USD", "adv_tm", "estimado", "baja",
      "Permiso 67 USD (76 con remolque o pick-up; moto 30), puente del Amu Daria 10, sanidad y cuarentena 10, gestión unos 15 y GPS 20, en efectivo. "
      "Sin contar la tasa de combustible por km ni el seguro.")
    d(TM, "aduanas", "dias_max", "Días máximos del vehículo", 5, "días", "", "adv_tm", "estimado", "media", "")

    # ---------- Seguro ----------
    for c, src, note in [
            (KZ, "kz_osgpo", "Seguro kazajo obligatorio para todo el tiempo de la entrada temporal (mínimo 5 días): en las fronteras grandes o en internet. "
                             "Sin él, multa de 10 MCI."),
            (UZ, "maec_uz", "Seguro de responsabilidad civil obligatorio (MAEC); se vende en la frontera."),
            (KG, "tca_kg_ins", "Desde el 01-07-2025, circular sin seguro cuesta a un extranjero 13.000 KGS de multa: pregúntalo en la frontera."),
            (TJ, "maec_tj", "El MAEC no habla del seguro del vehículo: pregunta en la frontera."),
            (TM, "adv_tm", "Seguro turcomano obligatorio, en la frontera con las demás tasas.")]:
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", src, "confirmado" if c != TJ else "estimado", "alta" if c != TJ else "baja", note)
    for c, cur, note in [(KZ, "KZT", "Sin precio publicado: depende de los días (hasta 15, un mes, dos meses…); se calcula en la web de la aseguradora."),
                         (UZ, "UZS", "Sin precio con fuente."), (KG, "KGS", "Sin precio con fuente."), (TJ, "TJS", "Sin precio con fuente.")]:
        P(c, "seguros", "coste", "Seguro obligatorio del país", "", cur, note)
    d(TM, "seguros", "coste", "Seguro obligatorio turcomano (turismo, tránsito)", 35, "", "USD", "adv_tm", "estimado", "baja",
      "Pick-up o con remolque, 45 USD; moto, 15.")

    # ---------- Carreteras ----------
    d(KZ, "carreteras", "peajes", "Peajes y normas", "Algunas autovías de peaje (QazAvtoZhol): baratas, se pagan en kaztoll.kz, en el 1403 o en los puntos de cobro", "",
      "", "kz_toll", "estimado", "media", "En invierno, mejor no salir de las carreteras principales ni ir solo por la estepa (MAEC).")
    d(UZ, "carreteras", "peajes", "Peajes y normas", "Carreteras en mal estado; permiso internacional de conducir obligatorio", "", "", "maec_uz", "estimado", "media",
      "Evita conducir de noche (MAEC).")
    d(KG, "carreteras", "peajes", "Peajes y normas", "Sin viñeta; tráfico poco seguro y pocas gasolineras en el campo", "", "", "maec_kg", "estimado", "media",
      "La carretera del Pamir, solo de junio a septiembre, en 4x4 y mejor no en un solo vehículo (MAEC).")
    d(TJ, "carreteras", "peajes", "Peajes y normas", "Carretera del Pamir con obras y cortes diarios de 7 a 15 h", "", "", "maec_tj", "estimado", "media",
      "Vale el carné de conducir de la Convención de Viena de 1968 (MAEC).")
    d(TM, "carreteras", "peajes", "Peajes y normas", "Tasa de combustible por km según la ruta del visado; no conduzcas de noche entre ciudades", "", "", "maec_tm",
      "estimado", "media", "Permiso internacional de conducir (MAEC).")

    # ---------- Coste de vida ----------
    d(KZ, "vida", "comida_pp_dia", "Comida por persona y día", 2893, "/persona/día", "KZT", "byt_kz", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(KZ, "vida", "hotel_noche", "Hotel, habitación doble por noche", 7108, "/noche", "KZT", "byt_kz", "estimado", "baja",
      "Gasto medio de los viajeros, sin fecha; Almaty y Astaná, bastante más.")
    d(KZ, "vida", "camping_noche", "Camping por noche", 0, "/noche", "KZT", "cc_kz", "estimado", "baja",
      "Casi no hay campings de pago: Camp Sayram es gratis y se acampa en la estepa. No te alejes de las carreteras transitadas (MAEC).")
    d(UZ, "vida", "comida_pp_dia", "Comida por persona y día", 29025, "/persona/día", "UZS", "byt_uz", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(UZ, "vida", "hotel_noche", "Hotel, habitación doble por noche", 91850, "/noche", "UZS", "byt_uz", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(UZ, "vida", "camping_noche", "Camping por noche (casa de huéspedes)", 91850, "/noche", "UZS", "byt_uz", "estimado", "baja",
      "Casi no hay campings y hay que registrarse cada 3 noches (MAEC): cuenta con casas de huéspedes. Es el precio medio de un hotel.")
    d(KG, "vida", "comida_pp_dia", "Comida por persona y día", 8, "/persona/día", "USD", "hz_kg", "estimado", "baja",
      "Presupuesto de mochilero; en un café, 5-8 € por comida (Journal of Nomads).")
    d(KG, "vida", "hotel_noche", "Casa de huéspedes u hotel, habitación doble por noche", 40, "/noche", "EUR", "jon_kg", "estimado", "media",
      "De 25 a 50 € la habitación; una yurta para dos, unos 60 €.")
    d(KG, "vida", "camping_noche", "Camping por noche", 0, "/noche", "KGS", "jon_kg", "estimado", "media", "Con tu tienda se acampa gratis.")
    d(TJ, "vida", "comida_pp_dia", "Comida por persona y día", 4.2, "/persona/día", "USD", "byt_tj", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(TJ, "vida", "hotel_noche", "Hotel, habitación doble por noche", 15, "/noche", "USD", "byt_tj", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(TJ, "vida", "camping_noche", "Camping por noche (casa de huéspedes)", 15, "/noche", "USD", "byt_tj", "estimado", "baja",
      "Sin campings con precio: en el Pamir se duerme en casas de familias. Es el precio medio de un hotel.")
    d(TM, "vida", "comida_pp_dia", "Comida por persona y día", 15, "/persona/día", "GBP", "ww_tm", "estimado", "baja", "Presupuesto económico; una comida barata, unos 100 TMT.")
    d(TM, "vida", "hotel_noche", "Hotel, habitación doble por noche", 25, "/noche", "GBP", "ww_tm", "estimado", "baja", "Una estrella; dos estrellas, 38 GBP.")
    d(TM, "vida", "camping_noche", "Camping por noche (hotel)", 25, "/noche", "GBP", "ww_tm", "estimado", "baja",
      "Sin campings: con visado de tránsito se duerme en hoteles. Es el precio de un hotel de una estrella.")

    # ---------- Mantenimiento ----------
    d(KZ, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Red oficial IVECO en Kazajistán (buscador de concesionarios en iveco.com/kazakhstan)", "", "",
      "iveco_kz", "estimado", "media", "IVECO monta camiones y autobuses en el país.")
    d(UZ, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red de camiones IVECO con fuente; IVECO BUS tiene distribuidor y montaje", "", "",
      "iveco_uz", "estimado", "baja", "Usa «Buscar talleres en OpenStreetMap» en Mantenimiento.")
    for c in (KG, TJ, TM):
        d(c, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin red oficial con fuente: la más cercana, en Kazajistán", "", "", "iveco_kz",
          "estimado", "baja", "Usa «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    # ---------- Lugares ----------
    rows = [
        ("ALA", "Almaty", KZ, 43.24, 76.89, "ciudad"), ("SHY", "Shymkent", KZ, 42.32, 69.60, "ciudad"),
        ("KRL", "Karakol (Issyk-Kul)", KG, 42.49, 78.39, "ciudad"), ("CPA", "Cholpon-Ata (Issyk-Kul)", KG, 42.65, 77.08, "ciudad"),
        ("BIS", "Bishkek", KG, 42.87, 74.59, "ciudad"), ("KCK", "Kochkor (lago Song-Kul)", KG, 42.21, 75.75, "ciudad"),
        ("TAS", "Taskent", UZ, 41.31, 69.28, "ciudad"), ("SKD", "Samarcanda", UZ, 39.65, 66.96, "ciudad"), ("BHK", "Bujará", UZ, 39.77, 64.42, "ciudad"),
        ("KHV", "Jiva", UZ, 41.38, 60.36, "ciudad"), ("DYU", "Dusambé", TJ, 38.56, 68.77, "ciudad"), ("ASB", "Asjabad", TM, 37.95, 58.38, "ciudad"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b(KZ, KG, "Korday (Almaty – Bishkek)", "abierta", "maec_kz", "Esperas de varias horas (MAEC)."),
        b(KZ, UZ, "Zhibek Zholy – Gisht Kuprik (Shymkent – Taskent)", "abierta", "maec_kz",
          "Esperas de varias horas; los puestos uzbekos pueden cerrar en cualquier momento. Lleva receta de tus medicinas: ha habido detenciones (MAEC)."),
        b(KG, UZ, "Dostuk (Osh – Andiyán)", "abierta", "maec_kg", "En el valle de Fergana hay conflictos por los enclaves: precaución (MAEC).", rel="baja"),
        b(KG, TJ, "Kyzyl-Art (Bordobó, carretera del Pamir)", "abierta", "maec_kg",
          "Único paso para extranjeros en la ruta del Pamir; cierra sin aviso. La frontera reabrió en marzo de 2025 tras el conflicto de 2022 (MAEC).", rel="baja"),
        b(UZ, TM, "Farap – Alat (Bujará – Turkmenabat) y Dashoguz – Shavat (Jiva)", "abierta", "adv_tm",
          "Con visado de tránsito y por los pasos de la carta de invitación; tasas en dólares en la frontera turcomana.", rel="baja"),
        b(KZ, TM, "Temir Baba – Garabogaz (costa del Caspio)", "abierta", "adv_tm", "Con visado de tránsito; pocos viajeros.", rel="baja"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_CA_INV", "name": "Invierno en Asia central", "months": [11, 12, 1, 2, 3], "countries": [KZ, KG, TJ], "region": "", "level": "warn",
                         "text": "En invierno las carreteras de Kazajistán son muy complicadas: no te alejes de las principales ni vayas solo por la estepa. "
                                 "La carretera del Pamir, solo de junio a septiembre.",
                         "source": "maec_kz", "source_name": SRC["maec_kz"][0], "url": SRC["maec_kz"][1], "consulted": HOY, "source_type": "A", "status": "confirmado"})

    # ---------- Ruta base ----------
    g["routes"].append({"id": "R_ASIA_CENTRAL", "name": "Asia central (Almaty … Issyk-Kul … Bishkek … Taskent … Samarcanda … Bujará … Jiva … Almaty)", "legs": [
        ["ALA", "KRL", "convencional"], ["KRL", "CPA", "convencional"], ["CPA", "KCK", "montana"], ["KCK", "BIS", "convencional"], ["BIS", "SHY", "convencional"],
        ["SHY", "TAS", "convencional"], ["TAS", "SKD", "autopista"], ["SKD", "BHK", "convencional"], ["BHK", "KHV", "convencional"], ["KHV", "BHK", "convencional"],
        ["BHK", "SKD", "convencional"], ["SKD", "TAS", "autopista"], ["TAS", "SHY", "convencional"], ["SHY", "BIS", "convencional"], ["BIS", "ALA", "convencional"]],
        "days": {KZ: 8, KG: 18, UZ: 20}})

    # ---------- Seguridad ----------
    def safety(c, updated, worst, summary):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated, "consulted": HOY,
                          "worst": worst, "summary": summary, "status": "confirmado"}
    safety(KZ, "2026-11-18", "alto", "Viajar con precaución. No vayas a Baikonur (riesgo alto); Semey y las fronteras con Uzbekistán y Kirguistán, riesgo medio. "
           "Carteristas en transporte y mercados. Cerca de la frontera, fuera de las carreteras, hace falta permiso. Emergencias 112.")
    safety(UZ, "2026-10-29", "alto", "No vayas bajo ningún concepto a la frontera con Afganistán. Precaución en las zonas de montaña y fronterizas con Kirguistán y "
           "Tayikistán, el valle de Fergana, Andiyán y Surjandaria (minas). El resto, con precauciones. Prohibido entrar drones. Emergencias 112.")
    safety(KG, "2026-06-22", "alto", "Evita firmemente el tramo tayiko de la carretera del Pamir junto a Afganistán (Jorog, Wakhan, Darvoz, Jatlon). Precaución en "
           "las fronteras con Tayikistán (Batken), Uzbekistán y China, y en el valle de Fergana. Evita manifestaciones. Bishkek, riesgo bajo. Emergencias 112.")
    safety(TJ, "2025-06-06", "alto", "Evita las fronteras con los vecinos, sobre todo con Kirguistán (conflicto de 2022). La de Afganistán está cerrada. El Pamir "
           "(GBAO) pide permiso, que a veces se suspende, y su carretera tiene obras con voladuras. Centro de Dusambé, sin problemas. Emergencias 112.")
    safety(TM, "2026-10-29", "medio", "Viajar con precaución: sin conflictos, pero hurtos en zonas turísticas. Evita las zonas fronterizas, sobre todo con Afganistán "
           "e Irán. En Asjabad, de noche, evita el barrio de Jitrovka y los taxis sin licencia. Policía 02, ambulancia 03, bomberos 01.")
    g["HOY"] = prev
