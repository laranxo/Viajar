# Reino Unido, Suiza y Austria para data/db.json (pedido por Manu el 2026-12-17). Lo llama tools/build_db.py con add(globals()).
# Mismo formato que tools/db_europa.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Regiones: Austria es «ue»; Reino Unido y Suiza, «resto_europa» (fuera de la UE, pero la matrícula de la UE vale como
# seguro). Al Reino Unido se llega en ferri desde Santander, Bilbao, Caen o Calais, o en tren por el túnel (LeShuttle).
# Viñetas: pases por días, meses o año (vineta_dia, _10dias, _2meses, _anual; js/rules.js elige el más barato).
# Suiza cobra a los pesados de más de 3,5 t una tasa por día de estancia (PSVA, vineta_pesado_…); Austria, por km (GO-Box).

from db_europa import ES_FOOD_DAY, ES_PLI, ES_HOTEL, ES_PLI_HOT, hotel_note

SRC = {
 "maec_gb": ("MAEC – Recomendaciones de viaje Reino Unido (vigentes a 16-12-2026, act. 06-05-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Reino-Unido", "A"),
 "maec_ch": ("MAEC – Recomendaciones de viaje Suiza (vigentes a 17-12-2026, act. 10-09-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Suiza", "A"),
 "maec_at": ("MAEC – Recomendaciones de viaje Austria (vigentes a 17-12-2026, act. 29-04-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Austria", "A"),
 "ho_eta": ("Home Office – Electronic Travel Authorisation (ETA) factsheet, febrero de 2026", "https://homeofficemedia.blog.gov.uk/electronic-travel-authorisation-eta-factsheet-february-2026/", "A"),
 "gov_cash": ("GOV.UK – Taking cash in and out of Great Britain", "https://www.gov.uk/bringing-cash-into-uk", "A"),
 "gov_imp": ("GOV.UK – Importing vehicles into the UK: temporary imports", "https://gov.uk/importing-vehicles-into-the-uk/temporary-imports", "A"),
 "biba_cv": ("BIBA – EU decision on green cards (Decisión de Ejecución (UE) 2021/1271, desde 02-08-2021)", "https://www.biba.org.uk/brexit-updates/eu-decision-on-green-cards/", "D"),
 "gov_dart": ("GOV.UK – Pay the Dartford Crossing charge (Dart Charge): charges", "https://www.gov.uk/pay-dartford-crossing-charge/charges", "A"),
 "hj_ulez": ("Honest John – London ULEZ 2026: cost, boundaries and Congestion Charge (act. 10-02-2026)", "https://www.honestjohn.co.uk/advice/driving-advice/ulez/", "E"),
 "rac_fuel": ("RAC Fuel Watch – precios medios del 14-12-2026 (vía PetrolPrices.co.uk, 15-12-2026)", "https://petrolprices.co.uk/petrol-below-150p-diesel-dearest-christmas-december-2026.php", "C"),
 "defra_food": ("DEFRA – Family Food FYE 2025: 33,63 £ por persona y semana en comida y bebida sin alcohol en casa (17-09-2026)", "https://www.gov.uk/government/statistics/family-food-fye-2025/family-food-fye-2025", "A"),
 "swift_pitch": ("Swift Group – How much are motorhome site pitches in 2026? (act. 01-06-2026)", "https://www.swiftgroup.co.uk/resources/motorhome-site-pitch-costs/", "C"),
 "pincamp": ("PiNCAMP (ADAC) – Price Analysis 2026: noche en temporada alta, 2 adultos + 1 niño, parcela de autocaravana", "https://business.pincamp.com/news/pincamp-price-analysis-2026/", "C"),
 "ecb_gbp": ("Banco Central Europeo – Tipo de cambio de referencia de la libra (11-12-2026)", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html", "A"),
 "ecb_chf": ("Banco Central Europeo – Tipo de cambio de referencia del franco suizo (11-12-2026)", "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-chf.nl.html", "A"),
 "tcs_fuel": ("TCS – precios medios en Suiza (vía The Local, 14-12-2026)", "https://www.thelocal.ch/20261214/swiss-petrol-prices-fall-to-lowest-level-in-months", "C"),
 "wob_at": ("Comisión Europea – Weekly Oil Bulletin, Austria, semana del 07-12-2026 (vía fuel-prices.eu)", "https://www.fuel-prices.eu/Austria/07-12-2026/", "A"),
 "bazg_tmp": ("BAZG (aduana suiza) – Using an uncleared vehicle temporarily in Switzerland", "https://www.bazg.admin.ch/en/use-uncleared-vehicles-switzerland-rules", "A"),
 "chch_vig": ("ch.ch (Confederación Suiza) – Motorway vignette", "https://www.ch.ch/en/vehicles-and-traffic/cars-and-other-vehicles/motorway-vignette/", "A"),
 "adac_psva": ("ADAC – Schwerverkehrsabgabe Schweiz (PSVA) 2026", "https://www.adac.de/fahrzeugwelt/maut-vignette/schweiz/schwerverkehrsabgabe/", "D"),
 "bazg_psva": ("BAZG – Tabla de la PSVA (cálculo de la tasa por tipo de vehículo)", "https://www.bazg.admin.ch/dam/de/sd-web/dP5lHzaYOCKD/psva_tabelle_berechnung-der-abgabe.pdf", "A"),
 "oe_vig": ("oesterreich.gv.at – Vignette for motor vehicles weighing up to 3.5 t (act. 01-01-2026)", "https://www.oesterreich.gv.at/en/themen/mobilitaet/kfz/10/Vignette-und-Maut/Vignette-fuer-Fahrzeuge-bis-3,5-t.html", "A"),
 "ams_go": ("auto motor und sport – Lkw-Maut in Österreich steigt: auch Wohnmobile (09-12-2026)", "https://www.auto-motor-und-sport.de/verkehr/lkw-maut-in-oesterreich-steigt-brenner-kostet-extra-auch-wohnmobile-betroffen/", "C"),
 "oe_ketten": ("oesterreich.gv.at – Schneeketten für Fahrzeuge über 3,5 t", "https://www.oesterreich.gv.at/themen/mobilitaet/kfz/10/2/Seite.063200.html", "A"),
 "af_sdr": ("AFerry – Santander–Portsmouth, precios medios (consultado 17-12-2026)", "https://www.aferry.com/santander-portsmouth/", "C"),
 "fh_bio": ("Ferryhopper – Bilbao–Portsmouth", "https://www.ferryhopper.com/en/ferry-routes/direct/bilbao-portsmouth", "C"),
 "fh_cae": ("Ferryhopper – Caen–Portsmouth", "https://www.ferryhopper.com/en/ferry-routes/direct/caen-portsmouth", "C"),
 "fgg_cal": ("Ferrygogo – The cheapest way to cross the Channel with a car (precios de julio de 2027, mirados el 03-11-2026)", "https://ferrygogo.co.uk/the-cheapest-way-to-cross-the-channel/", "C"),
 "ls_camp": ("LeShuttle (Eurotunnel) – Campervans and motorhomes", "https://www.leshuttle.com/uk/travelling-with-us/vehicle-types/campervans-motorhomes/", "C"),
}
HOY = "2026-12-17"
GB, CH, AT, IT = "GB", "CH", "AT", "IT"
COUNTRIES = {
 GB: {"name": "Reino Unido", "cur": "GBP", "region": "resto_europa"},
 CH: {"name": "Suiza", "cur": "CHF", "region": "resto_europa"},
 AT: {"name": "Austria", "cur": "EUR", "region": "ue"},
}
# Nivel de precios de los alimentos (UE = 100), Eurostat-OCDE 2025 (fuente pli_2025 de db_europa.py). El Reino Unido no sale.
PLI_FOOD = {CH: 156, AT: 110}
# Restaurantes y hoteles (tabla 3, misma fuente).
PLI_HOTEL = {CH: 163, AT: 117}


def add(g):
    d, b, f = g["d"], g["b"], g["f"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d(), b() y f() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)
    upd = "Se actualiza automáticamente al abrir la app con conexión."

    # ---------- Moneda y dinero en frontera ----------
    d(GB, "economia", "fx_eur", "Tipo de cambio oficial (GBP por 1 EUR)", 0.83505, "GBP/EUR", "GBP", "ecb_gbp", "confirmado", "alta",
      upd + " Se paga con tarjeta casi en todas partes, también sin contacto en aparcamientos y peajes.")
    d(GB, "economia", "divisas", "Dinero en frontera", "Declarar 10.000 £ o más en efectivo al entrar o salir de Gran Bretaña", "", "", "gov_cash", "confirmado", "alta",
      "Cuenta lo que lleva todo el grupo junto: si entre todos pasáis de 10.000 £, hay que declararlo.")
    d(CH, "economia", "fx_eur", "Tipo de cambio oficial (CHF por 1 EUR)", 0.9297, "CHF/EUR", "CHF", "ecb_chf", "confirmado", "alta",
      upd + " La tarjeta se acepta en casi todas partes; muchos sitios aceptan euros, pero devuelven francos y a peor cambio (MAEC).")
    d(AT, "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "ue_libre", "confirmado", "alta", "Euro.")
    d(AT, "economia", "divisas", "Dinero en frontera", "Declarar 10.000 € o más en efectivo al entrar o salir de la UE", "", "", "ue_cash", "confirmado", "alta",
      "Entre países de la UE no hay que declarar (salvo normas nacionales).")

    # ---------- Combustible ----------
    d(GB, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.8299, "/l", "GBP", "rac_fuel", "estimado", "media",
      "Media del 14-12-2026: 182,99 peniques el litro. En autopista, bastante más caro; los supermercados suelen ser lo más barato.")
    d(GB, "combustible", "gasolina", "Gasolina sin plomo E10 (precio por litro)", 1.4939, "/l", "GBP", "rac_fuel", "estimado", "media",
      "Media del 14-12-2026: 149,39 peniques el litro.")
    d(CH, "combustible", "gasoleo", "Gasóleo (precio por litro)", 2.17, "/l", "CHF", "tcs_fuel", "estimado", "media",
      "Media del TCS a mediados de diciembre de 2026, la más baja desde agosto.")
    d(CH, "combustible", "gasolina", "Gasolina sin plomo 95 (precio por litro)", 1.79, "/l", "CHF", "tcs_fuel", "estimado", "media",
      "Media del TCS a mediados de diciembre de 2026 (en octubre llegó a 2,16).")
    d(AT, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.991, "/l", "EUR", "wob_at", "confirmado", "alta", "Precio medio nacional con impuestos, semana del 07-12-2026.")
    d(AT, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 1.649, "/l", "EUR", "wob_at", "confirmado", "alta", "Precio medio nacional con impuestos, semana del 07-12-2026.")

    # ---------- Visados (pasaporte español) ----------
    d(GB, "visados", "visado", "Visado", "No, pero hace falta ETA (permiso de viaje por internet) y pasaporte: el DNI ya no vale", "", "", "maec_gb", "confirmado", "alta",
      "ETA obligatoria para españoles desde el 02-04-2025; desde el 25-02-2026 no dejan embarcar sin ella. Pídela solo en gov.uk o en su app oficial: "
      "hay webs que cobran mucho más. Vale 2 años para varios viajes de hasta 6 meses o hasta que caduque el pasaporte.", nat="ES")
    d(GB, "visados", "coste", "Coste de la ETA", 20, "", "GBP", "ho_eta", "confirmado", "alta", "Tasa oficial (antes 16 £ y, al principio, 10 £).", nat="ES")
    d(GB, "visados", "dias_max", "Estancia máxima", 180, "días", "", "ho_eta", "confirmado", "alta", "Hasta 6 meses por visita con la ETA.", nat="ES")
    d(CH, "visados", "visado", "Visado", "No: Suiza está en Schengen y en la libre circulación con la UE (DNI o pasaporte)", "", "", "maec_ch", "confirmado", "alta", "", nat="ES")
    d(CH, "visados", "coste", "Coste del visado", 0, "", "EUR", "maec_ch", "confirmado", "alta", "", nat="ES")
    d(CH, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_ch", "confirmado", "alta", "Para quedarte más hay que pedir permiso a las autoridades suizas.", nat="ES")
    d(AT, "visados", "visado", "Visado", "No: ciudadano de la UE (DNI o pasaporte)", "", "", "ue_libre", "confirmado", "alta", "", nat="ES")
    d(AT, "visados", "coste", "Coste del visado", 0, "", "EUR", "ue_libre", "confirmado", "alta", "", nat="ES")

    # ---------- Aduanas ----------
    d(GB, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 6 meses en 12, gratis y sin CPD, solo para uso privado", "", "", "gov_imp", "confirmado", "alta",
      "Entra por el canal «nada que declarar». No puedes venderlo, prestarlo ni alquilarlo allí. La policía puede pedirte el billete del ferri para ver cuánto llevas.")
    d(GB, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", "gov_imp", "confirmado", "alta", "")
    d(GB, "aduanas", "coste", "Coste de importación temporal", 0, "", "GBP", "gov_imp", "confirmado", "alta", "Sin IVA ni aranceles si sale antes de 6 meses.")
    d(GB, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "gov_imp", "confirmado", "alta", "6 meses en total en 12, en una o varias visitas.")
    d(CH, "aduanas", "importacion", "Importación temporal del vehículo", "Sin trámites hasta 6 meses por año natural, solo para uso privado", "", "", "bazg_tmp", "confirmado", "alta",
      "Suiza no está en la unión aduanera de la UE: en la frontera puede haber control de mercancías (p. ej., más de 1 kg de carne paga 17 CHF el kilo). "
      "Para más de 6 meses hace falta el permiso 15.30 de la aduana.")
    d(CH, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", "bazg_tmp", "confirmado", "alta", "")
    d(CH, "aduanas", "coste", "Coste de importación temporal", 0, "", "CHF", "bazg_tmp", "confirmado", "alta", "Gratis; aparte, la viñeta o la tasa de pesados (Carreteras).")
    d(CH, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "bazg_tmp", "confirmado", "alta", "6 meses por año natural.")
    d(AT, "aduanas", "importacion", "Importación temporal del vehículo", "No hace falta: vehículo matriculado en la UE", "", "", "ue_libre", "confirmado", "alta", "")
    d(AT, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "ue_libre", "confirmado", "alta", "")

    # ---------- Seguros ----------
    d(GB, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "biba_cv", "confirmado", "alta",
      "Desde el 02-08-2021 el Reino Unido está en la zona de libre circulación de la Carta Verde: con matrícula de la UE no hace falta llevarla. Lleva el recibo del seguro.")
    d(CH, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta", "Con matrícula de la UE la propia matrícula prueba el seguro.")
    d(AT, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta", "Con matrícula de la UE la propia matrícula prueba el seguro.")

    # ---------- Carreteras ----------
    d(GB, "carreteras", "peajes", "Peajes y normas", "Se circula por la IZQUIERDA. Casi sin peajes: Dartford (Dart Charge) y la M6 Toll", "", "", "gov_dart", "confirmado", "alta",
      "Dart Charge, entre las 6 y las 22 h: 3,50 £ coche o autocaravana, 4,20 £ vehículo de 2 ejes de mercancías, 8,40 £ más de 2 ejes; no hay cabinas, se paga por internet. "
      "Señales en millas (1 milla = 1,6 km) y alturas de puentes en pies. El MAEC avisa de atropellos de turistas españoles: mira primero a la derecha al cruzar.")
    d(GB, "carreteras", "zbe", "Zonas de bajas emisiones (Londres)", "ULEZ en todo el Gran Londres, 24 h: 12,50 £ al día si no es Euro 6 diésel; pesados que no son Euro VI, 100 £ al día (LEZ)",
      "", "", "hj_ulez", "estimado", "media",
      "Además, peaje urbano (Congestion Charge) en el centro: 15 £ al día, de 7 a 18 h entre semana y de 12 a 18 h fines de semana y festivos. "
      "Con matrícula extranjera, registra el vehículo en la web de TfL si cumple la norma; si no, te pueden multar. Otras ciudades tienen zonas parecidas (Clean Air Zones).")
    d(CH, "carreteras", "peajes", "Peajes y normas", "Viñeta anual de 40 CHF hasta 3,5 t; por encima, tasa de pesados por días (PSVA)", "", "", "chch_vig", "confirmado", "alta",
      "Sin viñeta en autopista: 200 CHF de multa y además la viñeta. Luces encendidas siempre; 120 km/h en autopista, 80 fuera de poblado y 50 en poblado (MAEC).")
    d(CH, "carreteras", "vineta_anual", "Viñeta de autopista (hasta 3,5 t)", 40, "/año", "CHF", "chch_vig", "confirmado", "alta",
      "Solo existe la anual: la de 2026 vale del 01-12-2025 al 31-01-2027 y la de 2027, del 01-12-2026 al 31-01-2028. Electrónica (va con la matrícula) o pegatina.")
    d(CH, "carreteras", "vineta_moto_anual", "Viñeta de autopista de moto", 40, "/año", "CHF", "chch_vig", "confirmado", "alta", "La misma viñeta anual que los coches.")
    d(CH, "carreteras", "vineta_max_kg", "Peso máximo con viñeta", 3500, "kg", "", "chch_vig", "confirmado", "alta", "Por encima, tasa de pesados (PSVA) por días de estancia.")
    d(CH, "carreteras", "vineta_pesado_dia", "Tasa de pesados PSVA (autocaravana de más de 3,5 t), por día", 3.25, "/día", "CHF", "adac_psva", "estimado", "media",
      "Cuenta cada día que el vehículo está en Suiza, aunque esté parado. Se paga antes de entrar en el portal Via de la aduana (via.admin.ch), con tarjeta. "
      "Ojo: un vehículo matriculado como autobús paga mucho más (de 2.200 a 5.000 CHF al año según el peso, tabla de la aduana): pregunta antes de ir.")
    d(CH, "carreteras", "vineta_pesado_mes", "Tasa de pesados PSVA, por mes", 58.5, "/mes", "CHF", "adac_psva", "estimado", "media", "De 1 a 11 meses seguidos.")
    d(CH, "carreteras", "vineta_pesado_anual", "Tasa de pesados PSVA, por año", 650, "/año", "CHF", "bazg_psva", "confirmado", "alta", "Tarifa anual de los vehículos pesados de personas y autocaravanas.")
    d(CH, "carreteras", "vineta_pesado_min", "Tasa de pesados PSVA, mínimo por pago", 25, "", "CHF", "adac_psva", "estimado", "media", "Aunque solo pases un día.")
    d(AT, "carreteras", "peajes", "Peajes y normas", "Viñeta digital hasta 3,5 t; por encima, peaje por km con GO-Box", "", "", "maec_at", "confirmado", "alta",
      "Aparte de la viñeta, peajes especiales en el Brennero, los túneles de Tauern, Katschberg, Arlberg y Karawanken, y otros pasos alpinos. Multa sin viñeta: 120 €.")
    d(AT, "carreteras", "vineta_dia", "Viñeta digital (hasta 3,5 t), 1 día", 9.6, "/día", "EUR", "oe_vig", "confirmado", "alta",
      "Precios desde el 01-12-2025. Cómprala en la tienda de ASFINAG (asfinag.at); la digital comprada por internet empieza a valer a los 18 días (derecho de desistimiento) salvo que renuncies a él.")
    d(AT, "carreteras", "vineta_10dias", "Viñeta digital (hasta 3,5 t), 10 días", 12.8, "/10 días", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_2meses", "Viñeta digital (hasta 3,5 t), 2 meses", 32, "/2 meses", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_anual", "Viñeta digital (hasta 3,5 t), 1 año", 106.8, "/año", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_moto_dia", "Viñeta de moto, 1 día", 3.8, "/día", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_moto_10dias", "Viñeta de moto, 10 días", 5.1, "/10 días", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_moto_2meses", "Viñeta de moto, 2 meses", 12.8, "/2 meses", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_moto_anual", "Viñeta de moto, 1 año", 42.7, "/año", "EUR", "oe_vig", "confirmado", "alta", "")
    d(AT, "carreteras", "vineta_max_kg", "Peso máximo con viñeta", 3500, "kg", "", "oe_vig", "confirmado", "alta",
      "Por encima (también autocaravanas), peaje por km en autopistas con la GO-Box: 27,74 céntimos por km sin IVA en 2026 para 2 ejes Euro VI "
      "(38,56 con 3 ejes), según auto motor und sport; más caro con normas Euro más viejas. Las autocaravanas viejas pueden seguir con viñeta y peajes de tramo hasta el 31-01-2029.")

    # ---------- Coste de vida ----------
    d(GB, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(33.63 / 7, 2), "/persona/día", "GBP", "defra_food", "confirmado", "alta",
      "Gasto medio en comida y bebida sin alcohol para casa: 33,63 £ por persona y semana (año fiscal 2024-25) entre 7 días.")
    for c, pli in PLI_FOOD.items():
        d(c, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * pli / ES_PLI, 2), "/persona/día", "EUR", "pli_2025", "estimado", "media",
          f"Gasto medio en comida en casa en España, 6,18 €/persona/día (INE 2025), por el nivel de precios de alimentos de {c} ({pli}) frente a España (95), Eurostat-OCDE 2025.")
    for c, pli in PLI_HOTEL.items():
        d(c, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", round(ES_HOTEL * pli / ES_PLI_HOT), "/noche", "EUR",
          "pli_2025_hot", "estimado", "media", hotel_note(c, pli), on="2026-12-18")
    pc = "Media de PiNCAMP de 2026 en temporada alta para 2 adultos y 1 niño con parcela de autocaravana: para 2 adultos y fuera de temporada será menos."
    d(GB, "vida", "camping_noche", "Camping por noche", 53, "/noche", "EUR", "pincamp", "estimado", "media",
      pc + " Otra fuente británica da 30-45 £ la parcela de autocaravana con luz (Swift Group, 2026). La acampada libre con vehículo no está permitida en general en Inglaterra y Gales.")
    d(CH, "vida", "camping_noche", "Camping por noche", 61, "/noche", "EUR", "pincamp", "estimado", "media", pc)
    d(AT, "vida", "camping_noche", "Camping por noche", 56, "/noche", "EUR", "pincamp", "estimado", "media", pc)

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("SDR", "Santander", "ES", 43.46, -3.81, "puerto"), ("BIO", "Bilbao (Santurtzi)", "ES", 43.34, -3.03, "puerto"),
        ("CQF", "Calais", "FR", 50.97, 1.86, "puerto"), ("CFR", "Caen (Ouistreham)", "FR", 49.28, -0.25, "puerto"),
        ("PME", "Portsmouth", GB, 50.80, -1.09, "puerto"), ("DVR", "Dover", GB, 51.13, 1.31, "puerto"),
        ("FOL", "Folkestone (túnel del canal)", GB, 51.10, 1.14, "puerto"), ("LON", "Londres", GB, 51.51, -0.13, "ciudad"),
        ("BTH", "Bath", GB, 51.38, -2.36, "ciudad"), ("YRK", "York", GB, 53.96, -1.08, "ciudad"), ("EDI", "Edimburgo", GB, 55.95, -3.19, "ciudad"),
        ("INV", "Inverness", GB, 57.48, -4.22, "ciudad"), ("FTW", "Fort William", GB, 56.82, -5.11, "ciudad"),
        ("KES", "Keswick (Distrito de los Lagos)", GB, 54.60, -3.13, "ciudad"),
        ("GVA", "Ginebra", CH, 46.20, 6.15, "ciudad"), ("BRN", "Berna", CH, 46.95, 7.45, "ciudad"), ("INT", "Interlaken", CH, 46.69, 7.86, "ciudad"),
        ("LUZ", "Lucerna", CH, 47.05, 8.31, "ciudad"), ("ZRH", "Zúrich", CH, 47.38, 8.54, "ciudad"), ("LUG", "Lugano", CH, 46.00, 8.95, "ciudad"),
        ("INN", "Innsbruck", AT, 47.27, 11.39, "ciudad"), ("SZG", "Salzburgo", AT, 47.80, 13.04, "ciudad"), ("VIE", "Viena", AT, 48.21, 16.37, "ciudad"),
        ("GRZ", "Graz", AT, 47.07, 15.44, "ciudad"),
    ]]

    # ---------- Fronteras ----------
    alp = "Frontera Schengen, pero Suiza no está en la unión aduanera de la UE: puede haber control de aduana (viñeta, tasa de pesados y mercancías)."
    g["borders"] += [
        b("FR", CH, "Bardonnex (Ginebra) – Saint-Julien", "abierta", "bazg_tmp", alp),
        b(IT, CH, "Chiasso – Ponte Chiasso", "abierta", "bazg_tmp", alp + " Autopista Milán–Lugano."),
        b(CH, AT, "Sankt Margrethen – Höchst y otros", "abierta", "bazg_tmp", alp + " Hacia el Arlberg e Innsbruck."),
        b(AT, IT, "Brennero / Brenner", "abierta", "maec_at", "Frontera interior Schengen: sin controles fijos. Peaje especial de la autopista del Brennero aparte de la viñeta."),
        b(AT, "SI", "Túnel de Karawanken", "abierta", "maec_at", "Frontera interior Schengen: sin controles fijos. Peaje especial del túnel aparte de la viñeta."),
    ]

    # ---------- Ferris y tren por el túnel ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_SDR_PME", "SDR", "PME", "Brittany Ferries", 31, "1-2 semanales", None, "af_sdr",
          xeito + "Coche con conductor desde 169 £ (≈ 202 €), hasta 468 £ en punta; media de diciembre de 2026, 291 £ (AFerry).", car=(202, "af_sdr")),
        f("F_BIO_PME", "BIO", "PME", "Brittany Ferries", 30, "1-2 semanales (de marzo a diciembre)", None, "fh_bio",
          xeito + "Dos adultos y coche desde 554,60 €; quitando un pasajero (170 €), unos 385 € coche y conductor (Ferryhopper).", season="de marzo a diciembre", car=(385, "fh_bio")),
        f("F_CFR_PME", "CFR", "PME", "Brittany Ferries", 6, "3 diarios", None, "fh_cae",
          xeito + "Coche desde 34 € más 44 € por pasajero; caravana desde 115 € (Ferryhopper).", car=(78, "fh_cae")),
        f("F_CQF_DVR", "CQF", "DVR", "DFDS, P&O, Irish Ferries", 1.5, "muchos al día", None, "fgg_cal",
          xeito + "Coche desde 124 £ (≈ 148 €) por trayecto en julio de 2027 (DFDS y P&O), con familia; de noche, más barato. DFDS suma 5 € por trayecto de tasa de emisiones.", car=(148, "fgg_cal")),
        f("F_CQF_FOL", "CQF", "FOL", "LeShuttle (tren por el túnel del canal)", 0.6, "varios cada hora", None, "ls_camp",
          "Tren, no barco: subes con tu vehículo al vagón. Autocaravanas hasta 4,2 m de alto, 2,55 m de ancho, 18 m de largo y 25 t en vagón de un piso. "
          "Gas apagado durante todo el viaje y botellas de hasta 47 kg llenas a menos del 80 %. Desde 124 £ por trayecto en coche (Ferrygogo).", car=(148, "fgg_cal")),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_ALP_INV", "name": "Invierno en los Alpes", "months": [11, 12, 1, 2, 3, 4],
        "countries": [AT, CH], "max_lat": None, "region": "", "level": "warn",
        "text": "Austria: neumáticos de invierno obligatorios del 1 de noviembre al 15 de abril (MAEC) y, por encima de 3,5 t, cadenas a bordo para dos ruedas motrices. "
                "En Suiza y Austria muchos puertos de montaña cierran en invierno: comprueba la ruta y lleva cadenas.",
        "source": "maec_at", "source_name": SRC["maec_at"][0], "url": SRC["maec_at"][1], "consulted": HOY, "source_type": "A", "status": "confirmado"})

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_GB", "name": "Reino Unido (Santander–Portsmouth … Londres … Edimburgo … Highlands … Distrito de los Lagos)", "legs": [
            ["SDR", "PME", "ferry"], ["PME", "LON", "autopista"], ["LON", "YRK", "autopista"], ["YRK", "EDI", "autopista"], ["EDI", "INV", "convencional"],
            ["INV", "FTW", "montana"], ["FTW", "KES", "convencional"], ["KES", "BTH", "autopista"], ["BTH", "PME", "convencional"], ["PME", "SDR", "ferry"]],
            "days": {GB: 21}},
        {"id": "R_ALPES", "name": "Suiza y Austria (Barcelona … Ginebra … Lucerna … Innsbruck … Viena … Liubliana … Génova)", "legs": [
            ["BCN", "MRS", "autopista"], ["MRS", "GVA", "autopista"], ["GVA", "BRN", "autopista"], ["BRN", "INT", "convencional"], ["INT", "LUZ", "montana"],
            ["LUZ", "ZRH", "autopista"], ["ZRH", "INN", "autopista"], ["INN", "SZG", "autopista"], ["SZG", "VIE", "autopista"], ["VIE", "GRZ", "autopista"],
            ["GRZ", "LJU", "autopista"], ["LJU", "TRS", "autopista"], ["TRS", "GOA", "autopista"], ["GOA", "MRS", "autopista"], ["MRS", "BCN", "autopista"]],
            "days": {CH: 8, AT: 8, "SI": 2, IT: 3}},
    ]

    # ---------- Seguridad (MAEC) ----------
    maec = lambda k, upd, worst, txt: {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC[k][1], "source_type": "A", "updated": upd,
                                       "consulted": HOY, "worst": worst, "summary": txt, "status": "confirmado"}
    g["safety"].update({
        GB: maec("maec_gb", "2026-05-06", "medio", "País seguro en general. Riesgo medio en barrios periféricos de grandes ciudades (Londres, Manchester, Liverpool, Birmingham, "
                 "Edimburgo, Belfast). Alerta terrorista «Severe» (alta) desde el 30 de abril. Hurtos en zonas turísticas de Londres y Edimburgo. Se circula por la izquierda: cuidado al cruzar."),
        CH: maec("maec_ch", "2025-09-10", "medio", "Riesgo moderado en todo el país; Suiza considera elevada la amenaza terrorista. Pequeña delincuencia; manifestaciones a veces "
                 "violentas en Zúrich, Ginebra y Berna. Aludes en alta montaña según la estación."),
        AT: maec("maec_at", "2025-04-29", "bajo", "País seguro en general, sin restricciones. Hurtos en Viena (transporte público, zonas concurridas y parques al anochecer) "
                 "y en trenes internacionales. Aludes fuera de pista. Algunos pasos con Hungría y Eslovaquia cerrados por la fiebre aftosa."),
    })
    g["HOY"] = prev
