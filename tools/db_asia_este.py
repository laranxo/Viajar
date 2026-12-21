# Japón y Corea del Sur para data/db.json (pedidos por Manu el 2026-12-21, justo detrás del resto de Europa). Lo llama
# tools/build_db.py con add(globals()). Mismo formato que tools/db_america.py: cada dato con fuente, URL, fecha de consulta,
# tipo (A-F), fiabilidad y estado.
# Región «asia»: no se llega por carretera desde Europa sin cruzar Rusia o China, así que el vehículo va en barco Ro-Ro
# (aduanas.envio) y la ruta base empieza y acaba en Yokohama, con el ferri Fukuoka–Busan para pasar a Corea.
# Peajes por tramo: las autopistas de los dos países cobran por km con una fórmula pública; aquí se calcula con los km
# aproximados del tramo (estimado: el buscador de cada operador da el precio exacto).

SRC = {
 "maec_jp": ("MAEC – Recomendaciones de viaje Japón (vigentes a 21-12-2026, act. 18-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Japon", "A"),
 "maec_kr": ("MAEC – Recomendaciones de viaje Corea del Sur (vigentes a 17-12-2026, act. 14-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Corea", "A"),
 "ecb_jpy_krw": ("Banco Central Europeo – Tipos de cambio de referencia del euro (18-12-2026)", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", "A"),
 "jp_fuel": ("Gobierno de Japón – Medida de rebaja fija del combustible: media nacional de gasolina (14-12-2026) y gasóleo (07-12-2026)", "https://nenryo-teigakuhikisage.go.jp/current_graph.pdf", "A"),
 "logi_diesel": ("LOGISTICS TODAY – Gasóleo a 161,5 yenes según la encuesta de la Agencia de Recursos Naturales y Energía (09-12-2026)", "https://www.logi-today.com/1030719", "C"),
 "kr_fuel": ("Opinet (KNOC) – Media nacional de la segunda semana de diciembre de 2026 (vía Korean Center, 12-12-2026)", "https://www.koreancenter.or.kr/news/articleView.html?idxno=1453129", "C"),
 "jp_customs": ("Aduanas de Japón – Importación temporal de vehículos con carnet (1 año)", "https://www.customs.go.jp/english/c-answer_e/keitaibetsuso/7306_e.htm", "A"),
 "jaf_bring": ("JAF – For Visitors Bringing Vehicles to Japan", "https://english.jaf.or.jp/use-jaf-more/bringin", "A"),
 "mon_jp": ("Mad or Nomad – Japan Paperwork Guide for Overlanders (act. 29-07-2026)", "https://www.madornomad.com/paperwork-guide-for-overlanders-in-japan/", "E"),
 "mon_kr": ("Mad or Nomad – The South Korea Motorcycle Shipping and Ferry Guide (02-03-2026)", "https://www.madornomad.com/the-south-korea-motorcycle-shipping-and-ferry-guide/", "E"),
 "mon_ferry": ("Mad or Nomad – How to Get the Ferry from Japan to South Korea (act. 29-07-2026)", "https://www.madornomad.com/how-to-catch-the-ferry-from-japan-to-south-korea/", "E"),
 "jibai_2026": ("Bestcalendar – Tabla del seguro obligatorio (jibaiseki) desde el 01-11-2026", "https://bestcalendar.jp/tools/jibaiseki-ryokin", "C"),
 "uk_jp_ship": ("Autoshippers – Car shipping UK to Japan (precios 2026)", "https://autoshippers.co.uk/car_shipping_uk_japan.htm", "E"),
 "mlit_toll": ("MLIT – Tarifas de las autopistas de NEXCO (150 yenes por viaje + 24,6 por km, sin impuestos)", "https://www.mlit.go.jp/road/toukei_chousa/road_db/pdf/2024/6-1-8.pdf", "A"),
 "dp_jp_cls": ("Drive Plaza (NEXCO) – Clases de vehículo de las autopistas", "https://driveplaza.com/traffic/division/", "A"),
 "wp_jp_exp": ("Wikipedia – Expressways of Japan (clases de vehículo y límites)", "https://en.wikipedia.org/wiki/Expressways_of_Japan", "B"),
 "kr_toll": ("Toss Feed – Cómo se calcula el peaje de las autopistas coreanas (900 wones + 44-74 por km)", "https://toss.im/tossfeed/article/motorway-tolls", "C"),
 "kr_toll_2026": ("Newsis – Peajes de las autopistas congelados desde hace años (10-07-2026)", "https://www.newsis.com/view/NISX20260710_0003703992", "C"),
 "jp_kakei": ("Oficina de Estadística de Japón – Encuesta de gasto familiar 2025 (hogares de dos o más personas)", "https://www.stat.go.jp/data/kakei/2025np/pdf/summary.pdf", "A"),
 "kr_kakei": ("Statistics Korea – Encuesta de gasto de los hogares 2025 (vía Newsis, 26-02-2026)", "https://www.newsis.com/view/NISX20260226_0003527187", "C"),
 "tsr_hotel": ("Tokyo Shoko Research – Precio medio por habitación de las grandes cadenas, abril-junio de 2026 (vía Web Tan, 02-10-2026)", "https://webtan.impress.co.jp/n/2026/10/02/53385", "C"),
 "kr_hotel": ("Hankyung – Precio medio por noche de los hoteles de Seúl e Incheon (STR/CoStar, agosto de 2025)", "https://www.hankyung.com/article/202510159984i", "C"),
 "rvpark": ("JAF Mate – RV Park de Yamanashi, 2.000 yenes por noche (19-05-2026)", "https://jafmate.jp/drive/sp_20260519_1199013.html", "C"),
 "michinoeki": ("Kuruma News – Qué dice el MLIT de dormir en los michi-no-eki (22-02-2026)", "https://kuruma-news.jp/post/1018915", "C"),
 "kr_camp": ("Glasswallet – Precios de los campings de los parques nacionales y privados (julio de 2026)", "https://glasswallet.com/calculate/camping-site-cost/national-park-vs-private/", "C"),
 "iveco_jp": ("IVECO – Lanza sus vehículos de gas natural en Japón (09-05-2018)", "https://www.iveco.com/global/Press/PressReleases/2018/IVECO-launches-its-natural-gas-powered-vehicles-on-the-Japanese-market", "A"),
 "iveco_kr": ("IVECO Korea – Nuevo centro de servicio de Icheon (2025)", "https://www.iveco.com/southkorea/press-room/release/Documents/2025/Iveco_Korea_newly-opens-Icheon-Service-Center_KR.pdf", "A"),
 "seikan": ("Skyticket – Ferris Aomori–Hakodate: tarifas de Tsugaru Kaikyo Ferry y Seikan Ferry (act. 01-06-2026)", "https://skyticket.jp/guide/539827/", "C"),
}
HOY = "2026-12-21"
JP, KR = "JP", "KR"
JPY_EUR, KRW_EUR = 172.87, 1439.74  # BCE, 18-12-2026: solo para pasar a euros los ferris; la app actualiza sola el cambio
COUNTRIES = {JP: {"name": "Japón", "cur": "JPY", "region": "asia"}, KR: {"name": "Corea del Sur", "cur": "KRW", "region": "asia"}}

# Peajes por km (estimado con la fórmula pública y los km aproximados del tramo)
def toll_jp(km):
    """NEXCO: (150 + 24,6 × km) × 1,10 de IVA, con 25 % menos entre 100 y 200 km y 30 % menos a partir de 200; redondeo a 10."""
    eff = min(km, 100) + max(0, min(km, 200) - 100) * 0.75 + max(0, km - 200) * 0.7
    return lambda k: int(round((150 + 24.6 * eff * k) * 1.1 / 10) * 10)


def toll_kr(km, rate):
    """Autopistas de Korea Expressway: 900 wones + km × tarifa de la clase; redondeo a 100."""
    return int(round((900 + km * rate) / 100) * 100)


def add(g):
    d, b, f = g["d"], g["b"], g["f"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d(), b() y f() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)

    # ---------- Moneda ----------
    d(JP, "economia", "fx_eur", "Tipo de cambio oficial (JPY por 1 EUR)", JPY_EUR, "JPY/EUR", "JPY", "ecb_jpy_krw", "confirmado", "alta",
      "Se actualiza automáticamente al abrir la app con conexión. Muchos sitios pequeños, gasolineras de pueblo y peajes sin ETC piden efectivo; "
      "los cajeros de las tiendas 24 horas (7-Eleven) aceptan tarjetas extranjeras.")
    d(JP, "economia", "divisas", "Dinero en frontera", "Declarar efectivo y cheques desde 1.000.000 JPY (o su valor en otra moneda)", "", "", "maec_jp", "confirmado", "alta", "")
    d(KR, "economia", "fx_eur", "Tipo de cambio oficial (KRW por 1 EUR)", KRW_EUR, "KRW/EUR", "KRW", "ecb_jpy_krw", "confirmado", "alta",
      "Se actualiza automáticamente al abrir la app con conexión. Se paga con tarjeta casi en todas partes.")
    d(KR, "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 USD (o su valor) en la aduana", "", "", "maec_kr", "confirmado", "alta",
      "Con el pasaporte se pueden cambiar hasta 20.000 USD (MAEC).")

    # ---------- Combustible ----------
    d(JP, "combustible", "gasoleo", "Gasóleo (precio por litro)", 163.2, "/l", "JPY", "jp_fuel", "estimado", "media",
      "Media nacional del 07-12-2026 según la web del Gobierno; la prensa del sector daba 161,5 yenes para la misma semana. Lleva una rebaja fija del Estado que puede acabar.")
    d(JP, "combustible", "gasolina", "Gasolina normal (precio por litro)", 173.5, "/l", "JPY", "jp_fuel", "confirmado", "media",
      "Media nacional del 14-12-2026, con la rebaja fija del Estado.")
    d(KR, "combustible", "gasoleo", "Gasóleo (precio por litro)", 1840.1, "/l", "KRW", "kr_fuel", "confirmado", "media",
      "Media nacional del 6 al 10-12-2026 (Opinet, la web oficial de precios).")
    d(KR, "combustible", "gasolina", "Gasolina (precio por litro)", 1852.2, "/l", "KRW", "kr_fuel", "confirmado", "media",
      "Media nacional del 6 al 10-12-2026 (Opinet).")

    # ---------- Visado (pasaporte español) ----------
    d(JP, "visados", "visado", "Visado", "No, para turismo de hasta 90 días con pasaporte (el DNI no vale)", "", "", "maec_jp", "confirmado", "alta",
      "Pasaporte en vigor toda la estancia y billete o plan de salida.", nat="ES")
    d(JP, "visados", "coste", "Coste del visado", 0, "", "JPY", "maec_jp", "confirmado", "alta", "", nat="ES")
    d(JP, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_jp", "confirmado", "alta", "", nat="ES")
    d(KR, "visados", "visado", "Visado", "No, para turismo de hasta 90 días; la K-ETA no se pide a los españoles hasta el 31-12-2027", "", "", "maec_kr", "confirmado", "alta",
      "Pasaporte con 6 meses de validez. Rellena la tarjeta de llegada electrónica (e-arrival card) en los 3 días antes de llegar; toman cara y huellas a todos.", nat="ES")
    d(KR, "visados", "coste", "Coste del visado", 0, "", "KRW", "maec_kr", "confirmado", "alta", "", nat="ES")
    d(KR, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_kr", "confirmado", "alta", "", nat="ES")

    # ---------- Aduanas: importación temporal y envío ----------
    d(JP, "aduanas", "importacion", "Importación temporal del vehículo", "Con Carnet de Passage (CPD) visado por la JAF, hasta 1 año; sin CPD, hay que matricularlo en Japón", "", "", "jaf_bring",
      "confirmado", "alta",
      "Con matrícula extranjera solo se circula si el vehículo entró con CPD y es de un país del Convenio de Ginebra de 1949 (España lo es). Antes de la aduana, la JAF "
      "certifica el carnet (formulario V n.º 1000). Hay viajeros que han entrado por ferri desde Corea o Rusia con un permiso temporal y fianza en lugar de CPD, "
      "pero la naviera Camellia lo pide (Mad or Nomad, 2026).")
    d(JP, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "Necesario", "", "", "jp_customs", "confirmado", "alta",
      "El carnet vale 1 año y obliga a sacar el vehículo. No se puede usar para transportar a nadie cobrando.")
    d(JP, "aduanas", "dias_max", "Días máximos del vehículo", 365, "días", "", "jp_customs", "confirmado", "alta",
      "Ojo: tú solo puedes estar 90 días sin visado.")
    d(JP, "aduanas", "envio", "Envío del coche desde Europa (barco Ro-Ro Southampton–Yokohama)", 1368, "", "GBP", "uk_jp_ship", "estimado", "baja",
      "Precio 2026 de un agente para un coche, de puerto a puerto, sin gastos de puerto ni aduana (todoterreno 1.475 GBP; contenedor de 40 pies a Tokio 1.425). "
      "Una autocaravana o un camión pagan por volumen: pide cotización. Barcos semanales. No se suma solo al presupuesto: añádelo como gasto.")
    d(KR, "aduanas", "importacion", "Importación temporal del vehículo", "Permiso temporal en la aduana del puerto con seguro coreano y una fianza; no hace falta CPD", "", "", "mon_kr",
      "estimado", "media",
      "Se tramita al llegar (Busan o Donghae) y dura lo que dure el seguro. En 2026 un viajero pagó 160.000 KRW de garantía con una moto. "
      "Las navieras piden los papeles con semanas de antelación.")
    d(KR, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", "mon_ferry", "estimado", "media", "")

    # ---------- Seguro ----------
    d(JP, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "mon_jp", "confirmado", "alta",
      "Hace falta el seguro obligatorio japonés (jibaiseki), que solo cubre daños a personas: se recomienda añadir uno voluntario para daños materiales.")
    d(JP, "seguros", "coste", "Seguro obligatorio japonés (jibaiseki, 30 días)", 8300, "/30 días", "JPY", "jibai_2026", "estimado", "baja",
      "Desde el 01-11-2026 un turismo paga 12.250 JPY por 12 meses. Para un mes no hay tarifa publicada en la fuente: se estima con la proporción de la moto "
      "(5.260 JPY un mes y 7.730 doce meses; Mad or Nomad y la misma tabla). Lo venden agentes como Apex Moto antes de llegar.")
    d(KR, "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "mon_kr", "confirmado", "alta",
      "Seguro coreano de responsabilidad civil obligatorio, que se compra en la aduana al llegar, en efectivo.")
    d(KR, "seguros", "coste", "Seguro coreano de responsabilidad civil (30 días)", 180, "/30 días", "USD", "mon_kr", "estimado", "baja",
      "Unos 180 USD al mes y 80 USD 7 días (mayores de 30 años, 2026); con una moto, 184.000 KRW al mes más 160.000 de garantía.")

    # ---------- Carreteras ----------
    d(JP, "carreteras", "peajes", "Peajes y normas", "Autopistas de peaje caras, por km; se conduce por la IZQUIERDA", "", "", "mlit_toll", "confirmado", "alta",
      "Tarifa NEXCO: 150 yenes por viaje + 24,6 por km, más el 10 % de IVA; 25 % menos entre 100 y 200 km y 30 % a partir de 200. Cerca de las grandes ciudades, 1,2 veces más. "
      "Clases: motos 0,8 veces el turismo, camiones de menos de 8 t 1,2, de 8 t o más (como el Xeito) 1,65 y de 4 ejes o más 2,75 (Wikipedia, Drive Plaza). "
      "Se paga en efectivo o con tarjeta en las cabinas «一般»; la tarjeta ETC es para residentes. Permiso internacional de Ginebra 1949 (lo da la DGT) con el carné español, "
      "solo para estancias de menos de 90 días (MAEC).")
    d(KR, "carreteras", "peajes", "Peajes y normas", "Autopistas de peaje baratas: 900 wones + 44-74 por km según la clase; las motos no pueden ir por autopista", "", "", "kr_toll",
      "estimado", "media",
      "Turismos 44,3 wones por km; las clases mayores (camiones de 2 ejes de más de 4,5 t, autobuses) pagan más, hasta 74 los especiales. Tarifas congeladas desde hace años "
      "(Newsis, 2026). Se paga en efectivo o con tarjeta en las cabinas; Hi-pass es para residentes. Permiso internacional de conducción (DGT) con el carné español.")

    # ---------- Coste de vida ----------
    d(JP, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round((94895 - 16563) / 2.87 / 30.4), "/persona/día", "JPY", "jp_kakei", "estimado", "media",
      "Gasto medio en comida de 2025: 94.895 yenes al mes por hogar, de ellos 16.563 en restaurantes; queda 78.332 en tiendas, entre 2,87 personas por hogar.")
    d(JP, "vida", "hotel_noche", "Hotel, habitación por noche (hotel de negocios)", 14803, "/noche", "JPY", "tsr_hotel", "estimado", "media",
      "Media de 9 cadenas de hoteles de negocios, abril-junio de 2026 (todas las grandes cadenas: 18.003). En temporada alta y en Tokio y Kioto, más.")
    d(JP, "vida", "camping_noche", "RV Park o camping por noche", 2000, "/noche", "JPY", "rvpark", "estimado", "media",
      "Los RV Park (más de 600, certificados por la Asociación Japonesa de RV) cuestan de 1.000 a 8.000 yenes, la mayoría unos 2.000-4.000; la luz, unos 500 aparte.")
    d(JP, "vida", "libre", "Pernocta libre", "No en los michi-no-eki ni áreas de servicio: dormir un rato para descansar sí, pasar la noche no", "", "", "michinoeki", "estimado", "media",
      "El MLIT pide no usar como alojamiento los aparcamientos públicos; algunos michi-no-eki tienen plazas de pago para pasar la noche (RV Park).")
    d(KR, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(3008000 * 0.153 / 2.2 / 30.4), "/persona/día", "KRW", "kr_kakei", "estimado", "baja",
      "Gasto medio de los hogares en 2025: 3.008.000 wones al mes, el 15,3 % en comida para casa. Se divide entre unas 2,2 personas por hogar (dato del censo, no de esta fuente).")
    d(KR, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", 247000, "/noche", "KRW", "kr_hotel", "estimado", "baja",
      "Media de los hoteles de Seúl e Incheon en agosto de 2025, con los de lujo; fuera de Seúl y en moteles cuesta bastante menos.")
    d(KR, "vida", "camping_noche", "Camping por noche", 20000, "/noche", "KRW", "kr_camp", "estimado", "baja",
      "Parques nacionales: 8.000-20.000 wones según la temporada (julio de 2026); campings privados, 30.000-55.000.")

    # ---------- Mantenimiento ----------
    d(JP, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Presencia escasa: vende sobre todo camiones y furgonetas de gas natural desde 2018", "", "", "iveco_jp", "estimado", "baja",
      "Lleva filtros, correas y juntas. Hay muchos talleres de camión (Isuzu, Hino, Fuso, UD): usa «Buscar talleres en OpenStreetMap».")
    d(KR, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "IVECO Korea, con centros de servicio en Icheon, Gimhae, Suncheon y Ulsan", "", "", "iveco_kr", "confirmado", "media",
      "Busca el más cercano en dealerlocator.iveco.com o con «Buscar en OpenStreetMap» en Mantenimiento.")

    # ---------- Lugares ----------
    rows = [
        ("YOK", "Yokohama", JP, 35.44, 139.64, "puerto"), ("NIK", "Nikkō", JP, 36.75, 139.60, "ciudad"), ("SDJ", "Sendai", JP, 38.27, 140.87, "ciudad"),
        ("AOJ", "Aomori", JP, 40.82, 140.74, "puerto"), ("HKD", "Hakodate", JP, 41.77, 140.73, "puerto"), ("SPK", "Sapporo", JP, 43.06, 141.35, "ciudad"),
        ("NII", "Niigata", JP, 37.92, 139.04, "ciudad"), ("KNZ", "Kanazawa", JP, 36.56, 136.66, "ciudad"), ("KYO", "Kioto", JP, 35.01, 135.77, "ciudad"),
        ("OSA", "Osaka", JP, 34.69, 135.50, "ciudad"), ("HIJ", "Hiroshima", JP, 34.39, 132.46, "ciudad"), ("HKT", "Fukuoka (Hakata)", JP, 33.60, 130.40, "puerto"),
        ("FJK", "Fujikawaguchiko (monte Fuji)", JP, 35.50, 138.76, "ciudad"),
        ("PUS", "Busan", KR, 35.10, 129.04, "puerto"), ("GJU", "Gyeongju", KR, 35.84, 129.21, "ciudad"), ("SEL", "Seúl", KR, 37.57, 126.98, "ciudad"),
        ("JNJ", "Jeonju", KR, 35.82, 127.15, "ciudad"),
    ]
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in rows]

    # ---------- Peajes por tramo ----------
    # Japón: classes = [普通車 hasta 3,5 t, 中型車 hasta 8 t (×1,2), 大型車 8 t o más (×1,65), 特大車 4 ejes o más (×2,75)], por la MMA (by_mma)
    jp_note = ("Estimado con la fórmula de NEXCO y unos {km} km de autopista de peaje; el precio exacto, en el buscador de rutas de NEXCO (drivetraffic.jp). "
               "Camiones de menos de 8 t, 1,2 veces el turismo; de 8 t o más (como el Xeito), 1,65; de 4 ejes o más, 2,75 (Drive Plaza).")
    for a, bb, km in [("YOK", "NIK", 150), ("NIK", "SDJ", 250), ("SDJ", "AOJ", 360), ("HKD", "SPK", 200), ("AOJ", "NII", 300), ("NII", "KNZ", 270),
                      ("KNZ", "KYO", 230), ("KYO", "OSA", 50), ("OSA", "HIJ", 330), ("HIJ", "HKT", 280), ("HKT", "OSA", 610), ("OSA", "FJK", 400), ("FJK", "YOK", 100)]:
        t = toll_jp(km)
        g["tolls"].append({"a": a, "b": bb, "classes": [t(1), t(1.2), t(1.65), t(2.75)], "by_mma": [3500, 7999], "moto": t(0.8), "cur": "JPY",
                           "source": "mlit_toll", "cost": t(1),
                           "notes": jp_note.format(km=km)})
    # Corea: clases 1-5 de Korea Expressway (la 3, camiones de 3 ejes; 4 y 5, de 4 y de 5 ejes o más)
    kr_note = ("Estimado con la fórmula de Korea Expressway (900 wones + km × tarifa de la clase: 44,3, 45,2, 47,0; 4 ejes 62,9; 5 o más 74,4) y unos {km} km. "
               "Las motos no pueden ir por autopista: van por carreteras nacionales, gratis.")
    for a, bb, km in [("PUS", "GJU", 80), ("GJU", "SEL", 340), ("SEL", "JNJ", 220), ("JNJ", "PUS", 260)]:
        g["tolls"].append({"a": a, "b": bb, "classes": [toll_kr(km, r) for r in (44.3, 45.2, 47.0, 62.9, 74.4)], "moto": 0, "cur": "KRW", "source": "kr_toll",
                           "cost": toll_kr(km, 44.3), "notes": kr_note.format(km=km)})

    # ---------- Ferris ----------
    eur = lambda jpy: int(round(jpy / JPY_EUR))
    g["ferries"].append(f("F_AOJ_HKD", "AOJ", "HKD", "Seikan Ferry, Tsugaru Kaikyo Ferry", 3.8, "14 diarios entre las dos navieras", eur(20700), "seikan",
        "Hasta 6 m, 20.700 yenes en temporada baja (octubre a mayo) y 25.300 de junio a septiembre (Seikan Ferry), con el conductor; cada pasajero, 2.700-3.200. "
        "Cobran por largo, no por alto: más de 6 m, pide precio.",
        basis="vehículo de hasta 6 m con conductor, temporada baja, un sentido", ref_len=6, rel="media",
        high=(eur(20700), 6, "la naviera cobra por largo, no por alto", "seikan", "media"), car=(eur(19100), "seikan")))
    g["ferries"].append(f("F_HKT_PUS", "HKT", "PUS", "Camellia Line (New Camellia)", 6, "diario, salvo un domingo al mes", None, "mon_ferry",
        "Sin tarifa publicada para coches ni autocaravanas: reserva por correo o teléfono con una semana o más y pide precio. Moto de más de 300 cc 25.000 yenes "
        "con el conductor; además, en Hakata, 5.000 de aduana, 500 de combustible, 500 de puerto y 1.000 de tasa turística (Mad or Nomad, 2026). "
        "Hakata–Busan unas 6 h; Busan–Hakata, de noche (11,5 h). Camellia pide Carnet de Passage para entrar en Japón."))

    # ---------- Temporadas ----------
    for id_, name, months, c, src, text in [
        ("S_JP_TIF", "Tifones en Japón", [8, 9], JP, "maec_jp",
         "Tifones sobre todo en agosto y septiembre, con lluvias torrenciales e inundaciones. Japón también tiene terremotos y volcanes: el MAEC recomienda las apps "
         "Yurekuru Call (alerta de terremoto) y Japan Shelter (refugio más cercano)."),
        ("S_KR_TIF", "Tifones en Corea del Sur", [7, 8, 9], KR, "maec_kr",
         "Tifones de julio a septiembre; el sur (Gyeongsang, Jeolla y la isla de Jeju) es lo más expuesto."),
    ]:
        g["seasons"].append({"id": id_, "name": name, "months": months, "countries": [c], "region": "", "level": "warn", "text": text,
                             "source": src, "source_name": SRC[src][0], "url": SRC[src][1], "consulted": HOY, "source_type": SRC[src][2], "status": "confirmado"})

    # ---------- Ruta base ----------
    g["routes"].append({"id": "R_JAPON_COREA", "name": "Japón y Corea del Sur (Yokohama … Hokkaido … Kioto … Fukuoka … Seúl … Yokohama)", "legs": [
        ["YOK", "NIK", "autopista"], ["NIK", "SDJ", "autopista"], ["SDJ", "AOJ", "autopista"], ["AOJ", "HKD", "ferry"], ["HKD", "SPK", "autopista"],
        ["SPK", "HKD", "autopista"], ["HKD", "AOJ", "ferry"], ["AOJ", "NII", "autopista"], ["NII", "KNZ", "autopista"], ["KNZ", "KYO", "autopista"],
        ["KYO", "OSA", "autopista"], ["OSA", "HIJ", "autopista"], ["HIJ", "HKT", "autopista"], ["HKT", "PUS", "ferry"], ["PUS", "GJU", "autopista"],
        ["GJU", "SEL", "autopista"], ["SEL", "JNJ", "autopista"], ["JNJ", "PUS", "autopista"], ["PUS", "HKT", "ferry"], ["HKT", "OSA", "autopista"],
        ["OSA", "FJK", "autopista"], ["FJK", "YOK", "autopista"]],
        "days": {JP: 60, KR: 20}})

    # ---------- Seguridad ----------
    g["safety"][JP] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_jp"][1], "source_type": "A", "updated": "2026-06-18", "consulted": HOY, "worst": "bajo",
        "summary": "Sin restricciones: todo el país sin problemas. Evita las zonas volcánicas con alerta de la Agencia Meteorológica. Terremotos, tifones (agosto y septiembre) "
                   "e inundaciones. Drogas, incluso en cantidades mínimas, con cárcel. Policía 110; bomberos y ambulancias 119.",
        "status": "confirmado"}
    g["safety"][KR] = {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC["maec_kr"][1], "source_type": "A", "updated": "2026-12-14", "consulted": HOY, "worst": "alto",
        "summary": "Solo una zona de riesgo alto: la Zona Desmilitarizada (DMZ) con Corea del Norte, donde no se puede ir, con controles en la zona de al lado. "
                   "El resto del país, sin problemas. Tifones de julio a septiembre y contaminación por partículas en algunas épocas. Policía 112; ambulancias y bomberos 119.",
        "status": "confirmado"}
    g["HOY"] = prev
