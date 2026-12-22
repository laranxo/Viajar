# Resto de Oriente Medio para data/db.json: Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria y Yemen (elegido por Manu el 2026-12-22,
# «Resto de Oriente Medio»: solo datos y avisos de Exteriores, sin rutas). Lo llama tools/build_db.py con add(globals()). Mismo formato que
# tools/db_oriente_medio.py: cada dato con fuente, URL, fecha de consulta, tipo (A-F), fiabilidad y estado.
# Región «oriente_medio». El MAEC pide aplazar el viaje a Kuwait, Catar y Baréin, desaconseja Líbano salvo extrema necesidad y desaconseja
# por completo Israel, Irak, Siria y Yemen (este, «bajo cualquier circunstancia»). Sin mapas sin conexión: no hay rutas por estos países.

MAEC = "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc="
SRC = {
 "maec_kw": ("MAEC – Recomendaciones de viaje Kuwait (vigentes a 21-12-2026, act. 15-12-2026)", MAEC + "Kuwait", "A"),
 "maec_qa": ("MAEC – Recomendaciones de viaje Catar (vigentes a 22-12-2026, act. 09-12-2026)", MAEC + "Catar", "A"),
 "maec_bh": ("MAEC – Recomendaciones de viaje Baréin (vigentes a 20-12-2026, act. 04-12-2026)", MAEC + "Bahrein", "A"),
 "maec_lb": ("MAEC – Recomendaciones de viaje Líbano (vigentes a 22-12-2026, act. 14-12-2026)", MAEC + "Libano", "A"),
 "maec_il": ("MAEC – Recomendaciones de viaje Israel (vigentes a 21-12-2026, act. 11-12-2026)", MAEC + "Israel", "A"),
 "maec_iq": ("MAEC – Recomendaciones de viaje Irak (vigentes a 19-12-2026, act. 10-12-2026)", MAEC + "Irak", "A"),
 "maec_sy": ("MAEC – Recomendaciones de viaje Siria (vigentes a 22-12-2026, act. 14-12-2026)", MAEC + "Siria", "A"),
 "maec_ye": ("MAEC – Recomendaciones de viaje Yemen (vigentes a 22-12-2026, act. 05-02-2026)", MAEC + "Yemen", "A"),
 "bdi_ils": ("Banca d'Italia – Cambios de referencia del euro del 18-12-2026 (1 EUR = 3,5508 ILS; 1 EUR = 1,0704 USD)",
             "https://www.bancaditalia.it/compiti/operazioni-cambi/cambio/cambi_rif_20261218", "A"),
 "wp_bhd": ("Wikipedia – Dinar bareiní (fijo a 0,376 por dólar desde 2001)", "https://en.wikipedia.org/wiki/Bahraini_dinar", "E"),
 "wp_iqd": ("Wikipedia – Dinar iraquí (unos 1.310 por dólar, septiembre de 2024)", "https://en.wikipedia.org/wiki/Iraqi_dinar", "E"),
 "wp_syp": ("Wikipedia – Libra siria nueva (sin dos ceros desde el 01-01-2026; 111 por dólar el 05-01-2026)", "https://en.wikipedia.org/wiki/Syrian_pound", "E"),
 "wp_yer": ("Wikipedia – Rial yemení (dos cambios: Adén, unos 2.150 por dólar; Saná, unos 530; enero de 2025)", "https://en.wikipedia.org/wiki/Yemeni_rial", "E"),
 "yalla_gcc2": ("YallaMotor – Precios del combustible en el Golfo, diciembre de 2026", "https://www.yallamotor.com/news/gcc-fuel-prices-december-2026-56070", "D"),
 "gpp_il": ("GlobalPetrolPrices – Israel: gasóleo 6,77 ILS (09-02-2026) y gasolina 8,05 ILS (01-06-2026)",
            "https://www.globalpetrolprices.com/Israel/diesel_prices/", "D"),
 "gpp_lb": ("GlobalPetrolPrices – Líbano: gasóleo 115.700 LBP (04-05-2026) y gasolina 69.550 LBP (09-02-2026)",
            "https://www.globalpetrolprices.com/Lebanon/diesel_prices/", "D"),
 "gpp_sy": ("GlobalPetrolPrices – Siria: gasóleo 86,25 SYP (09-02-2026) y gasolina 95 a 118,76 SYP (13-04-2026)",
            "https://www.globalpetrolprices.com/Syria/diesel_prices/", "D"),
 "aj_ye_dsl": ("Al Jazeera – La guerra y el combustible dejan sin trabajo a los obreros yemeníes (29-07-2026)",
               "https://www.aljazeera.com/news/2026/7/29/yemen-construction-fuel-iran", "D"),
 "aj_ye_gas": ("Al Jazeera – La gasolina contaminada ahoga a los conductores yemeníes (20-11-2026)",
               "https://www.aljazeera.com/news/2026/11/20/contaminated-petrol-leaves-yemeni-drivers-struggling-to-make-ends-meet", "D"),
 "df_iq": ("DailyFuels – Irak: gasolina 849 IQD y gasóleo 288 IQD (21-12-2026)", "https://www.dailyfuels.com/iraq/", "D"),
 "ovc_il": ("OpenVan.camp – Importación temporal de vehículos en Israel (26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/israel", "E"),
 "ovc_lb": ("OpenVan.camp – Importación temporal de vehículos en el Líbano (26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/lebanon", "E"),
 "adc_gcc": ("Aduanas de Abu Dabi – Admisión temporal de vehículos extranjeros (norma común del Consejo de Cooperación del Golfo)",
             "https://www.adcustoms.gov.ae/-/media/Project/ADCustom/ADCustom/PDF/Temporary-Admission-for-foreign-motor.pdf", "A"),
 "lwp_kwiq": ("Lost With Purpose – La frontera de Kuwait con Irak en moto (enero de 2023, act. 26-09-2023)",
              "https://www.lostwithpurpose.com/kuwait-iraq-border-crossing/", "E"),
 "mon_iq": ("Mad or Nomad – Guía para viajar en moto por Irak (29-09-2023, comentarios hasta 2025)",
            "https://www.madornomad.com/motorcycle-travel-guide-iraq/", "E"),
 "nb_kw": ("Numbeo – Coste de la vida en Kuwait (ciudad), act. 27-01-2026", "https://www.numbeo.com/cost-of-living/in/Kuwait-City", "F"),
 "nb_iq": ("Numbeo – Coste de la vida en Irak, act. abril de 2025", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Iraq", "F"),
 "nb_sy": ("Numbeo – Coste de la vida en Damasco, act. 20-10-2025", "https://www.numbeo.com/cost-of-living/in/Damascus", "F"),
 "nb_ye": ("Numbeo – Coste de la vida en Yemen, act. 21-11-2026", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Yemen", "F"),
 "twh_kw": ("Travel with Hello – Kuwait: presupuesto de viaje (25-02-2026)", "https://www.travelwithhello.com/blog/kuwait-travel-budget-guide", "E"),
 "twh_lb": ("Travel with Hello – Líbano: presupuesto de viaje (26-02-2026)", "https://www.travelwithhello.com/blog/lebanon-travel-budget-guide", "E"),
 "twh_iq": ("Travel with Hello – Irak: presupuesto de viaje (25-02-2026)", "https://www.travelwithhello.com/blog/iraq-travel-budget-guide", "E"),
 "byt_qa": ("Budget Your Trip – Catar: gasto medio de los viajeros", "https://www.budgetyourtrip.com/qatar", "E"),
 "byt_bh": ("Budget Your Trip – Baréin: gasto medio de los viajeros", "https://www.budgetyourtrip.com/bahrain", "E"),
 "byt_il": ("Budget Your Trip – Israel: gasto medio de los viajeros", "https://www.budgetyourtrip.com/israel", "E"),
 "wv_dam": ("Wikivoyage – Damasco (dónde dormir)", "https://en.wikivoyage.org/wiki/Damascus", "E"),
 "kayak_ye": ("Kayak – Hoteles en Yemen (precio medio de las dos últimas semanas, 17-12-2026)", "https://www.kayak.com/Yemen-Hotels.268.dc.html", "E"),
 "iveco_dl": ("IVECO – Dealer Locator (buscador oficial de concesionarios)", "https://dealerlocator.iveco.com", "A"),
}
HOY = "2026-12-22"
KW, QA, BH, LB, IL, IQ, SY, YE = "KW", "QA", "BH", "LB", "IL", "IQ", "SY", "YE"
REG = "oriente_medio"
COUNTRIES = {KW: {"name": "Kuwait", "cur": "KWD", "region": REG}, QA: {"name": "Catar", "cur": "QAR", "region": REG},
             BH: {"name": "Baréin", "cur": "BHD", "region": REG}, LB: {"name": "Líbano", "cur": "LBP", "region": REG},
             IL: {"name": "Israel", "cur": "ILS", "region": REG}, IQ: {"name": "Irak", "cur": "IQD", "region": REG},
             SY: {"name": "Siria", "cur": "SYP", "region": REG}, YE: {"name": "Yemen", "cur": "YER", "region": REG}}
EUR_USD = 1.0704  # BCE, 18-12-2026
COMIDA = "Estimado como 1,5 veces una comida en restaurante barato ({}): una comida fuera y compra para el resto del día."
COTA = "Dato dudoso: sin precio de camping con fuente, se toma el del hotel como cota alta para que el presupuesto no lo dé por gratis."
ISRAEL = "Te pueden negar la entrada si llevas sellos o visados de Israel en el pasaporte."


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)
    usd = lambda x: str(x).replace(".", ",")

    # ---------- Moneda ----------
    d(KW, "economia", "fx_eur", "Tipo de cambio (KWD por 1 EUR)", 0.349, "KWD/EUR", "KWD", "maec_kw", "estimado", "media",
      "Cambio del MAEC del 08-11-2026 (1 KWD = 2,91 €). Se actualiza solo al abrir la app con conexión.")
    for c, rate, cur, src, note in [
            (QA, 3.64, "QAR", "maec_qa", "Cambio fijo con el dólar (MAEC)"), (BH, 0.376, "BHD", "wp_bhd", "Cambio fijo con el dólar desde 2001"),
            (LB, 89500, "LBP", "maec_lb", "Cambio de referencia del MAEC; se paga sobre todo en dólares"),
            (IQ, 1310, "IQD", "wp_iqd", "Dato dudoso: cambio de 2024"), (SY, 111, "SYP", "wp_syp", "Libra nueva, sin dos ceros desde 2026; dato dudoso"),
            (YE, 2150, "YER", "wp_yer", "Dato dudoso: cambio de Adén de enero de 2025; en Saná, unos 530 rials por dólar")]:
        dud = "Dato dudoso" in note
        x = rate * EUR_USD
        val = round(x, 4) if rate < 10 else round(x, 2) if rate < 1000 else int(round(x))
        shown = usd(rate) if rate < 1000 else f"{rate:,}".replace(",", ".")
        live = "No se actualiza solo: los servicios de cambio dan otro." if c in (SY, YE) else "Se actualiza solo al abrir la app con conexión."
        d(c, "economia", "fx_eur", f"Tipo de cambio ({cur} por 1 EUR)", val, f"{cur}/EUR", cur, src, "estimado", "baja" if dud else "media",
          f"{note}: 1 USD = {shown} {cur}, por el del euro del 18-12-2026 (BCE). {live}")
    d(IL, "economia", "fx_eur", "Tipo de cambio (ILS por 1 EUR)", 3.5508, "ILS/EUR", "ILS", "bdi_ils", "confirmado", "alta",
      "Cambio de referencia del BCE del 18-12-2026. Se actualiza solo al abrir la app con conexión.")
    d(KW, "economia", "divisas", "Dinero en frontera", "Declarar más de 3.000 KWD en moneda, divisas u oro", "", "", "maec_kw", "confirmado", "alta",
      "Se aceptan tarjetas internacionales.")
    d(BH, "economia", "divisas", "Dinero en frontera", "Sin límites de entrada ni salida de divisas", "", "", "maec_bh", "confirmado", "alta", "")
    d(IL, "economia", "divisas", "Dinero en frontera", "Declarar más de 80.000 ILS", "", "", "maec_il", "confirmado", "alta", "")
    d(LB, "economia", "divisas", "Dinero en frontera", "Lleva dólares en efectivo: cambia solo poco a libras", "", "", "maec_lb", "confirmado", "alta",
      "Pregunta a tu banco antes si tu tarjeta sirve en los cajeros.")
    d(IQ, "economia", "divisas", "Dinero en frontera", "Lleva dólares o euros en efectivo: casi nadie acepta tarjeta", "", "", "maec_iq", "confirmado", "alta",
      "Los cajeros sí dan efectivo.")
    d(SY, "economia", "divisas", "Dinero en frontera", "Sin tarjetas: solo efectivo, en libras o dólares", "", "", "maec_sy", "confirmado", "alta",
      "No hace falta declarar divisas al entrar.")
    d(YE, "economia", "divisas", "Dinero en frontera", "Lleva dólares: billetes de 100 sin franja azul anteriores a 1997, no los cambian", "", "", "maec_ye",
      "confirmado", "alta", "")

    # ---------- Combustible ----------
    fuel = [(KW, 0.115, 0.105, "KWD", "yalla_gcc2", "Precio de diciembre de 2026.", "Precio de diciembre de 2026, sin confirmar."),
            (QA, 2.05, 2.10, "QAR", "yalla_gcc2", "Precio de diciembre de 2026.", "Precio de diciembre de 2026."),
            (BH, 0.260, 0.277, "BHD", "yalla_gcc2", "Precio de diciembre de 2026.", "Precio de diciembre de 2026."),
            (IL, 6.77, 8.05, "ILS", "gpp_il", "Precio del 09-02-2026.", "Precio del 01-06-2026."),
            (IQ, 288, 849, "IQD", "df_iq", "Precio del 21-12-2026.", "Precio del 21-12-2026."),
            (SY, 86.25, 118.755, "SYP", "gpp_sy", "Precio del 09-02-2026, en libras nuevas.", "Precio del 13-04-2026, en libras nuevas.")]
    for c, dsl, gas, cur, src, nd, ng in fuel:
        d(c, "combustible", "gasoleo", "Gasóleo (precio por litro)", dsl, "/l", cur, src, "estimado", "media", nd)
        d(c, "combustible", "gasolina", "Gasolina 95 (precio por litro)", gas, "/l", cur, src, "estimado", "media", ng)
    d(LB, "combustible", "gasoleo", "Gasóleo (precio por litro)", 115700, "/l", "LBP", "gpp_lb", "estimado", "baja",
      "Dato dudoso: precio del 04-05-2026, que cambia cada semana. El MAEC avisa de que puede faltar combustible.")
    d(LB, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 69550, "/l", "LBP", "gpp_lb", "estimado", "baja",
      "Dato dudoso: precio del 09-02-2026, más barato que el gasóleo de mayo.")
    # Yemen tiene dos cambios: los precios, en dólares, como los da Al Jazeera
    d(YE, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.5, "/l", "USD", "aj_ye_dsl", "estimado", "baja",
      "Dato dudoso: 45.000 rials los 20 litros (unos 30 USD) en las zonas del Gobierno, en julio de 2026; en Saná, 9.500 rials (unos 18 USD).")
    d(YE, "combustible", "gasolina", "Gasolina (precio por litro)", 1.05, "/l", "USD", "aj_ye_gas", "estimado", "baja",
      "Dato dudoso: 11.400 rials los 20 litros (unos 21 USD) en Saná, noviembre de 2026.")

    # ---------- Visado (pasaporte español) ----------
    def visa(c, txt, cost, cur, src, days, note="", status="confirmado", rel="alta", dsrc=None):
        d(c, "visados", "visado", "Visado", txt, "", "", src, status, rel, note, nat="ES")
        if cost is None:
            P(c, "visados", "coste", "Coste del visado", "", cur, "Sin precio con fuente.", nat="ES")
        else:
            d(c, "visados", "coste", "Coste del visado", cost, "", cur, src, status, rel, "", nat="ES")
        if days:
            d(c, "visados", "dias_max", "Estancia máxima", days, "días", "", dsrc or src, status, rel, "", nat="ES")
    visa(KW, "Sí: a la llegada o por internet", 3, "KWD", "maec_kw", 90, "Los visados de turista no permiten trabajar.")
    visa(QA, "No: permiso de entrada gratis a la llegada, 90 días (pasaporte)", 0, "QAR", "maec_qa", 90,
         "Más de 30 días: seguro médico obligatorio, desde 50 QAR. Dato dudoso: el MAEC no da los días; 90 son los que da Wikipedia al pasaporte español.",
         dsrc="wiki_visa_es", status="estimado", rel="media")
    visa(BH, "Sí: por internet (evisa.gov.bh) o en la frontera; dos semanas, prorrogables otras dos", None, "BHD", "maec_bh", 14)
    visa(LB, "Sí: sello gratis de un mes a la llegada al aeropuerto de Beirut; desde Siria por tierra, en general 48 horas", 0, "LBP", "maec_lb", 30,
         "Si te quedas más, multa.")
    visa(IL, "No, hasta 90 días (pasaporte); antes, la autorización electrónica ETA-IL", 25, "ILS", "maec_il", 90,
         "La ETA-IL vale 2 años o hasta que caduque el pasaporte. Comprueba en la web oficial si sigue en vigor.")
    visa(IQ, "Sí, por internet antes de viajar (aplicación oficial); el Kurdistán tiene el suyo, a la llegada, que no vale para el resto de Irak", 160, "USD", "maec_iq", 60,
         "Dato dudoso: el MAEC da unos 160 USD; Mad or Nomad (2023), 75 USD y 60 días para Irak federal, y 70 USD y 30 días para el Kurdistán. "
         "El visado del Kurdistán no vale para el resto de Irak.", status="estimado", rel="baja", dsrc="mon_iq")
    visa(SY, "Sí: visado electrónico (evisa.sy) o a la llegada", None, "USD", "maec_sy", 15,
         "Pasados 15 días hay que presentarse a la policía.")
    visa(YE, "Sí, antes de viajar en una embajada de Yemen: no se da en el aeropuerto", None, "USD", "maec_ye", None,
         "Cada día de más, 150 rials. " + ISRAEL)

    # ---------- Aduanas ----------
    gcc = ("Con Carnet de Passages, 6 meses; sin él, 3 meses y un depósito igual a los aranceles (norma común del Golfo)")
    for c, extra in ((KW, "Para ir a Irak por Abdali hace falta un permiso verde gratis de la oficina de puertos, cerca del aeropuerto (Lost With Purpose, 2023)."),
                     (QA, "Se entra por Arabia Saudí (Abu Samra)."), (BH, "Se entra por Arabia Saudí (puente del rey Fahd).")):
        d(c, "aduanas", "importacion", "Importación temporal del vehículo", gcc, "", "", "adc_gcc", "estimado", "media",
          "La norma es común a los países del Golfo; el documento es de las aduanas de Abu Dabi. Seguro del país para todo el tiempo. " + extra)
        d(c, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "adc_gcc", "estimado", "media", "Con Carnet; sin él, 90 días.")
    d(LB, "aduanas", "importacion", "Importación temporal del vehículo", "3 meses sin Carnet, prorrogables otros 3", "", "", "ovc_lb", "estimado", "baja",
      "Dato dudoso: solo se llega por Siria. El MAEC desaconseja el viaje salvo extrema necesidad.")
    d(LB, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "ovc_lb", "estimado", "baja", "")
    d(IL, "aduanas", "importacion", "Importación temporal del vehículo", "Sin Carnet: 90 días por entrada, prorrogables hasta un año", "", "", "ovc_il",
      "estimado", "media", "Se entra por Jordania. " + "Con sellos de Israel, otros países de la zona pueden negarte la entrada.")
    d(IL, "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "ovc_il", "estimado", "media", "Por entrada.")
    d(IQ, "aduanas", "importacion", "Importación temporal del vehículo", "Carnet de Passages oficialmente obligatorio; papeles de importación de unos 100 USD",
      "", "", "lwp_kwiq", "estimado", "baja",
      "Dato dudoso: viajeros de 2023 cuentan que no les pidieron el Carnet; al salir, 38.000 IQD por vehículo. El MAEC habla de una autorización de "
      "importación y de vehículos de menos de dos años, que es para importarlos.")
    P(IQ, "aduanas", "dias_max", "Días máximos del vehículo", "días", "", "Sin dato con fuente.")
    for c in (SY, YE):
        P(c, "aduanas", "importacion", "Importación temporal del vehículo", "", "", "Sin dato con fuente: el MAEC desaconseja el viaje.")

    # ---------- Seguro ----------
    for c in (KW, QA, BH, LB, IQ, SY, YE):
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "race_cv", "estimado", "alta",
          "No está en el sistema de la Carta Verde: hay que comprar un seguro del país en la frontera o antes.")
    d(IL, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "estimado", "media",
      "Israel está en el sistema de la Carta Verde si «IL» no está tachado en la tuya.")
    d(KW, "seguros", "coste", "Seguro kuwaití en la frontera (1 semana)", 6, "/7 días", "KWD", "lwp_kwiq", "estimado", "baja",
      "Dato dudoso: lo pagó un motorista en enero de 2023.")
    for c, cur in ((QA, "QAR"), (BH, "BHD"), (LB, "USD"), (IL, "ILS"), (SY, "USD"), (YE, "USD")):
        P(c, "seguros", "coste", "Seguro en la frontera", "", cur, "Sin precio con fuente.")
    d(IQ, "seguros", "coste", "Seguro iraquí (30 días)", 30, "/30 días", "USD", "mon_iq", "estimado", "baja",
      "Dato dudoso: entrando por Jordania (2023); en otras fronteras no lo venden ni lo piden. Lleva dinero para un accidente.")

    # ---------- Carreteras ----------
    d(KW, "carreteras", "peajes", "Peajes y normas", "Siniestralidad muy alta; con multas pendientes no puedes salir del país", "", "", "maec_kw",
      "estimado", "media", "Mira tus multas en la aplicación Sahel. En el desierto quedan zonas minadas: no salgas de las pistas conocidas.")
    d(QA, "carreteras", "peajes", "Peajes y normas", "Permiso español 7 días; con el internacional, 6 meses", "", "", "maec_qa", "confirmado", "alta",
      "Conducir sin permiso válido: de 1 mes a 3 años de cárcel. Con multas pendientes no puedes salir del país. Al desierto, solo en 4x4 y con otro coche.")
    d(BH, "carreteras", "peajes", "Peajes y normas", "El MAEC no da normas de conducción", "", "", "maec_bh", "estimado", "baja",
      "Tráfico: 199.")
    d(LB, "carreteras", "peajes", "Peajes y normas", "Permiso internacional; siniestralidad diez veces la de España", "", "", "maec_lb", "confirmado", "alta",
      "Carreteras en mal estado, poca luz y pocas señales; muchos controles militares: baja la ventanilla y haz caso. El GPS puede fallar por "
      "interferencias.")
    d(IL, "carreteras", "peajes", "Peajes y normas", "No se canjea el permiso español: vale el extranjero para estancias cortas", "", "", "maec_il",
      "confirmado", "alta", "No vayas por las carreteras 10 y 12, junto a Egipto (MAEC).")
    d(IQ, "carreteras", "peajes", "Peajes y normas", "Permiso nacional o internacional; muchos controles militares", "", "", "maec_iq", "estimado", "media",
      "Los controles son lentos; una nota en árabe que explique el viaje ayuda (Mad or Nomad).")
    d(SY, "carreteras", "peajes", "Peajes y normas", "El MAEC desaconseja viajar", "", "", "maec_sy", "confirmado", "alta", "")
    d(YE, "carreteras", "peajes", "Peajes y normas", "El MAEC desaconseja viajar bajo cualquier circunstancia", "", "", "maec_ye", "confirmado", "alta", "")

    # ---------- Coste de vida ----------
    vida = [  # país, comida, hotel, moneda, fuente comida, nota comida, fuente hotel, nota hotel
        (KW, 6, 35, "KWD", "nb_kw", COMIDA.format("4 KWD, rango 1,5-7,5, Numbeo 27-01-2026"), "twh_kw",
         "Dato dudoso: hotel económico, de 20 a 35 USD (Travel with Hello, 2026); de gama media, de 65 a 115."),
        (QA, 369, 869, "QAR", "byt_qa", "Gasto medio de los viajeros, sin fecha.", "byt_qa", "Gasto medio de los viajeros, sin fecha."),
        (BH, 35, 50, "BHD", "byt_bh", "Gasto medio de los viajeros, sin fecha.", "byt_bh", "Gasto medio de los viajeros, sin fecha."),
        (LB, 22, 50, "USD", "twh_lb", "Dato dudoso: de 15 a 30 USD al día con poco presupuesto (Travel with Hello, 2026).", "twh_lb",
         "Dato dudoso: pensión o hotel sencillo, de 30 a 70 USD."),
        (IL, 125, 521, "ILS", "byt_il", "Gasto medio de los viajeros, sin fecha.", "byt_il", "Gasto medio de los viajeros, sin fecha."),
        (IQ, 9750, 45000, "IQD", "nb_iq", COMIDA.format("6.500 IQD, rango 3.000-13.000, Numbeo abr-2025"), "twh_iq",
         "Dato dudoso: habitación sencilla y limpia en Bagdad, de 25.000 a 45.000 IQD (Travel with Hello, 2026)."),
        (SY, 12, 55, "USD", "nb_sy", COMIDA.format("8 USD, rango 2,5-14, Numbeo 20-10-2025"), "wv_dam",
         "Dato dudoso: habitación doble con desayuno en el Sultan Hotel de Damasco (Wikivoyage, sin fecha)."),
        (YE, 2920, 84, "YER", "nb_ye", COMIDA.format("1.946 YER, rango 943-4.000, Numbeo 21-11-2026") + " Dato dudoso: Yemen tiene dos cambios.", "kayak_ye",
         "Dato dudoso: precio medio de Kayak, en dólares."),
    ]
    for c, food, hotel, cur, fs, fn, hs, hn in vida:
        hcur = "USD" if c in (KW, YE) else cur  # los hoteles de Kuwait y Yemen, en dólares como en su fuente
        d(c, "vida", "comida_pp_dia", "Comida por persona y día", food, "/persona/día", cur, fs, "estimado", "baja", fn)
        d(c, "vida", "hotel_noche", "Hotel, habitación doble por noche", hotel, "/noche", hcur, hs, "estimado", "baja", hn)
        d(c, "vida", "camping_noche", "Pernocta por noche (sin camping con precio: hotel)", hotel, "/noche", hcur, hs, "estimado", "baja", COTA)

    # ---------- Mantenimiento ----------
    for c in COUNTRIES:
        d(c, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin concesionario con fuente: búscalo en el buscador oficial de IVECO", "", "",
          "iveco_dl", "estimado", "baja", "También puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    # ---------- Fronteras ----------
    g["borders"] += [
        b("SA", QA, "Salwa – Abu Samra", "abierta", "maec_qa", "La única frontera terrestre de Catar. El MAEC pide aplazar el viaje.", rel="media"),
        b("SA", BH, "Puente del rey Fahd", "abierta", "maec_bh", "Abierta, con incidencias a diario. El MAEC pide aplazar el viaje.", rel="media"),
        b("SA", KW, "Al Khafji – Nuwaiseeb", "abierta", "maec_kw",
          "Dato dudoso: el MAEC no habla de esta frontera; es el paso de la costa con Arabia Saudí. El MAEC pide aplazar el viaje.", rel="baja"),
        b(KW, IQ, "Abdali – Safwan", "restringida", "maec_iq",
          "El MAEC desaconseja completamente viajar a Irak. En 2023 abría hacia las 9:00, todos los días menos el viernes (Lost With Purpose).", rel="baja"),
        b("JO", IL, "Puente Sheikh Hussein y Áqaba – Eilat", "restringida", "maec_il",
          "Abiertas, pero el MAEC desaconseja completamente viajar a Israel. " + ISRAEL, rel="media"),
        b("EG", IL, "Taba", "restringida", "maec_il", "El MAEC pide no ir por tierra a Taba ni a Santa Catalina.", rel="media"),
        b(IL, LB, "Frontera de Israel con el Líbano", "cerrada", "maec_il", "No te acerques: el MAEC lo desaconseja.", rel="alta"),
        b(IL, SY, "Altos del Golán", "cerrada", "maec_il", "No te acerques: el MAEC lo desaconseja.", rel="alta"),
        b(SY, LB, "Masnaa (Damasco – Beirut)", "restringida", "maec_lb",
          "Por tierra, el visado libanés suele ser de 48 horas. El MAEC desaconseja ir a Siria y a la Bekaa al este de la carretera Masnaa–Rachaiya.", rel="media"),
        b("JO", SY, "Jaber – Nasib", "restringida", "maec_sy", "El MAEC desaconseja totalmente el sur de Siria y las zonas de frontera.", rel="media"),
        b("JO", IQ, "Karameh – Trebil", "restringida", "maec_iq", "El MAEC desaconseja completamente viajar a Irak; Anbar, riesgo muy alto.", rel="media"),
        b("TR", IQ, "Habur – Ibrahim Khalil (Kurdistán)", "restringida", "maec_iq",
          "La frontera con Turquía es de riesgo muy alto (MAEC); al otro lado, el Kurdistán es de riesgo medio. El visado del Kurdistán no vale para el "
          "resto de Irak.", rel="media"),
        b("TR", SY, "Frontera de Turquía con Siria", "restringida", "maec_sy", "El MAEC desaconseja totalmente las zonas de frontera.", rel="media"),
        b("IR", IQ, "Frontera de Irán con Irak", "restringida", "maec_iq", "Riesgo muy alto según el MAEC.", rel="media"),
        b("SA", YE, "Frontera de Arabia Saudí con Yemen", "cerrada", "maec_ye", "El MAEC desaconseja viajar a Yemen bajo cualquier circunstancia.", rel="media"),
        b("OM", YE, "Frontera de Omán con Yemen", "cerrada", "maec_ye", "El MAEC desaconseja viajar a Yemen bajo cualquier circunstancia.", rel="media"),
    ]

    # ---------- Seguridad ----------
    def safety(c, updated, worst, summary):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated,
                          "consulted": HOY, "worst": worst, "summary": summary, "status": "confirmado"}
    aplazar = "El MAEC aconseja aplazar el viaje: por el conflicto regional, todas las zonas son de riesgo."
    safety(KW, "2026-12-15", "alto", aplazar + " Evita las fronteras, las islas de acceso restringido y los desiertos minados; riesgo medio en Al Jahra, "
           "Sulaibiya, Jleeb Al Shuyoukh y Umm al Haimam. Alcohol y cerdo, prohibidos. Emergencias 112.")
    safety(QA, "2026-12-09", "alto", aplazar + " Alcohol y cerdo, prohibidos aunque vengan del duty free; medicamentos con estupefacientes, con receta "
           "traducida y legalizada. Emergencias 999.")
    safety(BH, "2026-12-04", "alto", aplazar + " Hay zonas prohibidas, señalizadas. Tráfico de drogas: hasta pena de muerte. Emergencias 999, tráfico 199.")
    safety(LB, "2026-12-14", "extremo", "El MAEC desaconseja el viaje salvo extrema necesidad. Evita el sur de Beirut (salvo la carretera 51 al aeropuerto), "
           "todo al sur del río Zahrani, la Bekaa al este de la carretera Masnaa–Rachaiya, Baalbek-Hermel, partes de Trípoli y de Akkar y los campamentos "
           "palestinos. Drones, solo con permiso del Ministerio de Defensa. Emergencias 112, Cruz Roja 140, bomberos 175.")
    safety(IL, "2026-12-11", "extremo", "El MAEC desaconseja completamente viajar a Israel. Nada de ir a la frontera con Gaza (precaución a menos de 40 km), "
           "ni acercarse a las de Siria y el Líbano; por tierra, ni Taba ni Santa Catalina. Policía 100, ambulancia 101, bomberos 102.")
    safety(IQ, "2026-12-10", "extremo", "El MAEC desaconseja completamente viajar a Irak: todas las zonas son de riesgo. Riesgo muy alto en Diyala, Anbar, "
           "Salahadin, las zonas en disputa cerca de Kirkuk y las fronteras con Turquía e Irán; el Kurdistán, riesgo medio, aunque ha habido ataques con "
           "drones cerca de Erbil. Policía 104, ambulancia 150, bomberos 115.")
    safety(SY, "2026-12-14", "extremo", "El MAEC desaconseja viajar a Siria hasta nuevo aviso, y totalmente el sur y las zonas de frontera. Al salir revisan "
           "el equipaje por las antigüedades. Emergencia consular +963 933 319 700.")
    safety(YE, "2026-02-05", "extremo", "El MAEC desaconseja el viaje bajo cualquier circunstancia, también a Socotra, y pide a los españoles que salgan "
           "cuanto antes. La embajada en Saná está cerrada. Emergencia consular (El Cairo) +20 122 318 3783.")
    g["HOY"] = prev
