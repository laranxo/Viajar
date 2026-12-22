# Oriente Medio para data/db.json: Jordania, Arabia Saudí, Emiratos Árabes Unidos y Omán (lote 4, elegido por Manu el 2026-12-22 con
# rutas base aunque el MAEC pida aplazar los viajes). Lo llama tools/build_db.py con add(globals()). Mismo formato que
# tools/db_mongolia_iran.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «oriente_medio». Se llega por Egipto (ferri Nuweiba–Áqaba, solo pasajeros según Ferryscanner: dudoso con vehículo) o
# por mar; Siria e Irak no están en la base. Cambio: las cuatro monedas van atadas al dólar (MAEC), pasadas a euros con el
# cambio de referencia del BCE del 18-12-2026 (1 EUR = 1,0704 USD, Banca d'Italia).

SRC = {
 "maec_jo": ("MAEC – Recomendaciones de viaje Jordania (vigentes a 20-12-2026, act. 11-12-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=jordania", "A"),
 "maec_sa": ("MAEC – Recomendaciones de viaje Arabia Saudí (vigentes a 21-12-2026, act. 04-12-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Arabia%20Saudi", "A"),
 "maec_ae": ("MAEC – Recomendaciones de viaje Emiratos Árabes Unidos (vigentes a 20-12-2026, act. 09-12-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Emiratos%20Arabes%20Unidos", "A"),
 "maec_om": ("MAEC – Recomendaciones de viaje Omán (vigentes a 19-12-2026, act. 16-11-2026)",
             "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=oman", "A"),
 "bdi_usd": ("Banca d'Italia – Cambios de referencia del euro del 18-12-2026 (1 EUR = 1,0704 USD)",
             "https://www.bancaditalia.it/compiti/operazioni-cambi/cambio/cambi_rif_20261218", "A"),
 "adac_jo": ("ADAC – Mit dem Fahrzeug in Jordanien (precios del 20-12-2026)", "https://www.adac.de/reise-freizeit/reiseplanung/reiseziele/jordanien/fahrzeug/", "C"),
 "yalla_gcc": ("YallaMotor – Precios del combustible en el Golfo, diciembre de 2026", "https://www.yallamotor.com/news/gcc-fuel-prices-december-2026-56070", "D"),
 "ovc_jo": ("OpenVan.camp – Importación temporal de vehículos en Jordania (26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/jordan", "E"),
 "ovc_sa": ("OpenVan.camp – Importación temporal de vehículos en Arabia Saudí (26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/saudi-arabia", "E"),
 "ovc_om": ("OpenVan.camp – Importación temporal de vehículos en Omán (26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/oman", "E"),
 "zatca_sa": ("ZATCA – Guía de entrada de vehículos en el Reino (tránsito y visita), 2.ª edición, mayo de 2026",
              "https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-for-Vehicle-Entry-into-the-Kingdom.PDF", "A"),
 "adc_ae": ("Aduanas de Abu Dabi – Admisión temporal de vehículos extranjeros (norma del Consejo de Cooperación del Golfo)",
            "https://www.adcustoms.gov.ae/-/media/Project/ADCustom/ADCustom/PDF/Temporary-Admission-for-foreign-motor.pdf", "A"),
 "wego_absher": ("Wego – Absher Travel: registrar coche y seguro antes de la frontera saudí (27-10-2026)",
                 "https://blog.wego.com/absher-travel-visitors-saudi-land-border/", "E"),
 "elesp_sa": ("El Español – Arabia Saudí y el visado de turista para españoles (21-03-2026)",
              "https://www.elespanol.com/sociedad/20260321/arabia-saudi-endurece-normas-espanoles-no-paguen-visado-euros-rechazados/1003744174577_0.html", "E"),
 "pf_sa": ("Property Finder – De Dubái a Arabia Saudí por carretera (06-03-2026)", "https://www.propertyfinder.ae/blog/dubai-to-saudi-by-road/", "E"),
 "gn_om": ("Gulf News – De los Emiratos a Omán por carretera (act. 20-05-2026)",
           "https://gulfnews.com/living-in-uae/visa-immigration/uae-to-oman-road-trip-eid-2026-1.1689777328887", "D"),
 "iov_jo": ("iOverlander – Aduana de Jordania para coches extranjeros (relatos de viajeros, sin fecha)",
            "https://app.ioverlander.com/places/186918-jordan-customs-for-foregin-cars", "E"),
 "jt_durra": ("Jordan Times – Reabre el paso de Durra con Arabia Saudí (sin fecha)", "https://jordantimes.com/news/local/durra-border-crossing-saudi-arabia-reopened", "D"),
 "sp_rk": ("Saudipedia – Paso fronterizo de Rub al-Jali (Empty Quarter)",
           "https://saudipedia.com/en/article/4277/government-and-politics/transport/al-rub-al-khali-empty-quarter-border-crossing", "C"),
 "fs_aqaba": ("Ferryscanner – Ferri Nuweiba–Áqaba", "https://www.ferryscanner.com/en/ferry-routes/ferry-nuweiba-port-aqaba", "E"),
 "wv_rum": ("Wikivoyage – Wadi Rum", "https://en.wikivoyage.org/wiki/Wadi_Rum", "E"),
 "sp_camp": ("Saudipedia – ¿Se puede acampar en Arabia Saudí?", "https://saudipedia.com/en/article/3741/society/entertainment/is-camping-permitted-in-saudi-arabia", "C"),
 "gn_camp": ("Gulf News – Normas de acampada en los Emiratos (act. 31-10-2025)",
             "https://gulfnews.com/living-in-uae/ask-us/uae-camping-rules-explained-permits-fines-and-safety-guidelines-1.500328760", "D"),
 "lp_om": ("Lonely Planet – Omán con poco dinero (22-02-2022)", "https://www.lonelyplanet.com/articles/oman-on-a-budget", "E"),
 "iveco_jo": ("GBT Jordan – Concesionario exclusivo de IVECO en Jordania", "https://www.gbtjordan.com/", "C"),
 "iveco_sa": ("IVECO Arabia Saudí – Red de venta (Arabian Auto Agency)", "https://www.iveco.com/saudiarabia-en/network/pages/sales_network.aspx", "B"),
 "iveco_ae": ("IVECO – Saeed Mohammed Al Ghandi & Sons, concesionario en Dubái y los Emiratos del norte",
              "https://www.iveco.com/africa-mideast-en/Events/Pages/IVECO-and-Saeed-Mohammed-Al-Ghandi-Sons-launch-the-new-premises-and-the-IVECO-full-range.aspx", "B"),
 "iveco_om": ("IVECO – Muscat Overseas Equipment Trading, concesionario oficial en Omán (2022)",
              "https://www.iveco.com/africa-mideast-en/discover-iveco/press-room/Press-Releases-en/2022/IVECO-has-appointed-Muscat-Overseas-Equipment-Trading-Co-LLC-as-the-new-official-dealer-for-its-commercial-vehicles", "B"),
 "byt_jo": ("Budget Your Trip – Jordania: gasto medio de los viajeros", "https://www.budgetyourtrip.com/jordan", "E"),
 "byt_sa": ("Budget Your Trip – Arabia Saudí: gasto medio de los viajeros", "https://www.budgetyourtrip.com/saudi-arabia", "E"),
 "byt_ae": ("Budget Your Trip – Emiratos: gasto medio de los viajeros", "https://www.budgetyourtrip.com/united-arab-emirates", "E"),
 "byt_om": ("Budget Your Trip – Omán: gasto medio de los viajeros", "https://www.budgetyourtrip.com/oman", "E"),
}
HOY = "2026-12-22"
JO, SA, AE, OM = "JO", "SA", "AE", "OM"
REG = "oriente_medio"
COUNTRIES = {JO: {"name": "Jordania", "cur": "JOD", "region": REG}, SA: {"name": "Arabia Saudí", "cur": "SAR", "region": REG},
             AE: {"name": "Emiratos Árabes Unidos", "cur": "AED", "region": REG}, OM: {"name": "Omán", "cur": "OMR", "region": REG}}
EUR_USD = 1.0704  # BCE, 18-12-2026
# Monedas atadas al dólar (MAEC): unidades de cada una por 1 USD
PEG = {JO: (0.709, "JOD", "maec_jo"), SA: (3.75, "SAR", "maec_sa"), AE: (3.67, "AED", "maec_ae"), OM: (0.385, "OMR", "maec_om")}
AVISO = "El MAEC aconseja aplazar el viaje salvo que sea necesario: por el conflicto regional, todas las zonas son de riesgo."


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    for c, (usd, cur, src) in PEG.items():
        d(c, "economia", "fx_eur", f"Tipo de cambio ({cur} por 1 EUR)", round(usd * EUR_USD, 4), f"{cur}/EUR", cur, src, "estimado", "alta",
          f"Cambio fijo con el dólar (1 USD = {str(usd).replace('.', ',')} {cur}, MAEC) por el del euro del 18-12-2026 (BCE). Se actualiza solo al abrir la "
          "app con conexión.")
    d(JO, "economia", "divisas", "Dinero en frontera", "Declarar desde 10.000 USD", "", "", "maec_jo", "confirmado", "alta", "")
    d(SA, "economia", "divisas", "Dinero en frontera", "Declarar más de 60.000 SAR por persona y viaje", "", "", "maec_sa", "confirmado", "alta",
      "Los bancos cambian euros.")
    d(AE, "economia", "divisas", "Dinero en frontera", "Declarar más de 60.000 AED", "", "", "maec_ae", "confirmado", "alta",
      "Se paga con tarjeta casi en todas partes (MAEC).")
    d(OM, "economia", "divisas", "Dinero en frontera", "Declarar desde 6.000 OMR", "", "", "maec_om", "confirmado", "alta", "")

    # ---------- Combustible ----------
    d(JO, "combustible", "gasoleo", "Gasóleo (precio por litro)", 0.79, "/l", "JOD", "adac_jo", "estimado", "media",
      "Media semanal del 20-12-2026 (ADAC con GlobalPetrolPrices). El Gobierno fija los precios cada mes.")
    d(JO, "combustible", "gasolina", "Gasolina (precio por litro)", 1.33, "/l", "JOD", "adac_jo", "estimado", "media", "Media semanal del 20-12-2026.")
    d(SA, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.79, "/l", "SAR", "yalla_gcc", "estimado", "media", "Precio de diciembre de 2026.")
    d(SA, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 2.33, "/l", "SAR", "yalla_gcc", "estimado", "media", "Precio de diciembre de 2026.")
    d(AE, "combustible", "gasoleo", "Gasóleo (precio por litro)", 4.24, "/l", "AED", "yalla_gcc", "estimado", "media",
      "Precio de diciembre de 2026: cambia cada mes con el del petróleo.")
    d(AE, "combustible", "gasolina", "Gasolina Special 95 (precio por litro)", 3.16, "/l", "AED", "yalla_gcc", "estimado", "media", "Precio de diciembre de 2026.")
    d(OM, "combustible", "gasoleo", "Gasóleo (precio por litro)", 0.258, "/l", "OMR", "yalla_gcc", "estimado", "media", "Precio de diciembre de 2026.")
    d(OM, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 0.239, "/l", "OMR", "yalla_gcc", "estimado", "media", "Precio de diciembre de 2026.")

    # ---------- Visado (pasaporte español) ----------
    d(JO, "visados", "visado", "Visado", "Sí: por internet o en la frontera", "", "", "maec_jo", "confirmado", "alta",
      "Con el Jordan Pass (70-80 JOD según las noches en Petra) el visado va incluido si pasas al menos 3 noches, y entras gratis en 43 sitios, Petra "
      "y Wadi Rum entre ellos. Al salir por tierra, 10 JOD de tasa. Más de 14 días sin Jordan Pass: hay que ir a una comisaría (multa de 200 JOD).", nat="ES")
    d(JO, "visados", "coste", "Coste del visado", 40, "", "JOD", "maec_jo", "confirmado", "alta", "Una entrada.", nat="ES")
    d(JO, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_jo", "confirmado", "alta", "", nat="ES")
    d(SA, "visados", "visado", "Visado", "Sí: visado de turista por internet (visitsaudi.com) o al llegar, también en frontera terrestre", "", "", "maec_sa",
      "confirmado", "alta", "Un año de validez con varias entradas y hasta 90 días por viaje; lleva seguro médico incluido (El Español).", nat="ES")
    d(SA, "visados", "coste", "Coste del visado", 380, "", "SAR", "maec_sa", "confirmado", "alta",
      "Unos 87,5 € (MAEC); con las tasas, El Español habla de 100 a 130 €.", nat="ES")
    d(SA, "visados", "dias_max", "Estancia máxima", 90, "días", "", "elesp_sa", "estimado", "media", "Por viaje.", nat="ES")
    d(AE, "visados", "visado", "Visado", "No, hasta 90 días en 180 (pasaporte)", "", "", "maec_ae", "confirmado", "alta",
      "Se puede prorrogar pagando. Al salir por tierra hacia Omán, 35 AED de tasa (Gulf News).", nat="ES")
    d(AE, "visados", "coste", "Coste del visado", 0, "", "AED", "maec_ae", "confirmado", "alta", "", nat="ES")
    d(AE, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_ae", "confirmado", "alta", "", nat="ES")
    d(OM, "visados", "visado", "Visado", "No, hasta 14 días (pasaporte); para más, visado electrónico o a la llegada", "", "", "maec_om", "confirmado",
      "alta", "Cada día de más se paga a la salida: 10 OMR por día (MAEC).", nat="ES")
    d(OM, "visados", "coste", "Coste del visado", 0, "", "OMR", "maec_om", "confirmado", "alta", "", nat="ES")
    d(OM, "visados", "dias_max", "Estancia máxima", 14, "días", "", "maec_om", "confirmado", "alta", "", nat="ES")

    # ---------- Aduanas ----------
    d(JO, "aduanas", "importacion", "Importación temporal del vehículo", "Seguro en la frontera y tasa de circulación de 55 JOD; Carnet de Passages recomendado",
      "", "", "maec_jo", "confirmado", "media", "Sin Carnet, la aduana puede pedir un depósito (ADAC). Si el vehículo es de otra persona, autorización y 60 JOD más.")
    d(JO, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "ovc_jo", "estimado", "baja",
      "Dato dudoso: tres meses prorrogables otros tres; con Carnet, seis meses según la aduana jordana. Cada mes de prórroga, 20 JOD de aduana y el seguro "
      "(iOverlander).")
    d(SA, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages; seguro de una compañía saudí y permiso de circulación en vigor",
      "", "", "zatca_sa", "confirmado", "media",
      "El dueño necesita visado de turista; si conduce otro, poder notarial. Para entrar por tierra hay que registrar antes el coche y el seguro en "
      "Absher Travel (obligatorio desde abril de 2027, Wego).")
    d(SA, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "ovc_sa", "estimado", "media", "Con Carnet; sin él, 90 días prorrogables con fianza.")
    d(AE, "aduanas", "importacion", "Importación temporal del vehículo", "Con Carnet de Passages, 6 meses; sin él, 3 meses y un depósito igual a los aranceles",
      "", "", "adc_ae", "confirmado", "alta", "Seguro de una compañía del país para todo el tiempo. Cada día de retraso al sacarlo, 20 AED de multa.")
    d(AE, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "adc_ae", "confirmado", "alta", "Con Carnet; sin él, 90 días prorrogables una vez.")
    d(OM, "aduanas", "importacion", "Importación temporal del vehículo", "Sin Carnet, 3 meses (prorrogables con fianza); con Carnet, 6 meses", "", "",
      "ovc_om", "estimado", "media", "La fianza cubre impuestos y aranceles.")
    d(OM, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "ovc_om", "estimado", "media", "Sin Carnet; con él, 180.")

    # ---------- Seguro ----------
    for c in (JO, SA, AE, OM):
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "race_cv", "estimado", "alta",
          "No está en el sistema de la Carta Verde: hay que comprar un seguro del país en la frontera o antes.")
    d(JO, "seguros", "coste", "Seguro jordano en la frontera (1 mes)", 100, "/30 días", "JOD", "iov_jo", "estimado", "baja",
      "Dato dudoso: lo cuentan viajeros al prorrogar la estancia del vehículo, sin fecha.")
    d(SA, "seguros", "coste", "Seguro saudí temporal (1 mes)", 250, "/30 días", "SAR", "pf_sa", "estimado", "media",
      "Una semana, unos 120 SAR; tres meses, 400. Se compra por internet o en la frontera.")
    P(AE, "seguros", "coste", "Seguro emiratí en la frontera", "", "AED", "Sin precio con fuente.")
    d(OM, "seguros", "coste", "Seguro omaní (5 días)", 106, "/5 días", "AED", "gn_om", "estimado", "baja",
      "Precio mínimo para coches que llegan de los Emiratos; para estancias largas, pregunta en la frontera.")

    # ---------- Carreteras ----------
    d(JO, "carreteras", "peajes", "Peajes y normas", "Sin peajes; el MAEC recomienda el permiso internacional", "", "", "maec_jo", "estimado", "media",
      "En un accidente el conductor puede acabar procesado. En temporada de lluvias (octubre a abril), cuidado con las riadas en los wadis.")
    d(SA, "carreteras", "peajes", "Peajes y normas", "Una de las siniestralidades más altas del mundo (OMS)", "", "", "maec_sa", "estimado", "media",
      "En un accidente, llama a NAJM; con heridos te pueden retener días. Paga las multas antes de salir del país.")
    d(AE, "carreteras", "peajes", "Peajes y normas", "Conducir con cualquier cantidad de alcohol es delito grave", "", "", "maec_ae", "estimado", "media",
      "Cárcel, multas grandes o expulsión (MAEC).")
    d(OM, "carreteras", "peajes", "Peajes y normas", "El permiso español vale 3 meses; multas de hasta 3.000 OMR o cárcel", "", "", "maec_om", "confirmado", "alta",
      "Por infracciones de tráfico, al menos 24 horas detenido. En un accidente, no muevas el vehículo hasta que llegue la policía (9999).")

    # ---------- Coste de vida ----------
    d(JO, "vida", "comida_pp_dia", "Comida por persona y día", 43, "/persona/día", "JOD", "byt_jo", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(JO, "vida", "hotel_noche", "Hotel, habitación doble por noche", 78, "/noche", "JOD", "byt_jo", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(JO, "vida", "camping_noche", "Camping por noche", 2, "/noche", "JOD", "wv_rum", "estimado", "baja",
      "Dato dudoso: tienda propia en el Rest House de la aldea de Rum, por persona y sin fecha; la entrada a la reserva, 5 JOD (2014). Más allá de la "
      "aldea no pueden pasar los vehículos particulares. El MAEC pide no dormir fuera de los campings y zonas habilitadas: te pueden multar.")
    d(SA, "vida", "comida_pp_dia", "Comida por persona y día", 81, "/persona/día", "SAR", "byt_sa", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(SA, "vida", "hotel_noche", "Hotel, habitación doble por noche", 188, "/noche", "SAR", "byt_sa", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(SA, "vida", "camping_noche", "Acampada libre por noche", 0, "/noche", "SAR", "sp_camp", "estimado", "media",
      "Se puede acampar en desiertos, montañas, bosques y costa, salvo algunas playas públicas. No acampes en el cauce de un valle: las riadas llegan de golpe.")
    d(AE, "vida", "comida_pp_dia", "Comida por persona y día", 150, "/persona/día", "AED", "byt_ae", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(AE, "vida", "hotel_noche", "Hotel, habitación doble por noche", 996, "/noche", "AED", "byt_ae", "estimado", "baja",
      "Dato dudoso: media de los viajeros, sin fecha, muy alta por los hoteles de Dubái.")
    d(AE, "vida", "camping_noche", "Acampada en el desierto por noche", 0, "/noche", "AED", "gn_camp", "estimado", "media",
      "Un fin de semana en el desierto no necesita permiso (municipio de Dubái); para más tiempo, permiso y tasa del emirato. En Sharjah y Fujairah, "
      "acampar fuera de las zonas autorizadas se multa con hasta 2.000 AED.")
    d(OM, "vida", "comida_pp_dia", "Comida por persona y día", 53, "/persona/día", "OMR", "byt_om", "estimado", "baja",
      "Dato dudoso: media de los viajeros, sin fecha, que parece muy alta (unos 139 USD al día).")
    d(OM, "vida", "hotel_noche", "Hotel, habitación doble por noche", 50, "/noche", "OMR", "byt_om", "estimado", "baja", "Gasto medio de los viajeros, sin fecha.")
    d(OM, "vida", "camping_noche", "Acampada libre por noche", 0, "/noche", "OMR", "lp_om", "contradictorio", "baja",
      "Dato dudoso: Lonely Planet (2022) dice que es gratis y legal casi en todo el terreno público, salvo reservas como Ras al Jinz; el MAEC pide "
      "evitarla. Nunca duermas en un wadi: las riadas llegan de golpe.")

    # ---------- Mantenimiento ----------
    taller = "Confirma el taller antes de ir; también puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento."
    d(JO, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "GBT Jordan, concesionario exclusivo de IVECO: taller y recambios", "", "",
      "iveco_jo", "estimado", "media", taller)
    d(SA, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Arabian Auto Agency, distribuidor de IVECO en Yeda, Riad y Dammam", "", "",
      "iveco_sa", "estimado", "media", taller)
    d(AE, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Saeed Mohammed Al Ghandi & Sons (Dubai Industrial City): taller 24 horas y recambios",
      "", "", "iveco_ae", "estimado", "media", "Para Dubái y los Emiratos del norte. " + taller)
    d(OM, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Muscat Overseas Equipment Trading (MOET), concesionario oficial de IVECO", "", "",
      "iveco_om", "estimado", "media", "Nombrado en 2022. " + taller)

    # ---------- Lugares ----------
    rows = [
        ("AMM", "Amán", JO, 31.95, 35.93, "ciudad"), ("DSE", "Mar Muerto (Suwayma)", JO, 31.76, 35.59, "ciudad"),
        ("PTR", "Petra (Wadi Musa)", JO, 30.32, 35.48, "ciudad"), ("WRM", "Wadi Rum", JO, 29.58, 35.42, "ciudad"),
        ("AQJ", "Áqaba", JO, 29.53, 35.01, "ciudad"),
        ("TUU", "Tabuk", SA, 28.38, 36.57, "ciudad"), ("ULA", "AlUla", SA, 26.61, 37.92, "ciudad"), ("RUH", "Riad", SA, 24.71, 46.68, "ciudad"),
        ("DXB", "Dubái", AE, 25.20, 55.27, "ciudad"), ("AUH", "Abu Dabi", AE, 24.45, 54.38, "ciudad"), ("HTA", "Hatta", AE, 24.80, 56.13, "ciudad"),
        ("MCT", "Mascate", OM, 23.59, 58.41, "ciudad"), ("SUR", "Sur", OM, 22.57, 59.53, "ciudad"),
        ("WHB", "Desierto de Wahiba (Al Wasil)", OM, 22.45, 58.83, "ciudad"), ("NZW", "Nizwa", OM, 22.93, 57.53, "ciudad"),
        ("SLL", "Salalah", OM, 17.02, 54.09, "ciudad"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Fronteras ----------
    g["borders"] += [
        b("EG", JO, "Nuweiba – Áqaba (ferri)", "abierta", "fs_aqaba",
          "Dato dudoso: ferri diario de Arab Bridge Maritime (2-4 h, 56-105 € el pasajero), pero Ferryscanner no vende plaza para vehículos: "
          "pregunta en el puerto.", rel="baja"),
        b(JO, SA, "Durra (Áqaba – Haql)", "abierta", "jt_durra", "Reabierta tras obras en el lado saudí. Visado saudí también en la frontera (MAEC).",
          rel="media"),
        b(SA, AE, "Al Batha – Al Ghuwaifat", "abierta", "pf_sa", "El paso oficial entre los dos países, abierto las 24 horas. Dubái–Riad, unos 980 km.",
          rel="media"),
        b(SA, OM, "Rub al-Jali (Empty Quarter) – Ramlat Khaylah", "abierta", "sp_rk",
          "El único paso entre los dos países: 564 km de carretera por el desierto desde el cruce de Al Batha, abierta en diciembre de 2021. "
          "Lleva agua y combustible de sobra.", rel="media"),
        b(AE, OM, "Hatta – Al Wajajah", "abierta", "gn_om",
          "Otros pasos: Al Darah, Dibba, Khatmat Milaha y Mezyad. Al salir de los Emiratos, 35 AED; seguro omaní desde 106 AED (5 días).", rel="media"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_GOLFO_VER", "name": "Verano en el golfo Pérsico y Omán", "months": [4, 5, 6, 7, 8, 9], "countries": [OM, AE, SA],
                         "region": "", "level": "warn",
                         "text": "De abril a septiembre, 45-50 °C y a veces 80 % de humedad. En verano, lluvias del monzón y algún ciclón en el sur (Dhofar).",
                         "source": "maec_om", "source_name": SRC["maec_om"][0], "url": SRC["maec_om"][1], "consulted": HOY, "source_type": "A",
                         "status": "confirmado"})

    # ---------- Rutas base ----------
    g["routes"].append({"id": "R_JORDANIA", "name": "Jordania (Amán … mar Muerto … Petra … Wadi Rum … Áqaba … Amán)", "legs": [
        ["AMM", "DSE", "convencional"], ["DSE", "PTR", "convencional"], ["PTR", "WRM", "convencional"], ["WRM", "AQJ", "convencional"],
        ["AQJ", "AMM", "autopista"]],
        "days": {JO: 10}})
    g["routes"].append({"id": "R_OMAN", "name": "Emiratos y Omán (Dubái … Hatta … Mascate … Sur … Wahiba … Nizwa … Mascate)", "legs": [
        ["DXB", "HTA", "autopista"], ["HTA", "MCT", "convencional"], ["MCT", "SUR", "autopista"], ["SUR", "WHB", "pista"], ["WHB", "NZW", "convencional"],
        ["NZW", "MCT", "autopista"]],
        "days": {AE: 3, OM: 14}})

    # ---------- Seguridad ----------
    def safety(c, updated, summary):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated,
                          "consulted": HOY, "worst": "alto", "summary": AVISO + " " + summary, "status": "confirmado"}
    safety(JO, "2026-12-11", "Se desaconseja absolutamente ir a las fronteras con Siria e Irak (células terroristas) y cerca de bases militares. Evita "
           "manifestaciones. Drones solo con permiso previo. Policía 191, emergencias 911, bomberos 193.")
    safety(SA, "2026-12-04", "Fronteras terrestres abiertas. Alcohol prohibido (cárcel) y nada de cerdo; no fotografíes edificios oficiales ni a mujeres. "
           "Policía 999.")
    safety(AE, "2026-12-09", "País estable y seguro por dentro. Leyes muy duras: drogas (también el CBD), alcohol al volante, fotos de personas sin permiso. "
           "Algunos medicamentos con codeína están prohibidos. Policía 999, ambulancia 998, protección civil 997.")
    safety(OM, "2026-11-16", "No acampes ni conduzcas por los wadis (riadas de septiembre a marzo) y evita la acampada libre. Drones sin permiso: al menos 3 "
           "años de cárcel. Emergencias 9999.")
    g["HOY"] = prev
