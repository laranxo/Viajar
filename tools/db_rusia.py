# Rusia, Bielorrusia y Ucrania para data/db.json (último lote, elegido por Manu el 2026-12-22: «Sí, con datos y avisos»: sin rutas).
# Lo llama tools/build_db.py con add(globals()). Mismo formato que tools/db_oriente_resto.py: cada dato con fuente, URL, fecha de consulta,
# tipo (A-F), fiabilidad y estado. Región «este», con Moldavia, Rumanía y los Bálticos.
# El MAEC pide valorar no viajar a Rusia, viajar con precaución en Bielorrusia (sin acercarse a las fronteras) y no viajar a Ucrania bajo
# ninguna circunstancia. La UE prohíbe sacar hacia Rusia y Bielorrusia turismos de más de 1.900 cm³, híbridos y eléctricos (Reglamento
# 833/2014, anexo XXIII): Lituania los devuelve en la frontera. Sin mapas de Hugging Face nuevos: no hay rutas por estos países.

MAEC = "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc="
SRC = {
 "maec_ru": ("MAEC – Recomendaciones de viaje Rusia (vigentes a 22-12-2026, act. 08-06-2026)", MAEC + "Rusia", "A"),
 "maec_by": ("MAEC – Recomendaciones de viaje Bielorrusia (vigentes a 22-12-2026, act. 29-10-2026)", MAEC + "Bielorrusia", "A"),
 "maec_ua": ("MAEC – Recomendaciones de viaje Ucrania (vigentes a 22-12-2026, act. 04-12-2026)", MAEC + "Ucrania", "A"),
 "cbr_rub": ("Banco de Rusia – Cambio oficial del 22-12-2026 (1 EUR = 89,0695 RUB)", "https://www.cbr.ru/eng/currency_base/daily/", "A"),
 "gpp_by": ("GlobalPetrolPrices – Bielorrusia: gasóleo 2,60 BYN (12-01-2026, 0,89 USD) y gasolina 2,60 BYN (19-01-2026)",
            "https://www.globalpetrolprices.com/Belarus/diesel_prices/", "D"),
 "gpp_ua": ("GlobalPetrolPrices – Ucrania: gasóleo 105,81 UAH (26-10-2026) y gasolina 95 a 63,02 UAH (09-02-2026)",
            "https://www.globalpetrolprices.com/Ukraine/diesel_prices/", "D"),
 "rb_ru": ("Russiable – Conducir hasta Rusia con tu coche (act. 19-12-2026)", "https://russiable.com/driving-to-russia/", "E"),
 "rb_fronteras": ("Russiable – Fronteras de Rusia: por dónde se entra hoy (fronteras a 04-12-2026)", "https://russiable.com/russia-borders/", "E"),
 "rb_by": ("Russiable – Conducir hasta Bielorrusia (19-12-2026)", "https://russiable.com/driving-to-belarus/", "E"),
 "nb_msk": ("Numbeo – Coste de la vida en Moscú (sin fecha)", "https://www.numbeo.com/cost-of-living/in/Moscow", "F"),
 "byt_ru": ("Budget Your Trip – Rusia: gasto medio de los viajeros (act. 16-01-2019)", "https://www.budgetyourtrip.com/russia", "E"),
 "byt_by": ("Budget Your Trip – Bielorrusia: gasto medio de los viajeros", "https://www.budgetyourtrip.com/belarus", "E"),
 "twh_ua": ("Travel with Hello – Ucrania: presupuesto de viaje (11-05-2026)", "https://www.travelwithhello.com/blog/ukraine-travel-budget-guide", "E"),
 "iveco_dl2": ("IVECO – Dealer Locator (buscador oficial de concesionarios)", "https://dealerlocator.iveco.com", "A"),
}
HOY = "2026-12-22"
RU, BY, UA = "RU", "BY", "UA"
REG = "este"
COUNTRIES = {RU: {"name": "Rusia", "cur": "RUB", "region": REG}, BY: {"name": "Bielorrusia", "cur": "BYN", "region": REG},
             UA: {"name": "Ucrania", "cur": "UAH", "region": REG}}
EUR_USD = 1.0704  # BCE, 18-12-2026
SANCION = ("La UE prohíbe sacar hacia Rusia y Bielorrusia turismos de gasolina o gasóleo de más de 1.900 cm³, híbridos y eléctricos (Reglamento "
           "833/2014, anexo XXIII): Lituania los devuelve en la frontera. Dato dudoso para camiones y autocaravanas: pregúntalo en la aduana de salida.")
COMIDA = "Estimado como 1,5 veces una comida en restaurante barato ({}): una comida fuera y compra para el resto del día."
COTA = "Dato dudoso: sin precio de camping con fuente, se toma el del hotel como cota alta para que el presupuesto no lo dé por gratis."


def add(g):
    d, b, P = g["d"], g["b"], g["P"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d() y b() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    d(RU, "economia", "fx_eur", "Tipo de cambio (RUB por 1 EUR)", 89.0695, "RUB/EUR", "RUB", "cbr_rub", "confirmado", "media",
      "Cambio oficial del Banco de Rusia del 22-12-2026; el BCE no publica el del rublo desde 2022. Se actualiza solo al abrir la app con conexión.")
    d(BY, "economia", "fx_eur", "Tipo de cambio (BYN por 1 EUR)", round(2.60 / 0.89 * EUR_USD, 2), "BYN/EUR", "BYN", "gpp_by", "estimado", "baja",
      "Dato dudoso: sale del precio del gasóleo de enero de 2026 en rublos bielorrusos y en dólares (unos 2,92 BYN por dólar), por el del euro del 18-12-2026 "
      "(BCE). Se actualiza solo al abrir la app con conexión.")
    d(UA, "economia", "fx_eur", "Tipo de cambio (UAH por 1 EUR)", 49.99, "UAH/EUR", "UAH", "maec_ua", "estimado", "media",
      "Cambio del MAEC de noviembre de 2026; en las casas de cambio, en torno a un 10 % más. Se actualiza solo al abrir la app con conexión.")
    d(RU, "economia", "divisas", "Dinero en frontera", "Sin tarjetas Visa, Mastercard ni American Express: lleva efectivo", "", "", "maec_ru", "confirmado",
      "alta", "Hay que declarar más de 10.000 USD; con más de 100.000, papeles que digan de dónde salen.")
    d(BY, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD", "", "", "maec_by", "confirmado", "alta",
      "Euros y dólares se cambian sin problema en oficinas autorizadas; las tarjetas suelen funcionar en los sitios grandes.")
    d(UA, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 €", "", "", "maec_ua", "confirmado", "alta",
      "Lleva billetes pequeños. Guarda las facturas de lo que compres.")

    # ---------- Combustible ----------
    d(RU, "combustible", "gasoleo", "Gasóleo (precio por litro)", 87, "/l", "RUB", "rb_ru", "estimado", "media", "Precio de octubre de 2026.")
    d(RU, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 79, "/l", "RUB", "rb_ru", "estimado", "media",
      "Precio de octubre de 2026; la de 92, unos 73.")
    d(BY, "combustible", "gasoleo", "Gasóleo (precio por litro)", 2.60, "/l", "BYN", "gpp_by", "estimado", "media", "Precio del 12-01-2026.")
    d(BY, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 2.60, "/l", "BYN", "gpp_by", "estimado", "media", "Precio del 19-01-2026.")
    d(UA, "combustible", "gasoleo", "Gasóleo (precio por litro)", 105.81, "/l", "UAH", "gpp_ua", "estimado", "baja",
      "Dato dudoso: precio del 26-10-2026, mucho más caro que la gasolina de febrero.")
    d(UA, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 63.02, "/l", "UAH", "gpp_ua", "estimado", "baja", "Dato dudoso: precio del 09-02-2026.")

    # ---------- Visado (pasaporte español) ----------
    d(RU, "visados", "visado", "Visado", "Sí: visado electrónico por internet, una entrada y 30 días; solo por los pasos de la lista", "", "", "maec_ru",
      "confirmado", "alta", "No vale para entrar por Bielorrusia ni por Noruega (Storskog), ni por Kazajistán: ahí hace falta visado del consulado (Russiable).",
      nat="ES")
    P(RU, "visados", "coste", "Coste del visado", "", "USD", "Sin precio con fuente.", nat="ES")
    d(RU, "visados", "dias_max", "Estancia máxima", 30, "días", "", "rb_ru", "estimado", "media", "Con el visado electrónico.", nat="ES")
    d(BY, "visados", "visado", "Visado", "No, hasta 30 días (pasaporte) hasta el 31-12-2026", "", "", "maec_by", "confirmado", "alta",
      "Registro en los 5 primeros días laborables (o en portal.gov.by), salvo estancias de menos de 5 días. Comprueba si sigue después de 2026.", nat="ES")
    d(BY, "visados", "coste", "Coste del visado", 0, "", "BYN", "maec_by", "confirmado", "alta", "", nat="ES")
    d(BY, "visados", "dias_max", "Estancia máxima", 30, "días", "", "maec_by", "confirmado", "alta", "", nat="ES")
    d(UA, "visados", "visado", "Visado", "No, hasta 90 días en 180 (pasaporte; el DNI no vale)", "", "", "maec_ua", "confirmado", "alta",
      "Piden demostrar medios: unos 300 € y 50 € más por día.", nat="ES")
    d(UA, "visados", "coste", "Coste del visado", 0, "", "UAH", "maec_ua", "confirmado", "alta", "", nat="ES")
    d(UA, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_ua", "confirmado", "alta", "", nat="ES")
    d(UA, "visados", "ventana", "Periodo en el que se suman las estancias", 180, "días", "", "maec_ua", "confirmado", "alta", "", nat="ES")

    # ---------- Aduanas ----------
    d(RU, "aduanas", "importacion", "Importación temporal del vehículo", "Declaración en la aduana al entrar; hasta un año, y sale contigo", "", "",
      "rb_ru", "estimado", "media", SANCION)
    P(RU, "aduanas", "dias_max", "Días máximos del vehículo", "días", "", "Hasta un año según Russiable; sin días exactos con fuente.")
    d(BY, "aduanas", "importacion", "Importación temporal del vehículo", "Declaración en la aduana; hasta un año, aunque suelen dar 6 meses", "", "",
      "rb_by", "estimado", "media", "No lo puedes vender ni dejar a un residente. " + SANCION)
    d(BY, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "rb_by", "estimado", "media", "Lo que suelen dar al principio; hasta un año.")
    d(UA, "aduanas", "importacion", "Importación temporal del vehículo", "Con la Carta Verde válida para Ucrania o un seguro ucraniano", "", "",
      "maec_ua", "estimado", "media", "El MAEC recomienda no viajar a Ucrania bajo ninguna circunstancia.")
    P(UA, "aduanas", "dias_max", "Días máximos del vehículo", "días", "", "Sin dato con fuente.")

    # ---------- Seguro ----------
    d(RU, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "rb_ru", "estimado", "media",
      "Desde 2023 no vale: hay que comprar el seguro ruso (OSAGO), desde 5 días.")
    d(RU, "seguros", "coste", "Seguro ruso OSAGO (1 mes)", 6000, "/30 días", "RUB", "rb_ru", "estimado", "baja",
      "Dato dudoso: de 3.000 a 6.000 rublos un coche normal; las aseguradoras rusas no aceptan tarjetas extranjeras.")
    d(BY, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "rb_by", "estimado", "media", "Hay que comprar el seguro bielorruso en la frontera.")
    d(BY, "seguros", "coste", "Seguro bielorruso en la frontera (1 mes)", 186.30, "/30 días", "BYN", "rb_by", "estimado", "media",
      "5 días, 33,30 BYN; 15 días, 97,20 BYN.")
    d(UA, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "maec_ua", "confirmado", "alta",
      "Si la tuya no vale para Ucrania, hay que contratar allí el seguro obligatorio.")
    P(UA, "seguros", "coste", "Seguro ucraniano en la frontera", "", "UAH", "Sin precio con fuente.")

    # ---------- Carreteras ----------
    d(RU, "carreteras", "peajes", "Peajes y normas", "Autopista M11 San Petersburgo–Moscú de peaje; la M10, paralela y gratis", "", "", "rb_ru", "estimado",
      "media", "Sin precio con fuente.")
    d(BY, "carreteras", "peajes", "Peajes y normas", "BelToll: viñeta electrónica por matrícula, 21 € 15 días, 33 € 30 días", "", "", "rb_by", "estimado",
      "media", "Desde el 01-09-2026; el año natural, 114 €.")
    d(UA, "carreteras", "peajes", "Peajes y normas", "Neumáticos de invierno obligatorios de septiembre a marzo", "", "", "maec_ua", "confirmado", "alta",
      "El permiso español vale para menos de 90 días en 180. Respeta el toque de queda y ve al refugio mientras suenen las alarmas (aplicación «Trivoga!»).")

    # ---------- Coste de vida ----------
    vida = [
        (RU, 1350, 3913, "RUB", "nb_msk", COMIDA.format("900 RUB en Moscú, Numbeo, sin fecha") + " Dato dudoso: precio de Moscú.", "byt_ru",
         "Dato dudoso: gasto medio de los viajeros de 2019."),
        (BY, 25, 90, "BYN", "byt_by", "Gasto medio de los viajeros, sin fecha.", "byt_by", "Gasto medio de los viajeros, sin fecha."),
        (UA, 20, 40, "USD", "twh_ua", "Dato dudoso: unos 20 USD al día con poco presupuesto (Travel with Hello, 2026).", "twh_ua",
         "Dato dudoso: habitación en pensión u hotel sencillo, de 30 a 50 USD."),
    ]
    for c, food, hotel, cur, fs, fn, hs, hn in vida:
        d(c, "vida", "comida_pp_dia", "Comida por persona y día", food, "/persona/día", cur, fs, "estimado", "baja", fn)
        d(c, "vida", "hotel_noche", "Hotel, habitación doble por noche", hotel, "/noche", cur, hs, "estimado", "baja", hn)
        d(c, "vida", "camping_noche", "Pernocta por noche (sin camping con precio: hotel)", hotel, "/noche", cur, hs, "estimado", "baja", COTA)

    # ---------- Mantenimiento ----------
    for c in COUNTRIES:
        d(c, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin concesionario con fuente: búscalo en el buscador oficial de IVECO", "", "",
          "iveco_dl2", "estimado", "baja", "También puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento.")

    # ---------- Fronteras ----------
    g["borders"] += [
        b("FI", RU, "Frontera de Finlandia con Rusia", "cerrada", "rb_fronteras", "Todos los pasos, cerrados desde diciembre de 2023.", rel="media"),
        b("EE", RU, "Narva, Koidula, Luhamaa y Saatse", "cerrada", "rb_fronteras",
          "Cerrados a vehículos y a pie desde el 01-12-2026, al menos seis meses.", rel="media"),
        b("LV", RU, "Terehova – Burachki y Grebņeva – Ubylinka", "abierta", "rb_fronteras",
          "Turno de paso de pago por internet (lvborder.lv); vale el visado electrónico ruso. Desde el 15-12-2026 escanean todos los coches. " + SANCION,
          rel="media"),
        b("LT", RU, "Kybartai – Chernyshevskoye (Kaliningrado)", "restringida", "rb_fronteras",
          "Desde el 24-09-2026 Lituania no deja salir hacia Rusia turismos de más de 1.900 cm³, híbridos ni eléctricos. Panemunė–Sovetsk, solo a pie.",
          rel="media"),
        b("PL", RU, "Grzechotki – Mamonovo y Bezledy – Bagrationovsk (Kaliningrado)", "abierta", "rb_fronteras", "Abiertos 24 horas a coches. " + SANCION,
          rel="media"),
        b("NO", RU, "Storskog – Borisoglebsk", "abierta", "rb_fronteras", "No vale el visado electrónico ruso: hace falta el del consulado.", rel="media"),
        b("GE", RU, "Alto Lars (Verkhny Lars)", "abierta", "rb_fronteras",
          "Abierto 24 horas, pero cierra a menudo por nieve o aludes; neumáticos de invierno obligatorios del 1 de diciembre al 1 de marzo.", rel="media"),
        b("AZ", RU, "Samur – Yarag-Kazmalyar", "restringida", "rb_fronteras", "Solo se puede salir de Azerbaiyán hacia Rusia; entrar, cerrado hasta enero de 2027.",
          rel="media"),
        b("KZ", RU, "Frontera de Kazajistán con Rusia", "abierta", "rb_ru", "No vale el visado electrónico ruso: hace falta el del consulado.", rel="baja"),
        b("PL", BY, "Terespol – Brest, Kuźnica – Bruzgi y Bobrowniki – Berestovitsa", "abierta", "rb_by", "Abiertos 24 horas. " + SANCION, rel="media"),
        b("LT", BY, "Medininkai – Kamenny Log y Šalčininkai – Benyakoni", "abierta", "rb_by",
          "Lituania devuelve desde agosto de 2026 los coches de la lista de sanciones de la UE.", rel="media"),
        b("LV", BY, "Pāternieki – Grigorovshchina", "abierta", "rb_by", "Abierto 24 horas.", rel="media"),
        b(BY, RU, "Frontera de Bielorrusia con Rusia", "restringida", "rb_fronteras",
          "Seis pasos, pero solo con visado ruso del consulado: el electrónico no vale en ninguno.", rel="media"),
        b(BY, UA, "Frontera de Bielorrusia con Ucrania", "cerrada", "maec_by", "Zona de guerra: el MAEC pide evitar las fronteras.", rel="media"),
        b(RU, UA, "Frontera de Rusia con Ucrania", "cerrada", "maec_ru", "Zona de guerra: riesgo alto en todas las provincias rusas de la frontera.",
          rel="alta"),
    ] + [b(c, UA, f"Frontera de {n} con Ucrania", "restringida", "maec_ua",
           "El MAEC recomienda no viajar a Ucrania bajo ninguna circunstancia; si estás allí, sal por la frontera con la UE más cercana.", rel="media")
         for c, n in (("PL", "Polonia"), ("SK", "Eslovaquia"), ("HU", "Hungría"), ("RO", "Rumanía"), ("MD", "Moldavia"))]

    # ---------- Seguridad ----------
    def safety(c, updated, worst, summary):
        g["safety"][c] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_" + c.lower()][1], "source_type": "A", "updated": updated,
                          "consulted": HOY, "worst": worst, "summary": summary, "status": "confirmado"}
    safety(RU, "2026-06-08", "alto", "El MAEC recomienda valorar no viajar a Rusia. Riesgo alto en las provincias de la frontera con Ucrania (Rostov, Vorónezh, "
           "Bélgorod, Kursk, Briansk), Crimea, Abjasia, Osetia del Sur y el Cáucaso Norte; precaución en Stávropol y Krasnodar. Drones prohibidos: "
           "son contrabando. Tarjetas Visa y Mastercard, inútiles. Emergencias 112; emergencia consular (Moscú) +7 903 136 39 02.")
    safety(BY, "2026-10-29", "medio", "El MAEC recomienda viajar con precaución y evitar las zonas de frontera, las de la guerra y las contaminadas por "
           "radiactividad. Tolerancia cero con las drogas. Emergencia consular (Moscú) +7 903 136 39 02.")
    safety(UA, "2026-12-04", "extremo", "El MAEC recomienda no viajar a Ucrania bajo ninguna circunstancia: desaconseja todo viaje y pide salir a quien pueda "
           "hacerlo seguro. Lo peor: Donbás, el sur, Járkov, Odesa, Dnipró, Chernígov, Sumy y cerca de Zaporiyia; evita también las carreteras "
           "principales, las vías del tren y las bases militares. Espacio aéreo cerrado. Emergencias 112, bomberos 101, policía 102, ambulancia 103.")
    g["HOY"] = prev
