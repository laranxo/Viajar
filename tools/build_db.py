# Genera data/db.json: base de datos del planificador overland (Norte de África)
# Cada dato lleva fuente, URL, fecha de consulta, tipo de fuente (A-F), fiabilidad y estado.
import json, os, sys, datetime
import talleres  # recambios Iveco y talleres por país (tools/talleres.py)
import marcas  # buscador de concesionarios y asistencia 24 h por marca (tools/marcas.py)
import concesionarios  # concesionarios de otras marcas donde escasean (tools/concesionarios.py)
from paises import EU, SCHENGEN, SCHENGEN_OPEN  # miembros de la UE y de Schengen (tools/paises.py)
from equipo import EQUIPMENT  # equipo obligatorio por país (tools/equipo.py, D-16)
HOY = "2026-12-12"  # fecha de consulta de lo que no dice otra
REV = "2027-01-01"  # última revisión mensual: solo la llevan las fuentes de SRC_REV, las fichas de SAFETY_REV y los datos con on=REV
OUT = sys.argv[1]

SRC = {
 "so_ma": ("Sahara Overland (Chris Scott) – Morocco, act. oct-2026", "https://sahara-overland.com/morocco/", "E"),
 "so_mr": ("Sahara Overland – Mauritania, act. oct-2026", "https://sahara-overland.com/mauritania/", "E"),
 "so_dz": ("Sahara Overland – Algeria, act. nov-2026", "https://sahara-overland.com/algeria-3/", "E"),
 "so_tn": ("Sahara Overland – Tunisia, act. nov-2026", "https://sahara-overland.com/tunisia/", "E"),
 "so_ly": ("Sahara Overland – Libya, act. nov-2026", "https://sahara-overland.com/libya-2/", "E"),
 "eun_ly": ("Euronews – Escoltas policiales y pocos hoteles: viajar a Libia hoy (16-01-2026)", "https://www.euronews.com/2026/01/16/police-escorts-and-limited-hotels-what-is-it-like-to-travel-in-libya-at-the-moment", "C"),
 "dgd_dz": ("Algerie360 – Aviso de la Dirección General de Aduanas sobre el Titre de Passage en Douane (28-05-2025)", "https://www.algerie360.com/voyager-en-algerie-avec-un-vehicule-lessentiel-a-savoir-pour-lete-2025/", "C"),
 "so_eg": ("Sahara Overland – Egypt, act. oct-2026", "https://sahara-overland.com/egypt-2/", "E"),
 "mwn_fuel": ("Morocco World News 01-12-2026 (precios Afriquia)", "https://www.moroccoworldnews.com/2026/12/349028/morocco-cuts-diesel-prices-by-mad-1-gasoline-by-50-centimes/", "C"),
 "tsa_fuel": ("TSA Algérie 01-01-2026 (decisión ARH 31-12-2025)", "https://www.tsa-algerie.com/algerie-nouvelle-hausse-des-carburants-voici-les-nouveaux-prix/", "A"),
 "le360_mr": ("Le360 Afrique 05-03-2026 (precios oficiales Mauritania)", "https://afrique.le360.ma/economie/mauritanie-le-gasoil-augmente-lessence-baisse-ce-quen-pensent-les-usagers_2ROQYIDREVFJJIRUPBJ7IRE3H4/", "A"),
 "sb_mr": ("Sahafat Bladi (junio 2026, 4ª revisión de precios Mauritania)", "https://sahafatbladi.com/en/for-the-fourth-time-in-a-few-months-mauritania-raises-gasoline-and-gasoline-prices/", "A"),
 "hubb_dz": ("Horizons Unlimited – Diesel quality in Algeria (mensajes nov-2024 a mar-2025)", "https://horizonsunlimited.com/hubb/north-africa/diesel-quality-in-algeria-105750-print", "E"),
 "tolls_af": ("Tolls.eu – Overview of fuel prices in Africa (10-12-2026)", "https://www.tolls.eu/fuel/africa", "C"),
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
 "wp_clim": ("Wikipedia (licencia CC BY-SA 4.0) – tablas climáticas de cada ciudad (normales 1991-2020 de NOAA/OMM salvo indicación)", "https://en.wikipedia.org/wiki/Tozeur#Climate", "B"),
 "nasa_power": ("NASA POWER – datos diarios 1991-2020 (MERRA-2 y CERES, cuadrícula de unos 50 km): lluvia, viento, sol y punto de rocío", "https://power.larc.nasa.gov/docs/services/api/temporal/daily/", "B"),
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
 "lm_ma": ("La Méridionale – Grille tarifaire Maroc (Marsella–Tánger Med), vigente desde 25-03-2026", "https://www.lameridionale.fr/sites/default/files/media/document/2026-03/2603_laMeridionale_grille_tarifaire-Maroc.pdf", "C"),
 "mhf_cost": ("MotorhomeFun – Morocco ferry costs (furgoneta de 7,2 m, ida y vuelta abierta)", "https://motorhomefun.co.uk/forum/threads/morocco-ferry-costs.298920", "E"),
 "af_tar": ("AFerry – Tarifa–Tánger Ville, precios medios (act. 01-01-2027)", "https://www.aferry.com/es-es/tarifa-tanger-ville/", "C"),
 "af_alm": ("AFerry – Almería–Nador, precios medios (act. 01-01-2027)", "https://www.aferry.com/es-es/almeria-nador/", "C"),
 "af_mot": ("AFerry – Motril–Tánger Med (sin salidas publicadas, dic-2026)", "https://www.aferry.com/es-es/motril-tanger-med/", "C"),
 "af_bcn": ("AFerry – Barcelona–Tánger Med, precios medios (act. 10-12-2026)", "https://www.aferry.com/es-es/barcelona-tanger-med/", "C"),
 "af_goa": ("AFerry – Génova–Túnez, precios medios (act. 01-01-2027)", "https://www.aferry.com/fr-fr/genoa-tunis/", "C"),
 "af_sal": ("AFerry – Salerno–Túnez, precios medios (act. 05-11-2026)", "https://www.aferry.com/it-it/salerno-tunis/", "C"),
 "af_mrs": ("AFerry – Marsella–Túnez, precios medios (act. 31-12-2026)", "https://www.aferry.com/fr-fr/marseille-tunis/", "C"),
 "af_alc": ("AFerry – Alicante–Orán, precios medios (act. 01-01-2027)", "https://www.aferry.com/fr-fr/alicante-oran/", "C"),
 "af_gtm": ("AFerry – Génova–Tánger Med, precios medios (act. 30-12-2026)", "https://www.aferry.com/it-it/genoa-tanger-med/", "C"),
 "af_civ": ("AFerry – Civitavecchia–Túnez, precios medios (act. 01-01-2027)", "https://www.aferry.com/it-it/civitavecchia-tunis/", "C"),
 "af_pmo": ("AFerry – Palermo–Túnez, precios medios (act. 01-01-2027)", "https://www.aferry.com/it-it/palermo-tunis/", "C"),
 "nb_dz": ("Numbeo – Cost of living in Algeria (act. abr-2025)", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Algeria", "F"),
 "nb_ly": ("Numbeo – Cost of living in Libya (act. abr-2025)", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Libya", "F"),
 "nb_eg": ("Numbeo – Cost of living in Egypt (act. abr-2025)", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Egypt", "F"),
 "nb_mr": ("Numbeo – Cost of living in Mauritania (act. 17-03-2025, 61 entradas)", "https://www.numbeo.com/cost-of-living/country_result.jsp?country=Mauritania", "F"),
 "la_tn": ("Les Afriques – Cost of living in Tunisia 2026 (26-11-2026)", "https://lesafriques.com/en/2026/11/cost-of-living-in-tunisia-2026-a-monthly-budget-in-tunis/", "F"),
 "p4n_douz": ("park4night – Camping Club Desert, Douz (opiniones ene-2026)", "https://park4night.com/en/place/108922", "E"),
 "iov_terjit": ("iOverlander – Terjit Vacances, Nuakchot (opiniones sin fecha)", "https://app.ioverlander.com/places/3983-terjit-vacances", "E"),
 "ovc_eg": ("OpenVan.camp – Camping en reservas naturales de Egipto (04-08-2026)", "https://openvan.camp/en/news/lifestyle/camping-egypt-permit-requirements-costs", "E"),
 "byt_eg26": ("BudgetYourTrip – Egypt (act. 14-11-2026)", "https://www.budgetyourtrip.com/egypt", "F"),
 "tmh_ly": ("Temehu (agencia libia) – Vehicle taxes and charges (tarifas de sep-2010)", "https://www.temehu.com/vehicle-taxes-and-charges.htm", "E"),
 "bdv_ly": ("buch-dein-visum.de – Libya e-Visa (gestoría privada, 2026)", "https://www.buch-dein-visum.de/en/libyen/visum/e-visum", "E"),
 "saiga_ly": ("Saiga Tours – Libyan land border crossings (act. 2026)", "https://www.saigatours.com/article/guide-to-libyan-land-border-crossings", "E"),
 "hubb_eg": ("Horizons Unlimited – Import fees into Egypt overland (dic-2011)", "https://horizonsunlimited.com/hubb/north-africa/import-fees-into-egypt-overland-60532", "E"),
 "le360_ma": ("Le360 – Precios esperados en Casablanca desde el 01-01-2027 (Afriquia y Shell)", "https://fr.le360.ma/economie/carburants-des-prix-a-la-pompe-en-baisse-des-ce-vendredi-1er-janvier_PJXTRMGJDVAWHJKYOAFPNKGSGQ/", "C"),
 "sm_mr": ("Sahara Medias – Precios por ciudad en Mauritania, decisión 05/2026 (02-06-2026)", "https://saharamedias.net/257527/", "C"),
 "lem_tn": ("L'Économiste Maghrébin – Precios de los carburantes en Túnez (28-12-2026, datos del Ministerio a fin de octubre)", "https://www.leconomistemaghrebin.com/2026/12/28/tunisie-letat-perd-il-vraiment-de-largent-sur-les-carburants/", "C"),
 "nat_eg": ("The National – Egypt raises fuel prices by about 10 % (10-12-2026)", "https://www.thenationalnews.com/news/mena/2026/12/10/egypt-raises-fuel-prices-by-about-10-in-second-increase-this-year/", "C"),
 "maec_ma": ("MAEC – Recomendaciones de viaje Marruecos (act. 03-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Marruecos", "A"),
 "maec_tn": ("MAEC – Recomendaciones de viaje Túnez (act. 22-04-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=T%c3%banez", "A"),
 "maec_eg": ("MAEC – Recomendaciones de viaje Egipto (act. 19-10-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Egipto", "A"),
 "usuario": ("Dato del usuario (Manu)", "", "U"),
}
SRC_16 = {"eun_ly", "dgd_dz"}  # consultadas el 16-12-2026
SRC_REV = {"le360_ma", "sm_mr", "lem_tn", "nat_eg", "maec_ma", "maec_tn", "maec_eg", "gnv_cargo",
           "af_tar", "af_alm", "af_goa", "af_mrs", "af_alc", "af_gtm", "af_civ", "af_pmo"}
sources = {k: {"name": v[0], "url": v[1], "type": v[2], "consulted": REV if k in SRC_REV else "2026-12-16" if k in SRC_16 else HOY} for k, v in SRC.items()}

countries = {
 "ES": {"name": "España", "cur": "EUR", "region": "europa"},
 "FR": {"name": "Francia", "cur": "EUR", "region": "europa"},
 "PT": {"name": "Portugal", "cur": "EUR", "region": "europa"},
 "AD": {"name": "Andorra", "cur": "EUR", "region": "europa"},
 "IT": {"name": "Italia", "cur": "EUR", "region": "europa"},
 "MA": {"name": "Marruecos", "cur": "MAD", "region": "norte_africa"},
 "MR": {"name": "Mauritania", "cur": "MRU", "region": "norte_africa"},
 "DZ": {"name": "Argelia", "cur": "DZD", "region": "norte_africa"},
 "TN": {"name": "Túnez", "cur": "TND", "region": "norte_africa"},
 "LY": {"name": "Libia", "cur": "LYD", "region": "norte_africa"},
 "EG": {"name": "Egipto", "cur": "EGP", "region": "norte_africa"},
}

data = []
def d(c, cat, key, label, value, unit="", cur="", src=None, status="estimado", rel="media", notes="", valid="", nat="", on=""):
    s = sources.get(src) if src else None
    data.append({
        "id": f"{c}.{cat}.{key}" + (f".{nat}" if nat else ""),
        "country": c, "category": cat, "key": key, "label": label,
        "value": value, "unit": unit, "currency": cur, "nationality": nat,
        "source": src or "", "source_name": s["name"] if s else "", "url": s["url"] if s else "",
        "consulted": (on or HOY) if s else "", "valid_until": valid,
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
d("MA","combustible","gasoleo","Gasóleo (precio por litro)",14.95,"/l","MAD","le360_ma","estimado","media",
  "Afriquia en Casablanca desde el 01-01-2027: precio esperado tras bajar 0,25 (antes 15,20); Shell, 14,96. Le Matin da una media de unos 14,74. Varía entre distribuidoras y estaciones.", on=REV)
d("MA","combustible","factor_sahara","Factor de precio en el Sáhara Occidental (Laayoune, Dakhla)",0.70,"× precio nacional","", "so_ma","estimado","media",
  "Sahara Overland dice que allí el combustible es «alrededor de un 30 % más barato». Hay gasolinera en la misma frontera con Mauritania y la siguiente en Mauritania puede costar hasta el doble.")
d("MA","combustible","gasolina","Gasolina (precio por litro)",13.97,"/l","MAD","le360_ma","estimado","media","Afriquia en Casablanca, precio esperado desde el 01-01-2027 (antes 14,09).", on=REV)
d("MR","combustible","gasoleo","Gasóleo (precio por litro)",62.13,"/l","MRU","sm_mr","contradictorio","baja",
  "Precio máximo en Nuakchot desde junio de 2026 (Nuadibú 60,64; Atar 62,66; Zuerat 61,81). Mauriweb y El Wassat dan 61,02 para la misma decisión. No se ha encontrado un cambio posterior: verificar al llegar. En el interior escasea; en bidones al borde de la carretera hasta 4 veces más caro (en Chami hasta 200 MRU/l).", on=REV)
d("MR","combustible","disponibilidad","Disponibilidad","Escasa fuera de las ciudades; llevar autonomía","", "", "so_mr","estimado","media","")
d("DZ","combustible","gasoleo","Gasóleo (precio por litro)",31.0,"/l","DZD","tsa_fuel","confirmado","alta",
  "Naftal desde el 01-01-2026 (antes 29,01). La ley de finanzas de 2027 permite revisarlo durante el año, sin subida anunciada a 31-12-2026 (Algérie360). Gasóleo con mucho azufre (<2000 ppm).")
d("DZ","combustible","azufre","Azufre del gasóleo","< 2.000 ppm (no es gasóleo de bajo azufre)","", "", "hubb_dz","estimado","media",
  "Viajeros 2024-2025: un Euro 6 tuvo errores de NOx y de arranque; recomiendan aditivo, cambiar antes aceite y filtro de gasóleo, y avisan de que EGR, filtro de partículas y catalizador pueden fallar. La gasolina sin plomo se encuentra sin problema.", on="2026-12-13")
d("DZ","combustible","tasa_salida","Tasa de combustible al salir hacia Túnez","desde 1.000 DZD","", "DZD","so_dz","estimado","media","Cobrada al salir de Argelia hacia Túnez.")
d("TN","combustible","gasoleo","Gasóleo sin azufre (precio por litro)",2.205,"/l","TND","lem_tn","confirmado","media",
  "El gasóleo ordinario cuesta 1,985 TND. Precio regulado por el Estado.", on=REV)
d("LY","combustible","gasoleo","Gasóleo (precio por litro)",0.15,"/l","LYD","gpp_ly","confirmado","media",
  "GlobalPetrolPrices 09-03-2026; Sahara Overland (nov-2026) da el mismo valor. Hay planes de reforma de subvenciones.")
d("EG","combustible","gasoleo","Gasóleo «solar» (precio por litro)",22.50,"/l","EGP","nat_eg","confirmado","media",
  "Precio oficial tras la subida del 10-12-2026 (antes 20,50).", on=REV)
# Gasolina (motos, coches y furgonetas de gasolina). Las cifras de Tolls.eu cuadran con el gasóleo de arriba (DZ, TN, LY, EG).
for c, v, cur, st, rel, n in [
    ("DZ", 46.8, "DZD", "estimado", "media", "Gasolina sin plomo de Naftal."),
    ("LY", 0.15, "LYD", "estimado", "media", "Subvencionada; hay planes de reforma. Fuera de las ciudades puede faltar."),
]:
    d(c, "combustible", "gasolina", "Gasolina (precio por litro)", v, "/l", cur, "tolls_af", st, rel, "Media a 10-12-2026. " + n, on="2026-12-13")
d("TN","combustible","gasolina","Gasolina (precio por litro)",2.525,"/l","TND","lem_tn","confirmado","media","Precio regulado por el Estado, sin cambios desde el 24-11-2022.", on=REV)
d("EG","combustible","gasolina","Gasolina (precio por litro)",24.50,"/l","EGP","nat_eg","confirmado","media",
  "Gasolina 92 tras la subida del 10-12-2026 (antes 22,25); la de 80, 22,75 y la de 95, 26,50.", on=REV)
d("MR","combustible","gasolina","Gasolina (precio por litro)",65.02,"/l","MRU","sm_mr","contradictorio","baja",
  "Precio máximo en Nuakchot desde junio de 2026 (Nuadibú 64,91; Atar 65,54; Zuerat 66,22). Mauriweb y El Wassat dan 64,01 para la misma decisión. Sin cambio posterior encontrado: verificar al llegar.", on=REV)
# España, Portugal, Francia y Andorra: en tools/db_europa.py (Weekly Oil Bulletin de la UE, como el resto de países de la UE)

# ---------- Visados (pasaporte español) ----------
d("MA","visados","visado","Visado","No necesario; 90 días","", "", "maec_ma","confirmado","alta",
  "Hasta 90 días por semestre y 6 meses al año como máximo. Pasaporte con más de 6 meses de validez: el DNI no vale.", nat="ES", on=REV)
d("MA","visados","coste","Coste del visado",0,"","EUR","maec_ma","confirmado","alta","",nat="ES", on=REV)
d("MA","visados","dias_max","Estancia máxima",90,"días","","maec_ma","confirmado","alta","",nat="ES", on=REV)
d("MR","visados","visado","Visado","Visado electrónico obligatorio (desde 2025); se paga en frontera","", "", "so_mr","confirmado","media",
  "Imprimir el e-visa. Aprobación en ~24 h si adjuntas hoteles de Nuadibú y Nuakchot; otros esperaron ~10 días por uno de 3 meses y entradas múltiples.",nat="ES")
d("MR","visados","coste","Coste del visado",55,"","EUR","so_mr","confirmado","media","En efectivo en la frontera.",nat="ES")
d("MR","visados","dias_max","Estancia máxima (visado de 3 meses)",90,"días","","so_mr","estimado","media","Depende de lo concedido.",nat="ES")
d("DZ","visados","visado","Visado","Obligatorio: consulado con circuito reservado, o visado a la llegada con agencia","", "", "so_dz","estimado","media",
  "No hay e-visa. Visado a la llegada (desde 2023) con preautorización de una agencia que te escolta. Sin agencia hace falta certificado de alojamiento. En el consulado, 95 € hasta 90 días (consulado de Barcelona y embajada, 01-01-2027); pídelo al menos 4 semanas antes (MAEC).",nat="ES")
d("DZ","visados","coste","Coste del visado a la llegada (1 mes)",335,"","EUR","so_dz","estimado","media","Subió a 335 € en febrero de 2025; en efectivo. En el consulado en España cuesta 95 € hasta 90 días y 115 € para más.",nat="ES")
d("DZ","visados","dias_max","Estancia máxima",30,"días","","so_dz","estimado","media","Visado a la llegada de un mes.",nat="ES")
d("TN","visados","visado","Visado","No necesario para la UE; 90 días","", "", "maec_tn","confirmado","alta","Si llegas por mar piden reserva de hotel pagada y billete de vuelta. Pasaporte con 3 meses de validez tras la salida: el DNI solo no vale.",nat="ES", on=REV)
d("TN","visados","coste","Coste del visado",0,"","EUR","maec_tn","confirmado","alta","",nat="ES", on=REV)
d("TN","visados","dias_max","Estancia máxima",90,"días","","maec_tn","confirmado","alta","",nat="ES", on=REV)
d("LY","visados","visado","Visado","E-visa con invitación de agencia; circuito o escolta obligatorios","", "", "so_ly","contradictorio","baja",
  "Dato dudoso: el MAEC (16-11-2026) dice que Libia no emite visados de turismo; Sahara Overland y Wikipedia dicen que hay e-visa de turista con agencia. Confírmalo con la agencia. Se puede recoger en Ras Ajdir.",nat="ES")
d("LY","visados","coste","Coste del e-visa (una entrada)",63,"","USD","so_ly","estimado","media","Más el coste de la agencia (pendiente).",nat="ES")
d("LY","visados","dias_max","Estancia máxima",90,"días","","bdv_ly","estimado","baja",
  "E-visa de una entrada: hasta 90 días dentro de 6 meses, sin prórroga (gestoría privada, 2026). En la práctica la invitación de la agencia fija las fechas: pide los días que necesitas.",nat="ES")
d("EG","visados","visado","Visado","Visado a la llegada o e-visa","", "", "maec_eg","confirmado","alta","Se da en aeropuertos, puertos y fronteras terrestres; una sola entrada.",nat="ES", on=REV)
d("EG","visados","coste","Coste del visado (una entrada)",36,"","USD","maec_eg","confirmado","alta","30 USD de visado y 6 de gastos de gestión.",nat="ES", on=REV)
d("EG","visados","dias_max","Estancia máxima",30,"días","","maec_eg","confirmado","alta","Prorrogable en oficinas de inmigración (Overlanding Association, 2019).",nat="ES", on=REV)

# ---------- Aduanas / importación temporal ----------
d("MA","aduanas","importacion","Importación temporal del vehículo","180 días por año natural; sin prórroga","", "", "ovc_ma","estimado","media",
  "Gratuita. Las autocaravanas cuentan como turismo (6 meses); los comerciales ligeros solo 3 meses. Si se usan los 6 meses, no hay nueva admisión ese año. Comprobar cómo figura el Xeito en la ficha técnica (camión vs autocaravana).")
d("MA","aduanas","cpd","Carnet de Passage en Douane (CPD)","No necesario","", "", "ovc_ma","estimado","media","")
d("MA","aduanas","coste","Coste de importación temporal",0,"","EUR","ovc_ma","estimado","media","")
d("MA","aduanas","dias_max","Días máximos del vehículo",180,"días/año","","ovc_ma","estimado","media","")
d("MR","aduanas","importacion","Permiso de importación temporal","Hoja A4 blanca en la aduana; mínimo 10 días, pedir más","", "", "so_mr","confirmado","media","Hay que fotografiar el vehículo y mandar las fotos a un WhatsApp oficial.")
d("MR","aduanas","coste","Coste del permiso",10,"","EUR","so_mr","confirmado","media","En euros o dírhams.")
d("MR","aduanas","cpd","CPD","No mencionado","", "", "so_mr","estimado","baja","")
d("DZ","aduanas","importacion","Importación temporal del vehículo","Titre de Passage en Douane (TPD): 3 meses, prorrogable hasta 6","", "", "dgd_dz","confirmado","media",
  "Aviso de la Dirección General de Aduanas recogido por la prensa (mayo de 2025); el TPD se tramita en la plataforma ALCES de la aduana. El aviso no dice el coste.", on="2026-12-16")
d("DZ","aduanas","escolta","Escolta de agencia obligatoria (vehículo propio)","Oficialmente desde la frontera hasta el sur profundo y vuelta","", "", "so_dz","estimado","media",
  "Agencia: 120-150 €/día con su coche o 90 €/día en el tuyo, más 50-100 €/día los días de tránsito. La gendarmería puede imponer escoltas en controles del sur.")
d("DZ","aduanas","escolta_dia","Coste de escolta de agencia (en tu vehículo)",90,"/día","EUR","so_dz","estimado","media","Más 50-100 €/día en días de tránsito.")
d("TN","aduanas","importacion","Importación temporal del vehículo","3 meses, gratis, sin CPD","", "", "so_tn","confirmado","media","")
d("TN","aduanas","coste","Coste",0,"","EUR","so_tn","confirmado","media","")
d("TN","aduanas","dias_max","Días máximos del vehículo",90,"días","","so_tn","confirmado","media","")
d("TN","aduanas","zonas","Zonas restringidas","Extremo sur militar; permiso y guía en partes del Gran Erg Oriental","", "", "so_tn","estimado","media","")
d("LY","aduanas","importacion","Importación temporal del vehículo","Tasa fija de entrada + matrícula libia + seguro; con Carnet de Passage no hay más tasa","", "", "tmh_ly","estimado","baja",
  "Temehu (tarifas de sep-2010): tasa fija 150 LYD coche o 4×4, 250 LYD minibús, 351 LYD camión; matrícula ~15 LYD + 100 LYD de fianza que se devuelve al salir; sin carnet, 100 USD autocaravana o 150 USD camión. La agencia que te invita lo tramita en Ras Ajdir.")
d("LY","aduanas","coste","Tasa de entrada del vehículo + matrícula (camión, sin fianza)",366,"","LYD","tmh_ly","estimado","baja",
  "351 LYD de camión (hipótesis desfavorable para el Xeito; como minibús serían 250) + 15 LYD de matrícula. Tarifas de 2010: confirmar con la agencia.")
d("LY","aduanas","paso","Paso fronterizo para turistas","Solo Ras Ajdir (Túnez); Salloum (Egipto) cerrado a extranjeros desde mayo de 2026","", "", "saiga_ly","estimado","media",
  "Ras Ajdir abrió la mayor parte de 2026 pero puede cerrar sin aviso. Ghadames–Debdeb (Argelia) en la práctica cerrado.")
d("EG","aduanas","cpd","Carnet de Passage en Douane (CPD)","Probablemente necesario","", "", "so_eg","estimado","baja",
  "Sahara Overland: «puede seguir siendo necesario», algunos pagaron 400 USD. Overlanding Association (2019): obligatorio; garantía hasta 200 % del valor.")
d("EG","aduanas","matricula","Matrícula y licencia egipcias temporales","Se «alquilan» en frontera; válidas como el visado","", "", "oa_eg","estimado","baja","Al salir piden certificado de no tener multas.")
d("EG","aduanas","coste","Tasa aduanera aproximada",400,"","USD","so_eg","estimado","baja",
  "Cifra citada por viajeros; no oficial. En 2011 un Land Rover que entró por ferri desde Jordania pagó ~850 EGP en total: impuesto de importación 520, seguro 160, matrícula 50, tasa 4×4 20, gestor 70 (Horizons Unlimited).")
d("EG","aduanas","acceso","Cómo entrar con vehículo","Solo por mar: Ro-Ro desde Grecia o ferri Áqaba (Jordania)–Nuweiba","", "", "so_eg","estimado","media",
  "Las fronteras terrestres con Libia y Sudán están cerradas a extranjeros. Trámites de aduana de horas o días.")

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
d("TN","seguros","coste","Seguro fronterizo si la Carta Verde no cubre TN (30 días)",80,"/30 días","EUR","so_tn","estimado","baja",
  "Sahara Overland (nov-2026) solo da el precio de moto: unos 80 € al mes en la «assurance» local de frontera. Para un camión o autocaravana grande será más. Lo normal es que la Carta Verde española cubra TN: compruébalo y márcalo en Presupuesto.")
d("LY","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","")
d("LY","seguros","coste","Seguro libio en frontera (15 días)",30,"/15 días","LYD","tmh_ly","estimado","baja",
  "Temehu: entre 10 y 30 LYD por vehículo y 15 días según aseguradora y tipo de vehículo. Tarifas de 2010: tómalo como mínimo; la agencia que te invita suele tramitarlo.")
d("EG","seguros","carta_verde","¿Vale la Carta Verde?",False,"","","race_cv","estimado","alta","Tampoco vale la tarjeta amarilla COMESA.")
d("EG","seguros","rc","Seguro","Se compra en frontera o en el puerto de llegada","", "", "oa_eg","estimado","baja","")
d("EG","seguros","coste","Seguro egipcio (1 mes)",30,"/30 días","USD","hubb_eg","estimado","baja",
  "En 2011 unos viajeros pagaron 160 EGP por 1 mes (500 EGP por 3 meses), unos 27 USD de entonces. La libra se ha devaluado mucho: se guarda en dólares como orden de magnitud. No hay cifra reciente publicada.")

# ---------- Carreteras ----------
d("MA","carreteras","peaje_clase","Clases de peaje en autopistas (ADM)","1: 2 ejes y hasta 1,30 m sobre el eje delantero (coches y motos); 2: 2 ejes y más alto, o más de 2 ejes y bajo (furgonetas, autocaravanas, coche con caravana); 3: más de 2 ejes y alto","", "", "tg_ma","estimado","media","El Xeito paga clase 2. La app elige la clase por el tipo de vehículo; cámbiala en Vehículo si no es la tuya.")
d("MR","carreteras","seguridad","Seguridad","Se puede circular sin guía; precaución en el este, cerca de Malí","", "", "so_mr","estimado","media","A veces piden llegar a un pueblo antes de anochecer o acampar junto a la policía.")
d("DZ","carreteras","zonas_no","Zonas desaconsejadas","Oeste del Tanezrouft hacia Malí y carretera al sur de Tamanrasset hacia Níger","", "", "so_dz","estimado","media","")
d("LY","carreteras","seguridad","Seguridad","Riesgo alto según Francia y Reino Unido; país dividido GNU/LNA","", "", "so_ly","confirmado","media","Escoltas 24 h en zona LNA.")
d("EG","carreteras","zonas","Desierto occidental","Gilf Kebir: permisos de meses y escolta armada; libre el Desierto Blanco","", "", "so_eg","estimado","media","")

# ---------- Coste de vida ----------
d("MA","vida","comida_pp_dia","Comida y bebida por persona y día (cocinando en la camper)",6.7,"/persona/día","EUR","cm_budget","estimado","media",
  "300-500 € al mes para 2 personas (punto medio 400 €), 2026. Antes: BudgetYourTrip 124 MAD (viajeros sin camper).")
d("MA","vida","camping_noche","Camping por noche (2 personas + autocaravana, con luz)",12,"/noche","EUR","cm_budget","estimado","media",
  "9-15 € por noche más 2-3 € de electricidad, 2026. Ej. Le Relais de Marrakech: 100 MAD ene-jun y sep-dic, 200 MAD jul-ago.")
# Comida fuera de Marruecos: no hay presupuestos de viajeros en camper publicados. Regla común: 1,5 veces una comida
# en restaurante barato (una comida fuera + compra para el resto). En Marruecos (Campings.ma) sale algo por encima de esta regla.
COMIDA = "Estimado como 1,5 veces una comida en restaurante barato ({}): una comida fuera y compra para el resto del día."
d("MR","vida","comida_pp_dia","Comida por persona y día",200,"/persona/día","MRU","nb_mr","estimado","baja",
  COMIDA.format("135 MRU, rango 100-300") + " BudgetYourTrip (nov-2026) da 373 MRU comiendo siempre fuera. Numbeo solo tiene 61 entradas en Mauritania.")
d("MR","vida","camping_noche","Camping por noche (2 personas + vehículo)",500,"/noche","MRU","iov_terjit","estimado","baja",
  "Terjit Vacances, en la playa de Nuakchot: «500 para 2 (12,50 €)», con 4×4. Otra opinión da 2.500 ouguiyas antiguas (250 MRU) por persona. Fuera de las ciudades se acampa libre.")
d("DZ","vida","comida_pp_dia","Comida por persona y día",450,"/persona/día","DZD","so_dz","estimado","media",
  COMIDA.format("comida de carretera desde 300 DZD, Sahara Overland nov-2026") + " Numbeo (abr-2025) da 2,36 € por comida barata al cambio oficial.")
d("DZ","vida","camping_noche","Camping por noche",1000,"/noche","DZD","so_dz","estimado","media",
  "Sahara Overland (nov-2026): «camping from 1000d». Hay pocos campings; con escolta se duerme donde indique la agencia.")
d("DZ","vida","hotel_noche","Hotel turístico, habitación por noche (con desayuno)",9000,"/noche","DZD","so_dz","estimado","media","Sahara Overland, nov-2026. Hay muchos menos que en Marruecos.")
d("TN","vida","comida_pp_dia","Comida por persona y día",20,"/persona/día","TND","la_tn","estimado","media",
  COMIDA.format("13,50 TND en Túnez capital, nov-2026") + " La compra mensual de un hogar de 4 personas sale a 594 TND.")
d("TN","vida","camping_noche","Camping por noche (2 personas + autocaravana)",36,"/noche","TND","p4n_douz","estimado","media",
  "Camping Club Desert (Douz), ene-2026: 12 TND la autocaravana + 12 TND por persona; electricidad 5 TND y agua 5 TND/100 l aparte.")
d("TN","vida","hotel_noche","Hotel u hostal, habitación doble por noche",160,"/noche","TND","byt_tn","estimado","baja","80 TND por persona en habitación doble.")
d("LY","vida","comida_pp_dia","Comida por persona y día",30,"/persona/día","LYD","nb_ly","estimado","baja",
  COMIDA.format("20 LYD, rango 12-40, Numbeo abr-2025") + " Sahara Overland (nov-2026): pizza 20-30 LYD. Al cambio paralelo (9,1 LYD/€) sale más barato que al oficial.")
d("LY","vida","camping_noche","Pernocta por noche (no hay campings: hotel básico)",90,"/noche","LYD","so_ly","estimado","baja",
  "No hay campings en uso: Euronews (ene-2026) dice que los del desierto están «todos en desuso» y que se acampa libre en las dunas solo con guías. Sahara Overland (nov-2026): con escolta, en zona del LNA te llevan «de un hotel seguro al siguiente»; hotel básico 80-100 LYD. Fuera de esa zona duermes donde decida la agencia.", on="2026-12-16")
d("LY","vida","hotel_noche","Hotel básico, habitación por noche",90,"/noche","LYD","so_ly","estimado","media","Sahara Overland (nov-2026): hotel básico 80-100 LYD.")
d("EG","vida","comida_pp_dia","Comida por persona y día",300,"/persona/día","EGP","nb_eg","estimado","media",
  COMIDA.format("200 EGP, rango 100-400, Numbeo abr-2025 con 5.559 entradas") + " BudgetYourTrip (nov-2026) da 1.165 EGP comiendo siempre fuera como turista.")
d("EG","vida","camping_noche","Camping por noche en reserva natural (por persona)",200,"/noche","EGP","ovc_eg","estimado","baja",
  "Tasa de acampada en Wadi El Rayan para extranjeros (ago-2026). Las reservas exigen permiso de la Agencia de Medio Ambiente y la entrada se dobla de noche. En el Desierto Blanco se acampa con permiso o con guía.")
d("EG","vida","hotel_noche","Hotel, habitación doble por noche",3081,"/noche","EGP","byt_eg26","estimado","media","BudgetYourTrip, act. 14-11-2026; 1.540 EGP por persona.")

# ---------- Mantenimiento ----------
# Recambios Iveco y talleres: fichas en tools/talleres.py; aquí el resumen por país para la ficha de país
sources.update(talleres.sources())
workshops = talleres.workshops() + concesionarios.workshops()
sources.update(concesionarios.sources())
sources.update(marcas.sources())
brands = marcas.brands()
for c, (v, src, st, rel, nt) in talleres.SUMMARY.items():
    d(c,"mantenimiento","iveco","Recambios Iveco y talleres de camión",v,"","",src,st,rel,nt)
    data[-1]["consulted"] = talleres.consultado(src)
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
      basis="«desde», autocaravana estándar, un sentido", ref_len=None, freight=None, high=None, car=None):
    # high = (precio €, longitud máxima m, base del cálculo, fuente, fiabilidad): tarifa de vehículo de más de 2,9 m de alto
    # car = (precio «desde» de coche con conductor €, fuente): base de coches y motos y, si no hay otra, de la de vehículo alto
    if car and not high: high = alto(*car)
    # un vehículo alto nunca paga menos que el camper «desde»: si la estimación por coche sale por debajo, hay que dar high
    assert not (camper and high and high[0] < camper), f"{id_}: tarifa de vehículo alto ({high[0]} €) por debajo de la de camper ({camper} €)"
    cs = sources[car[1]] if car else None
    s = sources[src]
    hs = sources[high[3]] if high else None
    return {"id":id_,"from":a,"to":bb,"operators":ops,"hours":hours,"frequency":freq,"season":season,
            "price_camper_from_eur":camper,"price_basis":basis if camper else "",
            # longitud (m) a la que corresponde el precio «desde»; para vehículos más largos o de más de 2,9 m de alto
            # la app lo escala por longitud (estimación) y usa la tarifa de carga como tope desfavorable si existe
            "ref_len":ref_len if camper else None, "freight":freight,
            "price_high_eur":high[0] if high else None, "high_max_len":high[1] if high else None,
            "price_car_eur":car[0] if car else None, "car_source":cs["name"] if cs else "", "car_url":cs["url"] if cs else "",
            "high_basis":high[2] if high else "", "high_reliability":high[4] if high else "", "high_source":hs["name"] if hs else "", "high_url":hs["url"] if hs else "",
            "source":src,"source_name":s["name"],"url":s["url"],"consulted":REV if car and car[1] in SRC_REV else HOY,"source_type":s["type"],
            "reliability":rel,"status":status if (camper or high) else "pendiente","notes":notes}
# Vehículo alto sin cotización publicada: en la tarifa oficial de La Méridionale (2026) un camping-car de más de 2,50 m
# y hasta 10 m cuesta 2,65 veces un coche bajo de menos de 4,5 m, tanto en el mínimo (146/55) como en el máximo (1261/476).
# Se aplica ese factor al precio «desde» de coche con conductor del comparador: estimación prudente (incluye conductor).
R_ALTO = 2.65
R_ALTO_ES = str(R_ALTO).replace('.', ',')  # en el texto, con coma decimal
alto = lambda car, src, txt="": (int(round(car * R_ALTO / 5) * 5), 10, f"estimado: coche desde {car} € × {R_ALTO_ES} (relación camping-car alto/coche de la tarifa de La Méridionale){txt}", src, "baja")
XEITO_NOTE = "El Xeito (7,5 m × 3,5 m alto) puede ir con tarifa de vehículo alto o camión: pedir cotización. "
ferries = [
 f("F_ALG_TNM","ALG","TNM","DFDS/FRS, Baleària, Trasmediterránea, Armas, AML",1.75,"30-40 diarios",110,"vf_ma",
   XEITO_NOTE+"110 € = mitad de 220 € pagados por una ida y vuelta abierta con autocaravana de 7 m (dic-2024, agencia en Palmones, VoyageForum). "
   "En invierno 2025-26 varios viajeros pagaron 130 € ida y vuelta abierta con DFDS, autocaravana + 2 adultos, sin medidas (MotorhomeFun). "
   "DFDS: 30 % de descuento para autocaravana + 2 pasajeros en ida y vuelta, del 09-11-2026 al 31-05-2027 (dfds.com). "
   "Las agencias de Palmones/Algeciras venden billetes abiertos más baratos que la web.",
   basis="autocaravana de 7 m + 2 personas, un sentido (mitad de ida y vuelta abierta)", rel="media", ref_len=7,
   high=(135, 7.5, "furgoneta de 7,2 m: 270 € ida y vuelta abierta comprada en agencia (MotorhomeFun); en el Estrecho la altura no suele cambiar la tarifa de agencia", "mhf_cost", "baja")),
 f("F_TAR_TNG","TAR","TNG","Baleària, AML",1.0,"~77 semanales",None,"fh_es",XEITO_NOTE+"Barcos rápidos: comprobar que admiten 3,5 m de alto; si no, ir por Algeciras. Coche con conductor 149-216 €, AFerry 01-01-2027.",car=(149,"af_tar")),
 f("F_ALM_NDR","ALM","NDR","Baleària",9,"1 diario",None,"fh_es",XEITO_NOTE+"Coche con conductor 180-220 € (428 € en punta), AFerry 01-01-2027, solo con salidas de Baleària. Baleària anuncia ida y vuelta desde 120 € por pasajero en su oferta de caravanas.",car=(180,"af_alm")),
 f("F_MOT_TNM","MOT","TNM","Baleària",8,"sin salidas publicadas en dic-2026",None,"af_mot",XEITO_NOTE+"AFerry no muestra horarios ni precios para esta ruta en diciembre de 2026: comprobar si opera antes de planificarla."),
 f("F_BCN_TNM","BCN","TNM","GNV",31,"3 semanales",None,"fh_es",XEITO_NOTE+"Coche con conductor 240-350 € (900 € en punta), AFerry 10-12-2026.",car=(240,"af_bcn")),
 f("F_GOA_TNM","GOA","TNM","GNV",50,"2 semanales",340,"fh_it",XEITO_NOTE+"Coche con conductor 255-400 € (1.420 € en punta), AFerry 30-12-2026.",car=(255,"af_gtm")),
 f("F_GOA_TUN","GOA","TUN","GNV, CTN",25,"3 semanales (GNV 2, CTN 1)",300,"fh_it",XEITO_NOTE+"Con CTN los trámites se hacen a bordo. GNV distinguía en 2013 camper de 5-7 m de menos o más de 2,90 m de alto (CamperOnLine). Coche con conductor 295-410 € (1.156 € en punta), AFerry 01-01-2027.",car=(295,"af_goa"),freight={"per_lm":226,"fixed":125,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 132 €/m lineal + BAF 59,75 €/m + ETS 34,25 €/m; fijo: pasaje del conductor 100 € + THC Génova 25 €. Tarifa de mercancías, no de turismo: solo como tope si clasifican el Xeito como camión."}),
 f("F_CIV_TUN","CIV","TUN","GNV, Grimaldi",22,"2 semanales",130,"fh_it",XEITO_NOTE+"Coche con conductor 103-115 € (601 € en punta), AFerry 01-01-2027.",car=(103,"af_civ"),freight={"per_lm":170,"fixed":50,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 99 €/m lineal + BAF 44 €/m + ETS 27 €/m; fijo: pasaje del conductor 50 €. Tarifa de mercancías: tope si clasifican el Xeito como camión."}),
 f("F_SAL_TUN","SAL","TUN","Grimaldi",24,"hasta 2 semanales",110,"fh_it",XEITO_NOTE+"Coche con conductor 78-109 € (327 € en punta), AFerry 05-11-2026. Grimaldi suma 15 € por persona y trayecto de derechos fijos y 11,80 € de tasa tunecina.",car=(78,"af_sal")),
 f("F_PMO_TUN","PMO","TUN","GNV, Grimaldi",11,"3 semanales (GNV 1, Grimaldi 2)",70,"fh_it",XEITO_NOTE+"Coche con conductor 90-121 € (417 € en punta), AFerry 01-01-2027.",car=(90,"af_pmo"),freight={"per_lm":118.5,"fixed":30,"source":"gnv_cargo","url":"https://www.gnv.it/en/cargo/listini/tunisia","valid_from":"2026-10-08","note":"Carga rodada 68 €/m lineal + BAF 29 €/m + ETS 21,50 €/m; fijo: pasaje del conductor 30 €. Tarifa de mercancías: tope si clasifican el Xeito como camión."}),
 f("F_MRS_TUN","MRS","TUN","CTN, Corsica Linea",24,"2 semanales",None,"af_mrs",XEITO_NOTE+"Coche con conductor 428-517 € (1.899 € en punta), AFerry 31-12-2026.",car=(428,"af_mrs")),
 f("F_ALC_ORN","ALC","ORN","Algérie Ferries, Nouris Elbahr",13.5,"2 semanales (1 cada naviera)",None,"af_alc",XEITO_NOTE+"Coche con conductor 314-588 € (932 € en punta), AFerry 01-01-2027. En verano de 2026 Argelia prohibió fourgons en Argel y Orán del 15-06 al 15-09 (Ulysse): confirmar que aceptan una autocaravana.",car=(314,"af_alc")),
 f("F_MRS_TNM","MRS","TNM","La Méridionale",None,"consultar",160,"lm_ma",XEITO_NOTE+"Tarifa oficial publicada: vehículo sin pasajeros ni camarote. Camping-car de 1,80-2,50 m: 98-934 €; de más de 2,50 m y hasta 10 m: 146-1.261 €; más 61,67 € de tasas portuarias por vehículo y 15-17 € por pasajero.",basis="tarifa oficial mínima de camping-car de 1,80-2,50 m (98 €) + tasas de puerto (61,67 €), un sentido, sin pasajeros",rel="alta",status="confirmado",high=(208, 10, "tarifa oficial mínima de camping-car de más de 2,50 m y hasta 10 m (146 €) + tasas de puerto (61,67 €); máximo 1.261 € + tasas", "lm_ma", "alta")),
]
for x in ferries:
    if x["price_camper_from_eur"] is None and x["price_high_eur"] is None: x["status"]="pendiente"

# ---------- Peajes conocidos (Marruecos, por clase ADM) ----------
tolls = [  # classes = MAD por clase ADM 1, 2 y 3 (TollGuru); cost = clase 2, la de antes
 {"a":"TNM","b":"RBA","classes":[103,174,210],"cur":"MAD","source":"tg_ma","notes":"Kénitra N–Tánger Med + Rabat–Kénitra (suma de tramos: 89+14, 151+23, 182+28)."},
 {"a":"RBA","b":"CAS","classes":[25,36,43],"cur":"MAD","source":"tg_ma","notes":"Casablanca–Rabat."},
 {"a":"CAS","b":"RAK","classes":[89,133,161],"cur":"MAD","source":"tg_ma","notes":"Nouaceur–Marrakech; desde el centro de Casablanca algo más."},
]
for t in tolls: t["cost"] = t["classes"][1]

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
 "Egipto: sin conexión terrestre posible desde Libia ni Sudán para extranjeros; solo por barco (Ro-Ro desde Grecia) o vía Jordania (Áqaba–Nuweiba) (Sahara Overland, oct-2026).",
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
            "source":"wp_clim","source_name":"Wikipedia (CC BY-SA 4.0) – Climate data for "+name+(" ("+src_note+")" if src_note else ""),"url":url,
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

# ---------- Seguridad (MAEC), países de Europa (Italia, Balcanes, Turquía, Reino Unido, Suiza, Austria) y Norteamérica ----------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seguridad import SAFETY
import db_europa, db_america, db_gb_alpes, db_europa_resto, db_asia_este, db_caucaso, db_asia_central, db_mongolia_iran, db_oriente_medio, db_subcontinente, db_sudeste, db_china, db_oriente_resto, db_rusia, visados
safety = dict(SAFETY)
visados.fuentes(globals())
db_europa.add(globals())
db_america.add(globals())
db_gb_alpes.add(globals())
db_europa_resto.add(globals())  # resto de Europa (lote 1, 2026-12-21)
db_asia_este.add(globals())  # Japón y Corea del Sur (2026-12-21)
db_caucaso.add(globals())  # Georgia, Armenia y Azerbaiyán (2026-12-21)
db_asia_central.add(globals())  # Kazajistán, Uzbekistán, Kirguistán, Tayikistán y Turkmenistán (2026-12-21)
db_mongolia_iran.add(globals())  # Mongolia e Irán (2026-12-21)
db_oriente_medio.add(globals())  # Jordania, Arabia Saudí, Emiratos y Omán (2026-12-22)
db_subcontinente.add(globals())  # India, Nepal y Pakistán (2026-12-22)
db_sudeste.add(globals())  # Tailandia, Malasia, Laos, Camboya, Vietnam e Indonesia (2026-12-22)
db_china.add(globals())  # China (2026-12-22)
db_oriente_resto.add(globals())  # Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria y Yemen (2026-12-22)
db_rusia.add(globals())  # Rusia, Bielorrusia y Ucrania (2026-12-22)
visados.add(globals())  # pasaportes de PT, FR, IT, DE, GB y US (B-19)
# Fichas del MAEC leídas en la última revisión mensual
SAFETY_REV = ["MA", "MR", "DZ", "TN", "LY", "EG", "BE", "IE", "LV", "RO", "GE", "IR"]
for c in SAFETY_REV:
    safety[c]["consulted"] = REV
    if f"maec_{c.lower()}" in sources: sources[f"maec_{c.lower()}"]["consulted"] = REV
for k in ("wob", "wob_2812", "wob_at", "vn_mn", "fcdo_mn_visa", "mfa_by", "novika_ru", "polis_kz", "wego_pk"): sources[k]["consulted"] = REV
for x in data:  # Mónaco y San Marino copian el combustible de Francia e Italia
    if x["source"] == "wob": x["consulted"] = REV

# Lluvia, viento, sol y punto de rocío de NASA POWER (tools/clima.py, lo descarga el workflow «Clima»).
# Es un modelo de cuadrícula, no la estación: fiabilidad media, y la app lo dice.
_pw_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "clima_power.json")
if os.path.exists(_pw_path):
    _pw = json.load(open(_pw_path, encoding="utf-8"))
    # Estaciones nuevas (tools/estaciones.py): máximas y mínimas de su tabla de Wikipedia, si el workflow la encontró.
    # Sin periodo de normales en la tabla, fiabilidad media.
    from estaciones import STATIONS
    import re
    def _where(loc):
        """Lugar de la tabla, sin marcas de Wikipedia ni el periodo (que ya va aparte): «Seville Airport»."""
        loc = re.sub(r"\{\{.*?\}\}|<[^>]*>", " ", loc.replace("&nbsp;", " "))
        loc = re.sub(r"\bClimate ID\b.*", "", loc)  # tablas de Canadá: «Banff Climate ID: 3050519»
        loc = re.split(r"[,;]|\s\d{4}|\s(?:at|in|WMO)\s", loc)[0]  # sin periodo, altura, coordenadas ni «at …»
        loc = re.sub(r"\([^()]*(?:\d|º)[^()]*\)?", " ", loc)
        loc = re.sub(r"\s+", " ", loc).strip(" ,(")[:60]
        while loc.count("(") > loc.count(")"):  # paréntesis sin cerrar tras cortar: «New York (Belvedere Castle» → «New York»
            loc = loc[:loc.rfind("(")].strip()
        return loc
    for id_, name, c, lat, lon, _page in STATIONS:
        w = _pw["stations"].get(id_, {}).get("wiki")
        if w and not any(s["id"] == id_ for s in climate):
            per, where = w["period"] or "periodo no indicado", _where(w["location"])
            climate.append(cl(id_, name, c, lat, lon, w["tmax"], w["tmin"], per + (", " + where if where else ""),
                              w["url"], "alta" if w["period"] else "media", where))
    for s in climate:
        x = _pw["stations"].get(s["id"])
        if x and x["at"] == f"{s['lat']},{s['lon']}":
            s["power"] = {"source": "nasa_power", "source_name": "NASA POWER (" + _pw["period"] + ", cuadrícula de unos 50 km)",
                          "url": _pw["url"], "period": _pw["period"], "consulted": _pw["generated"], "reliability": "media",
                          **{k: x[k] for k in ("prcp", "rdays", "wind", "wdays", "sun", "td")}}

# ---------- Foro de la comunidad (Discourse) ----------
# Dirección del foro: la app enseña la pestaña Foro solo si hay url (https). Cambiarla aquí basta para mover el foro.
# categories: a qué categoría lleva «Preguntar en el foro» en cada pantalla: dirección /c/<slug>/<id> (leídas de /categories.json el 2026-12-13;
#   10 y 11 creadas ese día). Sin id vale solo con el slug, pero con él el enlace sigue valiendo si se renombra.
# tags: etiquetas del grupo «Cómo viajas» del foro (obligatorias en cada tema) para cada tipo de vehículo de la app (VTYPES):
#   «Temas de…» y «Solo…» llevan a los temas de ese tipo; con una sola etiqueta, «＋ Tema nuevo» ya la trae puesta.
forum = {"url":"https://overlanders.discourse.group","name":"Foro Overlanders","platform":"Discourse",
         "categories":{"noticias":{"slug":"noticias-de-ruta","id":4,"name":"Noticias de ruta"},
                       "fronteras":{"slug":"fronteras-y-papeles","id":5,"name":"Fronteras, papeles y seguros"},
                       "dormir":{"slug":"donde-dormir-y-servicios","id":6,"name":"Dónde dormir y servicios"},
                       "vehiculo":{"slug":"vehiculo-mecanica-y-equipamiento","id":7,"name":"Vehículo, mecánica y equipamiento"},
                       "planificar":{"slug":"planificar-la-ruta","id":10,"name":"Planificar la ruta"},
                       "rutas":{"slug":"rutas-y-diarios","id":8,"name":"Diarios de viaje"},
                       "compraventa":{"slug":"compraventa-y-companeros","id":11,"name":"Compraventa y compañeros"},
                       "ideas":{"slug":"ideas-app-viajar","id":9,"name":"Ideas para la app y el foro"}},
         "tags":{"camion":["camiones","buses"],"autocaravana":["autocaravanas"],"furgoneta":["campers"],"caravana":["caravanas"],
                 "todoterreno":["todoterrenos-4x4"],"coche":["coches"],"moto":["motos"],
                 "camper":["camiones"],"bici":["bicicletas"],"pie":["caminantes"]}}

# ---------- Sugerencias y avisos de fallos («💡 Sugerir o avisar», js/feedback.js) ----------
# Correo al que la app manda ideas, fallos y datos erróneos (además de la categoría «ideas» del foro). Vacío = solo foro.
feedback = {"email":"viajar.overland@gmail.com"}

# ---------- Contador de usuarios anónimo (js/stats.js, Ajustes › Privacidad) ----------
# Código del sitio en GoatCounter (código.goatcounter.com, cuenta gratuita de Manu). Vacío = la app no envía nada.
stats = {"goatcounter":"xeito-overland"}

# ---------- Espacio Schengen (consultado el 18-12-2026) ----------
# Año en que cada país entró de pleno (sin controles en sus fronteras interiores). Fuera: Andorra, el Reino Unido,
# los Balcanes no UE, Turquía, el Norte de África y América. Las fronteras con «schengen» = interior o exterior las
# usan Fronteras (trámites) y Países; «tmp_control» = controles temporales notificados a la Comisión (la app deja de
# enseñarlos pasada la fecha). Revisar en cada revisión mensual: https://home-affairs.ec.europa.eu (lista de notificaciones).
# Miembros de la UE y de Schengen (SCHENGEN, EU, SCHENGEN_OPEN): tools/paises.py.
for c in countries:
    if c in SCHENGEN: countries[c]["schengen"] = SCHENGEN[c]
    if c in EU: countries[c]["eu"] = True
SCH_DAY = "2026-12-18"
sch = "Frontera interior Schengen: sin controles fijos."
ad = "Andorra no está en Schengen ni en la unión aduanera de la UE: control de documentos (DNI o pasaporte) y aduana al salir de Andorra, con registros frecuentes y colas en fines de semana y festivos."
new_b = [
 b("ES","FR","La Jonquera – Le Perthus, Irún – Hendaya y otros","abierta","ec_ctrl",sch,rel="alta"),
 b("ES","PT","Badajoz – Elvas, Tui – Valença y otros","abierta","ec_schengen",sch,rel="alta"),
 b("FR","IT","Ventimiglia – Menton, túneles del Fréjus y del Mont-Blanc","abierta","ec_ctrl",sch+" Los túneles tienen peaje aparte y límites de peso y de mercancías peligrosas.",rel="alta"),
 b("ES","AD","La Farga de Moles","abierta","aeat_ad",ad,rel="alta"),
 b("FR","AD","Pas de la Casa","abierta","aeat_ad",ad+" Puerto de Envalira (2.408 m): cadenas en invierno.",rel="alta"),
]
for x in new_b: x["consulted"] = SCH_DAY
borders += new_b
# Controles temporales en fronteras interiores vigentes (lista de la Comisión, consultada el 21-12-2026; Noruega solo
# los pone en los puertos con ferris de Schengen, que no son fronteras de la base)
TMP = [("FR", {"ES", "IT", "CH", "BE", "DE", "LU"}, "2027-04-30"), ("IT", {"SI"}, "2027-06-18"), ("AT", {"SI", "SK", "CZ", "HU"}, "2027-03-15"),
       ("DE", {"FR", "LU", "BE", "NL", "DK", "AT", "CH", "CZ", "PL"}, "2027-03-15"), ("PL", {"DE", "LT"}, "2027-03-30"),
       ("DK", {"DE"}, "2027-05-11"), ("SE", {"DK", "NO", "FI"}, "2027-05-11")]
for x in borders:
    a, bb = x["a"] in SCHENGEN or x["a"] in SCHENGEN_OPEN, x["b"] in SCHENGEN or x["b"] in SCHENGEN_OPEN
    x["schengen"] = "interior" if a and bb else "exterior" if a or bb else ""
    for by, with_, until in TMP:
        # si los dos países tienen controles, vale la fecha más tardía (Francia hasta el 30-04-2027 con Alemania, que los quita antes)
        if {x["a"], x["b"]} & {by} and {x["a"], x["b"]} - {by} <= with_ and until > x.get("tmp_control", {}).get("until", ""):
            x["tmp_control"] = {"by": by, "until": until, "source": "ec_ctrl"}

# Fecha a la que se refiere la cifra (B-30), aparte de cuándo se consultó la fuente: un precio de hace más de 2 años sale
# con «Dato dudoso» en la app. Solo las que la fuente fecha; las leyes y normas vigentes no la llevan.
DATA_DATES = {"LY.aduanas.coste": "2010-09", "LY.seguros.coste": "2010-09", "EG.seguros.coste": "2011-12",
              "MK.seguros.coste": "2018-10-15", "XK.vida.comida_pp_dia": "2022", "MR.seguros.coste": "2023-03-10",
              "CA.vida.comida_pp_dia": "2023", "MX.vida.comida_pp_dia": "2024"}
for x in data:
    if x["id"] in DATA_DATES: x["data_date"] = DATA_DATES[x["id"]]
assert set(DATA_DATES) <= {x["id"] for x in data}, "DATA_DATES nombra datos que no existen"
db = {"meta":{"version":"2027-01-01.4","generated":REV,"region":"Península ibérica, Francia, Norte de África, Italia, Balcanes, Turquía, Reino Unido, Suiza, Austria, Alemania, Benelux, Dinamarca, Irlanda, Escandinavia, Finlandia, Islandia, Polonia, Chequia, Eslovaquia, Hungría, países bálticos, Rumanía, Moldavia, Ucrania, Bielorrusia, Rusia, Chipre, Malta, microestados, Japón, Corea del Sur, China, el Cáucaso (Georgia, Armenia, Azerbaiyán), Asia central (Kazajistán, Uzbekistán, Kirguistán, Tayikistán, Turkmenistán), Mongolia, Irán, Oriente Medio (Jordania, Arabia Saudí, Emiratos, Omán, Kuwait, Catar, Baréin, Líbano, Israel, Irak, Siria, Yemen), el subcontinente indio (India, Nepal, Pakistán), el sudeste asiático (Tailandia, Malasia, Laos, Camboya, Vietnam, Indonesia) y Norteamérica (Estados Unidos, Canadá y México)","notes":notes},"safety":safety,"fuel_points":fuel_points,"climate":climate,"seasons":seasons,
      "sources":sources,"countries":countries,"data":data,"places":places,"borders":borders,
      "schengen":{"since":SCHENGEN,"eu":sorted(EU),"source":"ec_schengen","consulted":SCH_DAY},
      "ferries":ferries,"tolls":tolls,"routes":routes,"workshops":workshops,"brands":brands,"forum":forum,"feedback":feedback,"stats":stats,"equipment":EQUIPMENT}
# Conserva los bloques que este script no genera (p. ej. «safety», que se actualiza aparte) si ya existen en la salida
if os.path.exists(OUT):
    prev = json.load(open(OUT))
    for k, v in prev.items():
        if k not in db: db[k] = v
json.dump(db, open(OUT,"w"), ensure_ascii=False, indent=1)
from collections import Counter
print(len(data),"datos", Counter(x["status"] for x in data), len(places),"lugares", len(ferries),"ferris")
# La app no baja data/db.json entera: baja data/db/ (núcleo y regiones, tools/split_db.mjs), que se rehace aquí
if os.path.abspath(OUT) == os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "db.json")):
    import subprocess
    subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "split_db.mjs")], check=True)
