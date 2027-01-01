# Italia, Balcanes y Turquía (y el combustible de España, Portugal, Francia y Andorra, más la moneda y la aduana de Portugal y Andorra) para data/db.json. Lo llama tools/build_db.py con add(globals()).
# Mismo formato que los países del Norte de África: cada dato con fuente, URL, fecha de consulta, tipo (A-F) y fiabilidad.
# Regiones: «ue» = país de la UE (sin trámites de frontera para pasaporte y matrícula españoles);
# «balcanes» y «turquia» = fuera de la UE (visado, importación del vehículo, seguro y moneda propios).

SRC = {
 "wob": ("Comisión Europea – Weekly Oil Bulletin, semana del 07-12-2026 (vía RouteCalc)", "https://routecalc.eu/diesel-prices/", "A"),
 "adac_si": ("ADAC – FAQ digital vignettes in Slovenia", "https://www.adac.de/fahrzeugwelt/faq/faq-mautportal-en/faq-slovenia", "D"),
 "vinetki_bg": ("vinetki.bg – Frequently asked questions (viñeta electrónica de Bulgaria)", "https://vinetki.bg/en/faq", "C"),
 "sp_critair": ("Service-Public.fr – Crit'Air (certificado de calidad del aire), modificado 04-12-2026", "https://www.service-public.gouv.fr/particuliers/vosdroits/F33371?lang=en", "A"),
 "wob_ep": ("Comisión Europea – Weekly Oil Bulletin, semana del 07-12-2026 (vía fuel-prices.eu)", "https://www.fuel-prices.eu/07-12-2026/", "A"),
 "tolls_fuel": ("Tolls.eu – Fuel prices in Europe (07-12-2026)", "https://tolls.eu/fuel-prices", "F"),
 "eu_euro": ("Unión Europea – Países que utilizan el euro", "https://european-union.europa.eu/institutions-law-budget/euro/countries-using-euro_es", "A"),
 "eu_ad_eur": ("EUR-Lex – Acuerdo monetario entre la UE y Andorra (2011)", "https://eur-lex.europa.eu/legal-content/ES/ALL/?uri=CELEX:22011A1217(01)", "A"),
 "maec_ad": ("MAEC – Recomendaciones de viaje Andorra (vigentes a 01-01-2027, act. 04-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Andorra", "A"),
 "aeat_ad": ("Agencia Tributaria – Viajeros procedentes de Andorra (franquicias)", "https://sede.agenciatributaria.gob.es/static_files/Sede/Tema/Viajeros_Desplazados/Viajeros/Dinero/foll_info/Foll_Andorra.pdf", "A"),
 "nafta_ba": ("Nafta.hr – Fuel prices Bosnia and Herzegovina (12-12-2026)", "https://nafta.hr/en/fuel-prices-bosnia-and-herzegovina/", "C"),
 "nafta_me": ("Nafta.hr – Fuel prices Montenegro (precio oficial semanal del Ministerio de Energía, vigente hasta 07-12-2026)", "https://nafta.hr/en/fuel-prices-montenegro/", "C"),
 "nafta_mk": ("Nafta.hr – Fuel prices North Macedonia (precio máximo de la RKE, 11-12-2026)", "https://nafta.hr/en/fuel-prices-north-macedonia/", "C"),
 "df_rs": ("DailyFuels – Serbia (12-12-2026)", "https://dailyfuels.com/serbia/", "F"),
 "df_al": ("DailyFuels – Albania (12-12-2026)", "https://dailyfuels.com/albania/", "F"),
 "df_tr": ("DailyFuels – Turkey (12-12-2026)", "https://www.dailyfuels.com/turkey/", "F"),
 "vs_it": ("Vansloth – Italy by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/italy/", "E"),
 "vs_si": ("Vansloth – Slovenia by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/slovenia/", "E"),
 "vs_hr": ("Vansloth – Croatia by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/croatia/money/", "E"),
 "vs_gr": ("Vansloth – Greece by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/greece/", "E"),
 "vs_bg": ("Vansloth – Bulgaria by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/bulgaria/", "E"),
 "vs_ba": ("Vansloth – Bosnia and Herzegovina by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/bosnia-and-herzegovina/money/", "E"),
 "vs_me": ("Vansloth – Montenegro by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/montenegro/money/", "E"),
 "vs_mk": ("Vansloth – North Macedonia by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/north-macedonia/money/", "E"),
 "vs_al": ("Vansloth – Albania by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/albania/", "E"),
 "vs_rs": ("Vansloth – Serbia by campervan (revisado 19-09-2026)", "https://www.vansloth.com/country-guides/serbia/", "E"),
 "vs_xk": ("Vansloth – Kosovo by campervan (tarifa de la Oficina de Seguros de Kosovo, sep-2026)", "https://www.vansloth.com/country-guides/kosovo/", "E"),
 "vs_tr": ("Vansloth – Turkey by campervan (revisado 18-09-2026)", "https://www.vansloth.com/country-guides/turkey/", "E"),
 "ovc_rs": ("OpenVan.camp – Serbia vehicle import (revisado 25-07-2026)", "https://openvan.camp/en/tools/vehicle-import/serbia", "E"),
 "ovc_me": ("OpenVan.camp – Montenegro vehicle import (revisado 25-07-2026)", "https://openvan.camp/en/tools/vehicle-import/montenegro", "E"),
 "ovc_ba": ("OpenVan.camp – Bosnia and Herzegovina vehicle import (revisado 25-07-2026)", "https://openvan.camp/en/tools/vehicle-import/bosnia-and-herzegovina", "E"),
 "ovc_mk": ("OpenVan.camp – North Macedonia vehicle import (revisado 25-07-2026)", "https://openvan.camp/en/tools/vehicle-import/north-macedonia", "E"),
 "ovc_al": ("OpenVan.camp – Albania vehicle import (revisado 20-11-2026)", "https://openvan.camp/en/tools/vehicle-import/albania", "E"),
 "ovc_xk": ("OpenVan.camp – Kosovo vehicle import (revisado 20-11-2026)", "https://openvan.camp/en/tools/vehicle-import/kosovo", "E"),
 "ovc_tr": ("OpenVan.camp – Turkey vehicle import (revisado 25-07-2026)", "https://openvan.camp/en/tools/vehicle-import/turkey", "E"),
 "tr_customs": ("Ministerio de Comercio de Turquía – FAQ Accompanied vehicles", "https://trade.gov.tr/customs-formalities/frequently-asked-questions/accompanied-vehicles", "A"),
 "maec_tr": ("MAEC – Recomendaciones de viaje Turquía (vigentes a 11-12-2026, act. 17-04-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-Recomendaciones-de-viaje.aspx?trc=Turquia", "A"),
 "maec_rs": ("MAEC – Recomendaciones de viaje Serbia (vigentes a 10-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Serbia", "A"),
 "maec_al": ("MAEC – Recomendaciones de viaje Albania (act. 01-12-2026)", "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Albania", "A"),
 "gov_rs": ("GOV.UK – Serbia entry requirements (act. 01-12-2026)", "https://www.gov.uk/foreign-travel-advice/serbia/entry-requirements", "A"),
 "gov_xk": ("GOV.UK – Kosovo entry requirements (act. 01-12-2026)", "https://www.gov.uk/foreign-travel-advice/kosovo/entry-requirements", "A"),
 "wiki_visa_es": ("Wikipedia – Visa requirements for Spanish citizens", "https://www.wikiwand.com/en/Visa_requirements_for_Spanish_citizens", "B"),
 "ue_libre": ("Directiva 2004/38/CE – libre circulación de ciudadanos de la UE", "https://eur-lex.europa.eu/eli/dir/2004/38/oj", "A"),
 "ue_cash": ("Reglamento (UE) 2018/1672 – control del efectivo que entra o sale de la UE", "https://eur-lex.europa.eu/eli/reg/2018/1672/oj", "A"),
 "schengen": ("Wikipedia – Schengen Area (Croacia desde 2023, Bulgaria desde 2025)", "https://en.wikipedia.org/wiki/Schengen_Area", "B"),
 "ine_epf": ("INE – Encuesta de Presupuestos Familiares 2025 (5.626 € por hogar en alimentos; vía Vinetur 29-06-2026)", "https://www.vinetur.com/20260629103437/la-cesta-de-la-compra-en-espana-escala-hasta-5626-euros-por-hogar-en-2025.html", "A"),
 "ine_cth": ("INE – Coyuntura Turística Hotelera, diciembre y año 2025: ADR (ingreso medio por habitación ocupada) 127,7 € en 2025 (nota de prensa 26-01-2026)", "https://www.ine.es/dyngs/Prensa/CTH1225.pdf", "A"),
 "pli_2025_hot": ("Eurostat-OCDE – Niveles de precios comparados 2025, restaurantes y hoteles, tabla 3 (MONSTAT, nota 81/2026)", "https://monstat.org/uploads/files/cijene/Komparativne/2025/Comparative%20price%20levels%20in%202025.pdf", "A"),
 "pli_2025": ("Eurostat-OCDE – Niveles de precios comparados 2025, alimentos (MONSTAT, nota 81/2026)", "https://monstat.org/uploads/files/cijene/Komparativne/2025/Comparative%20price%20levels%20in%202025.pdf", "A"),
 "igf": ("ItalyGreeceFerry – Camper & motorhome ferry prices Italy to Greece 2026", "https://www.italygreeceferry.com/en/camper/vehicle-prices.php", "C"),
 "fh_bari_dur": ("Ferryhopper – Bari–Durrës", "https://www.ferryhopper.com/en/ferry-routes/direct/bari-durres", "C"),
 "fh_bari_bar": ("Ferryhopper – Bari–Bar", "https://www.ferryhopper.com/en/ferry-routes/direct/bari-bar-ferry", "C"),
 "fh_anc_spu": ("Ferryhopper – Ancona–Split", "https://www.ferryhopper.com/en/ferry-routes/direct/ancona-split", "C"),
 # Consultadas el 16-12-2026 (SRC_16): seguro fronterizo, camping y comida que faltaban
 "ano_ba": ("Agencia de Supervisión de Seguros de la FBiH – Tarifa del seguro obligatorio, art. 20 (Decisión 77/20; los cambios 42/22, 85/22, 56/23 y 69/23 no tocan el art. 20)", "https://www.ano.ba/propisi/", "A"),
 "es_pli_xk": ("Eurostat – Niveles de precios comparados, alimentos y bebidas no alcohólicas (prc_ppp_ind): Kosovo 83,7 y España 99,0 en 2022", "https://ec.europa.eu/eurostat/databrowser/view/prc_ppp_ind/default/table", "A"),
 "rv_rs": ("Registracija-vozila.rs – Granično osiguranje (cenovnik, modificado 04-03-2025)", "https://registracija-vozila.rs/105-uncategorised/446-granicno-osiguranje-automobili-kamioni", "D"),
 "bi_me": ("BeInsurance – Montenegro Insurance (granično osiguranje), intermediario en línea", "https://beinsurance.me/en/montenegro-insurance", "E"),
 "nbo_mk": ("Buró Nacional de Seguros de Macedonia del Norte – Tarifa de primas, grupo 8 (15-10-2018)", "https://nibm.com.mk/NBO.nsf/xsp/.ibmmodres/domino/OpenAttachment/nbo.nsf/B5AF740451DE9754C1257F87002AD7F6/attachment/%D0%A2%D0%B0%D1%80%D0%B8%D1%84%D0%B0%20%D0%BD%D0%B0%20%D0%BF%D1%80%D0%B5%D0%BC%D0%B8%D0%B8%20%D0%B7%D0%B0%20%D0%BE%D1%81%D0%B8%D0%B3%D1%83%D1%80%D1%83%D0%B2%D0%B0%D1%9A%D0%B5%20.pdf", "A"),
 "sigma_al": ("SIGMA Interalbanian – Sales Premium Border (tarifa del seguro fronterizo)", "https://sigma.al/en/announcements/information/compulsory-insurance-premium/sales-premium-border/", "C"),
 "hsb_tr": ("Haber S Balıkesir – Seguro obligatorio para matrículas extranjeras, guía 2026 (30-10-2026)", "https://www.habersbalikesir.com/yabanci-plakali-araclar-icin-turkiyede-zorunlu-trafik-sigortasi-ve-yesil-kart-rehberi-2026/108167", "E"),
 "vs_es": ("Vansloth – Spain by campervan, money (revisado 21-09-2026)", "https://www.vansloth.com/country-guides/spain/money/", "E"),
 "vs_fr": ("Vansloth – France by campervan, money (revisado 21-09-2026)", "https://www.vansloth.com/country-guides/france/money/", "E"),
 "vs_pt": ("Vansloth – Portugal by campervan, money (revisado 21-09-2026)", "https://www.vansloth.com/country-guides/portugal/money/", "E"),
 "cc_ad": ("Campercontact – Camping Casal (Canillo, Andorra)", "https://www.campercontact.com/en/andorra/canillo/canillo/76972/camping-casal", "E"),
 "pm_ad": ("PreciosMundi – Comparación de precios España vs Andorra", "https://preciosmundi.com/comparacion/espana_vs_andorra", "F"),
 "as_al_inv": ("Albania Spirit – Seasonal road closures in Albania (2026)", "https://www.albania-spirit.com/guides/seasonal-road-closures-albania/", "E"),
 # Espacio Schengen (consultadas el 18-12-2026): miembros, controles temporales vigentes y EES
 "ec_schengen": ("Comisión Europea – Schengen Area (29 países; Bulgaria y Rumanía desde el 01-01-2025)", "https://home-affairs.ec.europa.eu/policies/schengen/schengen-area_en", "A"),
 "ec_ctrl": ("Comisión Europea – Notificaciones de reintroducción temporal de controles en fronteras interiores (lista vigente a 18-12-2026)", "https://home-affairs.ec.europa.eu/policies/schengen/schengen-area/temporary-reintroduction-border-control_en", "A"),
 "gov_si_ctrl": ("Gobierno de Eslovenia – Control temporal en la frontera interior (terminado el 11-06-2026)", "https://www.gov.si/en/registries/projects/zacasni-nadzor-na-notranji-meji/", "A"),
 "ec_ees": ("Comisión Europea – El Sistema de Entradas y Salidas (EES), plenamente operativo desde el 10-04-2026", "https://home-affairs.ec.europa.eu/news/entryexit-system-ees-fully-operational-2026-04-10_en", "A"),
 "tp_bura": ("tportal.hr – Olujni vjetar zatvorio dionicu autoceste i Jadranske magistrale (HAK, 08-01-2024)", "https://www.tportal.hr/vijesti/clanak/vozaci-oprez-olujni-vjetar-zatvorio-dionicu-autoceste-i-jadranske-magistrale-20240108", "C"),
}
SRC_16 = {"ano_ba", "es_pli_xk", "rv_rs", "bi_me", "nbo_mk", "sigma_al", "hsb_tr", "vs_es", "vs_fr", "vs_pt", "cc_ad", "pm_ad"}
SRC_18 = {"as_al_inv", "tp_bura", "ec_schengen", "ec_ctrl", "gov_si_ctrl", "ec_ees", "ine_cth", "pli_2025_hot"}  # invierno en Albania y bura en Croacia, para las rutas de Navidad

COUNTRIES = {
 "SI": {"name": "Eslovenia", "cur": "EUR", "region": "ue"},
 "HR": {"name": "Croacia", "cur": "EUR", "region": "ue"},
 "BA": {"name": "Bosnia y Herzegovina", "cur": "BAM", "region": "balcanes"},
 "RS": {"name": "Serbia", "cur": "RSD", "region": "balcanes"},
 "ME": {"name": "Montenegro", "cur": "EUR", "region": "balcanes"},
 "XK": {"name": "Kosovo", "cur": "EUR", "region": "balcanes"},
 "AL": {"name": "Albania", "cur": "ALL", "region": "balcanes"},
 "MK": {"name": "Macedonia del Norte", "cur": "MKD", "region": "balcanes"},
 "BG": {"name": "Bulgaria", "cur": "EUR", "region": "ue"},
 "GR": {"name": "Grecia", "cur": "EUR", "region": "ue"},
 "TR": {"name": "Turquía", "cur": "TRY", "region": "turquia"},
}
UE = ["IT", "SI", "HR", "BG", "GR"]
def hotel_note(c, pli):
    """Nota del precio de hotel: de dónde sale (INE para España; para los demás, por su nivel de precios)."""
    if c == "ES":
        return "Ingreso medio por habitación ocupada (ADR) de los hoteles en 2025, de todas las categorías: en uno de 1-2 estrellas o un hostal, menos."
    return (f"Precio medio de hotel en España, 127,7 € (INE 2025), por el nivel de precios de restaurantes y hoteles de {c} ({pli}) frente a "
            "España (85), Eurostat-OCDE 2025. Media de todas las categorías: en uno sencillo, menos.")


FUERA = ["BA", "RS", "ME", "XK", "AL", "MK", "TR"]

# Gasto en comida en casa en España: 5.626 € por hogar y año (INE EPF 2025) / 2,5 personas por hogar (35.101 € por hogar
# entre 14.066 € por persona) / 365 = 6,18 € por persona y día, con un nivel de precios de alimentos 95 (UE = 100).
ES_FOOD_DAY, ES_PLI = 5626 / (35101 / 14066) / 365, 95
# Hotel: ingreso medio por habitación ocupada en España, 127,7 € en 2025 (INE), con un nivel de precios de restaurantes y
# hoteles 85 (UE = 100); en el resto, por su nivel (tabla 3 de la misma comparación de Eurostat-OCDE).
ES_HOTEL, ES_PLI_HOT = 127.7, 85
PLI_HOTEL = {"ES": 85, "FR": 116, "PT": 74, "IT": 111, "SI": 87, "HR": 90, "BG": 56, "GR": 86, "ME": 67, "AL": 53, "BA": 59, "MK": 48, "RS": 66, "TR": 78}
PLI_FOOD = {"ES": 95, "FR": 107, "PT": 102, "IT": 101, "SI": 101, "HR": 106, "BG": 93, "GR": 105, "ME": 87, "AL": 104, "BA": 86, "MK": 75, "RS": 97, "TR": 77}


def add(g):
    d, P, b, f, cl, XEITO_NOTE = g["d"], g["P"], g["b"], g["f"], g["cl"], g["XEITO_NOTE"]
    HOY = g["HOY"] = "2026-12-12"  # fecha de consulta de estos datos (d() lee HOY de build_db)
    for k, v in SRC.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": "2026-12-18" if k in SRC_18 else "2026-12-16" if k in SRC_16 else HOY}
    g["countries"]["IT"]["region"] = "ue"
    g["countries"].update(COUNTRIES)

    # ---------- Moneda y cambio ----------
    for c in ["SI", "HR", "BG", "GR"]:
        d(c, "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "ue_libre", "confirmado", "alta",
          "Euro" + (" desde el 01-01-2026 (antes lev; 1 € = 1,95583 BGN)." if c == "BG" else "."))
    d("ME", "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "vs_me", "confirmado", "alta", "Euro, adoptado por su cuenta en 2002 (no es miembro de la zona euro).")
    d("XK", "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "vs_xk", "confirmado", "alta", "Euro, sin ser miembro de la zona euro.")
    for c, cc, v, src, note in [
        ("BA", "BAM", 1.95583, "vs_ba", "Marco convertible, fijo al euro. Los euros no circulan de forma informal: lleva marcos."),
        ("RS", "RSD", 117.4, "vs_rs", "Banco Nacional de Serbia, lista del 18-09-2026 (compra 117,05, venta 117,75). Todo se paga en dinares."),
        ("AL", "ALL", 92.27, "vs_al", "Sep-2026. El euro se acepta mucho en la práctica, al cambio del vendedor."),
        ("MK", "MKD", 61.47, "vs_mk", "Sep-2026. Cambia solo en bancos u oficinas; fuera del país no recompran dinares."),
        ("TR", "TRY", 55.90, "vs_tr", "Venta del Banco Central el 18-09-2026 (un año antes 48,86): la lira se devalúa deprisa."),
    ]:
        d(c, "economia", "fx_eur", f"Tipo de cambio oficial ({cc} por 1 EUR)", v, f"{cc}/EUR", cc, src, "confirmado" if cc == "BAM" else "estimado", "alta" if cc == "BAM" else "media",
          note + " Se actualiza automáticamente al abrir la app con conexión.")
    for c in UE:
        d(c, "economia", "divisas", "Dinero en frontera", "Declarar 10.000 € o más en efectivo al entrar o salir de la UE", "", "", "ue_cash", "confirmado", "alta",
          "Entre países de la UE no hay que declarar (salvo normas nacionales).")
    d("RS", "economia", "divisas", "Dinero en frontera", "Declarar más de 10.000 € al entrar y enseñar la declaración al salir", "", "", "gov_rs", "confirmado", "alta",
      "Si entras dinares, guarda el recibo del banco que te los vendió (Vansloth).")
    d("TR", "economia", "divisas", "Dinero en frontera", "Sin límite para entrar divisas; no sacar liras por más de 5.000 USD", "", "", "vs_tr", "estimado", "media",
      "Vansloth cita al Gobierno británico. Lleva euros en efectivo por si hay que comprar el seguro en la aduana.")

    # ---------- Gasóleo ----------
    for c, v in [("ES", 1.695), ("PT", 1.980), ("FR", 2.010), ("IT", 2.171), ("SI", 1.709), ("HR", 1.839), ("BG", 1.758), ("GR", 1.909)]:
        d(c, "combustible", "gasoleo", "Gasóleo (precio por litro)", v, "/l", "EUR", "wob", "confirmado", "alta",
          "Precio medio nacional con impuestos, semana del 07-12-2026." + (" En autopista es bastante más caro." if c == "IT" else ""))
    for c, v in [("ES", 1.463), ("PT", 1.843), ("FR", 1.960), ("IT", 1.895), ("SI", 1.409), ("HR", 1.574), ("BG", 1.427), ("GR", 1.881)]:
        d(c, "combustible", "gasolina", "Gasolina 95 (precio por litro)", v, "/l", "EUR", "wob_ep", "confirmado", "alta",
          "Precio medio nacional con impuestos, semana del 07-12-2026." + (" En autopista es bastante más caro." if c == "IT" else ""), on="2026-12-13")
    for c, v, cur in [("RS", 201, "RSD"), ("BA", 2.85, "BAM"), ("ME", 1.58, "EUR"), ("MK", 84, "MKD"), ("AL", 160, "ALL"), ("XK", 1.34, "EUR"), ("TR", 72.2, "TRY")]:
        d(c, "combustible", "gasolina", "Gasolina 95 (precio por litro)", v, "/l", cur, "tolls_fuel", "estimado", "media",
          "Media nacional a 07-12-2026; su cifra de gasóleo cuadra con la de la fuente de arriba." + (" Con la lira cayendo, el precio en liras sube a menudo." if c == "TR" else ""), on="2026-12-13")
    d("RS", "combustible", "gasoleo", "Gasóleo «eurodizel» (precio por litro)", 233, "/l", "RSD", "df_rs", "estimado", "media", "Vansloth daba 234 RSD en septiembre de 2026.")
    d("BA", "combustible", "gasoleo", "Gasóleo D5 (precio medio por litro)", 3.47, "/l", "BAM", "nafta_ba", "confirmado", "media", "≈ 1,78 €. Vansloth daba 3,51 BAM en septiembre.")
    d("ME", "combustible", "gasoleo", "Gasóleo «eurodizel» (precio por litro)", 1.82, "/l", "EUR", "nafta_me", "confirmado", "alta", "Precio fijado cada semana por el Gobierno; igual en todas las gasolineras.")
    d("MK", "combustible", "gasoleo", "Gasóleo (precio máximo por litro)", 88, "/l", "MKD", "nafta_mk", "confirmado", "alta", "Precio máximo de la Comisión Reguladora (RKE); se puede vender más barato. Vansloth daba 99 MKD en septiembre.")
    d("AL", "combustible", "gasoleo", "Gasóleo (precio por litro)", 191, "/l", "ALL", "df_al", "estimado", "media", "Precio que fija la Junta de Transparencia; Vansloth daba 219 ALL en septiembre de 2026.")
    d("XK", "combustible", "gasoleo", "Gasóleo (precio por litro)", 1.70, "/l", "EUR", "vs_xk", "estimado", "baja", "Precio de septiembre de 2026; no hay fuente oficial más reciente.")
    d("TR", "combustible", "gasoleo", "Gasóleo «motorin» (precio por litro)", 86.49, "/l", "TRY", "df_tr", "estimado", "media",
      "Cifra nacional sin desglose por provincias. Vansloth daba 96,30 TRY en septiembre de 2026. Con la lira cayendo, el precio en liras sube a menudo.")

    # ---------- Visados (pasaporte español) ----------
    for c in UE:
        d(c, "visados", "visado", "Visado", "No: ciudadano de la UE (DNI o pasaporte)", "", "", "ue_libre", "confirmado", "alta", "", nat="ES")
        d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", "ue_libre", "confirmado", "alta", "", nat="ES")
    for c, txt, days, note in [
        ("BA", "No necesario; 90 días (DNI o pasaporte)", 90, "Pasaporte con 3 meses de validez a la llegada."),
        ("RS", "No necesario; 90 días (DNI o pasaporte)", 90, "Registro en la policía en 24 h si no duermes en hotel o camping que lo haga por ti (ver Carreteras)."),
        ("ME", "No necesario; 90 días con pasaporte (30 con DNI)", 90, "Con DNI solo 30 días: lleva pasaporte."),
        ("XK", "No necesario; 90 días (DNI o pasaporte)", 90, "España no reconoce Kosovo: la embajada en Belgrado no puede ayudarte allí (MAEC)."),
        ("AL", "No necesario; 90 días (DNI o pasaporte)", 90, "Pasaporte con 3 meses de validez a la llegada."),
        ("MK", "No necesario; 90 días (DNI o pasaporte)", 90, "Pasaporte con 3 meses de validez a la llegada."),
        ("TR", "No necesario; 90 días en 180 (DNI o pasaporte)", 90, "Turquía pide pasaporte con 5 meses de validez, pero a los españoles les vale uno caducado hace menos de 5 años. Multas por exceso de estancia del vehículo: ver Aduanas."),
    ]:
        d(c, "visados", "visado", "Visado", txt, "", "", "wiki_visa_es", "confirmado", "media", note, nat="ES")
        d(c, "visados", "coste", "Coste del visado", 0, "", "EUR", "wiki_visa_es", "confirmado", "media", "", nat="ES")
        d(c, "visados", "dias_max", "Estancia máxima", days, "días", "", "wiki_visa_es", "confirmado", "media",
          "90 días en cualquier periodo de 180 (Vansloth)." if c == "TR" else "", nat="ES")
    d("AD", "visados", "visado", "Visado", "No; se entra por España o Francia (DNI o pasaporte)", "", "", "maec_ad", "confirmado", "alta", "", nat="ES", on="2027-01-01")
    d("AD", "visados", "coste", "Coste del visado", 0, "", "EUR", "maec_ad", "confirmado", "alta", "", nat="ES", on="2027-01-01")
    # Turquía suma las estancias: 90 días dentro de cualquier periodo de 180 (calc.js, visaWindows; B-07)
    d("TR", "visados", "ventana", "Periodo en el que se suman las estancias", 180, "días", "", "wiki_visa_es", "confirmado", "media",
      "90 días en cualquier periodo de 180 (Vansloth).", nat="ES")

    # ---------- Aduanas / importación temporal ----------
    for c in UE:
        d(c, "aduanas", "importacion", "Importación temporal del vehículo", "No hace falta: vehículo matriculado en la UE", "", "", "ue_libre", "confirmado", "alta", "")
        d(c, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "ue_libre", "confirmado", "alta", "")
    for c, src, txt, dmax, note in [
        ("RS", "ovc_rs", "180 días, gratis, sin CPD", 180, "Las fuentes discrepan: 180 días por entrada o 6 meses en 12. Matrícula UE: basta como prueba de seguro."),
        ("ME", "ovc_me", "180 días, sin CPD", 180, "Fuentes contradictorias: 6 meses por entrada o en 12 meses. Puede aplicarse un registro nuevo de vehículos extranjeros con aviso 24 h antes."),
        ("BA", "ovc_ba", "180 días en 365, sin CPD", 180, "Otra entrada de la misma fuente dice 365 días por entrada; se usa la más prudente."),
        ("MK", "ovc_mk", "Lo mismo que tu estancia (90 días), sin CPD", 90, "La aduana habla de 6 meses en 12; el vehículo suele ir ligado a la estancia del conductor."),
        ("AL", "ovc_al", "180 días (6 meses en 12), sin CPD", 180, "Cita a la aduana albanesa (dogana.gov.al)."),
        ("XK", "ovc_xk", "Hasta 3 meses desde la entrada, sin CPD", 90, "La misma fuente da 180 días por año natural pero cita una ley de 3 meses: se usa la más prudente. Sin prórroga."),
    ]:
        d(c, "aduanas", "importacion", "Importación temporal del vehículo", txt, "", "", src, "estimado", "media", note)
        d(c, "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", src, "estimado", "media", "")
        d(c, "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", src, "estimado", "media", "La fuente no cita ninguna tasa.")
        d(c, "aduanas", "dias_max", "Días máximos del vehículo", dmax, "días", "", src, "estimado", "media", "")
    d("TR", "aduanas", "importacion", "Importación temporal del vehículo", "Anotado en el pasaporte; tantos días como tu estancia (90 en 180)", "", "", "tr_customs", "confirmado", "alta",
      "Gratis y sin CPD. El vehículo sale contigo. Multas 2026 si se pasa: 2.988 TRY hasta 1 mes, 5.976 hasta 2, 8.964 hasta 3 (Vansloth).")
    d("TR", "aduanas", "cpd", "Carnet de Passage en Douane (CPD)", "No necesario", "", "", "ovc_tr", "estimado", "media", "")
    d("TR", "aduanas", "coste", "Coste de importación temporal", 0, "", "EUR", "tr_customs", "confirmado", "alta", "")
    d("TR", "aduanas", "dias_max", "Días máximos del vehículo", 90, "días", "", "ovc_tr", "estimado", "media", "Sin prórroga para turistas.")
    d("TR", "aduanas", "antiguedad_max", "Antigüedad máxima del vehículo", 20, "años", "", "maec_tr", "contradictorio", "baja",
      "El MAEC dice que no entran turismos de más de 20 años, con excepciones; la FAQ de la aduana turca (trade.gov.tr, pregunta 27) dice que no hay límite de edad. Pregunta al consulado antes de ir.")

    # ---------- Seguros ----------
    for c in UE:
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", "race_cv", "confirmado", "alta", "Con matrícula de la UE la propia matrícula prueba el seguro.")
    for c, src, note in [
        ("BA", "ovc_ba", "Con matrícula de la UE la propia matrícula prueba el seguro."),
        ("RS", "vs_rs", "En el sistema de matrícula desde 2012, pero hasta que entre en la UE la policía puede pedir la Carta Verde: llévala con «SRB» sin tachar o compra seguro en frontera."),
        ("ME", "ovc_me", "Lleva la Carta Verde con «MNE» sin tachar."),
        ("MK", "ovc_mk", "Lleva la Carta Verde con «MK» sin tachar."),
        ("AL", "vs_al", "Obligatorio llevar Carta Verde con «AL» sin tachar; si no, seguro en la frontera. Albania no acepta la matrícula como prueba."),
        ("TR", "maec_tr", "En el sistema desde 1964. Si «TR» está tachado, seguro en frontera para toda la estancia. Algunas pólizas solo cubren la parte europea: compruébalo."),
    ]:
        d(c, "seguros", "carta_verde", "¿Vale la Carta Verde?", True, "", "", src, "confirmado", "alta", note)
    # Seguro fronterizo: solo hace falta si el país sale tachado en tu Carta Verde. Valor = turismo 30 días; en la nota, camión y autocaravana.
    for c, v, cur, src, st, rel, note in [
        ("BA", 79, "BAM", "ano_ba", "confirmado", "media", "Tarifa oficial de la FBiH: turismo 58 KM hasta 10 días, 79 hasta 30 y 184 hasta 90; camión 236, 320 y 736 KM. "
         "Decisión de 2020 prorrogada: desde 2023 vale hasta que acabe la tarifa común que fija la ley (31-12-2026 según la reforma de 2023), y los cambios de 2022 y 2023 no tocaron estas primas. "
         "Las de turismo son las mismas que en la tarifa del Buró de Seguros de 1998. A partir de 2027 pueden cambiar. De 10 a 90 días."),
        ("RS", 194.25, "EUR", "rv_rs", "contradictorio", "baja", "Turismo 194,25 € al mes (388,50 € tres meses); camión 435,75 € al mes. Mínimo un mes; se paga en dinares al cambio del Banco Nacional. "
         "Un viajero en moto pagó 100 € por 30 días en 2023 (foro HUBB) y otra lista privada (kalkulatorregistracijevozila.rs) da 155,40 por un mes, justo un 25 % menos: las cifras no cuadran. "
         "No hay tarifa publicada por la Asociación de Aseguradoras de Serbia ni por el Banco Nacional."),
        ("ME", 48, "EUR", "bi_me", "estimado", "baja", "Precio de un intermediario en línea, con su comisión: turismo 37 € 15 días y 48 € un mes; autocaravana 40 € y 50 €. Mínimo 15 días. En la frontera puede variar. "
         "El Buró Nacional de Aseguradoras de Montenegro no publica la tarifa fronteriza (su sistema de tarifas de 2017 la deja fuera)."),
        ("MK", 70, "EUR", "nbo_mk", "confirmado", "media", "Tarifa del Buró Nacional de Seguros (2018), la misma que publica un corredor hoy: turismo 50 € 15 días, 70 € 30 días y 110 € 60 días; "
         "camión de más de 1 t 230 €, 320 € y 520 €. Se paga en euros."),
        ("AL", 65, "EUR", "sigma_al", "estimado", "media", "Tarifa de la aseguradora SIGMA (sin fecha): turismo 49 € 15 días y 65 € 30 días; camión de más de 3,5 t 112 € y 168 €. Se compra en la frontera."),
        ("TR", 3350, "TRY", "hsb_tr", "estimado", "baja", "Estimación de la prensa local (30-10-2026), sin tarifa oficial publicada: turismo 2.800-3.900 TL al mes y 1.800-2.500 TL 15 días; "
         "minibús o autocaravana 4.200-5.800 TL al mes. Se toma el punto medio del turismo. Desde el 01-10-2026 se aplica la tarifa de los pasos fronterizos terrestres, "
         "pero el aviso del Centro de Información de Seguros no publica los importes (Can Sigorta, 25-09-2026)."),
    ]:
        d(c, "seguros", "coste", "Seguro fronterizo si la Carta Verde no cubre el país (turismo, 30 días)", v, "/30 días", cur, src, st, rel, note, on="2026-12-16")
    d("XK", "seguros", "carta_verde", "¿Vale la Carta Verde?", False, "", "", "vs_xk", "confirmado", "alta",
      "Kosovo no está en el sistema Carta Verde: seguro fronterizo obligatorio, sin él no entras. Se aceptan las Cartas Verdes de Macedonia del Norte y Montenegro y las pólizas de Albania y Serbia.")
    d("XK", "seguros", "coste", "Seguro fronterizo (vehículo personal, 1 mes)", 20, "/30 días", "EUR", "vs_xk", "confirmado", "media",
      "Tarifa de la Oficina de Seguros de Kosovo (sep-2026): 15 € 15 días, 20 € 1 mes, 35 € 2 meses, 130 € 6 meses, 205 € 1 año. Vehículos especiales 15 € 15 días; camión hasta 1 t 77 € 15 días. Efectivo en euros en la frontera o en línea.")

    # ---------- Carreteras ----------
    for c, src, txt, note in [
        ("IT", "vs_it", "Autopistas de peaje, ≈ 7-8 céntimos/km; la autocaravana paga clase B", "Más de 3,5 t: 100 km/h en autopista. Zonas ZTL en ~350 ciudades: multa de 83-332 € por cada entrada."),
        ("SI", "vs_si", "Más de 3,5 t: peaje electrónico DarsGo (sin viñeta)", "Hasta 3,5 t: viñeta electrónica 2A (16 €/semana, 32 €/mes)."),
        ("HR", "vs_hr", "Autopistas de peaje por categorías", "Más de 3,5 t: 90 km/h en autopista. Se puede pagar con tarjeta en los peajes."),
        ("BG", "vs_bg", "Viñeta electrónica: 10 €/semana, 19,90 €/mes (desde 01-08-2026)", "Las autocaravanas (M1) pagan viñeta aunque pasen de 3,5 t; el resto de vehículos de más de 3,5 t paga por km."),
        ("GR", "vs_gr", "Peajes por altura: más de 2,20 m y 2-3 ejes = categoría 3 (≈ 2,5 veces el turismo)", "Ej. 2026: barrera de Pelasgia (A1) 10,20 €; puente Río–Antirrío 24,70 € por encima de 2 m."),
        ("RS", "vs_rs", "Peaje con tique; autocaravana de más de 3,5 t = categoría 3", "Categoría 2 (hasta 3,5 t): Belgrado–Preševo ≈ 3.080 RSD. Registro en la policía en 24 h si no duermes en alojamiento que lo haga (MAEC: «beli karton»; multa al salir si no)."),
        ("XK", "vs_xk", "Sin viñeta ni peajes publicados", "Equipo de invierno obligatorio del 15-11 al 15-03."),
        ("AL", "maec_al", "Permiso de conducir internacional obligatorio", "El MAEC dice que el permiso español no vale en Albania. Alcohol 0,0. Paga las multas en el acto o retienen pasaporte y permiso. De 3,5 a 12 t: 70 km/h en carretera y 90 en autopista (Vansloth)."),
        ("TR", "vs_tr", "Peajes con HGS (pegatina prepago) obligatoria", "Se abre en Correos (PTT), también en la aduana. Si pasas una barrera sin saldo tienes 15 días para pagar o no te dejan salir del país. El MAEC desaconseja conducir de noche."),
    ]:
        d(c, "carreteras", "peajes", "Peajes y normas", txt, "", "", src, "estimado", "media", note)

    # ---------- Viñetas (las usa el presupuesto según el vehículo) y zonas de bajas emisiones ----------
    d("SI", "carreteras", "vineta_semana", "Viñeta electrónica 2A (hasta 3,5 t), 7 días", 16, "/semana", "EUR", "adac_si", "confirmado", "media",
      "Precios del portal de ADAC sin su comisión; cómprala en evinjeta.dars.si. Más de 3,5 t: no hay viñeta, se paga por km con DarsGo.", on="2026-12-13")
    d("SI", "carreteras", "vineta_mes", "Viñeta electrónica 2A (hasta 3,5 t), 1 mes", 32, "/mes", "EUR", "adac_si", "confirmado", "media", "", on="2026-12-13")
    d("SI", "carreteras", "vineta_moto_semana", "Viñeta electrónica de moto (categoría 1), 7 días", 8, "/semana", "EUR", "adac_si", "confirmado", "media", "", on="2026-12-13")
    d("SI", "carreteras", "vineta_max_kg", "Peso máximo con viñeta", 3500, "kg", "", "vs_si", "confirmado", "media", "Por encima, peaje electrónico DarsGo por km.", on="2026-12-13")
    d("BG", "carreteras", "vineta_semana", "Viñeta electrónica (turismos, furgonetas y autocaravanas), 7 días", 10, "/semana", "EUR", "vinetki_bg", "confirmado", "media",
      "Fin de semana 6,60 €. Las autocaravanas (M1) pagan viñeta aunque pasen de 3,5 t; los demás vehículos de más de 3,5 t, peaje por km.", on="2026-12-13")
    d("BG", "carreteras", "vineta_mes", "Viñeta electrónica, 1 mes", 19.9, "/mes", "EUR", "vinetki_bg", "confirmado", "media", "", on="2026-12-13")
    d("BG", "carreteras", "vineta_moto_semana", "Viñeta de moto", 0, "/semana", "EUR", "vinetki_bg", "confirmado", "alta", "Las motos no pagan viñeta.", on="2026-12-13")
    d("FR", "carreteras", "zbe", "Zonas de bajas emisiones (ZFE)", "Pegatina Crit'Air obligatoria para entrar en una ZFE (la del Gran París se multa); 3,85 € con envío, solo en certificat-air.gouv.fr",
      "", "", "sp_critair", "confirmado", "alta", "Pídela con semanas de antelación: llega por correo. Las autopistas de paso no son ZFE. Lista de zonas en mieuxrespirerenville.gouv.fr.", on="2026-12-13")
    d("IT", "carreteras", "zbe", "Zonas de tráfico limitado (ZTL)", "ZTL en unas 350 ciudades: cámara y multa de 83-332 € por cada entrada",
      "", "", "vs_it", "estimado", "media", "Aparca fuera del centro histórico; el navegador no siempre las conoce.")

    # ---------- Coste de vida ----------
    for c, pli in PLI_FOOD.items():
        v = round(ES_FOOD_DAY * pli / ES_PLI, 2)
        d(c, "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", v, "/persona/día", "EUR", "ine_epf" if c == "ES" else "pli_2025", "estimado", "media",
          "Gasto medio en comida en casa: 5.626 € por hogar y año, 2,5 personas por hogar (INE 2025)." if c == "ES" else
          f"Gasto medio en comida en casa en España, 6,18 €/persona/día (INE 2025), por el nivel de precios de alimentos de {c} ({pli}) frente a España (95), Eurostat-OCDE 2025.",
          on="2026-12-16" if c in ("ES", "FR", "PT") else "")
    for c, pli in PLI_HOTEL.items():
        d(c, "vida", "hotel_noche", "Hotel, habitación por noche (precio medio de todos los hoteles)", round(ES_HOTEL * pli / ES_PLI_HOT), "/noche", "EUR",
          "ine_cth" if c == "ES" else "pli_2025_hot", "estimado", "media", hotel_note(c, pli), on="2026-12-18")
    d("AD", "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * 1.21, 2), "/persona/día", "EUR", "pm_ad", "estimado", "baja",
      "Andorra no está en la comparación de Eurostat. Gasto de España (6,18 €, INE 2025) más un 21 %: PreciosMundi da el supermercado un 21 % más caro que en España (sin fecha de los precios).", on="2026-12-16")
    d("XK", "vida", "comida_pp_dia", "Comida por persona y día (comprando en tiendas)", round(ES_FOOD_DAY * 83.7 / 99.0, 2), "/persona/día", "EUR", "es_pli_xk", "estimado", "media",
      "Gasto medio en comida en casa en España, 6,18 €/persona/día (INE 2025), por el nivel de precios de alimentos de Kosovo (83,7) frente a España (99,0), Eurostat 2022, "
      "el último año con dato de Kosovo: con la subida de precios desde entonces puede ser algo más. Una comida en restaurante barato ronda los 5 € (Vansloth, sep-2026).", on="2026-12-16")
    acsi = "Media ACSI de temporada alta 2026 para 2 adultos + 2 niños con luz: para 2 adultos y fuera de temporada será menos."
    for c, v, cur, src, note, rel in [
        ("ES", 48.81, "EUR", "vs_es", acsi, "baja"),
        ("FR", 42.33, "EUR", "vs_fr", acsi, "baja"),
        ("PT", 32.02, "EUR", "vs_pt", acsi, "baja"),
        ("AD", 27, "EUR", "cc_ad", "Camping Casal (Canillo), todo el año: 2 personas y autocaravana; la luz se paga aparte. Viajeros en 2026: 25-30 €.", "media"),
        ("IT", 58.86, "EUR", "vs_it", acsi, "baja"),
        ("SI", 60.14, "EUR", "vs_si", acsi, "baja"),
        ("HR", 78.28, "EUR", "vs_hr", acsi, "baja"),
        ("GR", 36.20, "EUR", "vs_gr", acsi, "baja"),
        ("BG", 34.23, "EUR", "vs_bg", "Media nacional Camping.BG 2026: 2 personas, caravana o autocaravana y luz.", "media"),
        ("BA", 60, "BAM", "vs_ba", "Trebević Auto Camp (Sarajevo) 2026, plaza de autocaravana.", "media"),
        ("ME", 30, "EUR", "vs_me", "Mlinski Potok 2026: autocaravana, 2 adultos y luz.", "media"),
        ("AL", 25, "EUR", "vs_al", "Kamping Pa Emër 2026: plaza, vehículo, 2 personas y luz.", "media"),
        ("MK", 18.53, "EUR", "vs_mk", "Media nacional de Camping.info (sep-2026).", "media"),
        ("RS", 3260, "RSD", "vs_rs", "Camp Dunav 2026: autocaravana, 2 adultos, luz y tasa turística.", "media"),
        ("XK", 20, "EUR", "vs_xk", "Adventure Camping Kosovo: plaza y 2 personas, sin luz.", "media"),
        ("TR", 1750, "TRY", "vs_tr", "Mandi Camping sep-oct 2026: caravana hasta 4 personas.", "media"),
    ]:
        d(c, "vida", "camping_noche", "Camping por noche", v, "/noche", cur, src, "estimado", rel, note, on="2026-12-16" if src in SRC_16 else "")

    # ---------- Lugares ----------
    g["places"] += [{"id": p[0], "name": p[1], "country": p[2], "lat": p[3], "lon": p[4], "type": p[5], "region": ""} for p in [
        ("ANC", "Ancona", "IT", 43.62, 13.51, "puerto"), ("BRI", "Bari", "IT", 41.14, 16.86, "puerto"), ("BDS", "Brindisi", "IT", 40.64, 17.95, "puerto"),
        ("VCE", "Venecia (Fusina)", "IT", 45.42, 12.26, "puerto"), ("ROM", "Roma", "IT", 41.90, 12.50, "ciudad"), ("TRS", "Trieste", "IT", 45.65, 13.78, "ciudad"),
        ("LJU", "Liubliana", "SI", 46.05, 14.51, "ciudad"),
        ("MAD", "Madrid", "ES", 40.42, -3.70, "ciudad"), ("ZAZ", "Zaragoza", "ES", 41.65, -0.88, "ciudad"), ("ILD", "Lleida", "ES", 41.62, 0.62, "ciudad"),
        ("PNE", "Área de servicio de Pina de Ebro (AP-2)", "ES", 41.5242, -0.3953, "ciudad"),
        ("SEU", "La Seu d'Urgell", "ES", 42.36, 1.46, "ciudad"),
        ("ELT", "El Tarter", "AD", 42.58, 1.65, "ciudad"),
        ("ZAG", "Zagreb", "HR", 45.81, 15.98, "ciudad"), ("SPU", "Split", "HR", 43.50, 16.44, "puerto"), ("DBV", "Dubrovnik", "HR", 42.65, 18.09, "ciudad"),
        ("SJJ", "Sarajevo", "BA", 43.86, 18.41, "ciudad"), ("MOS", "Mostar", "BA", 43.34, 17.81, "ciudad"),
        ("KOT", "Kotor", "ME", 42.42, 18.77, "ciudad"), ("BAR", "Bar", "ME", 42.09, 19.09, "puerto"), ("TGD", "Podgorica", "ME", 42.44, 19.26, "ciudad"),
        ("TIA", "Tirana", "AL", 41.33, 19.82, "ciudad"), ("DUR", "Durrës", "AL", 41.31, 19.45, "puerto"), ("SAR", "Sarandë", "AL", 39.88, 20.01, "ciudad"),
        ("GJI", "Gjirokastër", "AL", 40.08, 20.14, "ciudad"),
        ("BER", "Berat", "AL", 40.71, 19.95, "ciudad"), ("PRM", "Përmet", "AL", 40.24, 20.35, "ciudad"), ("KRC", "Korçë", "AL", 40.62, 20.78, "ciudad"),
        ("POG", "Pogradec", "AL", 40.90, 20.65, "ciudad"), ("SHK", "Shkodër", "AL", 42.07, 19.51, "ciudad"), ("VLO", "Vlorë", "AL", 40.47, 19.49, "ciudad"),
        ("HIM", "Himarë", "AL", 40.10, 19.75, "ciudad"),
        ("ULC", "Ulcinj", "ME", 41.93, 19.22, "ciudad"), ("BUD", "Budva", "ME", 42.29, 18.84, "ciudad"), ("CET", "Cetinje", "ME", 42.39, 18.92, "ciudad"),
        ("VIR", "Virpazar (lago Skadar)", "ME", 42.25, 19.09, "ciudad"), ("HNO", "Herceg Novi", "ME", 42.45, 18.53, "ciudad"),
        ("STO", "Ston", "HR", 42.84, 17.70, "ciudad"), ("MAK", "Makarska", "HR", 43.30, 17.02, "ciudad"), ("TRO", "Trogir", "HR", 43.52, 16.25, "ciudad"),
        ("SIB", "Šibenik", "HR", 43.73, 15.89, "ciudad"),
        ("SKP", "Skopie", "MK", 42.00, 21.43, "ciudad"), ("OHD", "Ohrid", "MK", 41.12, 20.80, "ciudad"),
        ("PRN", "Pristina", "XK", 42.66, 21.17, "ciudad"), ("PRZ", "Prizren", "XK", 42.21, 20.74, "ciudad"),
        ("BEG", "Belgrado", "RS", 44.82, 20.46, "ciudad"), ("INI", "Niš", "RS", 43.32, 21.90, "ciudad"),
        ("SOF", "Sofía", "BG", 42.70, 23.32, "ciudad"), ("PDV", "Plovdiv", "BG", 42.14, 24.75, "ciudad"),
        ("IGO", "Igoumenitsa", "GR", 39.50, 20.26, "puerto"), ("GPA", "Patras", "GR", 38.25, 21.73, "puerto"), ("ATH", "Atenas", "GR", 37.98, 23.73, "ciudad"),
        ("SKG", "Tesalónica", "GR", 40.64, 22.94, "ciudad"), ("MET", "Meteora (Kalambaka)", "GR", 39.71, 21.63, "ciudad"),
        ("EDR", "Edirne", "TR", 41.68, 26.56, "ciudad"), ("IST", "Estambul", "TR", 41.01, 28.98, "ciudad"), ("ANK", "Ankara", "TR", 39.93, 32.86, "ciudad"),
        ("CAP", "Göreme (Capadocia)", "TR", 38.64, 34.83, "ciudad"), ("ANT", "Antalya", "TR", 36.90, 30.70, "ciudad"), ("IZM", "Esmirna (İzmir)", "TR", 38.42, 27.14, "ciudad"),
    ]]

    # ---------- Fronteras ----------
    sch = "Frontera interior Schengen: sin controles fijos."
    g["borders"] += [
        b("IT", "SI", "Trieste – Fernetti/Sežana", "abierta", "schengen", sch),
        b("SI", "HR", "Obrežje – Bregana", "abierta", "gov_si_ctrl", sch + " Croacia está en Schengen desde 2023. Eslovenia quitó sus controles temporales el 11-06-2026.", rel="alta"),
        b("GR", "BG", "Promachonas – Kulata", "abierta", "schengen", sch + " Bulgaria está en Schengen desde 2025."),
        b("BG", "TR", "Kapitan Andreevo – Kapıkule", "abierta", "vs_tr", "Paso principal hacia Estambul; mucho tráfico de camiones. Abre la HGS aquí (PTT)."),
        b("GR", "TR", "Kipoi – İpsala", "abierta", "vs_tr", "Alternativa a Kapıkule."),
        b("HR", "BA", "Bijača / Gradiška y otros", "abierta", "vs_ba", "Salida del espacio Schengen: control de pasaportes."),
        b("HR", "ME", "Karasovići – Debeli Brijeg", "abierta", "vs_me", "Dubrovnik–Kotor."),
        b("HR", "RS", "Bajakovo – Batrovci", "abierta", "vs_rs", "Autopista Zagreb–Belgrado."),
        b("BA", "ME", "Klobuk / Šćepan Polje", "abierta", "vs_me", "Pasos de montaña; Šćepan Polje es estrecho para un camión."),
        b("BA", "RS", "Rača / Zvornik y otros", "abierta", "vs_rs", ""),
        b("ME", "AL", "Božaj – Hani i Hotit", "abierta", "vs_al", "Podgorica–Shkodër."),
        b("ME", "RS", "Dobrakovo y otros", "abierta", "vs_rs", ""),
        b("ME", "XK", "Kulla", "abierta", "vs_xk", "Oficina de seguros de Kosovo abierta 24 h."),
        b("AL", "XK", "Morinë – Vërmicë", "abierta", "vs_xk", "Autopista Tirana–Prizren–Pristina. Seguro de Kosovo 24 h."),
        b("AL", "MK", "Qafë Thanë – Kafasan / Tushemisht – Sveti Naum", "abierta", "vs_mk", "Lago de Ohrid."),
        b("AL", "GR", "Kakavia", "abierta", "vs_al", "Gjirokastër–Ioánina; salida a Igoumenitsa."),
        b("MK", "GR", "Bogorodica – Evzonoi", "abierta", "vs_mk", "Autopista Skopie–Tesalónica."),
        b("MK", "BG", "Deve Bair – Gyueshevo y otros", "abierta", "vs_bg", ""),
        b("MK", "RS", "Tabanovce – Preševo", "abierta", "vs_rs", ""),
        b("MK", "XK", "Blace – Hani i Elezit", "abierta", "vs_xk", "Seguro de Kosovo 24 h."),
        b("RS", "BG", "Gradina – Kalotina", "abierta", "vs_bg", "Niš–Sofía."),
        b("RS", "XK", "Merdare / Jarinje y otros", "abierta", "gov_xk",
          "Solo puedes salir de Kosovo a Serbia si entraste en Kosovo desde Serbia: Serbia no reconoce los pasos con Kosovo como frontera y te puede negar la entrada sin sello serbio previo. Si entraste por Albania, Macedonia o Montenegro, sal por un tercer país.", rel="alta"),
    ]

    # ---------- Ferris ----------
    gr_note = XEITO_NOTE + "Precio orientativo para «camper + 2 adultos», un sentido, fuera de temporada (temporada alta +30-80 %). A partir de 7-8 m las navieras suben un 100-170 % sobre el turismo y algunas cobran suplemento por altura."
    g["ferries"] += [
        f("F_BRI_IGO", "BRI", "IGO", "Superfast, Grimaldi y otras", 9.5, "diario", 150, "igf", gr_note, basis="camper + 2 adultos, un sentido, temporada baja", rel="baja"),
        f("F_BDS_IGO", "BDS", "IGO", "Grimaldi y otras", 8, "diario", 140, "igf", gr_note, basis="camper + 2 adultos, un sentido, temporada baja", rel="baja"),
        f("F_ANC_GPA", "ANC", "GPA", "Minoan, Superfast, Anek", 21, "diario", 180, "igf", gr_note + " Minoan ofrece «camping a bordo» (dormir en tu vehículo) en las rutas de Ancona.", basis="camper + 2 adultos, un sentido, temporada baja", rel="baja"),
        f("F_VCE_GPA", "VCE", "GPA", "Minoan, Anek", 27, "varias semanales", 200, "igf", gr_note, basis="camper + 2 adultos, un sentido, temporada baja", rel="baja"),
        f("F_BRI_DUR", "BRI", "DUR", "Adria Ferries, GNV, Ventouris", 8.5, "1-2 diarios (3-6 en verano)", 156, "fh_bari_dur",
          XEITO_NOTE + "Desde 80 € la autocaravana + 2 × 38 € por persona (Ferryhopper).", basis="autocaravana «desde» + 2 adultos, un sentido"),
        f("F_BRI_BAR", "BRI", "BAR", "Jadrolinija", 8, "semanal, solo en agosto", 308, "fh_bari_bar",
          XEITO_NOTE + "Desde 152 € la autocaravana + 2 × 78 € por persona (Ferryhopper).", season="agosto", basis="autocaravana «desde» + 2 adultos, un sentido"),
        f("F_ANC_SPU", "ANC", "SPU", "SNAV, Jadrolinija", 10, "2-5 semanales (hasta 8 en verano)", 142, "fh_anc_spu",
          XEITO_NOTE + "Desde 80 € la autocaravana + 2 × 31 € por persona (Ferryhopper).", basis="autocaravana «desde» + 2 adultos, un sentido"),
    ]

    # ---------- Clima ----------
    W = "https://en.wikipedia.org/wiki/"
    g["climate"] += [
        cl("C_ROM", "Rome Ciampino", "IT", 41.80, 12.59, [12.0,13.0,15.8,18.8,22.3,28.1,31.0,31.6,26.7,22.2,16.9,12.7], [3.4,3.4,5.9,8.6,12.6,16.7,19.3,19.8,16.0,12.4,8.5,4.7], "1991-2020 NOAA", W + "Rome"),
        cl("C_LJU", "Ljubljana", "SI", 46.07, 14.51, [4.1,7.0,12.3,17.2,21.8,25.8,27.9,27.6,21.8,16.1,9.6,4.2], [-1.7,-1.2,2.4,6.3,10.6,14.4,16.0,15.9,11.7,7.9,3.9,-0.9], "1991-2020 ARSO", W + "Ljubljana"),
        cl("C_SPU", "Split", "HR", 43.51, 16.43, [10.7,11.5,14.5,18.4,23.4,28.1,31.0,30.9,25.4,20.5,15.6,11.8], [5.9,6.0,8.5,11.8,16.1,20.2,22.8,22.9,18.4,14.7,10.8,7.2], "1991-2020 NOAA", W + "Split,_Croatia"),
        cl("C_SJJ", "Sarajevo", "BA", 43.87, 18.42, [4.1,6.6,11.5,16.5,21.4,25.4,27.8,28.3,22.5,17.3,10.6,4.3], [-2.9,-1.9,1.4,5.1,9.0,12.6,14.2,14.3,10.4,6.5,2.8,-1.7], "1991-2020 OMM/FHMZ", W + "Sarajevo"),
        cl("C_BEG", "Belgrade", "RS", 44.80, 20.47, [5.2,7.8,13.1,18.9,23.6,27.1,29.3,29.7,24.3,18.7,12.2,6.1], [-0.7,0.6,4.2,8.8,13.2,16.7,18.4,18.5,14.1,9.4,5.1,0.5], "1991-2020 RHMZ", W + "Belgrade"),
        cl("C_TGD", "Podgorica", "ME", 42.44, 19.26, [11.0,12.6,16.3,20.7,25.8,30.7,33.9,34.5,28.4,22.8,16.5,11.8], [2.2,3.4,6.4,9.9,14.5,18.9,21.6,21.8,17.0,12.3,7.4,3.5], "1991-2020 NOAA", W + "Podgorica"),
        cl("C_TIA", "Tirana", "AL", 41.41, 19.72, [12.8,13.9,17.2,20.6,25.0,29.4,32.2,32.8,28.3,23.3,18.3,13.0], [2.2,3.2,5.6,8.9,12.8,16.7,18.3,18.3,15.0,11.1,7.2,3.9], "1991-2020 OMM", W + "Tirana"),
        cl("C_SKP", "Skopje", "MK", 41.96, 21.62, [4.8,9.0,14.5,19.4,24.4,29.2,32.0,32.3,26.7,20.1,12.5,5.9], [-3.3,-1.6,1.9,5.7,10.3,14.3,16.3,16.2,12.2,7.6,2.8,-1.4], "1991-2020", W + "Skopje"),
        cl("C_SOF", "Sofia", "BG", 42.69, 23.41, [3.5,6.5,11.4,16.7,21.4,25.2,27.8,28.3,23.3,17.6,10.7,4.6], [-3.9,-2.4,1.1,5.3,9.8,13.4,15.3,15.0,10.9,6.3,1.9,-2.4], "1991-2020 NOAA/OMM", W + "Sofia"),
        cl("C_ATH", "Athens", "GR", 37.98, 23.73, [13.3,14.2,17.0,21.1,26.5,31.6,34.3,34.3,29.6,24.4,18.9,14.4], [7.1,7.3,9.2,12.3,17.0,21.6,24.2,24.4,20.4,16.2,12.2,8.7], "1991-2020 Observatorio Nacional", W + "Athens"),
        cl("C_IST", "Istanbul", "TR", 41.17, 29.05, [8.8,9.4,12.0,16.1,21.0,25.7,28.0,28.2,24.6,19.9,15.0,10.7], [3.6,3.5,4.9,8.1,12.8,17.4,20.3,21.2,17.4,13.6,9.2,5.5], "1991-2020 Kireçburnu", W + "Istanbul", "media", "sin fuente citada"),
        cl("C_KAY", "Kayseri", "TR", 38.73, 35.48, [4.6,6.6,12.2,17.9,22.7,27.4,31.3,31.4,27.1,20.8,12.9,6.5], [-5.4,-4.5,-0.1,3.9,7.6,11.0,13.5,13.3,9.0,4.9,-0.5,-3.6], "1991-2020 MGM", W + "Kayseri"),
    ]

    # ---------- Temporadas ----------
    g["seasons"].append({"id": "S_BALC_INV", "name": "Invierno en Balcanes y Anatolia", "months": [11, 12, 1, 2, 3],
        "countries": ["SI", "HR", "BA", "RS", "ME", "XK", "AL", "MK", "BG", "TR"], "max_lat": None, "region": "", "level": "warn",
        "text": "Invierno: nieve y heladas en el interior (Sarajevo, Sofía, Skopie, Capadocia bajan de 0 °C de noche). En Kosovo el equipo de invierno es obligatorio del 15-11 al 15-03 y sin él no puedes circular; otros países de la zona tienen normas parecidas: lleva neumáticos de invierno y cadenas.",
        "source": "vs_xk", "source_name": g["sources"]["vs_xk"]["name"], "url": "https://www.vansloth.com/country-guides/kosovo/driving/", "consulted": HOY, "source_type": "E", "status": "estimado"})

    g["seasons"] += [
        {"id": "S_AL_INV", "name": "Invierno en las montañas de Albania", "months": [11, 12, 1, 2, 3], "countries": ["AL"], "max_lat": None, "region": "", "level": "warn",
         "text": "Albania en invierno: la carretera de Theth suele estar cortada a vehículos normales de mediados de noviembre a finales de marzo, la de Valbona pide 4×4 "
                 "y el ferri del lago Koman baja a 3-4 días por semana. El puerto de Llogara cierra de 1 a 7 días con nieve entre diciembre y febrero: "
                 "el túnel de Llogara (de peaje) lo evita. La subida a Dardha y la carretera de Korçë a Përmet por Ersekë (a unos 1.000 m) pueden pedir cadenas: "
                 "con nieve, ve por Pogradec, Elbasan y Berat. Deja uno o dos días de margen y pregunta en el alojamiento si abre.",
         "source": "as_al_inv", "source_name": SRC["as_al_inv"][0], "url": SRC["as_al_inv"][1], "consulted": "2026-12-18", "source_type": "E", "status": "estimado"},
        {"id": "S_HR_BURA", "name": "Bura en la costa de Croacia", "months": [11, 12, 1, 2, 3], "countries": ["HR"], "max_lat": None, "region": "", "level": "warn",
         "text": "Bura (viento fuerte del nordeste, sobre todo en invierno): HAK cierra tramos de la autopista A1 (Sveti Rok–Posedarje), de la Jadranska magistrala (D8) "
                 "y puentes como el de Krk, a veces a todo el tráfico y a menudo al grupo I (motos, caravanas, remolques y furgonetas de más de 1,9 m de alto). "
                 "Mira hak.hr antes de cada etapa por la costa.",
         "source": "tp_bura", "source_name": SRC["tp_bura"][0], "url": SRC["tp_bura"][1], "consulted": "2026-12-18", "source_type": "C", "status": "confirmado"},
    ]

    # ---------- Ruta predefinida ----------
    g["routes"].append({"id": "R_BALC_TR", "name": "Balcanes y Turquía (Barcelona–Ancona–Split … Estambul … Bari)", "legs": [
        ["BCN", "MRS", "autopista"], ["MRS", "GOA", "autopista"], ["GOA", "ANC", "autopista"], ["ANC", "SPU", "ferry"], ["SPU", "DBV", "convencional"],
        ["DBV", "KOT", "convencional"], ["KOT", "TGD", "convencional"], ["TGD", "TIA", "convencional"], ["TIA", "OHD", "montana"], ["OHD", "SKP", "convencional"],
        ["SKP", "SOF", "convencional"], ["SOF", "PDV", "autopista"], ["PDV", "EDR", "autopista"], ["EDR", "IST", "autopista"], ["IST", "CAP", "autopista"],
        ["CAP", "ANT", "montana"], ["ANT", "IZM", "convencional"], ["IZM", "EDR", "autopista"], ["EDR", "SKG", "autopista"], ["SKG", "MET", "convencional"],
        ["MET", "IGO", "montana"], ["IGO", "BRI", "ferry"], ["BRI", "ROM", "autopista"], ["ROM", "GOA", "autopista"], ["GOA", "MRS", "autopista"], ["MRS", "BCN", "autopista"]],
        "days": {"HR": 5, "ME": 4, "AL": 6, "MK": 3, "BG": 3, "TR": 30, "GR": 8, "IT": 4}})

    # Rutas de invierno por Albania, Montenegro y Croacia (Navidad 2026): costa y valles; sin Theth, Valbona ni Durmitor,
    # que en invierno se cortan. La de 3 semanas enlaza las otras con los mismos tramos.
    c, m = "convencional", "montana"
    al_sur = [["DUR", "BER", c], ["BER", "PRM", m], ["PRM", "GJI", c], ["GJI", "SAR", c], ["SAR", "HIM", c], ["HIM", "VLO", c]]
    me_costa = [["SHK", "ULC", c], ["ULC", "BUD", c], ["BUD", "KOT", c]]
    hr_sur = [["KOT", "DBV", c], ["DBV", "STO", c], ["STO", "MAK", c], ["MAK", "SPU", c], ["SPU", "TRO", c], ["TRO", "SIB", c], ["SIB", "DBV", "autopista"]]
    me_vuelta = [["HNO", "CET", c], ["CET", "VIR", m], ["VIR", "SHK", c], ["SHK", "DUR", c]]
    g["routes"] += [
        {"id": "R_AL_SUR", "name": "Albania del sur en invierno (Durrës … Berat … Gjirokastër … Sarandë … Vlorë … Durrës)",
         "legs": al_sur + [["VLO", "DUR", c]], "days": {"AL": 7}},
        {"id": "R_AL_KOR", "name": "Albania interior en Navidad (Durrës … Tirana … Pogradec … Korçë … Përmet … Berat … Durrës)", "legs": [
            ["DUR", "TIA", "autopista"], ["TIA", "POG", c], ["POG", "KRC", c], ["KRC", "PRM", m], ["PRM", "BER", m], ["BER", "DUR", c]], "days": {"AL": 7}},
        {"id": "R_ME_INV", "name": "Montenegro en invierno (Durrës … Ulcinj … Kotor … Herceg Novi … Cetinje … lago Skadar … Durrës)",
         "legs": [["DUR", "SHK", c]] + me_costa + [["KOT", "HNO", c]] + me_vuelta, "days": {"AL": 2, "ME": 6}},
        {"id": "R_HR_SUR", "name": "Croacia del sur en invierno (Kotor … Dubrovnik … Split … Šibenik … Dubrovnik … Kotor)",
         "legs": hr_sur + [["DBV", "KOT", c]], "days": {"HR": 7, "ME": 1}},
        {"id": "R_ADR_NAV", "name": "Navidad en Albania, Montenegro y Croacia, 3 semanas (Durrës … Sarandë … Kotor … Split … Cetinje … Durrës)",
         "legs": al_sur + [["VLO", "SHK", c]] + me_costa + hr_sur + [["DBV", "HNO", c]] + me_vuelta, "days": {"AL": 10, "ME": 4, "HR": 7}},
    ]

    # Esquí en Andorra (pedida por Manu, 2027-01-01), en coche normal: 5 días, ida en un día y vuelta en otro (kmDay) y 4 noches de hotel: por la A-2, la AP-2 (sin peaje en este tramo)
    # y la C-14, entrando por España para evitar el puerto de Envalira. Parada en el área de servicio de Pina (AP-2, km 47,7;
    # el punto, en el lado hacia Lleida: la vuelta reutiliza los km de la ida). Solo una parada en Andorra, para que las noches caigan en El Tarter.
    ski = [["MAD", "ZAZ", "autopista"], ["ZAZ", "PNE", "autopista"], ["PNE", "ILD", "autopista"], ["ILD", "SEU", c], ["SEU", "ELT", m]]
    g["routes"].append({"id": "R_AD_SKI", "name": "Esquí en Andorra (Madrid … Zaragoza … Lleida … El Tarter, ida y vuelta)",
                        "legs": ski + [[b, a, t] for a, b, t in reversed(ski)], "kmDay": 800, "days": {"ES": 1, "AD": 4}})

    # ---------- Seguridad (MAEC) ----------
    g["safety"].update({
        "TR": {"source_name": "MAEC – Recomendaciones de viaje", "url": g["sources"]["maec_tr"]["url"], "source_type": "A", "updated": "2026-04-17", "consulted": HOY, "worst": "alto",
               "summary": "Desaconseja absolutamente acercarse a las fronteras terrestres, sobre todo con Siria, Irak e Irán. Riesgo medio en grandes ciudades (Estambul, Ankara) y zonas turísticas. Desaconseja conducir de noche. El monte Ararat requiere autorización y guía.", "status": "confirmado"},
        "RS": {"source_name": "MAEC – Recomendaciones de viaje", "url": g["sources"]["maec_rs"]["url"], "source_type": "A", "updated": "2024-05-10", "consulted": HOY, "worst": "bajo",
               "summary": "País seguro y de baja criminalidad; hurtos en Belgrado. Registro en la policía en 24 h («beli karton»). Riesgo elevado en Kosovo (ver Kosovo).", "status": "confirmado"},
        "XK": {"source_name": "MAEC – Recomendaciones de viaje (ficha de Serbia)", "url": g["sources"]["maec_rs"]["url"], "source_type": "A", "updated": "2024-05-10", "consulted": HOY, "worst": "alto",
               "summary": "España no reconoce Kosovo y la embajada en Belgrado no puede ayudarte allí. Bloqueos de carreteras y manifestaciones frecuentes, a veces violentas, sobre todo en el norte. Serbia puede negar la entrada con sellos de Kosovo.", "status": "confirmado"},
        "AL": {"source_name": "MAEC – Recomendaciones de viaje", "url": g["sources"]["maec_al"]["url"], "source_type": "A", "updated": "2026-12-01", "consulted": "2026-12-20", "worst": "alto",
               "summary": "«Viajar con precaución». Tirana: desde el 13-10-2026 hay manifestaciones con actos vandálicos que cortan varias avenidas principales; evita las concentraciones de gente (el resto de la ciudad, normal). El riesgo alto que marca es por actividad sísmica en todo el país. Conducción agresiva y carreteras secundarias sin arcén; permiso internacional obligatorio.", "status": "confirmado"},
    })

    # ---------- Portugal y Andorra (consultado el 13-12-2026; su gasóleo y la gasolina de Portugal van arriba) ----------
    on = "2026-12-13"
    d("PT", "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "eu_euro", "confirmado", "alta", "Euro.", on=on)
    d("AD", "economia", "fx_eur", "Moneda", 1, "EUR/EUR", "EUR", "eu_ad_eur", "confirmado", "alta", "Euro, por acuerdo monetario con la UE (Andorra no es de la UE).", on=on)
    d("AD", "combustible", "gasoleo", "Gasóleo (precio medio por litro)", 1.58, "/l", "EUR", "tolls_fuel", "estimado", "baja",
      "Tolls.eu no dice de dónde saca el precio de Andorra. El último dato oficial encontrado (Departamento de Estadística de Andorra, julio de 2026, vía alto.ad) "
      "era 1,469 €/l, unos 6 céntimos menos que en La Seu d'Urgell.", on=on)
    d("AD", "combustible", "gasolina", "Gasolina 95 (precio por litro)", 1.32, "/l", "EUR", "tolls_fuel", "estimado", "baja",
      "Media a 07-12-2026. Tolls.eu no dice de dónde saca el precio de Andorra.", on=on)
    d("AD", "aduanas", "franquicia", "Compras al volver a España o Francia",
      "Andorra no es de la UE: hay aduana al salir. Libre: el depósito normal del vehículo más un bidón de 10 l, y 900 € en otras compras por persona", "", "", "aeat_ad", "confirmado", "alta",
      "Tabaco: 300 cigarrillos o 400 g de picadura. Alcohol: 1,5 l de más de 22°, 3 l de menos de 22°, 5 l de vino y 16 l de cerveza (menores de 15 años: 450 €, sin tabaco ni alcohol).", on=on)
