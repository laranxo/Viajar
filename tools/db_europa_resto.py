# Resto de Europa para data/db.json (pedido por Manu el 2026-12-21, lote 1 de «añadir Rusia, Europa y Asia»).
# Lo llama tools/build_db.py con add(globals()). Mismo formato que tools/db_gb_alpes.py: cada dato con fuente, URL,
# fecha de consulta, tipo (A-F), fiabilidad y estado.
# Bloque 1: Alemania, Bélgica, Países Bajos, Luxemburgo, Dinamarca e Irlanda, todos de la UE («ue»).
# Bloque 2: Suecia y Finlandia (UE) y Noruega e Islandia (Espacio Económico Europeo y Schengen, fuera de la UE y de su
# unión aduanera: región «resto_europa», como Suiza).
# Lo común de un país de la UE (moneda, efectivo, visado, aduana, Carta Verde, combustible, comida y hotel) sale de
# fuentes europeas comunes con basics(); lo propio de cada país (peajes, zonas ambientales, puentes, camping,
# seguridad del MAEC) va aparte.

from db_europa import ES_FOOD_DAY, ES_PLI, ES_HOTEL, ES_PLI_HOT, hotel_note
from db_europa import PLI_FOOD as PLI_FOOD_SUR, PLI_HOTEL as PLI_HOTEL_SUR
from db_gb_alpes import PLI_FOOD as PLI_FOOD_ALP, PLI_HOTEL as PLI_HOTEL_ALP

HOY = "2026-12-21"
SRC = {
 # Comunes
 "wob_1412": ("Comisión Europea – Weekly Oil Bulletin, semana del 14-12-2026 (vía fuel-prices.eu)", "https://www.fuel-prices.eu/14-12-2026/", "A"),
 "ecb_1812": ("Banco Central Europeo – Tipos de cambio de referencia del euro (18-12-2026)", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", "A"),
 "pincamp_eu": ("PiNCAMP (ADAC) – Price Analysis 2026: media europea de 49 € la noche (no da cifra de este país)", "https://business.pincamp.com/news/pincamp-price-analysis-2026/", "C"),
 # Alemania
 "maec_de": ("MAEC – Recomendaciones de viaje Alemania (vigentes a 21-12-2026, act. 23-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Alemania", "A"),
 "adac_maut_wm": ("ADAC – Lkw-Maut ab 3,5 Tonnen: sind auch Wohnmobile betroffen? (17-08-2026)", "https://www.adac.de/news/wohnmobil-lkw-maut-ab-3-5-tonnen/", "D"),
 "adac_plak": ("ADAC – Umweltplakette: So kommt Ihr Auto in die Umweltzone (13-10-2026)", "https://www.adac.de/verkehr/tanken-kraftstoff-antrieb/fahrverbote-umweltzonen/umweltplaketten/", "D"),
 # Bélgica
 "maec_be": ("MAEC – Recomendaciones de viaje Bélgica (vigentes a 14-12-2026, act. 14-07-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Belgica", "A"),
 "viapass_wm": ("Viapass – Motorhomes and the kilometre charge (infografía)", "https://viapass.be/files/files/ressources/exceptions/Infographics-mobilhome-EN.pdf", "A"),
 "vs_be": ("Vansloth – Belgium by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/belgium/", "E"),
 # Países Bajos
 "maec_nl": ("MAEC – Recomendaciones de viaje Países Bajos (vigentes a 21-12-2026, act. 27-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Paises-Bajos", "A"),
 "adac_nl": ("ADAC – Maut in den Niederlanden (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/niederlande/", "D"),
 # Luxemburgo
 "maec_lu": ("MAEC – Recomendaciones de viaje Luxemburgo (vigentes a 14-12-2026, act. 15-04-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Luxemburgo", "A"),
 "vs_lu": ("Vansloth – Luxembourg by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/luxembourg/", "E"),
 # Dinamarca
 "maec_dk": ("MAEC – Recomendaciones de viaje Dinamarca (vigentes a 18-12-2026, act. 18-05-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Dinamarca", "A"),
 "sb_prices": ("Sund & Bælt – Storebælt, precios de 2026 para particulares", "https://storebaelt.dk/en/prices/", "A"),
 "or_prices": ("Øresundsbron – Prices (válidos hasta el 31-12-2026)", "https://www.oresundsbron.com/en/prices", "A"),
 "mz_dk": ("Miljøzoner i Danmark – Regulation for vans (zonas de bajas emisiones)", "https://www.miljoezoner.dk/en/regulations-and-vehicles/regulation-for-vans/", "A"),
 "af_rdb": ("AFerry – Puttgarden–Rødby, precios medios por mes (consultado 21-12-2026)", "https://www.aferry.com/puttgarden-rodby/", "C"),
 # Irlanda
 "maec_ie": ("MAEC – Recomendaciones de viaje Irlanda (vigentes a 16-12-2026, act. 10-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Irlanda", "A"),
 "tii_m50": ("TII (Transport Infrastructure Ireland) – M50 barrier free tolling, tarifas de 2026", "https://www.tii.ie/roads-tolling/tolling-information/toll-locations-and-charges/m50-barrier-free-tolling/", "A"),
 "vs_ie": ("Vansloth – Ireland by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/ireland/", "E"),
 "fh_bio_ros": ("Ferryhopper – Bilbao–Rosslare", "https://www.ferryhopper.com/en/ferry-routes/direct/bilbao-rosslare", "C"),
 "fh_cbg_ros": ("Ferryhopper – Cherbourg–Rosslare", "https://www.ferryhopper.com/en/ferry-routes/direct/cherbourg-rosslare", "C"),
 "fh_hhd_dub": ("Ferryhopper – Holyhead–Dublín", "https://www.ferryhopper.com/en/ferry-routes/direct/holyhead-dublin", "C"),
 # Suecia
 "maec_se": ("MAEC – Recomendaciones de viaje Suecia (vigentes a 13-12-2026, act. 04-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Suecia", "A"),
 "ts_cong": ("Transportstyrelsen – Congestion taxes in Stockholm and Gothenburg", "https://www.transportstyrelsen.se/en/road/vehicles/taxes-and-fees/road-tolls/congestion-taxes-in-stockholm-and-gothenburg", "A"),
 "ts_infra": ("Transportstyrelsen – Infrastructure charges (Motala, Sundsvall y Skurubron)", "https://www.transportstyrelsen.se/infrastructure-charge", "A"),
 "vs_se": ("Vansloth – Sweden by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/sweden/", "E"),
 "fh_sto_tku": ("Ferryhopper – Estocolmo–Turku", "https://www.ferryhopper.com/en/ferry-routes/direct/stockholm-turku", "C"),
 # Finlandia
 "maec_fi": ("MAEC – Recomendaciones de viaje Finlandia (vigentes a 20-12-2026, act. 08-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Finlandia", "A"),
 "vs_fi": ("Vansloth – Finland by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/finland/", "E"),
 # Noruega
 "maec_no": ("MAEC – Recomendaciones de viaje Noruega (vigentes a 19-12-2026, act. 09-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Noruega", "A"),
 "ssb_no": ("Statistics Norway (SSB) – precio medio de noviembre de 2026 (vía fuel-prices.eu)", "https://www.fuel-prices.eu/Norway/", "B"),
 "autopass_ext": ("AutoPASS – Driving a foreign registered vehicle in Norway", "https://autopass.no/en/user/foreign-vehicles-2", "A"),
 "adac_no": ("ADAC – Maut in Norwegen", "https://www.adac.de/reise-freizeit/maut-vignette/norwegen/", "D"),
 "skatt_no": ("Skatteetaten – Using a foreign-registered vehicle in Norway", "https://www.skatteetaten.no/en/Person/cars-and-other-vehicles/foreign-registered-vehicle/", "A"),
 "vs_no": ("Vansloth – Norway by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/norway/", "E"),
 "fh_hir_krs": ("Ferryhopper – Hirtshals–Kristiansand", "https://www.ferryhopper.com/en/ferry-routes/direct/hirtshals-kristiansand", "C"),
 # Islandia
 "maec_is": ("MAEC – Recomendaciones de viaje Islandia (vigentes a 20-12-2026, act. 10-07-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Islandia", "A"),
 "rc_is": ("Reykjavik Cars – Gas prices in Iceland (julio de 2026)", "https://www.reykjavikcars.com/blog/driving-iceland/gas-prices-iceland", "E"),
 "isl_km": ("Island.is – Kilometer fee on vehicles temporarily imported to Iceland", "https://island.is/en/kilometer-fee-on-vehicles-temporarily-imported-to-iceland", "A"),
 "isl_km_heavy": ("Island.is – Kilometer fee: heavy vehicles from 3.5-10 tonnes", "https://island.is/en/kilometer-fee-on-vehicles-temporarily-imported-to-iceland/heavy-vehicles-from-3-5-10-tonnes", "A"),
 "isl_tmp": ("Island.is – Temporary import of vehicle with foreign registration plates", "https://island.is/en/temporary-import-of-vehicle-with-foreign-registration-plates", "A"),
 "adac_is": ("ADAC – Maut in Island", "https://www.adac.de/reise-freizeit/maut-vignette/island", "D"),
 "vs_is": ("Vansloth – Iceland by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/iceland/", "E"),
 "smyril": ("Smyril Line – Ferry to Iceland (precios «desde», ida y vuelta)", "https://www.smyrilline.com/iceland/", "C"),
 # Bloque 3: Polonia, Chequia, Eslovaquia, Hungría y los bálticos
 "maec_pl": ("MAEC – Recomendaciones de viaje Polonia (vigentes a 17-12-2026, act. 10-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Polonia", "A"),
 "maec_cz": ("MAEC – Recomendaciones de viaje República Checa (vigentes a 10-12-2026, act. 21-10-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Republica-checa", "A"),
 "maec_sk": ("MAEC – Recomendaciones de viaje Eslovaquia (vigentes a 17-12-2026, act. 30-01-2024)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Eslovaquia", "A"),
 "maec_hu": ("MAEC – Recomendaciones de viaje Hungría (vigentes a 20-12-2026, act. 11-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Hungria", "A"),
 "maec_lt": ("MAEC – Recomendaciones de viaje Lituania (vigentes a 14-12-2026, act. 15-12-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Lituania", "A"),
 "maec_lv": ("MAEC – Recomendaciones de viaje Letonia (vigentes a 20-12-2026, act. 14-09-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Letonia", "A"),
 "maec_ee": ("MAEC – Recomendaciones de viaje Estonia (vigentes a 18-12-2026, act. 07-05-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Estonia", "A"),
 "adac_pl": ("ADAC – Maut in Polen", "https://www.adac.de/reise-freizeit/maut-vignette/polen/", "D"),
 "a2_tarifa": ("Autostrada Wielkopolska – Change of toll rates for A2 motorway in Nowy Tomyśl–Konin section (desde el 11-03-2026)", "https://www.autostrada-a2.pl/en/news/change-of-toll-rates-for-a2-motorway-in-nowy-tomysl-konin-section-2/", "A"),
 "oto_pl": ("Otomoto – Opłaty za autostrady w wakacje 2026 (04-07-2026)", "https://www.otomoto.pl/news/oplaty-za-autostrady-w-wakacje-2026", "C"),
 "adac_cz": ("ADAC – Vignette Tschechien (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/tschechien/", "D"),
 "adac_sk": ("ADAC – Vignette Slowakei (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/slowakei/", "D"),
 "nmf_hu": ("Nemzeti Mobilfizetési Zrt. – E-matrica díjak (2026)", "https://nemzetimobilfizetes.gov.hu/?p=3283", "A"),
 "hv_u": ("Hungary-vignette.eu – Categoría U (remolques)", "https://www.hungary-vignette.eu/en/u-Hungarian-highway-vignette-fee-category", "C"),
 "adac_hu": ("ADAC – Vignette Ungarn (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/ungarn/", "D"),
 "adac_lt": ("ADAC – Maut in Litauen", "https://www.adac.de/reise-freizeit/maut-vignette/litauen/", "D"),
 "adac_lv": ("ADAC – Maut in Lettland", "https://www.adac.de/reise-freizeit/maut-vignette/lettland/", "D"),
 "adac_ee": ("ADAC – Maut in Estland", "https://www.adac.de/reise-freizeit/maut-vignette/estland/", "D"),
 "fh_hel_tll": ("Ferryhopper – Ferry Helsinki–Tallinn (horarios y precios de 2027)", "https://www.ferryhopper.com/en/ferry-routes/direct/helsinki-tallinn", "C"),
 # Bloque 4: Rumanía, Moldavia, Chipre, Malta, Liechtenstein, Mónaco y San Marino
 "maec_ro": ("MAEC – Recomendaciones de viaje Rumanía (vigentes a 21-12-2026, act. 01-09-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Rumania", "A"),
 "maec_md": ("MAEC – Recomendaciones de viaje Moldavia (vigentes a 16-12-2026, act. 24-06-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Moldavia", "A"),
 "maec_cy": ("MAEC – Recomendaciones de viaje Chipre (vigentes a 16-12-2026, act. 05-10-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Chipre", "A"),
 "maec_mt": ("MAEC – Recomendaciones de viaje Malta (vigentes a 21-12-2026, act. 25-11-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Malta", "A"),
 "maec_li": ("MAEC – Recomendaciones de viaje Liechtenstein (vigentes a 10-12-2026, act. 09-07-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Liechtenstein", "A"),
 "maec_mc": ("MAEC – Recomendaciones de viaje Mónaco (vigentes a 21-12-2026, act. 04-06-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Monaco", "A"),
 "maec_sm": ("MAEC – Recomendaciones de viaje San Marino (vigentes a 21-12-2026, act. 07-03-2025)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=San-Marino", "A"),
 "adac_ro": ("ADAC – Vignette Rumänien (precios de 2026)", "https://www.adac.de/reise-freizeit/maut-vignette/rumaenien/", "D"),
 "tolls_md": ("Tolls.eu – Viñeta de Moldavia: precios de 2026 (28-02-2026)", "https://www.tolls.eu/moldova", "C"),
 "adac_md": ("ADAC – Vignette Moldau", "https://www.adac.de/reise-freizeit/maut-vignette/moldau/", "D"),
 "bnr_1812": ("Banco Nacional de Rumanía – cambio oficial del 18-12-2026: 5,3491 RON el euro y 0,2666 RON el leu moldavo (vía curs-valutar-bnr.ro)", "https://www.curs-valutar-bnr.ro/curs-valutar-18-decembrie-2026", "C"),
 "anre_md": ("ANRE (Moldavia) – precios máximos del 19 al 21-12-2026 (vía Logos Press, 18-12-2026)", "https://logos-pres.md/noutati/motorina-devine-mai-ieftina-decat-benzina/", "C"),
 "mfa_md": ("Ministerio de Exteriores de Moldavia – Visas: requisitos (Carta Verde para entrar en coche)", "https://www.mfa.gov.md/en/node/346", "A"),
 "vama_md": ("IPN – El Servicio de Aduanas explica las normas de los vehículos con matrícula extranjera (14-04-2023)", "https://ipn.md/en/customs-service-explains-new-rules-for-bringing-in-vehicles-with-7967_1096380.html", "C"),
 "fh_pzl_mt": ("Ferryhopper – Ferry Pozzallo–Malta (precios «desde»)", "https://www.ferryhopper.com/en/ferry-routes/direct/pozzallo-malta", "C"),
 "scandro": ("Scandro Holding – Price list ship 2025 (Sigmalive: las tarifas de 2026 no cambian)", "https://scandroholding.com/wp-content/uploads/2025/03/PRICELIST-SHIP-2025-ENG.pdf", "B"),
 "sl_lms": ("Sigmalive – El ferri Chipre–Grecia vuelve en 2026 con el AF Marina (15-04-2026)", "https://en.sigmalive.com/cyprus-greece-ferry-service-returns-for-2026-season-with-af-marina/", "C"),
}

DE, BE, NL, LU, DK, IE = "DE", "BE", "NL", "LU", "DK", "IE"
SE, FI, NO, IS = "SE", "FI", "NO", "IS"
PL, CZ, SK, HU, LT, LV, EE = "PL", "CZ", "SK", "HU", "LT", "LV", "EE"
RO, MD, CY, MT, LI, MC, SM = "RO", "MD", "CY", "MT", "LI", "MC", "SM"
COUNTRIES = {
 DE: {"name": "Alemania", "cur": "EUR", "region": "ue"},
 BE: {"name": "Bélgica", "cur": "EUR", "region": "ue"},
 NL: {"name": "Países Bajos", "cur": "EUR", "region": "ue"},
 LU: {"name": "Luxemburgo", "cur": "EUR", "region": "ue"},
 DK: {"name": "Dinamarca", "cur": "DKK", "region": "ue"},
 IE: {"name": "Irlanda", "cur": "EUR", "region": "ue"},
 SE: {"name": "Suecia", "cur": "SEK", "region": "ue"},
 FI: {"name": "Finlandia", "cur": "EUR", "region": "ue"},
 NO: {"name": "Noruega", "cur": "NOK", "region": "resto_europa"},
 IS: {"name": "Islandia", "cur": "ISK", "region": "resto_europa"},
 PL: {"name": "Polonia", "cur": "PLN", "region": "ue"},
 CZ: {"name": "Chequia", "cur": "CZK", "region": "ue"},
 SK: {"name": "Eslovaquia", "cur": "EUR", "region": "ue"},
 HU: {"name": "Hungría", "cur": "HUF", "region": "ue"},
 LT: {"name": "Lituania", "cur": "EUR", "region": "ue"},
 LV: {"name": "Letonia", "cur": "EUR", "region": "ue"},
 EE: {"name": "Estonia", "cur": "EUR", "region": "ue"},
 RO: {"name": "Rumanía", "cur": "RON", "region": "ue"},
 CY: {"name": "Chipre", "cur": "EUR", "region": "ue"},
 MT: {"name": "Malta", "cur": "EUR", "region": "ue"},
 MD: {"name": "Moldavia", "cur": "MDL", "region": "este"},
 LI: {"name": "Liechtenstein", "cur": "CHF", "region": "resto_europa"},
 MC: {"name": "Mónaco", "cur": "EUR", "region": "resto_europa"},
 SM: {"name": "San Marino", "cur": "EUR", "region": "resto_europa"},
}
# Gasóleo y gasolina 95 (€/l con impuestos), Weekly Oil Bulletin del 14-12-2026
FUEL = {DE: (2.080, 1.925), BE: (2.041, 1.703), NL: (2.048, 2.082), LU: (1.748, 1.591), DK: (1.879, 2.029), IE: (1.917, 1.730),
        SE: (1.958, 1.613), FI: (2.268, 1.914), PL: (1.516, 1.303), CZ: (1.640, 1.541), SK: (1.761, 1.542), HU: (1.807, 1.574),
        LT: (2.078, 1.669), LV: (1.856, 1.655), EE: (1.870, 1.636), RO: (1.848, 1.672), CY: (1.867, 1.475), MT: (1.210, 1.340)}
# Monedas propias: unidades por 1 EUR del BCE (18-12-2026)
FX = {"DKK": 7.4756, "SEK": 11.2830, "NOK": 10.7000, "ISK": 136.40, "PLN": 4.4383, "CZK": 24.500, "HUF": 365.70, "RON": 5.3497, "MDL": 20.064}
# Fuente del cambio si no es el BCE (que no publica el leu moldavo)
FX_SRC = {"MDL": "bnr_1812"}
# Nivel de precios (UE = 100) de alimentos y de restaurantes y hoteles, Eurostat-OCDE 2025 (fuentes pli_2025 y pli_2025_hot)
PLI_FOOD = {DE: 102, BE: 105, NL: 99, LU: 122, DK: 121, IE: 116, SE: 110, FI: 108, NO: 133, IS: 156,
            PL: 90, CZ: 90, SK: 83, HU: 95, LT: 103, LV: 108, EE: 110, RO: 80, CY: 100, MT: 113}
PLI_HOTEL = {DE: 108, BE: 117, NL: 120, LU: 119, DK: 142, IE: 118, SE: 123, FI: 122, NO: 140, IS: 173,
             PL: 81, CZ: 70, SK: 85, HU: 82, LT: 83, LV: 87, EE: 88, RO: 59, CY: 85, MT: 91}
# Camping: PiNCAMP 2026 (2 adultos + 1 niño, parcela de autocaravana, temporada alta); sin cifra del país, la media europea
CAMPING = {DE: 41, NL: 43, DK: 51, NO: 38, SE: 40}
CAMPING_EU = 49
# Nota del efectivo en frontera donde hay algo propio (la regla de la UE es la misma)
DIVISAS = {DK: "Corona danesa (DKK), casi fija al euro. El MAEC dice que los no residentes pueden sacar hasta 75.000 DKK (unos 10.000 €) sin declarar.",
           SE: "Corona sueca (SEK). Casi nadie acepta efectivo: comercios, restaurantes y transportes piden tarjeta (MAEC).",
           PL: "Esloti (PLN). Algunos comercios solo aceptan efectivo: mejor sacarlo en cajeros que en las casas de cambio (kantor) de aeropuertos y zonas turísticas (MAEC).",
           CZ: "Corona checa (CZK). Cambiar solo en bancos u oficinas oficiales mirando el tipo anunciado; nunca a particulares en la calle (MAEC).",
           HU: "Forinto (HUF). Algunos comercios pequeños solo aceptan efectivo; evitar cambiar en el aeropuerto y en la calle (MAEC).",
           RO: "Leu rumano (RON). Rechaza la conversión a euros en el datáfono y no cambies en el aeropuerto de Bucarest (MAEC).",
           CY: "Euro. Algunos comercios y taxis no aceptan tarjeta: lleva efectivo. En el norte la moneda es la lira turca, aunque casi todos aceptan euros (MAEC)."}


def maec(k, upd, worst, txt):
    """Ficha de seguridad del MAEC (fuente k de SRC, fecha de actualización, peor nivel y resumen)."""
    return {"source_name": "MAEC – Recomendaciones de viaje", "url": SRC[k][1], "source_type": "A", "updated": upd,
            "consulted": HOY, "worst": worst, "summary": txt, "status": "confirmado"}


def vida_pli(d, c, food, hotel, like=None, src=None):
    """Comida y hotel de un país por su nivel de precios (Eurostat-OCDE 2025) frente a España. like: país cuyo nivel se usa
    cuando el propio no está en las tablas (microestados y Moldavia), con fiabilidad baja; src: fuente de ese nivel."""
    if like:
        why = f"Sin cifra propia en Eurostat-OCDE: se usa el nivel de precios de {like}. Tómalo como orientación."
        d(c, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * food / ES_PLI, 2), "/persona/día", "EUR", src or "pli_2025",
          "estimado", "baja", why)
        d(c, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", round(ES_HOTEL * hotel / ES_PLI_HOT), "/noche", "EUR",
          src or "pli_2025_hot", "estimado", "baja", why)
        return
    d(c, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * food / ES_PLI, 2), "/persona/día", "EUR", "pli_2025", "estimado", "media",
      f"Gasto medio en comida en casa en España, 6,18 €/persona/día (INE 2025), por el nivel de precios de alimentos de {c} ({food}) frente a España (95), Eurostat-OCDE 2025.")
    d(c, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", round(ES_HOTEL * hotel / ES_PLI_HOT), "/noche", "EUR",
      "pli_2025_hot", "estimado", "media", hotel_note(c, hotel))


def basics(g, c):
    """Lo común de un país de Europa: moneda, comida y hotel por nivel de precios y camping (PiNCAMP o, sin cifra del país,
    la media europea como dato dudoso); en los de la UE, además, efectivo, visado (pasaporte español), aduana, Carta Verde
    y combustible del Weekly Oil Bulletin. Noruega e Islandia (fuera de la UE) llevan esos en add_norte()."""
    d, cur = g["d"], COUNTRIES[c]["cur"]
    if cur == "EUR":
        d(c, "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "ue_libre", "confirmado", "alta", "Euro.")
    elif cur in FX:
        d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cur} por 1 EUR)", FX[cur], f"{cur}/EUR", cur, FX_SRC.get(cur, "ecb_1812"), "confirmado", "alta",
          "Se actualiza automáticamente al abrir la app con conexión. La tarjeta se acepta casi en todas partes.")
    if COUNTRIES[c]["region"] == "ue":
        d(c, "economia", "divisas", "Dinero en frontera", "Declarar 10.000 € o más en efectivo al entrar o salir de la UE", "", "", "ue_cash", "confirmado", "alta",
          DIVISAS.get(c, "Entre países de la UE no hay que declarar (salvo normas nacionales)."))
        diesel, petrol = FUEL[c]
        wk = "Precio medio nacional con impuestos, semana del 14-12-2026."
        d(c, "combustible", "gasoleo", "Gasóleo (precio por litro)", diesel, "/l", "EUR", "wob_1412", "confirmado", "alta", wk)
        d(c, "combustible", "gasolina", "Gasolina 95 (precio por litro)", petrol, "/l", "EUR", "wob_1412", "confirmado", "alta", wk)
        d(c, "visados", "visado", "Visado", "No: ciudadano de la UE (DNI o pasaporte)", "", "", "ue_libre", "confirmado", "alta", "", nat="ES")
        d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", "ue_libre", "confirmado", "alta", "", nat="ES")
        d(c, "aduanas", "importacion", "Importación temporal del vehículo", "No hace falta: vehículo matriculado en la UE", "", "", "ue_libre", "confirmado", "alta", "")
        d(c, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "ue_libre", "confirmado", "alta", "")
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta", "Con matrícula de la UE la propia matrícula prueba el seguro.")
    if c in PLI_FOOD:
        vida_pli(d, c, PLI_FOOD[c], PLI_HOTEL[c])
    pc = "Media de PiNCAMP de 2026 en temporada alta para 2 adultos y 1 niño con parcela de autocaravana: para 2 adultos y fuera de temporada será menos."
    if c in CAMPING:
        d(c, "vida", "camping_noche", "Camping por noche", CAMPING[c], "/noche", "EUR", "pincamp", "estimado", "media", pc)
    else:
        d(c, "vida", "camping_noche", "Camping por noche", CAMPING_EU, "/noche", "EUR", "pincamp_eu", "estimado", "baja",
          "PiNCAMP no da cifra de este país: es su media europea de 2026 (temporada alta, 2 adultos y 1 niño). Tómalo como orientación.")


def add(g):
    d, b, f = g["d"], g["b"], g["f"]
    prev, g["HOY"] = g["HOY"], HOY  # fecha de consulta de estos datos (d(), b() y f() leen HOY de build_db); se restaura al final
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": HOY}
    g["countries"].update(COUNTRIES)
    for c in COUNTRIES:
        basics(g, c)

    # ---------- Carreteras ----------
    d(DE, "carreteras", "peajes", "Peajes y normas", "Autopistas gratis para coches y autocaravanas; el peaje de camiones (Lkw-Maut) es para los de mercancías de más de 3,5 t", "", "", "adac_maut_wm",
      "confirmado", "media",
      "Las autocaravanas de más de 3,5 t no pagan si se ven como autocaravana y la vivienda ocupa al menos la mitad del espacio útil. "
      "Pagan los camiones o autobuses camperizados que por fuera no parecen autocaravana, los matriculados como camión y los que llevan garaje de carga o remolque: "
      "se puede registrar el vehículo como autocaravana en Toll Collect (vale hasta 2 años). Sin límite general en autopista: 130 recomendado.")
    d(DE, "carreteras", "zbe", "Zonas ambientales (Umweltzonen)", "36 ciudades piden la pegatina verde (Umweltplakette), también a las matrículas extranjeras", "", "", "adac_plak",
      "confirmado", "alta",
      "Cuesta entre 5 y 20 €; se pide por internet a ADAC, TÜV, Dekra, GTÜ o KÜS antes de ir, con el permiso de circulación. Sin ella, 100 € de multa. Las motos no la necesitan.")
    d(BE, "carreteras", "peajes", "Peajes y normas", "Autopistas gratis; peaje por km (Viapass) solo para camiones de más de 3,5 t", "", "", "viapass_wm",
      "confirmado", "alta",
      "Una autocaravana de categoría M (transporte de personas) no paga; un vehículo matriculado como camión (categoría N) sí, aunque lleve vivienda. "
      "Si camperizas un camión, cambia antes la categoría en los papeles. Túnel de Liefkenshoek (Amberes) de pago.")
    d(BE, "carreteras", "zbe", "Zonas de bajas emisiones", "Bruselas, Amberes y Gante: hay que registrar antes la matrícula extranjera (gratis)", "", "", "maec_be",
      "confirmado", "alta",
      "Bruselas: los 19 municipios salvo el Ring; pase de día de 35 € si el vehículo no cumple (hasta 24 al año). Sin registrar, 150 € de multa (Vansloth). "
      "Gante dentro de la R40 y Amberes en el centro y parte de la orilla izquierda.")
    d(NL, "carreteras", "peajes", "Peajes y normas", "Casi sin peajes: conexión A24 Blankenburg (Róterdam) y túnel de Kil; camiones de más de 3,5 t, peaje por km desde el 01-07-2026", "", "", "adac_nl",
      "confirmado", "media",
      "A24 Blankenburg: 1,57 € coches, motos y autocaravanas de hasta 3,5 t; 9,49 € más de 3,5 t; se paga por internet hasta 72 h después (sin cabinas). "
      "Túnel de Kil: 2 € de menos de 2,30 m de alto, 5 € más alto. Túnel del Escalda Occidental gratis desde 2025 por debajo de 3 m. "
      "Las autocaravanas de más de 3,5 t no pagan el peaje de camiones (vrachtwagenheffing), pero el ADAC aconseja registrar la exención en vrachtwagenheffing.nl.")
    d(LU, "carreteras", "peajes", "Peajes y normas", "Sin peajes ni viñeta", "", "", "vs_lu", "confirmado", "media",
      "Gasóleo más barato que en los países vecinos: buen sitio para llenar. Transporte público gratis en segunda clase en todo el país.")
    d(DK, "carreteras", "peajes", "Peajes y normas", "Sin viñeta: solo se pagan los puentes de Storebælt y Øresund", "", "", "sb_prices", "confirmado", "alta",
      "Storebælt, un sentido en cabina: 235 DKK coche de 3-6 m, 645 DKK autocaravana o furgoneta alta de 6-10 m, 1.020 DKK de más de 10 m, 125 DKK moto. "
      "Øresund (a Suecia), en cabina: 470 DKK coche o autocaravana de hasta 6 m, 240 DKK moto; más barato por internet o con ØresundGO. "
      "Las tormentas de otoño e invierno pueden cerrar los puentes (MAEC).")
    d(DK, "carreteras", "zbe", "Zonas de bajas emisiones", "Copenhague, Frederiksberg, Aarhus, Odense y Aalborg: furgonetas y autocaravanas diésel, Euro 5 o filtro", "", "", "mz_dk",
      "confirmado", "media",
      "Una furgoneta diésel extranjera anterior al 01-09-2016 sin Euro 5 hay que registrarla por internet con la prueba del filtro antes de entrar. Multa de 1.500 DKK. "
      "Los vehículos extranjeros de más de 30 años están exentos.")
    d(IE, "carreteras", "peajes", "Peajes y normas", "Se circula por la IZQUIERDA. Peaje sin barreras en la M50 (Dublín) y cabinas en otras autopistas", "", "", "tii_m50",
      "confirmado", "alta",
      "M50 sin registrarse: 3,80 € coche, 4,90 € vehículo de hasta 2 t, 6,50 € de 2 a 10 t, 7,80 € de más de 10 t. Se paga en eflow.ie, por teléfono o en una tienda Payzone "
      "antes de las 20 h del día siguiente; si no, recargo de 4 € y luego mucho más. Carreteras rurales estrechas (MAEC).")

    # ---------- Seguridad del MAEC ----------
    g["safety"].update({
        DE: maec("maec_de", "2026-06-23", "bajo", "Zona sin problemas, con las precauciones habituales. Hurtos en grandes ciudades, en zonas turísticas y junto a las estaciones "
                 "de tren principales. Multas de tráfico estrictas, sobre todo por alcohol. Emergencias 112; policía 110."),
        BE: maec("maec_be", "2026-07-14", "medio", "Alerta terrorista 3 de 4 (grave) desde octubre de 2023. Hurtos en transporte público, estaciones y zonas turísticas; "
                 "tiroteos ligados al narcotráfico en Bruselas (Anderlecht, Molenbeek): evitar de noche las estaciones Norte, Central y Midi. Inundaciones en Lieja, Namur y Luxemburgo belga."),
        NL: maec("maec_nl", "2026-11-27", "bajo", "Alerta terrorista 4 de 5 (sustancial), con controles reforzados en estaciones, aeropuertos y fronteras. "
                 "Más robos de objetos y bicicletas en zonas turísticas. Drogas prohibidas fuera de lo tolerado: multas de hasta 33.000 €. Emergencias 112."),
        LU: maec("maec_lu", "2026-04-15", "bajo", "Seguridad como en el resto de la UE, sin zonas que evitar. Precaución en la Ville-Haute y en la estación de tren de la capital. "
                 "Emergencias 112; policía 113."),
        DK: maec("maec_dk", "2026-05-18", "medio", "País tranquilo; carteristas en zonas turísticas de Copenhague. Alerta por posibles atentados tras quemas de libros sagrados: "
                 "evitar aglomeraciones. Riesgo medio de noche en Nørrebro, Tingbjerg y Nordvest (Copenhague), Vollsmose (Odense) y Gellerupparken (Aarhus). Emergencias 112."),
        IE: maec("maec_ie", "2026-06-10", "bajo", "País seguro, sin restricciones. Carteristas en zonas turísticas y robos en barrios de Dublín, Limerick y Cork; peleas nocturnas en "
                 "Temple Bar y O'Connell Street. Estafas con alquileres. Se circula por la izquierda. Emergencias 112 o 999."),
    })

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("BOD", "Burdeos", "FR", 44.84, -0.58, "ciudad"), ("PAR", "París", "FR", 48.86, 2.35, "ciudad"), ("SXB", "Estrasburgo", "FR", 48.58, 7.75, "ciudad"),
        ("CBG", "Cherburgo", "FR", 49.65, -1.62, "puerto"), ("HHD", "Holyhead", "GB", 53.31, -4.63, "puerto"),
        ("BLN", "Berlín", DE, 52.52, 13.40, "ciudad"), ("MUC", "Múnich", DE, 48.14, 11.58, "ciudad"), ("HAM", "Hamburgo", DE, 53.55, 10.00, "ciudad"),
        ("FRA", "Fráncfort", DE, 50.11, 8.68, "ciudad"), ("CGN", "Colonia", DE, 50.94, 6.96, "ciudad"), ("PUT", "Puttgarden", DE, 54.50, 11.23, "puerto"),
        ("BRU", "Bruselas", BE, 50.85, 4.35, "ciudad"), ("BRG", "Brujas", BE, 51.21, 3.22, "ciudad"),
        ("AMS", "Ámsterdam", NL, 52.37, 4.90, "ciudad"), ("RTM", "Róterdam", NL, 51.92, 4.48, "ciudad"),
        ("LUX", "Luxemburgo", LU, 49.61, 6.13, "ciudad"),
        ("CPH", "Copenhague", DK, 55.68, 12.57, "ciudad"), ("AAR", "Aarhus", DK, 56.16, 10.20, "ciudad"), ("RDB", "Rødby", DK, 54.65, 11.35, "puerto"),
        ("DUB", "Dublín", IE, 53.35, -6.26, "puerto"), ("ROS", "Rosslare", IE, 52.25, -6.34, "puerto"), ("ORK", "Cork", IE, 51.90, -8.47, "ciudad"),
        ("KIR", "Killarney", IE, 52.06, -9.51, "ciudad"), ("GWY", "Galway", IE, 53.27, -9.05, "ciudad"),
    ]]

    # ---------- Peajes por tramo (puentes daneses) ----------
    # classes = DKK por clase 1 (coche o moto), 2 (autocaravana o furgoneta alta de 6-10 m) y 3 (más de 10 m), en cabina
    g["tolls"].append({"a": "AAR", "b": "CPH", "classes": [235, 645, 1020], "by_length": [6, 10], "moto": 125, "cur": "DKK", "source": "sb_prices", "cost": 645,
                       "notes": "Puente de Storebælt, un sentido, pagando en cabina (con Brobizz o por internet, algo menos). Se cobra por el largo: hasta 6 m, de 6 a 10 m y de más de 10 m; moto, 125 DKK."})

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    g["borders"] += [
        b("FR", BE, "Rekkem – Lille y otros", "abierta", "ec_ctrl", sch + " Al entrar en Bruselas, Amberes o Gante, zona de bajas emisiones con registro previo."),
        b("FR", LU, "Zoufftgen – Dudelange", "abierta", "ec_ctrl", sch),
        b("FR", DE, "Estrasburgo – Kehl y otros", "abierta", "ec_ctrl", sch + " Pegatina verde para entrar en muchas ciudades alemanas."),
        b(BE, NL, "Hazeldonk – Meer y otros", "abierta", "ec_schengen", sch),
        b(BE, LU, "Steinfort – Arlon y otros", "abierta", "ec_schengen", sch),
        b(BE, DE, "Lichtenbusch – Aquisgrán", "abierta", "ec_ctrl", sch),
        b(NL, DE, "Venlo – Straelen, Bad Bentheim y otros", "abierta", "ec_ctrl", sch),
        b(LU, DE, "Schengen – Perl y otros", "abierta", "ec_ctrl", sch),
        b(DE, DK, "Flensburgo – Padborg (Frøslev)", "abierta", "ec_ctrl", sch + " En ferri, Puttgarden–Rødby o Rostock–Gedser."),
        b(DE, "AT", "Walserberg (Salzburgo) – Kiefersfelden y otros", "abierta", "ec_ctrl", sch),
        b(DE, "CH", "Basilea – Weil am Rhein y otros", "abierta", "ec_ctrl",
          sch + " Suiza no está en la unión aduanera de la UE: control de aduana, viñeta o tasa de pesados."),
        b("GB", IE, "Irlanda del Norte – Irlanda (Newry – Dundalk y otros)", "abierta", "maec_ie",
          "Sin controles: zona común de viaje entre el Reino Unido e Irlanda. Lleva pasaporte: al Reino Unido no vale el DNI. Cambian la moneda (libra y euro) y las señales (millas y km)."),
    ]

    # ---------- Ferris ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_BIO_ROS", "BIO", "ROS", "Brittany Ferries", 29, "1-2 semanales", 240, "fh_bio_ros",
          xeito + "Camper desde 240 €, coche desde 100 €; dos adultos y coche, 378 € (Ferryhopper, orientativo).", car=(100, "fh_bio_ros")),
        f("F_CBG_ROS", "CBG", "ROS", "Brittany Ferries", 17, "3-4 semanales", 225, "fh_cbg_ros",
          xeito + "Caravana o autocaravana desde 225 €, coche desde 120 € (Ferryhopper).", car=(120, "fh_cbg_ros")),
        f("F_HHD_DUB", "HHD", "DUB", "Irish Ferries, Stena Line", 3.25, "hasta 8 diarios", None, "fh_hhd_dub",
          xeito + "Coche desde 130 €, caravana desde 150 € (Ferryhopper); camper sin precio publicado.", car=(130, "fh_hhd_dub")),
        f("F_PUT_RDB", "PUT", "RDB", "Scandlines", 0.75, "cada media hora", None, "af_rdb",
          xeito + "Media de los últimos meses con coche: 61 € en noviembre, 129 € en agosto (AFerry); reservando 30 días antes, hasta la mitad.", car=(61, "af_rdb")),
    ]

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_CENTRO", "name": "Europa central (Bilbao … París … Bruselas … Ámsterdam … Copenhague … Berlín … Múnich … Estrasburgo)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "PAR", "autopista"], ["PAR", "LUX", "autopista"], ["LUX", "BRU", "autopista"], ["BRU", "BRG", "autopista"],
            ["BRG", "AMS", "autopista"], ["AMS", "HAM", "autopista"], ["HAM", "AAR", "autopista"], ["AAR", "CPH", "autopista"], ["CPH", "RDB", "autopista"],
            ["RDB", "PUT", "ferry"], ["PUT", "BLN", "autopista"], ["BLN", "MUC", "autopista"], ["MUC", "SXB", "autopista"], ["SXB", "BOD", "autopista"],
            ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, LU: 1, BE: 3, NL: 3, DE: 8, DK: 4}},
        {"id": "R_IE", "name": "Irlanda (Bilbao–Rosslare … Cork … Killarney … Galway … Dublín)", "legs": [
            ["BIO", "ROS", "ferry"], ["ROS", "ORK", "convencional"], ["ORK", "KIR", "convencional"], ["KIR", "GWY", "convencional"],
            ["GWY", "DUB", "autopista"], ["DUB", "ROS", "autopista"], ["ROS", "BIO", "ferry"]],
            "days": {IE: 14}},
    ]
    add_norte(g)
    add_este(g)
    add_sur(g)
    g["HOY"] = prev


def add_norte(g):
    """Bloque 2: Suecia, Finlandia, Noruega e Islandia, con el puente de Øresund, los ferris a Noruega, Finlandia e
    Islandia y las rutas base del Cabo Norte y de Islandia."""
    d, b, f = g["d"], g["b"], g["f"]

    # ---------- Noruega e Islandia: lo que en la UE da basics() ----------
    d(NO, "economia", "divisas", "Dinero en frontera", "Declarar más de 25.000 NOK en efectivo (formulario de Aduanas)", "", "", "maec_no", "confirmado", "alta",
      "Corona noruega (NOK). La tarjeta se acepta casi en todas partes.")
    d(IS, "economia", "divisas", "Dinero en frontera", "Divisas libres; coronas islandesas (ISK) solo hasta 8.000 por persona", "", "", "maec_is", "confirmado", "alta",
      "Las tarjetas españolas suelen funcionar en los cajeros. En las gasolineras sin personal hace falta tarjeta con PIN de 4 cifras; con «depósito lleno» "
      "retienen 20.000-30.000 ISK unos días (Reykjavik Cars).")
    nf = "Media de noviembre de 2026 (Statistics Norway): en las estaciones sin personal, más barato."
    d(NO, "combustible", "gasoleo", "Gasóleo (precio por litro)", 26.46, "/l", "NOK", "ssb_no", "confirmado", "media", nf)
    d(NO, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 23.40, "/l", "NOK", "ssb_no", "confirmado", "media", nf)
    nis = ("Las fuentes no coinciden: Reykjavik Cars, julio de 2026, gasóleo 217-246 ISK y gasolina 195-229 ISK (Costco, 205 y 180, con carné de socio); "
           "DailyFuels, 21-12-2026, 326 y 262 ISK sin decir de dónde salen. Desde el 01-01-2026 se paga aparte una tasa por km (ver Carreteras), por eso bajó el litro.")
    d(IS, "combustible", "gasoleo", "Gasóleo (precio por litro)", 246, "/l", "ISK", "rc_is", "contradictorio", "baja", nis)
    d(IS, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 229, "/l", "ISK", "rc_is", "contradictorio", "baja", nis)
    for c, k in ((NO, "maec_no"), (IS, "maec_is")):
        d(c, "visados", "visado", "Visado", "No: libre circulación del Espacio Económico Europeo y Schengen (DNI o pasaporte)", "", "", k, "confirmado", "alta", "", nat="ES")
        d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", k, "confirmado", "alta", "", nat="ES")
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta",
          "Con matrícula de la UE la propia matrícula prueba el seguro (Espacio Económico Europeo).")
    d(NO, "aduanas", "importacion", "Importación temporal del vehículo", "Sin trámites ni impuestos si vives fuera de Noruega y es para tu uso", "", "", "skatt_no",
      "confirmado", "alta",
      "Noruega no está en la unión aduanera de la UE: al entrar hay aduana. Límites del MAEC: 1 l de bebidas de más del 22 %, 1,5 l de vino, 2 l de cerveza, "
      "200 cigarrillos y 10 kg de carne, lácteos o huevos (solo del EEE). Snus, tabaco calentado y cigarrillos electrónicos con nicotina, prohibidos sin receta.")
    d(NO, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "skatt_no", "confirmado", "alta", "")
    d(IS, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 12 meses, para tu uso; formulario E9 antes de viajar (Smyril Line)", "", "", "isl_tmp",
      "confirmado", "alta",
      "Islandia no está en la unión aduanera de la UE. El vehículo tiene que llegar como mucho un mes después que tú y solo lo conducen quienes viven fuera.")
    d(IS, "aduanas", "coste", "Tasa por km al entrar (hasta 3,5 t, 21-30 días)", 24325, "", "ISK", "isl_km", "confirmado", "alta",
      "Tasa fija de hasta 30 días: 13.900 ISK hasta 10 días, 20.850 de 11 a 20 y 24.325 de 21 o más (motos 8.300, 12.450 y 14.525). "
      "De 3,5 a 10 t, más según el peso: 34.475-46.130 ISK por 21 días o más (island.is). Más de 30 días: 6,95 ISK por km hasta 3,5 t, con el cuentakilómetros "
      "apuntado al entrar y al salir. De 10 t o más, por km según el peso, sin cifra publicada.")

    # ---------- Carreteras ----------
    d(SE, "carreteras", "peajes", "Peajes y normas", "Sin viñeta ni peajes de autopista; tasa de congestión en Estocolmo y Gotemburgo y tasa de algunos puentes", "", "",
      "ts_cong", "confirmado", "alta",
      "Estocolmo: hasta 135 SEK al día del 1 de marzo a San Juan y del 15 de agosto al 30 de noviembre, 105 SEK el resto. Gotemburgo: 9-22 SEK por paso, hasta 60 al día. "
      "Puentes: Motala 5 SEK (11 más de 3,5 t), Sundsvall 9 (20), Skurubron 4. Las motos no pagan. A las matrículas extranjeras les llega la factura de EPASS24 "
      "(regístrate en epass24.com); si se paga tarde, 500 SEK más. Neumáticos de invierno del 1 de diciembre al 31 de marzo si hay condiciones invernales; luces siempre.")
    d(SE, "vida", "libre", "Acampada libre", "El derecho de acceso (allemansrätten) es a pie: no vale para dormir en autocaravana en el campo", "", "", "vs_se",
      "confirmado", "media", "Se puede dormir en el vehículo donde se puede aparcar (de serie, 24 h seguidas en días laborables salvo señal). Prohibido salir de la carretera.")
    d(FI, "carreteras", "peajes", "Peajes y normas", "Sin peajes ni viñeta; los ferris de la red de carreteras son gratis", "", "", "vs_fi", "confirmado", "alta",
      "Más de 3,5 t, 80 km/h como máximo. Neumáticos de invierno obligatorios del 1 de noviembre al 31 de marzo si las condiciones lo piden (MAEC). "
      "Alces y renos en la carretera todo el año: si atropellas uno, para y llama al 112. La frontera con Rusia está cerrada desde julio de 2024.")
    d(FI, "vida", "libre", "Acampada libre", "El derecho de acceso (jokamiehenoikeus) es a pie: no vale para la autocaravana", "", "", "vs_fi",
      "confirmado", "media", "Dormir en un vehículo bien aparcado cuenta como aparcar, sin límite de tiempo en la ley de tráfico. Prohibido meterse en el campo sin permiso del dueño.")
    d(NO, "carreteras", "peajes", "Peajes y normas", "Peajes automáticos (AutoPASS) en carreteras, puentes, túneles y ciudades; regístrate antes en Epass24", "", "",
      "autopass_ext", "confirmado", "alta",
      "Sin registrarte, la factura llega a casa con un recargo de 8,67 € (España) por buscar al dueño. Con un contrato y etiqueta AutoPASS, un 20 % menos. "
      "Una autocaravana de más de 3,5 t paga como camión salvo que tenga contrato AutoPASS (ADAC). Muchos ferris de carretera, de pago, por el largo del vehículo. "
      "Neumáticos de invierno del 1 de noviembre a finales de abril; los camiones, 7 juegos de cadenas; luces siempre; alcohol 0,2. Multas muy altas: 13.450 NOK por "
      "25 km/h de más en una carretera de 60 (MAEC).")
    d(NO, "vida", "libre", "Acampada libre", "En tienda, a 150 m de las casas y 2 noches por sitio; con autocaravana, solo donde se puede aparcar", "", "", "vs_no",
      "estimado", "media", "Las fuentes no lo dejan claro para autocaravanas; sacar mesa, sillas o toldo ya cuenta como acampar. Los municipios pueden prohibirlo.")
    d(IS, "carreteras", "peajes", "Peajes y normas", "Tasa por km desde 2026 (ver Aduanas) y túnel de Vaðlaheiði (Akureyri); prohibido salir de la carretera", "", "",
      "adac_is", "confirmado", "alta",
      "Vaðlaheiðargöng: 2.216 ISK coche o autocaravana de hasta 3,5 t, 3.087 ISK de 3,5 a 7,5 t, motos gratis; se paga en veggjald.is hasta 24 h después. "
      "Las carreteras F (de montaña) abren en julio y piden un 4x4 de verdad; ningún seguro cubre los daños al vadear un río. Conducir fuera de la carretera: multa "
      "de 350.000 ISK o más y hasta 4 años de cárcel. 90 km/h en asfalto, 80 en grava; luces siempre; no conducir de noche (MAEC).")
    d(IS, "vida", "libre", "Acampada libre", "Prohibido dormir en autocaravana fuera de campings o zonas urbanas sin permiso del dueño del terreno", "", "", "vs_is",
      "confirmado", "alta", "Ley de conservación de la naturaleza de 2015. En tienda, una noche en terreno sin cultivar.")

    # ---------- Seguridad del MAEC ----------
    g["safety"].update({
        SE: maec("maec_se", "2026-12-04", "medio", "Alerta terrorista 3 de 5. Mucha delincuencia: robos en zonas turísticas, estaciones y transporte, y tiroteos entre bandas. "
                 "Riesgo medio en la periferia y zonas industriales de Estocolmo, Gotemburgo y Malmö. Prohibido fotografiar objetos protegidos (carteles amarillos). "
                 "Controles en las fronteras con Dinamarca y Alemania: lleva el documento. Emergencias 112."),
        FI: maec("maec_fi", "2026-06-08", "bajo", "Sin zonas de riesgo. Robos en grandes ciudades, puertos y estaciones. La frontera con Rusia está cerrada a todo tráfico "
                 "desde julio de 2024 y no se puede entrar en la zona fronteriza (hasta 3 km) sin permiso. Alces en la carretera todo el año. Emergencias 112."),
        NO: maec("maec_no", "2026-12-09", "bajo", "País seguro, sin restricciones; aumentan los pequeños robos en el centro de Oslo y Bergen, en hoteles y en coches. "
                 "Los mayores riesgos son el tiempo y los deportes de aventura: avisa a alguien antes de salir. La mitad norte está en el círculo polar. Emergencias 112."),
        IS: maec("maec_is", "2026-07-10", "medio", "Evitar la zona volcánica de la península de Reykjanes, Vatnajökull y Skaftafell (cierres por inundaciones y gases) y las "
                 "cuevas de hielo en verano. Riesgo medio en las fumarolas de Namaskard y en la playa de Reynisfjara (corrientes). Tiempo muy cambiante; muchas carreteras "
                 "de montaña solo abren en verano. Emergencias 112."),
    })

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("HIR", "Hirtshals", DK, 57.59, 9.96, "puerto"),
        ("MAL", "Malmö", SE, 55.60, 13.00, "ciudad"), ("STH", "Estocolmo", SE, 59.33, 18.07, "puerto"), ("KRN", "Kiruna", SE, 67.86, 20.23, "ciudad"),
        ("TKU", "Turku", FI, 60.45, 22.27, "puerto"), ("HEL", "Helsinki", FI, 60.17, 24.94, "ciudad"), ("ROV", "Rovaniemi", FI, 66.50, 25.73, "ciudad"),
        ("NKP", "Cabo Norte", NO, 71.17, 25.78, "ciudad"), ("TOS", "Tromsø", NO, 69.65, 18.96, "ciudad"), ("SVJ", "Svolvær (Lofoten)", NO, 68.23, 14.57, "ciudad"),
        ("TRD", "Trondheim", NO, 63.43, 10.40, "ciudad"), ("BGO", "Bergen", NO, 60.39, 5.32, "ciudad"), ("OSL", "Oslo", NO, 59.91, 10.75, "ciudad"),
        ("KRS", "Kristiansand", NO, 58.15, 8.00, "puerto"),
        ("SEY", "Seyðisfjörður", IS, 65.26, -14.01, "puerto"), ("AKU", "Akureyri", IS, 65.68, -18.09, "ciudad"), ("REK", "Reikiavik", IS, 64.15, -21.94, "ciudad"),
        ("VIK", "Vík", IS, 63.42, -19.01, "ciudad"), ("HFN", "Höfn", IS, 64.25, -15.21, "ciudad"),
    ]]

    # ---------- Peajes por tramo: puente de Øresund ----------
    g["tolls"].append({"a": "CPH", "b": "MAL", "classes": [470, 940, 1655], "by_length": [6, 10], "moto": 240, "cur": "DKK", "source": "or_prices", "cost": 940,
                       "notes": "Puente de Øresund, un sentido, en cabina: hasta 6 m, de 6 a 10 m y de más de 10 m; moto, 240 DKK. Desde el 01-01-2027, 480, 960, 1.670 y 245 DKK. "
                                "Por internet o con ØresundGO, menos."})

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    ad_no = " Noruega no está en la unión aduanera de la UE: aduana (alcohol, tabaco y comida con límites)."
    g["borders"] += [
        b(DK, SE, "Copenhague – Malmö (puente de Øresund) y ferris Helsingør – Helsingborg", "abierta", "ec_ctrl", sch + " Puente de peaje."),
        b(SE, NO, "Svinesund y otros", "abierta", "ec_ctrl", sch + ad_no),
        b(SE, FI, "Haparanda – Tornio y otros", "abierta", "ec_ctrl", sch),
        b(FI, NO, "Karigasniemi, Utsjoki, Kilpisjärvi y otros", "abierta", "ec_schengen", sch + ad_no),
    ]

    # ---------- Ferris ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_STH_TKU", "STH", "TKU", "Viking Line, Tallink Silja", 11, "hasta 3 diarios", 145, "fh_sto_tku",
          xeito + "Camper desde 145 €, coche desde 35 € (Ferryhopper). Cruza el archipiélago de Åland.", car=(35, "fh_sto_tku"),
          high=(145, 10, "precio de camper: la naviera no publica tarifa de vehículo alto", "fh_sto_tku", "baja")),
        f("F_KRS_HIR", "KRS", "HIR", "Color Line, Fjord Line", 3, "3-6 diarios", None, "fh_hir_krs",
          xeito + "Coche desde unos 70 € (Ferryhopper); camper sin precio publicado.", car=(70, "fh_hir_krs")),
        f("F_HIR_SEY", "HIR", "SEY", "Smyril Line", 64, "1 semanal", 1171, "smyril",
          xeito + "Ida y vuelta para 2 personas con camarote interior y camper de más de 2,5 m de alto y 7 m de largo, desde 2.342 € (la mitad por sentido); "
          "con coche, desde 599 € por persona (mayo y junio). Para en las Feroe. Sin barcos a Islandia en invierno.",
          season="abril a mediados de noviembre", ref_len=7, car=(599, "smyril"),
          high=(1171, 7, "Smyril Line: la mitad de la ida y vuelta de un camper de más de 2,5 m de alto y 7 m de largo con 2 personas", "smyril", "media")),
    ]

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_NORTE", "name": "Escandinavia y Cabo Norte (Bilbao … Copenhague … Estocolmo … Helsinki … Cabo Norte … Lofoten … Bergen … Kristiansand)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "PAR", "autopista"], ["PAR", "BRU", "autopista"], ["BRU", "AMS", "autopista"], ["AMS", "HAM", "autopista"],
            ["HAM", "AAR", "autopista"], ["AAR", "CPH", "autopista"], ["CPH", "MAL", "autopista"], ["MAL", "STH", "autopista"], ["STH", "TKU", "ferry"], ["TKU", "HEL", "autopista"],
            ["HEL", "ROV", "convencional"], ["ROV", "NKP", "convencional"], ["NKP", "TOS", "convencional"], ["TOS", "SVJ", "convencional"],
            ["SVJ", "TRD", "convencional"], ["TRD", "BGO", "convencional"], ["BGO", "OSL", "convencional"], ["OSL", "KRS", "autopista"], ["KRS", "HIR", "ferry"],
            ["HIR", "HAM", "autopista"], ["HAM", "AMS", "autopista"], ["AMS", "BRU", "autopista"], ["BRU", "PAR", "autopista"], ["PAR", "BOD", "autopista"],
            ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, BE: 2, NL: 2, DE: 3, DK: 3, SE: 6, FI: 8, NO: 24}},
        {"id": "R_IS", "name": "Islandia (Bilbao … Hirtshals–Seyðisfjörður … Akureyri … Reikiavik … Vík … Höfn)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "PAR", "autopista"], ["PAR", "BRU", "autopista"], ["BRU", "AMS", "autopista"], ["AMS", "HAM", "autopista"],
            ["HAM", "HIR", "autopista"], ["HIR", "SEY", "ferry"], ["SEY", "AKU", "convencional"], ["AKU", "REK", "convencional"], ["REK", "VIK", "convencional"],
            ["VIK", "HFN", "convencional"], ["HFN", "SEY", "convencional"], ["SEY", "HIR", "ferry"], ["HIR", "HAM", "autopista"], ["HAM", "AMS", "autopista"],
            ["AMS", "BRU", "autopista"], ["BRU", "PAR", "autopista"], ["PAR", "BOD", "autopista"], ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, BE: 2, NL: 2, DE: 2, DK: 2, IS: 21}},
    ]


def add_este(g):
    """Bloque 3: Polonia, Chequia, Eslovaquia, Hungría, Lituania, Letonia y Estonia, con sus viñetas, los peajes de las
    autopistas privadas polacas, el ferri Tallin–Helsinki y las rutas base de Europa del Este y del Báltico."""
    d, b, f = g["d"], g["b"], g["f"]

    # ---------- Carreteras ----------
    d(PL, "carreteras", "peajes", "Peajes y normas", "Sin viñeta: hasta 3,5 t solo se pagan tres autopistas privadas (A1, A2 y A4); más de 3,5 t, e-TOLL por km", "", "", "adac_pl",
      "confirmado", "media",
      "En cabina, hasta 3,5 t (Otomoto, verano de 2026): A2 Świecko–Konin 138 PLN coche, 78 moto, 247 coche con caravana; A1 Gdańsk–Toruń 29,90 coche y moto; "
      "A4 Katowice–Cracovia 36 coche, 18 moto (gratis para coches desde marzo de 2027, cuando acaba la concesión). El resto de autopistas del Estado, gratis hasta 3,5 t. "
      "Más de 3,5 t, también autocaravanas: registrarse antes en e-TOLL (aplicación o aparato) para pagar por km en autopistas, vías rápidas y muchas nacionales.")
    d(CZ, "carreteras", "peajes", "Peajes y normas", "Viñeta electrónica hasta 3,5 t (motos gratis); más de 3,5 t, peaje por km", "", "", "adac_cz",
      "confirmado", "media",
      "Se compra en edalnice.cz antes de entrar en la autopista. Más de 3,5 t, también autocaravanas: peaje por km con aparato (myto.cz), que la app no suma. "
      "Alcohol cero al volante; los tranvías tienen siempre prioridad (MAEC).")
    d(SK, "carreteras", "peajes", "Peajes y normas", "Viñeta electrónica para coches y autocaravanas de cualquier peso (motos gratis)", "", "", "adac_sk",
      "confirmado", "media",
      "Se compra en eznamka.sk. Los camiones y autobuses de más de 3,5 t pagan por km (emyto.sk): si tu vehículo está matriculado como camión, ese es el tuyo, "
      "y la app no lo suma. Alcohol cero (MAEC).")
    d(HU, "carreteras", "peajes", "Peajes y normas", "Viñeta electrónica: D1 coches y autocaravanas hasta 3,5 t, D2 autocaravanas de más de 3,5 t, D1M motos", "", "", "adac_hu",
      "confirmado", "media",
      "La de «semana» vale 10 días. Hay viñetas por condado, más baratas si solo cruzas una zona. Desde enero de 2026 las autocaravanas de más de 3,5 t "
      "pagan la D2 en vez del peaje por km (HU-GO), que sigue para camiones: si tu vehículo está matriculado como camión, la app no lo suma. Alcohol cero (MAEC).")
    d(LT, "carreteras", "peajes", "Peajes y normas", "Sin peajes para coches y autocaravanas; viñeta electrónica para furgonetas y camiones matriculados como carga (N1-N3)", "", "", "adac_lt",
      "confirmado", "media",
      "Entrada a la península de Curlandia (Neringa): autocaravana 20 €, coche 10 €, moto 10 € (del 20-06 al 20-08: autocaravana y coche 50 €). "
      "Desde enero de 2027, peaje por km para camiones y autobuses. Neumáticos de invierno del 10-11 al 01-04 (MAEC).")
    d(LV, "carreteras", "peajes", "Peajes y normas", "Sin peajes para coches y autocaravanas; viñeta para camiones de más de 3 t", "", "", "adac_lv",
      "confirmado", "media",
      "Entrada a Jūrmala: 5 € al día para todos los vehículos. Neumáticos de invierno de diciembre a marzo (MAEC). Si te ponen una multa de tráfico, "
      "pueden quedarse el carné hasta que la pagues (MAEC).")
    d(EE, "carreteras", "peajes", "Peajes y normas", "Sin peajes para coches y autocaravanas; viñeta para los matriculados como camión de más de 3,5 t", "", "", "adac_ee",
      "confirmado", "media",
      "Neumáticos de invierno del 01-12 al 01-03 (dibujo de 3 mm); con clavos, del 15-10 al 31-03. De noche, los peatones deben llevar reflectante (MAEC).")
    # Viñetas: precios de ADAC de 2026 (en la moneda del país; la app pasa a euros)
    vin = {CZ: ("CZK", "adac_cz", {"dia": 230, "10dias": 300, "mes": 480, "anual": 2570}, {}, None),
           SK: ("EUR", "adac_sk", {"dia": 8.10, "10dias": 10.80, "mes": 17.10, "anual": 90}, {}, None),
           HU: ("HUF", "adac_hu", {"dia": 5550, "10dias": 6900, "mes": 11170, "anual": 61760},
                {"moto_dia": 2770, "moto_10dias": 3450, "moto_mes": 5590, "moto_anual": 61760,
                 "pesado_dia": 7890, "pesado_10dias": 10040, "pesado_mes": 15820, "pesado_anual": 87650,
}, 3500)}
    per = {"dia": ("1 día", "/día"), "10dias": ("10 días", "/10 días"), "mes": ("1 mes", "/mes"), "anual": ("1 año", "/año")}
    who = {"": "Viñeta de autopista (hasta 3,5 t)", "moto": "Viñeta de autopista de moto", "pesado": "Viñeta D2 (autocaravana de más de 3,5 t)"}
    for c, (cur, src, car, other, max_kg) in vin.items():
        for k, v in {**car, **other}.items():
            kind, p = k.rsplit("_", 1) if "_" in k else ("", k)
            d(c, "carreteras", f"vineta_{k}", f"{who[kind]}, {per[p][0]}", v, per[p][1], cur, src, "confirmado", "media", "Precio de 2026 según ADAC.")
        if max_kg:
            d(c, "carreteras", "vineta_max_kg", "Peso máximo con viñeta D1", max_kg, "kg", "", src, "confirmado", "media",
              "Por encima, las autocaravanas pagan la viñeta D2 (ya en el presupuesto) y los camiones, peaje por km (HU-GO).")
    # La U solo la paga el remolque de un vehículo D2; el coche con caravana (D1) no (Hungary-vignette.eu, preguntas frecuentes)
    for k, v in {"dia": 5550, "10dias": 6900, "mes": 11170, "anual": 61760}.items():
        d(HU, "carreteras", f"vineta_pesado_remolque_{k}", f"Viñeta U del remolque de una D2, {per[k][0]}", v, per[k][1], "HUF", "nmf_hu", "confirmado", "alta",
          "Precio oficial de 2026. Solo el remolque que lleva un vehículo D2 (más de 3,5 t); el coche con caravana va con la D1 y no la paga (Hungary-vignette.eu).")
    d(PL, "carreteras", "vineta_max_kg", "Peso máximo sin peaje por km", 3500, "kg", "", "adac_pl", "confirmado", "media",
      "Por encima, también autocaravanas: e-TOLL por km en autopistas, vías rápidas y muchas nacionales; no entra en el presupuesto.")
    d(SK, "carreteras", "vineta_max_kg_camion", "Peso máximo con viñeta si está matriculado como camión", 3500, "kg", "", "adac_sk", "confirmado", "media",
      "Los camiones y autobuses de más de 3,5 t pagan por km (emyto.sk), que no entra en el presupuesto; las autocaravanas de cualquier peso, viñeta.")
    d(CZ, "carreteras", "vineta_max_kg", "Peso máximo con viñeta", 3500, "kg", "", "adac_cz", "confirmado", "media",
      "Por encima, peaje por km con aparato (myto.cz), también autocaravanas: no entra en el presupuesto.")

    # ---------- Seguridad del MAEC ----------
    g["safety"].update({
        PL: maec("maec_pl", "2026-11-10", "bajo", "Prohibido quedarse en la franja de exclusión de la frontera con Bielorrusia (unos 60 km de largo y de 200 m a 2 km de ancho); "
                 "los pasos con países de fuera de la UE pueden cerrar. Controles en algunos pasos con Alemania y Lituania. Robos en coches y estaciones; "
                 "en discotecas, drogas en la bebida y cobros con tarjeta desorbitados. Alcohol casi cero. Emergencias 112."),
        CZ: maec("maec_cz", "2025-10-21", "bajo", "País seguro, sin zonas que evitar. Carteristas en Praga (Puente de Carlos, Plaza del Reloj, Castillo, tranvía 22 y autobuses "
                 "al aeropuerto). Fraudes con alojamientos en webs poco conocidas; no coger taxis en la calle. Alcohol cero al volante. Emergencias 112; policía 158."),
        SK: maec("maec_sk", "2024-01-30", "bajo", "País seguro. Robos en estaciones, transporte público y zonas turísticas; clonado de tarjetas. Leyes de drogas muy duras. "
                 "Alcohol cero al volante. Emergencias 112; policía 158."),
        HU: maec("maec_hu", "2026-12-11", "bajo", "País seguro. Carteristas en zonas concurridas; cuentas abusivas en bares, falsos revisores de metro o tranvía y entradas falsas "
                 "al Parlamento. Luces de cruce siempre fuera de poblado; alcohol cero. Emergencias 112."),
        LT: maec("maec_lt", "2025-12-15", "medio", "País seguro. Riesgo medio de noche junto a las estaciones de tren y autobús de Vilna y cerca del aeropuerto. "
                 "Emergencia desde el 09-12-2025 por globos de contrabando desde Bielorrusia: puede haber más controles en esa frontera. Al suroeste, Kaliningrado (Rusia). Emergencias 112."),
        LV: maec("maec_lv", "2026-09-14", "medio", "País seguro. Riesgo medio de noche en las afueras de Riga y en el ocio nocturno del casco viejo (cobros abusivos y robos). "
                 "Prohibidos los vehículos con matrícula bielorrusa y, por los pasos con Rusia y Bielorrusia, los de matrícula rusa. Emergencias 112."),
        EE: maec("maec_ee", "2026-05-07", "bajo", "Sin zonas de riesgo. Carteristas en el casco viejo de Tallin y lugares turísticos. Hacia Rusia, aduana muy estricta "
                 "(divisas y objetos de valor); mira el estado de los pasos en la web de la policía. Emergencias 112; policía 110."),
    })

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("POZ", "Poznań", PL, 52.41, 16.93, "ciudad"), ("WAW", "Varsovia", PL, 52.23, 21.01, "ciudad"), ("KRK", "Cracovia", PL, 50.06, 19.94, "ciudad"),
        ("WRO", "Breslavia", PL, 51.11, 17.03, "ciudad"), ("ZAK", "Zakopane", PL, 49.30, 19.95, "ciudad"), ("GDN", "Gdańsk", PL, 54.35, 18.65, "ciudad"),
        ("PRA", "Praga", CZ, 50.08, 14.44, "ciudad"), ("CKY", "Český Krumlov", CZ, 48.81, 14.32, "ciudad"), ("BRQ", "Brno", CZ, 49.20, 16.61, "ciudad"),
        ("BTS", "Bratislava", SK, 48.15, 17.11, "ciudad"), ("POP", "Poprad (Altos Tatras)", SK, 49.06, 20.30, "ciudad"),
        ("BPS", "Budapest", HU, 47.50, 19.04, "ciudad"), ("SIO", "Siófok (Balaton)", HU, 46.91, 18.05, "ciudad"),
        ("VNO", "Vilna", LT, 54.69, 25.28, "ciudad"), ("KUN", "Kaunas", LT, 54.90, 23.90, "ciudad"), ("KLJ", "Klaipėda", LT, 55.71, 21.13, "puerto"),
        ("RIX", "Riga", LV, 56.95, 24.11, "ciudad"), ("TLL", "Tallin", EE, 59.44, 24.75, "puerto"), ("PNU", "Pärnu", EE, 58.39, 24.50, "ciudad"),
        ("TRT", "Tartu", EE, 58.38, 26.72, "ciudad"),
    ]]

    # ---------- Peajes por tramo (autopistas privadas polacas) ----------
    # classes = PLN por categoría 1 (coche) y 2 (dos ejes con ruedas gemelas o remolque, como autocaravanas y camiones pequeños);
    # cost = la categoría 2, para los de tres ejes o más (sin tarifa del trayecto entero: al menos eso). country: se cobra en Polonia
    # aunque el tramo salga de Berlín
    g["tolls"] += [
        {"a": "BLN", "b": "WAW", "country": PL, "classes": [138, 247], "moto": 78, "cur": "PLN", "source": "oto_pl", "cost": 247,
         "notes": "A2 Świecko–Konin (Autostrada Wielkopolska), en cabina. Por tramos de 50 km entre Nowy Tomyśl y Konin desde el 11-03-2026: 40 PLN coche, 69 categoría 2, "
                  "105 tres ejes (Autostrada Wielkopolska). Konin–Varsovia, gratis hasta 3,5 t. Más de 3,5 t, además, e-TOLL en el tramo del Estado."},
        {"a": "WRO", "b": "KRK", "country": PL, "classes": [36, 64], "moto": 18, "cur": "PLN", "source": "oto_pl", "cost": 64,
         "notes": "A4 Katowice–Cracovia (Stalexport), en cabina. Gratis para coches desde marzo de 2027, cuando acaba la concesión. Breslavia–Katowice, gratis hasta 3,5 t."},
    ]

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    g["borders"] += [
        b(DE, PL, "Fráncfort del Óder – Słubice (Świecko) y otros", "abierta", "ec_ctrl", sch + " Más de 3,5 t: registrarse en e-TOLL antes de entrar en Polonia."),
        b(DE, CZ, "Waidhaus – Rozvadov y otros", "abierta", "ec_ctrl", sch + " Viñeta checa antes de la primera autopista."),
        b("AT", CZ, "Wullowitz – Dolní Dvořiště y otros", "abierta", "ec_ctrl", sch + " Viñeta checa antes de la primera autopista."),
        b("AT", SK, "Kittsee – Jarovce (Bratislava) y otros", "abierta", "ec_ctrl", sch + " Viñeta eslovaca antes de la primera autopista."),
        b("AT", HU, "Nickelsdorf – Hegyeshalom y otros", "abierta", "ec_ctrl", sch + " Viñeta húngara antes de la primera autopista."),
        b(CZ, PL, "Náchod – Kudowa-Zdrój, Český Těšín – Cieszyn y otros", "abierta", "ec_schengen", sch),
        b(CZ, SK, "Břeclav – Brodské y otros", "abierta", "ec_schengen", sch),
        b(PL, SK, "Chyżne – Trstená, Łysa Polana – Tatranská Javorina y otros", "abierta", "ec_schengen", sch),
        b(SK, HU, "Komárno – Komárom, Rajka y otros", "abierta", "ec_schengen", sch),
        b(HU, "SI", "Tornyiszentmiklós – Pince y otros", "abierta", "ec_schengen", sch),
        b(HU, "HR", "Letenye – Goričan y otros", "abierta", "ec_schengen", sch),
        b(HU, "RS", "Röszke – Horgoš y otros", "abierta", "maec_hu",
          "Salida o entrada de Schengen: control de pasaportes y aduana de la UE (al volver, declarar 10.000 € o más en efectivo)."),
        b(PL, LT, "Budzisko – Kalvarija y otros", "abierta", "ec_ctrl", sch),
        b(LT, LV, "Saločiai – Grenctāle y otros", "abierta", "ec_schengen", sch),
        b(LV, EE, "Ainaži – Ikla, Valka – Valga y otros", "abierta", "ec_schengen", sch),
    ]

    # ---------- Ferris ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_TLL_HEL", "TLL", "HEL", "Tallink Silja, Viking Line, Eckerö Line", 2.25, "unos 10 diarios", None, "fh_hel_tll",
          xeito + "Dos adultos con coche desde 49 € (Ferryhopper, orientativo); camper sin precio publicado.", car=(49, "fh_hel_tll")),
    ]

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_ESTE", "name": "Europa del Este (Bilbao … Múnich … Praga … Cracovia … Altos Tatras … Budapest … Bratislava … Viena)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "SXB", "autopista"], ["SXB", "MUC", "autopista"], ["MUC", "CKY", "convencional"], ["CKY", "PRA", "convencional"],
            ["PRA", "WRO", "autopista"], ["WRO", "KRK", "autopista"], ["KRK", "ZAK", "convencional"], ["ZAK", "POP", "convencional"], ["POP", "BPS", "autopista"],
            ["BPS", "SIO", "autopista"], ["SIO", "BTS", "autopista"], ["BTS", "VIE", "autopista"], ["VIE", "MUC", "autopista"], ["MUC", "SXB", "autopista"],
            ["SXB", "BOD", "autopista"], ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, DE: 3, CZ: 4, PL: 4, SK: 3, HU: 4, "AT": 2}},
        {"id": "R_BALTICO", "name": "Báltico (Bilbao … Berlín … Varsovia … Vilna … Riga … Tallin–Helsinki … Estocolmo … Copenhague)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "PAR", "autopista"], ["PAR", "BRU", "autopista"], ["BRU", "AMS", "autopista"], ["AMS", "HAM", "autopista"],
            ["HAM", "BLN", "autopista"], ["BLN", "WAW", "autopista"], ["WAW", "VNO", "convencional"], ["VNO", "KUN", "autopista"], ["KUN", "KLJ", "autopista"],
            ["KLJ", "RIX", "convencional"], ["RIX", "PNU", "convencional"], ["PNU", "TLL", "convencional"], ["TLL", "HEL", "ferry"], ["HEL", "TKU", "autopista"],
            ["TKU", "STH", "ferry"], ["STH", "MAL", "autopista"], ["MAL", "CPH", "autopista"], ["CPH", "RDB", "autopista"], ["RDB", "PUT", "ferry"],
            ["PUT", "HAM", "autopista"], ["HAM", "AMS", "autopista"], ["AMS", "BRU", "autopista"], ["BRU", "PAR", "autopista"], ["PAR", "BOD", "autopista"],
            ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, BE: 1, NL: 1, DE: 3, PL: 4, LT: 5, LV: 4, EE: 5, FI: 2, SE: 3, DK: 2}},
    ]


def copia(g, c, like, ids, why):
    """Copia a c los datos ids de su vecino like (microestados sin cifra propia), con la fuente del vecino, estimado y baja."""
    for k in ids:
        x = next(x for x in g["data"] if x["id"] == f"{like}.{k}")
        cat, key = k.split(".")
        g["d"](c, cat, key, x["label"], x["value"], x["unit"], x["currency"], x["source"], "estimado", "baja", why)


def add_sur(g):
    """Bloque 4: Rumanía, Moldavia, Chipre y Malta, y los microestados Liechtenstein, Mónaco y San Marino (el Vaticano no va:
    no se entra con vehículo). Con la rovinieta rumana, la viñeta moldava, los ferris a Malta y Chipre y la ruta base de
    Rumanía y Moldavia."""
    d, b, f = g["d"], g["b"], g["f"]

    # ---------- Moldavia (fuera de la UE): lo que en la UE da basics() ----------
    d(MD, "economia", "divisas", "Dinero en frontera", "Divisas sin límite al entrar si se declaran; al salir, menos de 10.000 € en efectivo", "", "", "maec_md",
      "confirmado", "alta", "Leu moldavo (MDL). Cambiar solo en casas de cambio autorizadas (MAEC).")
    nf = "Precio máximo fijado por la ANRE del 19 al 21-12-2026; cambia cada pocos días."
    d(MD, "combustible", "gasoleo", "Gasóleo (precio por litro)", 28.01, "/l", "MDL", "anre_md", "confirmado", "media", nf)
    d(MD, "combustible", "gasolina", "Gasolina 95 (precio por litro)", 28.10, "/l", "MDL", "anre_md", "confirmado", "media", nf)
    d(MD, "visados", "visado", "Visado", "No: 90 días en 180 con DNI o pasaporte (lleva los dos, en sitios distintos)", "", "", "maec_md", "confirmado", "alta", "", nat="ES")
    d(MD, "visados", "coste", "Coste del visado", 0, "", "EUR", "maec_md", "confirmado", "alta", "", nat="ES")
    d(MD, "aduanas", "importacion", "Importación temporal del vehículo", "Hasta 180 días en 12 meses con el permiso de circulación original", "", "", "vama_md",
      "confirmado", "media", "Norma de aduanas desde el 01-01-2023 para vehículos con matrícula extranjera de particulares (IPN, 2023). Además, viñeta (ver Carreteras).")
    d(MD, "visados", "dias_max", "Estancia máxima", 90, "días", "", "maec_md", "confirmado", "alta", "", nat="ES")
    d(MD, "visados", "ventana", "Periodo en el que se suman las estancias", 180, "días", "", "maec_md", "confirmado", "alta", "", nat="ES")
    d(MD, "aduanas", "dias_max", "Días máximos del vehículo", 180, "días", "", "vama_md", "confirmado", "media", "En 12 meses.")
    d(MD, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "vama_md", "confirmado", "media", "")
    d(MD, "seguros", "coste", "Seguro fronterizo si la Carta Verde no cubre el país", None, "/15 días", "EUR", "mfa_md", "pendiente", "baja",
      "Si «MD» está tachado en tu Carta Verde, hay que contratar el seguro de frontera al entrar; no hay precio oficial publicado: pregúntalo en el paso.")
    d(MD, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "mfa_md", "confirmado", "alta", "Moldavia pide la Carta Verde para entrar en coche: comprueba que «MD» no está tachado.")
    vida_pli(d, MD, PLI_FOOD[RO], PLI_HOTEL[RO], like="Rumanía")

    # ---------- Microestados: lo que no tienen propio, el de su vecino ----------
    for c, like, name, k, cur_note in ((LI, "CH", "Suiza", "maec_li", "Franco suizo (CHF); algunos comercios y cajeros del centro aceptan o dan euros (MAEC)."),
                                       (MC, "FR", "Francia", "maec_mc", "Euro."), (SM, "IT", "Italia", "maec_sm", "Euro, por acuerdo con Italia: no es de la zona euro, pero lo usa (MAEC).")):
        why = f"Sin cifra propia: la de {name}. Tómalo como orientación."
        copia(g, c, like, ["combustible.gasoleo", "combustible.gasolina"] + (["economia.fx_eur"] if c == LI else []), why)
        d(c, "economia", "divisas", "Dinero en frontera", "Sin control de efectivo en la frontera con su vecino", "", "", k, "estimado", "media", cur_note)
        d(c, "visados", "visado", "Visado", f"No: se entra por {name} (DNI o pasaporte)", "", "", k, "confirmado", "alta", "", nat="ES")
        d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", k, "confirmado", "alta", "", nat="ES")
        d(c, "aduanas", "importacion", "Importación temporal del vehículo", f"No hace falta: unión aduanera con {name}", "", "", k, "confirmado", "media",
          "Liechtenstein está en el territorio aduanero suizo: al venir de Austria hay aduana suiza." if c == LI else "")
        d(c, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", k, "confirmado", "media", "")
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "estimado", "media", f"Va con la de {name}: comprueba que tu póliza lo cubre.")
        food = (PLI_FOOD_ALP if like == "CH" else PLI_FOOD_SUR)[like]
        hotel = (PLI_HOTEL_ALP if like == "CH" else PLI_HOTEL_SUR)[like]
        vida_pli(d, c, food, hotel, like=name)

    # ---------- Carreteras ----------
    d(RO, "carreteras", "peajes", "Peajes y normas", "Rovinieta (viñeta electrónica) en todas las carreteras nacionales hasta 3,5 t; motos gratis; algunos puentes del Danubio, aparte", "", "", "adac_ro",
      "confirmado", "media",
      "Se compra en gasolineras OMV, Petrom y MOL, en Correos o por internet (MAEC). Precios para Euro 6; desde octubre de 2026 cuesta más con motores más viejos (ADAC no da cuánto). "
      "Más de 3,5 t: peaje por km (TollRo) para camiones; no está claro para autocaravanas pesadas. Puentes, un sentido: Fetești–Cernavodă 19 RON, Giurgeni–Vadu Oii 11 RON, "
      "Calafat–Vidin 6 €, Giurgiu–Ruse 2 € (más de 3,5 t, 12 €), motos gratis. Alcohol cero; osos en los bosques: no salgas del vehículo si ves uno (MAEC).")
    d(MD, "carreteras", "peajes", "Peajes y normas", "Viñeta electrónica obligatoria para vehículos con matrícula extranjera (motos no)", "", "", "adac_md",
      "confirmado", "media",
      "Se compra en gasolineras, en el banco Moldova Agroindbank o por internet (vinieta.gov.md). El remolque paga otra viñeta igual (ya en el presupuesto); "
      "más de 3,5 t, más cara (ni ADAC ni Tolls.eu dan precio): la app usa la de coche y lo avisa. Alcohol cero; luces y neumáticos de invierno del 01-11 al 31-03; mejor no conducir de noche fuera de las ciudades (MAEC).")
    d(CY, "carreteras", "peajes", "Peajes y normas", "Sin peajes. Se circula por la IZQUIERDA", "", "", "maec_cy", "confirmado", "alta",
      "Al norte se cruza solo por los pasos de la Línea Verde (Ayios Dometios, Ayios Nikolaos, Pergamos, Zodhia, Limnitis, Dherynia y Lefka) con un seguro aparte que se paga en el paso. "
      "Accidentes muy frecuentes (MAEC).")
    d(MT, "carreteras", "peajes", "Peajes y normas", "Sin peajes. Se circula por la IZQUIERDA", "", "", "maec_mt", "confirmado", "alta",
      "Carreteras estrechas, algunas en mal estado y con mala señalización; 50 en ciudad y 80 en carretera. Para ir a Gozo en ferri, comprueba que el seguro lo cubre (MAEC).")
    d(LI, "carreteras", "peajes", "Peajes y normas", "Sin autopistas; la viñeta suiza solo si llegas por autopista suiza", "", "", "maec_li", "confirmado", "media",
      "Más de 3,5 t: la tasa suiza de pesados también vale aquí (territorio aduanero suizo). En primavera, aludes y corrimientos de tierra; en verano, tormentas fuertes (MAEC).")
    d(MC, "carreteras", "peajes", "Peajes y normas", "Sin peajes propios (la autopista A8 francesa de llegada sí es de pago)", "", "", "maec_mc", "estimado", "media",
      "Calles estrechas y empinadas: mejor dejar el vehículo grande fuera y entrar en transporte público.")
    d(SM, "carreteras", "peajes", "Peajes y normas", "Sin peajes", "", "", "maec_sm", "estimado", "media",
      "La carretera desde Rímini sube al monte Titano; en el centro histórico no se entra con vehículo. Precios más bajos que en Italia (MAEC).")
    for c, cur, src, passes, max_kg, note in (
            (RO, "RON", "adac_ro", {"10dias": 30, "mes": 48, "2meses": 76, "anual": 254}, 3500, "Por encima, peaje por km (TollRo) para camiones: no entra en el presupuesto."),
            (MD, "EUR", "adac_md", {"semana": 4, "mes": 16}, None, "")):
        per = {"semana": ("7 días", "/semana"), "10dias": ("10 días", "/10 días"), "mes": ("1 mes", "/mes"), "2meses": ("2 meses", "/2 meses"), "anual": ("1 año", "/año")}
        for p, v in passes.items():
            d(c, "carreteras", f"vineta_{p}", f"Viñeta (hasta 3,5 t), {per[p][0]}", v, per[p][1], cur, src, "confirmado", "media", "Precio de 2026 según ADAC.")
        if max_kg:
            d(c, "carreteras", "vineta_max_kg", "Peso máximo con viñeta", max_kg, "kg", "", src, "confirmado", "media", note)
    for p, v in {"semana": 4, "mes": 16}.items():
        d(MD, "carreteras", f"vineta_remolque_{p}", f"Viñeta del remolque, {per[p][0]}", v, per[p][1], "EUR", "tolls_md", "confirmado", "media",
          "El remolque de un coche paga otra viñeta de la misma categoría (Tolls.eu, precios de 2026).")
    d(MD, "carreteras", "vineta_max_kg", "Peso máximo con la viñeta de coche", 3500, "kg", "", "tolls_md", "confirmado", "media",
      "Por encima, viñeta más cara; ni ADAC ni Tolls.eu dan el precio (vinieta.gov.md): la app usa la de coche y avisa.")
    d(MD, "carreteras", "vineta_pesado_sin_precio", "Viñeta de más de 3,5 t sin precio conocido", True, "", "", "tolls_md", "estimado", "baja",
      "Dato dudoso: mira el precio en vinieta.gov.md antes de ir.")

    # ---------- Seguridad del MAEC ----------
    g["safety"].update({
        RO: maec("maec_ro", "2026-09-01", "bajo", "País seguro. En Bucarest, evitar partes de Ferentari y Rahova y, de noche, los alrededores de la estación Gara de Nord. "
                 "Carteristas; copias de tarjetas en hostelería; drogas en bebidas en el ocio nocturno. Muchos osos pardos: pregunta a SALVAMONT antes de ir al monte. Emergencias 112."),
        MD: maec("maec_md", "2025-06-24", "alto", "Evitar Transnistria (al este del río Dniéster): apenas hay ayuda consular. Carteristas en aglomeraciones; prohibido fotografiar "
                 "instalaciones militares o policiales; controles de policía frecuentes; evitar manifestaciones. Policía 902; ambulancia 903."),
        CY: maec("maec_cy", "2026-10-05", "alto", "Evitar la Línea Verde (zona de separación con campos de minas). Riesgo medio en el norte ocupado, con zonas militares turcas "
                 "prohibidas, y en las bases británicas. Criminalidad baja; en el norte, cobros indebidos con tarjeta. Emergencias 112."),
        MT: maec("maec_mt", "2026-11-25", "medio", "Criminalidad baja. Riesgo medio de noche en Paceville–St Julian's (agresiones, robos y drogas en las bebidas). "
                 "Carteristas en discotecas, playas y autobuses. Emergencias 112."),
        LI: maec("maec_li", "2025-07-09", "bajo", "País muy seguro. Aludes y corrimientos de tierra en el deshielo y tormentas fuertes en verano. Emergencias 112; policía 117."),
        MC: maec("maec_mc", "2026-06-04", "bajo", "Sin zonas de riesgo: las precauciones normales en zonas turísticas. El consulado de España más cercano está en Marsella."),
        SM: maec("maec_sm", "2025-03-07", "bajo", "Sin zonas de riesgo ni restricciones. La embajada de España está en Roma."),
    })

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("TSR", "Timișoara", RO, 45.75, 21.23, "ciudad"), ("CLJ", "Cluj-Napoca", RO, 46.77, 23.59, "ciudad"), ("SGM", "Sighetu Marmației (Maramureș)", RO, 47.93, 23.89, "ciudad"),
        ("IAS", "Iași", RO, 47.16, 27.59, "ciudad"), ("BUH", "Bucarest", RO, 44.43, 26.10, "ciudad"), ("BRV", "Brașov", RO, 45.65, 25.61, "ciudad"),
        ("SBZ", "Sibiu", RO, 45.79, 24.15, "ciudad"), ("KIV", "Chișinău", MD, 47.01, 28.86, "ciudad"),
        ("PIR", "El Pireo", "GR", 37.94, 23.64, "puerto"), ("LMS", "Limasol", CY, 34.68, 33.04, "puerto"), ("NIC", "Nicosia", CY, 35.17, 33.36, "ciudad"),
        ("PFO", "Pafos", CY, 34.77, 32.42, "ciudad"), ("PZL", "Pozzallo", "IT", 36.73, 14.85, "puerto"), ("VLT", "La Valeta", MT, 35.90, 14.51, "puerto"),
        ("VDZ", "Vaduz", LI, 47.14, 9.52, "ciudad"), ("MCM", "Mónaco", MC, 43.74, 7.42, "ciudad"), ("SMR", "San Marino", SM, 43.94, 12.45, "ciudad"),
    ]]

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    g["borders"] += [
        b("HU", RO, "Borș – Ártánd, Nădlac – Csanádpalota y otros", "abierta", "ec_schengen", sch + " Rovinieta rumana antes de la primera carretera nacional."),
        b("BG", RO, "Ruse – Giurgiu, Vidin – Calafat y otros", "abierta", "ec_schengen", sch + " Puentes del Danubio de pago."),
        b("RS", RO, "Porțile de Fier I (Đerdap) y otros", "abierta", "ec_schengen", "Entrada o salida de Schengen y de la UE: pasaportes y aduana."),
        b(RO, MD, "Albița – Leușeni, Sculeni y otros", "abierta", "maec_md",
          "Salida de la UE y de Schengen: pasaporte o DNI, aduana, Carta Verde y viñeta moldava. No entres en Transnistria."),
        b("CH", LI, "Buchs – Schaan, Sargans – Balzers y otros", "abierta", "maec_li", "Sin controles: misma aduana y moneda que Suiza."),
        b("AT", LI, "Feldkirch-Tisis – Schaanwald", "abierta", "maec_li", sch + " Aduana suiza: Liechtenstein está en el territorio aduanero suizo."),
        b("FR", MC, "Mónaco (sin frontera física)", "abierta", "maec_mc", "Sin controles."),
        b("IT", SM, "Dogana – Serravalle y otros", "abierta", "maec_sm", "Sin controles."),
    ]

    # ---------- Ferris ----------
    xeito = g["XEITO_NOTE"]
    g["ferries"] += [
        f("F_PZL_VLT", "PZL", "VLT", "Virtu Ferries", 1.75, "hasta 3 diarios", 155, "fh_pzl_mt",
          xeito + "Camper desde 155 €, coche desde 105 €, moto desde 78 € (Ferryhopper).", car=(105, "fh_pzl_mt")),
        f("F_PIR_LMS", "PIR", "LMS", "Scandro Holdings (AF Marina)", 30, "1-2 semanales", 141, "scandro",
          xeito + "Autocaravana de hasta 5 m, 141 € con tasas; coche, 134 €; moto, 93 €; cada adulto, desde 51 € en camarote (tarifas de 2025, que en 2026 no cambian). "
          "El único ferri con vehículos a la República de Chipre: 22 viajes de ida y vuelta del 29-05 al 01-09-2026 (Sigmalive). "
          "Al norte llegan ferris desde Turquía, pero el MAEC recomienda entrar y salir siempre por la zona de la República.",
          season="finales de mayo a principios de septiembre", ref_len=5, car=(134, "scandro")),
    ]

    # ---------- Rutas predefinidas ----------
    g["routes"] += [
        {"id": "R_RUMANIA", "name": "Rumanía y Moldavia (Bilbao … Budapest … Transilvania … Maramureș … Chișinău … Bucarest … Brașov … Sibiu)", "legs": [
            ["BIO", "BOD", "autopista"], ["BOD", "SXB", "autopista"], ["SXB", "MUC", "autopista"], ["MUC", "VIE", "autopista"], ["VIE", "BPS", "autopista"],
            ["BPS", "CLJ", "autopista"], ["CLJ", "SGM", "convencional"], ["SGM", "IAS", "convencional"], ["IAS", "KIV", "convencional"], ["KIV", "BUH", "convencional"],
            ["BUH", "BRV", "convencional"], ["BRV", "SBZ", "convencional"], ["SBZ", "TSR", "autopista"], ["TSR", "BPS", "autopista"], ["BPS", "VIE", "autopista"],
            ["VIE", "MUC", "autopista"], ["MUC", "SXB", "autopista"], ["SXB", "BOD", "autopista"], ["BOD", "BIO", "autopista"]],
            "days": {"FR": 4, "DE": 4, "AT": 2, "HU": 3, RO: 14, MD: 3}},
    ]
