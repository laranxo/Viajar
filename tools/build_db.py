# Genera data/db.json: base de datos del planificador overland (Norte de África)
# Cada dato lleva fuente, URL, fecha de consulta, tipo de fuente (A-F), fiabilidad y estado.
import json, os, sys, datetime
import talleres  # recambios Iveco y talleres por país (tools/talleres.py)
HOY = "2026-12-11"
OUT = sys.argv[1]

SRC = {
 "so_ma": ("Sahara Overland (Chris Scott) – Morocco, act. oct-2026", "https://sahara-overland.com/morocco/", "E"),
 "so_mr": ("Sahara Overland – Mauritania, act. oct-2026", "https://sahara-overland.com/mauritania/", "E"),
 "so_dz": ("Sahara Overland – Algeria, act. nov-2026", "https://sahara-overland.com/algeria-3/", "E"),
 "so_tn": ("Sahara Overland – Tunisia, act. nov-2026", "https://sahara-overland.com/tunisia/", "E"),
 "so_ly": ("Sahara Overland – Libya, act. nov-2026", "https://sahara-overland.com/libya-2/", "E"),
 "so_eg": ("Sahara Overland – Egypt, act. oct-2026", "https://sahara-overland.com/egypt-2/", "E"),
 "mwn_fuel": ("Morocco World News 01-12-2026 (precios Afriquia)", "https://www.moroccoworldnews.com/2026/12/349028/morocco-cuts-diesel-prices-by-mad-1-gasoline-by-50-centimes/", "C"),
 "tsa_fuel": ("TSA Algérie 01-01-2026 (decisión ARH 31-12-2025)", "https://www.tsa-algerie.com/algerie-nouvelle-hausse-des-carburants-voici-les-nouveaux-prix/", "A"),
 "le360_mr": ("Le360 Afrique 05-03-2026 (precios oficiales Mauritania)", "https://afrique.le360.ma/economie/mauritanie-le-gasoil-augmente-lessence-baisse-ce-quen-pensent-les-usagers_2ROQYIDREVFJJIRUPBJ7IRE3H4/", "A"),
 "sb_mr": ("Sahafat Bladi (junio 2026, 4ª revisión de precios Mauritania)", "https://sahafatbladi.com/en/for-the-fourth-time-in-a-few-months-mauritania-raises-gasoline-and-gasoline-prices/", "A"),
 "gpp_tn": ("GlobalPetrolPrices – Tunisia diesel 12-01-2026", "https://www.globalpetrolprices.com/Tunisia/diesel_prices/", "F"),
 "gpp_ly": ("GlobalPetrolPrices – Libya diesel 09-03-2026", "https://www.globalpetrolprices.com/Libya/diesel_prices/", "F"),
 "df_eg": ("DailyFuels – Egypt 11-12-2026", "https://dailyfuels.com/egypt/", "F"),
 "wego_eg": ("Wego – Egypt visa cost 2026", "https://blog.wego.com/egypt-visa-cost/", "C"),
 "ovc_ma": ("OpenVan.camp – Morocco vehicle import (revisado 26-07-2026)", "https://openvan.camp/en/tools/vehicle-import/morocco", "E"),
 "tg_ma": ("TollGuru – Morocco toll wiki (04-12-2026)", "https://tollguru.com/toll-wiki/morocco-toll", "C"),
 "fh_it": ("Ferryhopper – Italy–North Africa ferry routes 2026", "https://www.ferryhopper.com/en/blog/ferry-news/italy-north-africa-ferries-schedules-2025", "C"),
 "fh_es": ("Ferryhopper – Ferries España–Marruecos 2026", "https://www.ferryhopper.com/es/blog/ferry-news/spain-morocco-ferry-routes-2026", "C"),
 "vf_ma": ("VoyageForum – Ferry crossing from France or Spain to Morocco (testimonios; autocaravana 7 m, dic-2024)", "https://voyageforum.com/en/forum/ferry-crossing-from-france-or-spain-to-morocco-d10570263/", "E"),
 "mhf_dfds": ("MotorhomeFun – DFDS deal Algeciras Tangier Med (12/13-12-2025)", "https://www.motorhomefun.co.uk/forum/threads/dfds-deal-algeciras-tangier-med.331345/", "E"),
 "gnv_cargo": ("GNV – Price List Cargo Tunisia (vigente desde 08-10-2026)", "https://www.gnv.it/en/cargo/listini/tunisia", "C"),
 "col_gnv": ("CamperOnLine – GNV dimensioni e altezza camper (2013)", "https://www.camperonline.it/forum/viaggiare/viaggi-in-italia/gnv-dimensioni-e-altezza-camper/180320", "E"),
 "cm_budget": ("Campings.ma – Budget réel d'un mois de camping au Maroc en 2026", "https://www.campings.ma/budget-reel-mois-camping-maroc-2026/", "E"),
 "cm_assur": ("Campings.ma – Assurer son véhicule étranger au Maroc (23-05-2026)", "https://www.campings.ma/assurance-vehicule-etranger-maroc/", "E"),
 "race_cv": ("RACE – Carta verde del coche (act. 19-11-2026)", "https://www.race.es/carta-verde-coche", "D"),
 "lo_mr": ("Landy Overland – Morocco to Mauritania border (10-03-2023)", "https://www.landyoverland.com/post/everything-you-need-to-know-about-the-morroco-to-mauritania-border", "E"),
 "vpm_mr": ("visapourmauritanie.fr – Entrée en Mauritanie avec véhicule (19-10-2026)", "https://visapourmauritanie.fr/entree-vehicule-raid-camping-car-mauritanie/", "E"),
 "byt_mr": ("BudgetYourTrip – Mauritania (act. 14-11-2026)", "https://www.budgetyourtrip.com/mauritania", "F"),
 "byt_eg": ("BudgetYourTrip – Egypt (act. 15-06-2023)", "https://www.budgetyourtrip.com/egypt", "F"),
 "hubb_fuel": ("Horizons Unlimited – Fuel stations Atlantic Highway and Mauritania (6-16 mar 2020)", "https://www.horizonsunlimited.com/hubb/north-africa/fuel-stations-atlantic-highway-mauritania-100683", "E"),
 "so_tin": ("Sahara Overland – Trans Sahara: Tindouf Route (act. 02-09-2026)", "https://sahara-overland.com/routes/trans-sahara-tindouf-route/", "E"),
 "wp_clim": ("Wikipedia – tablas climáticas de cada ciudad (normales 1991-2020 de NOAA/OMM salvo indicación)", "https://en.wikipedia.org/wiki/Tozeur#Climate", "B"),
 "brit_harm": ("Encyclopaedia Britannica – Harmattan", "https://www.britannica.com/science/harmattan", "B"),
 "bladi_fx": ("Bladi.net – Morocco's currency rules for travelers (14-06-2025)", "https://en.bladi.net/morocco-currency-rules-what-travelers-need-know-about-bringing-money-and-out%2C115245.html", "E"),
 "gov_tn": ("GOV.UK – Tunisia entry requirements (act. 24-07-2026)", "https://www.gov.uk/foreign-travel-advice/tunisia/entry-requirements", "A"),
 "dz_dev": ("Embajada de Argelia – Déclaration de devises 2025 (folleto)", "https://embsofia.mfa.gov.dz/media/embsofia/files/pdf/depliant_se_monnaie_2025_fr.pdf", "A"),
 "dfds_cc": ("DFDS – Caravaning a Marruecos (Algeciras–Tánger Med)", "https://www.dfds.com/es-es/ferris-de-pasajeros/rutas-de-ferry/ferry-espana-marruecos/algeciras-tanger-med/camper-caravana", "C"),
 "byt_ma": ("BudgetYourTrip – Morocco (act. 01-12-2026)", "https://www.budgetyourtrip.com/morocco", "F"),
 "byt_tn": ("BudgetYourTrip – Tunisia", "https://www.budgetyourtrip.com/tunisia", "F"),
 "cc_mar": ("Campercontact – Camping Le Relais de Marrakech", "https://www.campercontact.com/en/morocco/marrakech-safi/ouahat-sidi-brahim/19026/camping-le-relais-de-marrakech", "E"),
 "mer_fx": ("MoneyExchangeRate.org – EUR 11-12-2026", "https://moneyexchangerate.org/currencyexchange/eur", "F"),
 "oa_eg": ("Overlanding Association – Egypt Overland (2019)", "https://overlandingassociation.org/overland-wiki/egypt-overland/", "E"),
 "usuario": ("Dato del usuario (Manu)", "", "U"),
}
sources = {k: {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY} for k, v in SRC.items()}

countries = {
 "ES": {"name": "España", "cur": "EUR", "region": "europa"},
 "FR": {"name": "Francia", "cur": "EUR", "region": "europa"},
 "IT": {"name": "Italia", "cur": "EUR", "region": "europa"},
 "MA": {"name": "Marruecos", "cur": "MAD", "region": "norte_africa"},
 "MR": {"name": "Mauritania", "cur": "MRU", "region": "norte_africa"},
 "DZ": {"name": "Argelia", "cur": "DZD", "region": "norte_africa"},
 "TN": {"name": "Túnez", "cur": "TND", "region": "norte_africa"},
 "LY": {"name": "Libia", "cur": "LYD", "region": "norte_africa"},
 "EG": {"name": "Egipto", "cur": "EGP", "region": "norte_africa"},
}

data = []
def d(c, cat, key, label, value, unit="", cur="", src=None, status="estimado", rel="media", notes="", valid="", nat=""):
    s = sources.get(src) if src else None
    data.append({
        "id": f"{c}.{cat}.{key}" + (f".{nat}" if nat else ""),
        "country": c, "category": cat, "key": key, "label": label,
        "value": value, "unit": unit, "currency": cur, "nationality": nat,
        "source": src or "", "source_name": s["name"] if s else "", "url": s["url"] if s else "",
        "consulted": HOY if s else "", "valid_until": valid,
        "source_type": s["type"] if s else "", "reliability": rel,
        "status": status if s else "pendiente", "notes": notes, "history": []})

P = lambda c, cat, key, label, unit="", cur="", notes="", nat="": d(c, cat, key, label, None, unit, cur, None, "pendiente", "", notes, nat=nat)

# ---------- Tipos de cambio (unidades por 1 EUR) ----------
fx = {"MAD": 10.946, "TND": 3.3349, "DZD": 148.9457, "EGP": 58.3775, "MRU": 43.9644, "LYD": 6.9895, "USD": 1.0762}
for c, cc in [("MA","MAD"),("TN","TND"),("DZ","DZD"),("EG","EGP"),("MR","MRU"),("LY","LYD")]:
    d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cc} por 1 EUR)", fx[cc], f"{cc}/EUR", cc, "mer_fx", "confirmado", "media",
      "Se actualiza automáticamente al abrir la app con conexión (API abierta de divisas).")
d("DZ", "economia", "fx_paralelo", "Cambio en mercado paralelo (DZD por 1 EUR)", 240, "DZD/EUR", "DZD", "so_dz", "estimado", "media",
  "El oficial ronda 140-150; en el paralelo se citan 190-250 (aeropuerto 190-200 en dic-2024, agencia del sur 240, plazas de Orán/Argel ~250). Declarar en frontera más de 1.000 €. El cambio que uses cambia mucho el coste real.")
d("LY", "economia", "fx_paralelo", "Cambio en mercado paralelo (LYD por 1 EUR)", 9.1, "LYD/EUR", "LYD", "so_ly", "estimado", "media",
  "Mercado negro abierto en el zoco de Trípoli (1 USD = 8 LYD). El cambio oficial casi solo se usa en fronteras.")
d("MR", "economia", "fx_nota", "Cambio de moneda", "≈43 MRU por 1 EUR; se compra oficialmente en frontera y aeropuertos", "", "MRU", "so_mr", "estimado", "media",
  "Hay mercado negro en el puesto fronterizo marroquí.")
for c in ["ES","FR","IT"]:
    d(c, "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "usuario", "confirmado", "alta", "Euro.")

# ---------- Gasóleo ----------
d("MA","combustible","gasoleo","Gasóleo (precio por litro)",15.20,"/l","MAD","mwn_fuel","confirmado","alta",
  "Afriquia tras la bajada del 01-12-2026 (antes 16,20). Varía entre distribuidoras y estaciones; Casablanca estaba en 16,30-16,55 antes de la bajada.")
d("MA","combustible","factor_sahara","Factor de precio en el Sáhara Occidental (Laayoune, Dakhla)",0.70,"× precio nacional","", "so_ma","estimado","media",
  "Sahara Overland dice que allí el combustible es «alrededor de un 30 % más barato». Hay gasolinera en la misma frontera con Mauritania y la siguiente en Mauritania puede costar hasta el doble.")
d("MA","combustible","gasolina","Gasolina (precio por litro)",14.09,"/l","MAD","mwn_fuel","confirmado","alta","Afriquia, 01-12-2026.")
d("MR","combustible","gasoleo","Gasóleo (precio por litro)",51.12,"/l","MRU","le360_mr","contradictorio","baja",
  "Precio oficial desde el 04-03-2026 (antes 46,8). En junio de 2026 se publicó otra subida del 5 % con cifras en ouguiyas antiguas (619,2 → 650,2, es decir 61,9 → 65,0 MRU) que no cuadran con este valor. Verificar al llegar. En el interior escasea; en bidones al borde de la carretera hasta 4 veces más caro (en Chami hasta 200 MRU/l).")
d("MR","combustible","disponibilidad","Disponibilidad","Escasa fuera de las ciudades; llevar autonomía","", "", "so_mr","estimado","media","")
d("DZ","combustible","gasoleo","Gasóleo (precio por litro)",31.0,"/l","DZD","tsa_fuel","confirmado","alta",
  "Naftal desde el 01-01-2026 (antes 29,01). Gasóleo con mucho azufre (<2000 ppm).")
d("DZ","combustible","tasa_salida","Tasa de combustible al salir hacia Túnez","desde 1.000 DZD","", "DZD","so_dz","estimado","media","Cobrada al salir de Argelia hacia Túnez.")
d("TN","combustible","gasoleo","Gasóleo (precio por litro)",2.21,"/l","TND","gpp_tn","estimado","media",
  "GlobalPetrolPrices a 12-01-2026. Sahara Overland (nov-2026) da 1,9 TND, posiblemente un precio anterior. Precio regulado por el Estado.")
d("LY","combustible","gasoleo","Gasóleo (precio por litro)",0.15,"/l","LYD","gpp_ly","confirmado","media",
  "GlobalPetrolPrices 09-03-2026; Sahara Overland (nov-2026) da el mismo valor. Hay planes de reforma de subvenciones.")
d("EG","combustible","gasoleo","Gasóleo «solar» (precio por litro)",20.55,"/l","EGP","df_eg","estimado","media",
  "DailyFuels a 11-12-2026 (no cita la fuente oficial). Sahara Overland da 5,5 EGP, claramente desactualizado.")
for c in ["ES","FR","IT"]:
    P(c,"combustible","gasoleo","Gasóleo (precio por litro)","/l","EUR","Introduce el precio del día antes de salir.")

# ---------- Visados (pasaporte español) ----------
d("MA","visados","visado","Visado","No necesario; 90 días","", "", "so_ma","estimado","media",
  "Sahara Overland: «en la mayoría de casos no se necesita» y 90 días de estancia. Confirmar en Exteriores (exteriores.gob.es, recomendaciones de viaje).", nat="ES")
d("MA","visados","coste","Coste del visado",0,"","EUR","so_ma","estimado","media","",nat="ES")
d("MA","visados","dias_max","Estancia máxima",90,"días","","so_ma","estimado","media","",nat="ES")
d("MR","visados","visado","Visado","Visado electrónico obligatorio (desde 2025); se paga en frontera","", "", "so_mr","confirmado","media",
  "Imprimir el e-visa. Aprobación en ~24 h si adjuntas hoteles de Nuadibú y Nuakchot; otros esperaron ~10 días por uno de 3 meses y entradas múltiples.",nat="ES")
d("MR","visados","coste","Coste del visado",55,"","EUR","so_mr","confirmado","media","En efectivo en la frontera.",nat="ES")
d("MR","visados","dias_max","Estancia máxima (visado de 3 meses)",90,"días","","so_mr","estimado","media","Depende de lo concedido.",nat="ES")
d("DZ","visados","visado","Visado","Obligatorio: consulado con circuito reservado, o visado a la llegada con agencia","", "", "so_dz","estimado","media",
  "No hay e-visa. Visado a la llegada (desde 2023) con preautorización de una agencia que te escolta. Sin agencia hace falta certificado de alojamiento. Precio del consulado en España: pendiente.",nat="ES")
d("DZ","visados","coste","Coste del visado a la llegada (1 mes)",335,"","EUR","so_dz","estimado","media","Subió a 335 € en febrero de 2025; en efectivo. El precio en consulado español está pendiente de verificar.",nat="ES")
d("DZ","visados","dias_max","Estancia máxima",30,"días","","so_dz","estimado","media","Visado a la llegada de un mes.",nat="ES")
d("TN","visados","visado","Visado","No necesario para la UE; 90 días","", "", "so_tn","confirmado","media","En La Goulette pueden pedir reserva de hotel de la primera noche.",nat="ES")
d("TN","visados","coste","Coste del visado",0,"","EUR","so_tn","confirmado","media","",nat="ES")
d("TN","visados","dias_max","Estancia máxima",90,"días","","so_tn","confirmado","media","",nat="ES")
d("LY","visados","visado","Visado","E-visa con invitación de agencia; circuito o escolta obligatorios","", "", "so_ly","estimado","media",
  "Se puede recoger en Ras Ajdir. Tours o escoltas obligatorios.",nat="ES")
d("LY","visados","coste","Coste del e-visa (una entrada)",63,"","USD","so_ly","estimado","media","Más el coste de la agencia (pendiente).",nat="ES")
P("LY","visados","dias_max","Estancia máxima","días","",nat="ES")
d("EG","visados","visado","Visado","Visado a la llegada o e-visa","", "", "wego_eg","confirmado","media","Sahara Overland confirma que en frontera terrestre se sigue emitiendo.",nat="ES")
d("EG","visados","coste","Coste del visado (una entrada)",30,"","USD","wego_eg","confirmado","media","Subió de 25 a 30 USD el 01-03-2026; efectivo.",nat="ES")
d("EG","visados","dias_max","Estancia máxima",30,"días","","wego_eg","confirmado","media","Prorrogable en oficinas de inmigración (Overlanding Association, 2019).",nat="ES")

# ---------- Aduanas / importación temporal ----------
d("MA","aduanas","importacion","Importación temporal del vehículo","180 días por año natural; sin prórroga","", "", "ovc_ma","estimado","media",
  "Gratuita. Las autocaravanas cuentan como turismo (6 meses); los comerciales ligeros solo 3 meses. Si se usan los 6 meses, no hay nueva admisión ese año. Comprobar cómo figura el Xeito en la ficha técnica (camión vs autocaravana).")
d("MA","aduanas","cpd","Carnet de Passage en Douane (CPD)","No necesario","", "", "ovc_ma","estimado","media","")
d("MA","aduanas","coste","Coste de importación temporal",0,"","EUR","ovc_ma","estimado","media","")
d("MA","aduanas","dias_max","Días máximos del vehículo",180,"días/año","","ovc_ma","estimado","media","")
d("MR","aduanas","importacion","Permiso de importación temporal","Hoja A4 blanca en la aduana; mínimo 10 días, pedir más","", "", "so_mr","confirmado","media","Hay que fotografiar el vehículo y mandar las fotos a un WhatsApp oficial.")
d("MR","aduanas","coste","Coste del permiso",10,"","EUR","so_mr","confirmado","media","En euros o dírhams.")
d("MR","aduanas","cpd","CPD","No mencionado","", "", "so_mr","estimado","baja","")
P("DZ","aduanas","importacion","Importación temporal del vehículo",notes="Sahara Overland no da duración ni coste. Pendiente.")
d("DZ","aduanas","escolta","Escolta de agencia obligatoria (vehículo propio)","Oficialmente desde la frontera hasta el sur profundo y vuelta","", "", "so_dz","estimado","media",
  "Agencia: 120-150 €/día con su coche o 90 €/día en el tuyo, más 50-100 €/día los días de tránsito. La gendarmería puede imponer escoltas en controles del sur.")
d("DZ","aduanas","escolta_dia","Coste de escolta de agencia (en tu vehículo)",90,"/día","EUR","so_dz","estimado","media","Más 50-100 €/día en días de tránsito.")
d("TN","aduanas","importacion","Importación temporal del vehículo","3 meses, gratis, sin CPD","", "", "so_tn","confirmado","media","")
d("TN","aduanas","coste","Coste",0,"","EUR","so_tn","confirmado","media","")
d("TN","aduanas","dias_max","Días máximos del vehículo",90,"días","","so_tn","confirmado","media","")
d("TN","aduanas","zonas","Zonas restringidas","Extremo sur militar; permiso y guía en partes del Gran Erg Oriental","", "", "so_tn","estimado","media","")
P("LY","aduanas","importacion","Importación temporal del vehículo",notes="Sin datos fiables. Tours/escoltas obligatorios hacen inviable ir por libre.")
d("EG","aduanas","cpd","Carnet de Passage en Douane (CPD)","Probablemente necesario","", "", "so_eg","estimado","baja",
  "Sahara Overland: «puede seguir siendo necesario», algunos pagaron 400 USD. Overlanding Association (2019): obligatorio; garantía hasta 200 % del valor.")
d("EG","aduanas","matricula","Matrícula y licencia egipcias temporales","Se «alquilan» en frontera; válidas como el visado","", "", "oa_eg","estimado","baja","Al salir piden certificado de no tener multas.")
d("EG","aduanas","coste","Tasa aduanera aproximada",400,"","USD","so_eg","estimado","baja","Cifra citada por viajeros; no oficial.")

# ---------- Divisas en frontera ----------
d("MA","economia","divisas","Dinero en frontera","Máximo 2.000 MAD en efectivo al entrar o salir; declarar divisas desde 100.000 MAD","", "", "bladi_fx","estimado","media",
  "La declaración de entrada permite volver a sacar las divisas no gastadas. Cambia lo justo: el dírham no se puede sacar.")
d("TN","economia","divisas","Dinero en frontera","Prohibido sacar dinares; declarar divisas al entrar si se exige y guardar recibos de cambio","", "", "gov_tn","confirmado","alta",
  "No declarar puede suponer confiscación. Umbrales en douane.gov.tn (pendiente de concretar).")
d("DZ","economia","divisas","Dinero en frontera","Declarar por escrito más de 5.000 € al entrar; guardar el recibo bancario de cambio","", "", "dz_dev","confirmado","alta",
  "Al salir, si declaraste más de 1.000 €, piden el recibo de banco del cambio. Salida máxima 7.500 € por año natural. La declaración vale para una sola estancia.")

# ---------- Seguros ----------
# carta_verde: si la Carta Verde española puede cubrir el país (código no tachado). coste: seguro fronterizo si no cubre.
# La unidad «/N días» indica el periodo que cubre un pago: la app multiplica por los periodos necesarios.
d("MA","seguros","carta_verde","¿Vale la Carta Verde?",True,"","","race_cv","confirmado","alta",
  "Marruecos está en el sistema Carta Verde si «MA» no está tachado. Algunas aseguradoras excluyen autocaravanas o lo limitan a 30-60 días (Campings.ma).")
d("MA","seguros","coste","Seguro fronterizo (vehículo extranjero, 1 mes)",90,"/30 días","EUR","cm_budget","estimado","media",
  "Comprado en Tánger Med, 2026. Campings.ma (otra página, 23-05-2026) da 150-350 MAD/mes para turismos y 80-200 € la fórmula completa de 30 días con corredor para camper.")
d("MR","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","Mauritania no está en el sistema Carta Verde. La «Carte Brune» tampoco la cubre.")
d("MR","seguros","rc","Seguro en frontera","Se compra pasada la frontera (3, 10, 20 o 30 días)","", "", "so_mr","confirmado","media","")
d("MR","seguros","coste","Seguro fronterizo (autocaravana grande < 3,5 t, 30 días)",2146,"/30 días","MRU","lo_mr","estimado","baja",
  "Tarifas 2023: 3 días 964, 10 días 1259, 20 días 1850, 30 días 2146 MRU. Un viajero de 2026 cita ~40 € por 30 días (visapourmauritanie.fr). El Xeito pasa de 3,5 t: puede ser más caro.")
d("DZ","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","Argelia no figura en el sistema Carta Verde: seguro en frontera.")
d("DZ","seguros","coste","Seguro fronterizo 4×4 (4 semanas)",3000,"/28 días","DZD","so_dz","estimado","media","Precio para 4×4; para camión puede variar.")
d("TN","seguros","carta_verde","¿Vale la Carta Verde?",True,"","","race_cv","confirmado","alta","Túnez está en el sistema Carta Verde si «TN» no está tachado.")
P("TN","seguros","coste","Seguro fronterizo si la Carta Verde no cubre TN","/30 días","TND","Precio pendiente.")
d("LY","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","")
P("LY","seguros","coste","Seguro","","")
d("EG","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","Tampoco vale la tarjeta amarilla COMESA.")
d("EG","seguros","rc","Seguro","Se compra en frontera","", "", "oa_eg","estimado","baja","Precio pendiente: la única cifra encontrada (30 EGP/mes) es de 2001.")

# ---------- Carreteras ----------
d("MA","carreteras","peaje_clase","Clase de peaje del Xeito en autopistas (ADM)","Clase 2 (2 ejes, altura > 1,30 m)","", "", "tg_ma","estimado","media","Clase 3 es 3 o más ejes y > 1,30 m.")
d("MR","carreteras","seguridad","Seguridad","Se puede circular sin guía; precaución en el este, cerca de Malí","", "", "so_mr","estimado","media","A veces piden llegar a un pueblo antes de anochecer o acampar junto a la policía.")
d("DZ","carreteras","zonas_no","Zonas desaconsejadas","Oeste del Tanezrouft hacia Malí y carretera al sur de Tamanrasset hacia Níger","", "", "so_dz","estimado","media","")
d("LY","carreteras","seguridad","Seguridad","Riesgo alto según Francia y Reino Unido; país dividido GNU/LNA","", "", "so_ly","confirmado","media","Escoltas 24 h en zona LNA.")
d("EG","carreteras","zonas","Desierto occidental","Gilf Kebir: permisos de meses y escolta armada; libre el Desierto Blanco","", "", "so_eg","estimado","media","")

# ---------- Coste de vida ----------
d("MA","vida","comida_pp_dia","Comida y bebida por persona y día (cocinando en la camper)",6.7,"/persona/día","EUR","cm_budget","estimado","media",
  "300-500 € al mes para 2 personas (punto medio 400 €), 2026. Antes: BudgetYourTrip 124 MAD (viajeros sin camper).")
d("MA","vida","camping_noche","Camping por noche (2 personas + autocaravana, con luz)",12,"/noche","EUR","cm_budget","estimado","media",
  "9-15 € por noche más 2-3 € de electricidad, 2026. Ej. Le Relais de Marrakech: 100 MAD ene-jun y sep-dic, 200 MAD jul-ago.")
d("MR","vida","comida_pp_dia","Comida por persona y día (gama media)",373,"/persona/día","MRU","byt_mr","estimado","baja",
  "BudgetYourTrip da 3.728 MRO (ouguiya antigua; 10 MRO = 1 MRU). Presupuesto bajo: 147 MRU. Datos de viajeros sin camper.")
P("MR","vida","camping_noche","Camping o pernocta por noche","/noche","MRU","Sin fuente fiable todavía.")
d("EG","vida","comida_pp_dia","Comida por persona y día (presupuesto bajo)",243,"/persona/día","EGP","byt_eg","estimado","baja",
  "Dato de junio de 2023; la libra egipcia se ha devaluado mucho desde entonces: tómalo como mínimo.")
P("EG","vida","camping_noche","Camping o pernocta por noche","/noche","EGP","Sin fuente fiable todavía.")
for c in ["DZ","TN","LY"]:
    P(c,"vida","comida_pp_dia","Comida por persona y día","/persona/día",countries[c]["cur"],"Sin fuente fiable todavía; la app usa tu valor por defecto.")
    P(c,"vida","camping_noche","Camping o pernocta por noche","/noche",countries[c]["cur"],"Sin fuente fiable todavía.")
d("TN","vida","hotel_pp","Alojamiento por persona y noche (hotel/hostal)",80,"/noche","TND","byt_tn","estimado","baja","Referencia, no camper.")

# ---------- Mantenimiento ----------
# Recambios Iveco y talleres: fichas en tools/talleres.py; aquí el resumen por país para la ficha de país
sources.update(talleres.sources())
workshops = talleres.workshops()
for c, (v, src, st, rel, nt) in talleres.SUMMARY.items():
    d(c,"mantenimiento","iveco","Recambios Iveco y talleres de camión",v,"","",src,st,rel,nt)
    data[-1]["consulted"] = talleres.CONSULTADO
for c in talleres.PENDING:
    P(c,"mantenimiento","iveco","Recambios Iveco y talleres de camión",notes=talleres.PENDING_NOTE)

# ---------- Lugares ----------
places = [
 # id, nombre, país, lat, lon, tipo, región
 ("ALG","Algeciras","ES",36.13,-5.44,"puerto",""),("TAR","Tarifa","ES",36.01,-5.60,"puerto",""),
 ("ALM","Almería","ES",36.83,-2.47,"puerto",""),("MOT","Motril","ES",36.72,-3.52,"puerto",""),
 ("BCN","Barcelona","ES",41.35,2.17,"puerto",""),("ALC","Alicante","ES",38.34,-0.48,"puerto",""),
 ("MRS","Marsella","FR",43.33,5.35,"puerto",""),
 ("GOA","Génova","IT",44.41,8.90,"puerto",""),("CIV","Civitavecchia","IT",42.09,11.79,"puerto",""),
 ("SAL","Salerno","IT",40.67,14.75,"puerto",""),("PMO","Palermo","IT",38.13,13.37,"puerto",""),
 ("TNM","Tánger Med","MA",35.89,-5.50,"puerto",""),("TNG","Tánger Ville","MA",35.79,-5.81,"puerto",""),
 ("NDR","Nador","MA",35.27,-2.93,"puerto",""),
 ("RBA","Rabat","MA",34.02,-6.84,"ciudad",""),("CAS","Casablanca","MA",33.57,-7.59,"ciudad",""),
 ("FEZ","Fez","MA",34.03,-5.00,"ciudad",""),("ERR","Errachidia","MA",31.93,-4.42,"ciudad",""),
 ("MRZ","Merzouga","MA",31.10,-4.01,"ciudad",""),("OZZ","Ouarzazate","MA",30.92,-6.91,"ciudad",""),
 ("RAK","Marrakech","MA",31.63,-8.01,"ciudad",""),("AGA","Agadir","MA",30.42,-9.60,"ciudad",""),
 ("TTA","Tan-Tan","MA",28.44,-11.10,"ciudad",""),
 ("EUN","El Aaiún (Laayoune)","MA",27.15,-13.20,"ciudad","sahara"),("VIL","Dajla (Dakhla)","MA",23.70,-15.94,"ciudad","sahara"),
 ("GUE","Guerguerat (frontera MA)","MA",21.37,-16.95,"frontera","sahara"),
 ("NDB","Nuadibú","MR",20.94,-17.04,"ciudad",""),("CHA","Chami","MR",20.03,-15.92,"ciudad",""),
 ("NKC","Nuakchot","MR",18.08,-15.98,"ciudad",""),("ATR","Atar","MR",20.52,-13.05,"ciudad",""),
 ("ZOU","Zouerat","MR",22.73,-12.47,"ciudad",""),
 ("BMG","Bir Moghrein","MR",25.23,-11.58,"ciudad",""),("BJD","Bojador (Boujdour)","MA",26.13,-14.48,"ciudad","sahara"),
 ("H75","Frontera Mauritania–Argelia (Hassi 75, aprox.)","DZ",26.10,-8.67,"frontera",""),
 ("TIN","Tinduf","DZ",27.67,-8.15,"ciudad",""),("BCH","Béchar","DZ",31.62,-2.22,"ciudad",""),
 ("TIM","Timimoun","DZ",29.26,0.23,"ciudad",""),("ELG","El Meniaa (El Golea)","DZ",30.58,2.88,"ciudad",""),
 ("GHA","Ghardaia","DZ",32.49,3.67,"ciudad",""),("TGT","Touggourt","DZ",33.10,6.07,"ciudad",""),
 ("EOU","El Oued","DZ",33.37,6.87,"ciudad",""),("TLB","Taleb Larbi (frontera DZ)","DZ",33.73,7.50,"frontera",""),
 ("ORN","Orán","DZ",35.71,-0.64,"puerto",""),("ALG2","Argel","DZ",36.77,3.07,"puerto",""),
 ("TAM","Tamanrasset","DZ",22.79,5.52,"ciudad",""),("DJA","Djanet","DZ",24.55,9.48,"ciudad",""),
 ("ISA","In Salah","DZ",27.20,2.47,"ciudad",""),("EKA","El Kala","DZ",36.90,8.44,"frontera",""),
 ("NEF","Nefta","TN",33.87,7.88,"ciudad",""),("TOZ","Tozeur","TN",33.92,8.13,"ciudad",""),
 ("DOU","Douz","TN",33.46,9.02,"ciudad",""),("KSG","Ksar Ghilane","TN",32.99,9.64,"ciudad",""),
 ("TAT","Tataouine","TN",32.93,10.45,"ciudad",""),("GAB","Gabès","TN",33.88,10.10,"ciudad",""),
 ("SFX","Sfax","TN",34.74,10.76,"ciudad",""),("GAF","Gafsa","TN",34.43,8.78,"ciudad",""),
 ("KAS","Kasserine","TN",35.17,8.83,"ciudad",""),("TAB","Tabarka","TN",36.95,8.76,"ciudad",""),
 ("TUN","Túnez (La Goulette)","TN",36.81,10.30,"puerto",""),("RAJ","Ras Ajdir (frontera TN)","TN",33.15,11.56,"frontera",""),
 ("TIP","Trípoli","LY",32.89,13.19,"ciudad",""),("SRT","Sirte","LY",31.21,16.59,"ciudad",""),
 ("BEN","Bengasi","LY",32.12,20.07,"ciudad",""),
 ("ALX","Alejandría","EG",31.20,29.92,"puerto",""),("CAI","El Cairo","EG",30.04,31.24,"ciudad",""),
 ("SIW","Siwa","EG",29.20,25.52,"ciudad",""),("BAH","Bahariya","EG",28.35,28.86,"ciudad",""),
 ("LXR","Luxor","EG",25.69,32.64,"ciudad",""),("ASW","Asuán","EG",24.09,32.90,"ciudad",""),
 ("NUW","Nuweiba","EG",29.03,34.67,"puerto",""),
]
places = [{"id":p[0],"name":p[1],"country":p[2],"lat":p[3],"lon":p[4],"type":p[5],"region":p[6]} for p in places]
# Pasos fronterizos sin gasolinera conocida: no cuentan como punto de repostaje (Guerguerat sí tiene, según Sahara Overland Morocco)
for x in places:
    if x["type"] == "frontera" and x["id"] != "GUE": x["fuel"] = False

# ---------- Fronteras ----------
def b(a, bb, name, status, src, notes, rel="media"):
    s = sources[src]
    return {"id":"B_"+a+"_"+bb+"_"+name.split()[0][:12],"a":a,"b":bb,"name":name,"status":status,"source":src,"source_name":s["name"],"url":s["url"],"consulted":HOY,"source_type":s["type"],"reliability":rel,"notes":notes}
borders = [
 b("MA","DZ","Marruecos–Argelia (toda la frontera)","cerrada","so_ma","Cerrada desde 1994; improbable que reabra."),
 b("MA","MR","Guerguerat – PK55","abierta","so_mr","Abierta aprox. 9:00-19:00; cuenta ~4 h; ~1 km de tierra en tierra de nadie."),
 b("MR","DZ","Zouerat – Hassi 75 – Tinduf","abierta","so_dz","Abierta desde 2024; ~900 km de pista Tinduf–Zouerat. Escolta entre Tinduf y Hassi 75; pocos turistas al mes."),
 b("DZ","TN","Taleb Larbi – Hazoua (Nefta)","abierta","so_dz","Puede requerir escolta."),
 b("DZ","TN","Bou Chebka (Kasserine)","abierta","so_dz",""),
 b("DZ","TN","El Kala – Tabarka","abierta","so_dz","Menos exigencia de escolta; ~1,5 h."),
 b("TN","LY","Ras Ajdir","abierta","so_ly","Abierta a extranjeros; escoltas posibles de forma permanente."),
 b("LY","EG","Salloum","cerrada","so_ly","Cerrada a extranjeros desde hace años (último turista en 2014 según Sahara Overland Egypt)."),
 b("DZ","LY","Argelia–Libia","cerrada","so_dz","«Nunca realmente abierta»."),
 b("EG","SD","Egipto–Sudán","cerrada","so_eg","Cerrada a extranjeros."),
 b("DZ","NE","Argelia–Níger (In Guezzam)","cerrada","so_dz","Ningún overlander desde 2011."),
]

# ---------- Ferris ----------
def f(id_, a, bb, ops, hours, freq, camper, src, notes, season="todo el año", status="estimado", rel="media",
      basis="«desde», autocaravana estándar, un sentido", ref_len=None, freight=None):
    s = sources[src]
    return {"id":id_,"from":a,"to":bb,"operators":ops,"hours":hours,"frequency":freq,"season":season,
            "price_camper_from_eur":camper,"price_basis":basis if camper else "",
            # longitud (m) a la que corresponde el precio «desde»; para vehículos más largos o de más de 2,9 m de alto
            # la app lo escala por longitud (estimación) y usa la tarifa de carga como tope desfavorable si existe
            "ref_len":ref_len if camper else None, "freight":freight,
            "source":src,"source_name":s["name"],"url":s["url"],"consulted":HOY,"source_type":s["type"],
            "reliability":rel,"status":status if camper else "pendiente","notes":notes}
XEITO_NOTE = "El Xeito (7,5 m × 3,5 m alto) puede ir con tarifa de vehículo alto o camión: pedir cotización. "
ferries = [
 f("F_ALG_TNM","ALG","TNM","DFDS/FRS, Baleària, Trasmediterránea, Armas, AML",1.75,"30-40 diarios",110,"vf_ma",
   XEITO_NOTE+"110 € = mitad de 220 € pagados por una ida y vuelta abierta con autocaravana de 7 m (dic-2024, agencia en Palmones, VoyageForum). "
   "En invierno 2025-26 varios viajeros pagaron 130 € ida y vuelta abierta con DFDS, autocaravana + 2 adultos, sin medidas (MotorhomeFun). "
   "DFDS: 30 % de descuento para autocaravana + 2 pasajeros en ida y vuelta, del 09-11-2026 al 31-05-2027 (dfds.com). "
   "Las agencias de Palmones/Algeciras venden billetes abiertos más baratos que la web.",
   basis="autocaravana de 7 m + 2 personas, un sentido (mitad de ida y vuelta abierta)", rel="media", ref_len=7),
 f("F_TAR_TNG","TAR","TNG","Baleària, AML",1.0,"5-15 diarios",None,"fh_es",XEITO_NOTE+"Comprobar altura máxima admitida en Tarifa."),
 f("F_ALM_NDR","ALM","NDR","Armas, Trasmediterránea, Baleària",9,"1-2 diarios",None,"fh_es",XEITO_NOTE),
 f("F_MOT_TNM","MOT","TNM","Baleària",8,"diario",None,"fh_es",XEITO_NOTE),
 f("F_BCN_TNM","BCN","TNM","GNV",32,"2 semanales",None,"fh_es",XEITO_NOTE),
 f("F_GOA_TNM","GOA","TNM","GNV",50,"hasta 5 semanales",340,"fh_it",XEITO_NOTE),
 f("F_GOA_TUN","GOA","TUN","GNV, CTN",25,"hasta 6 semanales en temporada alta",300,"fh_it",XEITO_NOTE+"Con CTN los trámites se hacen a bordo. GNV distinguía en 2013 camper de 5-7 m de menos o más de 2,90 m de alto (CamperOnLine).",freight={"per_lm":191.75,"fixed":125,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 132 €/m lineal + BAF 59,75 €/m; fijo: pasaje del conductor 100 € + THC Génova 25 €. Tarifa de mercancías, no de turismo: solo como tope si clasifican el Xeito como camión."}),
 f("F_CIV_TUN","CIV","TUN","GNV, Grimaldi",22,"2 semanales",130,"fh_it",XEITO_NOTE,freight={"per_lm":143,"fixed":50,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 99 €/m lineal + BAF 44 €/m; fijo: pasaje del conductor 50 €. Tarifa de mercancías: tope si clasifican el Xeito como camión."}),
 f("F_SAL_TUN","SAL","TUN","Grimaldi",24,"hasta 2 semanales",110,"fh_it",XEITO_NOTE),
 f("F_PMO_TUN","PMO","TUN","GNV",11,"2 semanales",70,"fh_it",XEITO_NOTE,freight={"per_lm":97,"fixed":30,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 68 €/m lineal + BAF 29 €/m; fijo: pasaje del conductor 30 €. Tarifa de mercancías: tope si clasifican el Xeito como camión."}),
 f("F_MRS_TUN","MRS","TUN","CTN, Corsica Linea",None,"pendiente",None,"so_tn",XEITO_NOTE+"Ruta citada por Sahara Overland; horarios y precios pendientes."),
 f("F_ALC_ORN","ALC","ORN","Algérie Ferries / Baleària (pendiente)",None,"pendiente",None,"so_dz",XEITO_NOTE+"Sahara Overland cita ferris de España a Orán y Ghazaouet; operador y precio pendientes."),
]
for x in ferries:
    if x["price_camper_from_eur"] is None: x["status"]="pendiente"

# ---------- Peajes conocidos (Marruecos, clase 2) ----------
tolls = [
 {"a":"TNM","b":"RBA","cost":174,"cur":"MAD","source":"tg_ma","notes":"Clase 2: Kénitra N–Tánger Med 151 + Rabat–Kénitra 23 (suma de tramos)."},
 {"a":"RBA","b":"CAS","cost":36,"cur":"MAD","source":"tg_ma","notes":"Clase 2 Casablanca–Rabat."},
 {"a":"CAS","b":"RAK","cost":133,"cur":"MAD","source":"tg_ma","notes":"Clase 2 Nouaceur–Marrakech; desde el centro de Casablanca algo más."},
]

# ---------- Rutas predefinidas ----------
routes = [
 {"id":"R_MA","name":"Marruecos clásico (ida y vuelta por Algeciras)","legs":[
   ["ALG","TNM","ferry"],["TNM","FEZ","convencional"],["FEZ","ERR","montana"],["ERR","MRZ","convencional"],
   ["MRZ","OZZ","convencional"],["OZZ","RAK","montana"],["RAK","AGA","autopista"],["AGA","RAK","autopista"],
   ["RAK","CAS","autopista"],["CAS","RBA","autopista"],["RBA","TNM","autopista"],["TNM","ALG","ferry"]],
  "days":{"MA":30}},
 {"id":"R_MA_MR","name":"Marruecos y Mauritania hasta Nuakchot","legs":[
   ["ALG","TNM","ferry"],["TNM","RBA","autopista"],["RBA","CAS","autopista"],["CAS","RAK","autopista"],["RAK","AGA","autopista"],
   ["AGA","TTA","convencional"],["TTA","EUN","convencional"],["EUN","BJD","convencional"],["BJD","VIL","convencional"],["VIL","GUE","convencional"],
   ["GUE","NDB","pista"],["NDB","NKC","convencional"],["NKC","ATR","convencional"],["ATR","NDB","convencional"],
   ["NDB","GUE","pista"],["GUE","VIL","convencional"],["VIL","BJD","convencional"],["BJD","EUN","convencional"],["EUN","TTA","convencional"],
   ["TTA","AGA","convencional"],["AGA","RAK","autopista"],["RAK","CAS","autopista"],["CAS","RBA","autopista"],["RBA","TNM","autopista"],["TNM","ALG","ferry"]],
  "days":{"MA":30,"MR":20}},
 {"id":"R_TN","name":"Túnez desde Génova (sur y oasis)","legs":[
   ["GOA","TUN","ferry"],["TUN","SFX","autopista"],["SFX","GAB","autopista"],["GAB","TAT","convencional"],["TAT","KSG","pista"],
   ["KSG","DOU","pista"],["DOU","TOZ","convencional"],["TOZ","GAF","convencional"],["GAF","KAS","convencional"],
   ["KAS","TUN","convencional"],["TUN","GOA","ferry"]],
  "days":{"TN":30}},
 {"id":"R_TRANS","name":"Transahariana: Marruecos–Mauritania–Argelia–Túnez","legs":[
   ["ALG","TNM","ferry"],["TNM","RBA","autopista"],["RBA","CAS","autopista"],["CAS","RAK","autopista"],["RAK","AGA","autopista"],
   ["AGA","TTA","convencional"],["TTA","EUN","convencional"],["EUN","BJD","convencional"],["BJD","VIL","convencional"],["VIL","GUE","convencional"],
   ["GUE","NDB","pista"],["NDB","ATR","convencional"],["ATR","ZOU","convencional"],["ZOU","BMG","pista"],["BMG","H75","pista"],["H75","TIN","pista"],
   ["TIN","BCH","convencional"],["BCH","TIM","convencional"],["TIM","ELG","convencional"],["ELG","GHA","convencional"],
   ["GHA","TGT","convencional"],["TGT","EOU","convencional"],["EOU","TLB","convencional"],["TLB","TOZ","convencional"],
   ["TOZ","GAF","convencional"],["GAF","KAS","convencional"],["KAS","TUN","convencional"],["TUN","GOA","ferry"]],
  "days":{"MA":15,"MR":10,"DZ":30,"TN":20}},
]

# ---------- Notas generales ----------
notes = [
 "Libia: solo con agencia, visado con invitación y escoltas; no apta para ir por libre (Sahara Overland, nov-2026).",
 "Egipto: sin conexión terrestre posible desde Libia ni Sudán para extranjeros; solo por barco (Ro-Ro desde Grecia, pendiente de verificar) o vía Jordania (Áqaba–Nuweiba).",
 "Marruecos–Argelia: frontera cerrada desde 1994; para ir de Marruecos a Argelia hay que pasar por Mauritania (Tinduf) o por mar.",
]

# ---------- Gasolineras conocidas en zonas de suministro escaso ----------
# diesel: «sí» (estación), «bidones» (venta de bidón, cara), «?» (sin confirmar). approx: coordenadas aproximadas.
def fp(id_, name, c, lat, lon, diesel, src, notes, approx=False, status="estimado"):
    s_ = sources[src]
    return {"id":id_,"name":name,"country":c,"lat":lat,"lon":lon,"diesel":diesel,"approx":approx,
            "source":src,"source_name":s_["name"],"url":s_["url"],"consulted":HOY,"source_type":s_["type"],"status":status,"notes":notes}
fuel_points = [
 fp("FP_DAKJ","Cruce de Dajla (dos estaciones)","MA",23.75,-15.78,"sí","hubb_fuel","Dos estaciones juntas en el cruce de la N1 hacia Dajla.",approx=True),
 fp("FP_TCHIKA","Tchika (a 90 km del cruce de Dajla)","MA",23.0,-16.1,"?","hubb_fuel","Surtidores encendidos pero sin nadie en 2020.",approx=True),
 fp("FP_BIRG","Bir Gandouz","MA",21.63,-16.47,"sí","hubb_fuel","Hasta aquí hay 162 km sin gasolinera desde la estación al sur de Imlili (2020).",approx=True),
 fp("FP_CHAMI_S","13 km al sur de Chami","MR",19.93,-15.95,"sí","hubb_fuel","Además de las dos estaciones del pueblo de Chami.",approx=True),
 fp("FP_TIOU","Tiouilit (a ~100 km de Nuakchot)","MR",18.93,-16.08,"sí","hubb_fuel","",approx=True),
 fp("FP_AKJ","Akjoujt (mitad Nuakchot–Atar)","MR",19.75,-14.39,"sí","hubb_fuel","Estaciones a mitad de camino que venden solo gasóleo.",approx=False),
 fp("FP_ABT","ABT South Camp (KM 300 desde Tinduf)","MR",25.6,-10.4,"?","so_tin","Campamento con combustible y tienda. Hacen falta 300 km de autonomía desde Tinduf.",approx=True),
 fp("FP_BIRM","Bir Moghrein","MR",25.23,-11.58,"sí","so_tin","Estación nueva, ~1-1,6 €/l.",approx=False),
]

# ---------- Clima: medias de máximas y mínimas diarias por mes (°C) ----------
def cl(id_, name, c, lat, lon, tmax, tmin, period, url, rel="alta", src_note=""):
    return {"id":id_,"name":name,"country":c,"lat":lat,"lon":lon,"tmax":tmax,"tmin":tmin,"period":period,
            "source":"wp_clim","source_name":"Wikipedia – Climate data for "+name+(" ("+src_note+")" if src_note else ""),"url":url,
            "consulted":HOY,"source_type":"B" if rel=="alta" else "F","reliability":rel,"status":"confirmado" if rel=="alta" else "estimado"}
climate = [
 cl("C_RAK","Marrakech","MA",31.61,-8.04,[19.1,20.7,23.6,25.7,29.4,33.6,37.7,37.4,32.5,28.5,23.1,20.1],[5.9,7.6,10.3,12.4,15.2,17.9,20.6,21.1,18.6,15.7,10.7,7.3],"1991-2020","https://en.wikipedia.org/wiki/Marrakesh"),
 cl("C_ERR","Errachidia","MA",31.93,-4.43,[15.9,18.2,22.1,26.1,30.3,35.4,39.5,38.2,32.9,26.8,20.6,16.7],[2.0,4.6,8.8,13.0,17.3,22.0,25.8,24.9,19.9,14.2,7.7,3.5],"1991-2020 NOAA","https://en.wikipedia.org/wiki/Errachidia"),
 cl("C_VIL","Dakhla","MA",23.70,-15.94,[22.4,22.3,22.8,22.6,23.3,24.4,24.9,25.9,26.5,26.3,24.9,23.2],[14.3,14.8,15.6,16.2,16.9,18.0,18.9,19.7,19.9,19.3,17.6,15.5],"1991-2020 NOAA","https://en.wikipedia.org/wiki/Dakhla,_Western_Sahara"),
 cl("C_NKC","Nouakchott","MR",18.08,-15.98,[29.1,30.6,32.1,33.5,33.7,34.1,31.4,32.3,34.6,35.8,33.2,30.0],[14.5,15.3,16.9,18.2,19.8,21.7,23.2,24.3,24.5,22.4,19.1,15.8],"1991-2020 ONM/DWD","https://en.wikipedia.org/wiki/Nouakchott"),
 cl("C_ATR","Atar","MR",20.52,-13.05,[28,31,33,36,40,43,44,44,42,38,33,29],[14,17,20,23,26,28,29,29,28,26,21,16],"modelo meteoblue, periodo no indicado","https://en.wikipedia.org/wiki/Atar,_Mauritania","media","meteoblue"),
 cl("C_ZOU","Zouerat","MR",22.73,-12.47,[22,25,26,31,33,36,40,40,37,32,27,23],[12,15,16,18,20,23,26,27,26,22,18,14],"sin fuente ni periodo en la página","https://en.wikipedia.org/wiki/Zouerat","baja"),
 cl("C_TIN","Tindouf","DZ",27.67,-8.15,[20.9,23.8,28.3,30.8,34.2,39.1,43.8,42.3,37.8,32.3,26.3,21.8],[6.3,8.9,12.8,14.3,16.5,20.8,26.4,26.0,22.3,17.7,11.8,8.0],"1981-2010 Meteo-Climat","https://en.wikipedia.org/wiki/Tindouf","media"),
 cl("C_BEC","Béchar","DZ",31.62,-2.22,[16.6,18.8,22.8,27.0,31.7,36.9,40.9,39.6,34.4,28.2,21.3,17.2],[3.3,5.7,10.0,14.4,19.0,23.7,27.7,26.9,22.1,16.0,9.1,4.7],"1991-2020 NOAA","https://en.wikipedia.org/wiki/B%C3%A9char"),
 cl("C_TAM","Tamanrasset","DZ",22.79,5.52,[20.5,22.8,26.4,31.0,34.2,36.1,36.1,35.3,34.2,30.3,25.4,21.9],[4.9,7.2,11.2,15.7,20.1,23.1,23.4,22.9,21.4,16.8,10.7,6.9],"1991-2020 NOAA","https://en.wikipedia.org/wiki/Tamanrasset"),
 cl("C_TUN","Túnez","TN",36.85,10.23,[16.4,16.8,19.4,22.3,26.5,31.0,34.0,34.5,30.5,26.7,21.5,17.6],[8.2,8.1,9.8,12.1,15.4,19.3,22.1,22.9,20.7,17.3,12.8,9.4],"1991-2020","https://en.wikipedia.org/wiki/Tunis"),
 cl("C_TOZ","Tozeur","TN",33.92,8.13,[17.0,19.2,23.0,27.4,32.3,37.1,40.0,39.6,34.9,29.6,22.6,17.9],[6.8,8.1,11.6,15.2,19.5,23.6,26.4,26.7,23.5,18.7,12.3,7.9],"1991-2020","https://en.wikipedia.org/wiki/Tozeur"),
]
# Temporadas: meses (1-12) y zona (países y, opcional, latitud máxima) con su aviso
seasons = [
 {"id":"S_HARM","name":"Harmattan","months":[11,12,1,2,3],"countries":["MR","DZ"],"max_lat":27.0,"region":"","level":"warn",
  "text":"Harmattan (finales de noviembre a mediados de marzo): viento seco del nordeste cargado de polvo. Menos visibilidad, filtro de aire que se colmata antes (lleva recambio o prefiltro) y noches frescas.",
  "source":"brit_harm","source_name":"Encyclopaedia Britannica – Harmattan","url":"https://www.britannica.com/science/harmattan","consulted":HOY,"source_type":"B","status":"confirmado"},
]

db = {"meta":{"version":"2026-12-12.1","generated":HOY,"region":"Norte de África","notes":notes},"fuel_points":fuel_points,"climate":climate,"seasons":seasons,
      "sources":sources,"countries":countries,"data":data,"places":places,"borders":borders,
      "ferries":ferries,"tolls":tolls,"routes":routes,"workshops":workshops}
# La sección «safety» (fichas del MAEC) no sale de este script: se conserva la de la base anterior,
# en el mismo sitio del JSON (justo después de fuel_points) para no mover el diff.
if os.path.exists(OUT):
    safety = json.load(open(OUT)).get("safety")
    if safety is not None:
        keys = list(db)
        keys.insert(keys.index("fuel_points") + 1, "safety")
        db = {k: safety if k == "safety" else db[k] for k in keys}
json.dump(db, open(OUT,"w"), ensure_ascii=False, indent=1)
from collections import Counter
print(len(data),"datos", Counter(x["status"] for x in data), len(places),"lugares", len(ferries),"ferris")
