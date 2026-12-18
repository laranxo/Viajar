# Concesionarios y talleres oficiales de otras marcas (Mercedes-Benz, MAN, Renault, Ford, Toyota y Land Rover) donde la
# red escasea (Norte de África, Balcanes) o la cobertura móvil es mala, para tenerlos sin conexión (decidido por Manu el
# 18-12-2026). Mismo formato que tools/talleres.py; brand = id de la marca en js/brands.js («land_rover», «renault_trucks»…):
# la app solo enseña las fichas de la marca del vehículo activo. Lo importa build_db.py.

SRC = {
 "atn": ("automobile.tn – Concessionnaires automobiles en Tunisie", "https://www.automobile.tn/fr/neuf/concessionnaires", "D"),
 "mo_ford": ("Moteur.ma – Ford Maroc signe son retour en force avec l’hybride (27-02-2026)", "https://www.moteur.ma/fr/autonews/actualites-maroc/ford-maroc-signe-en-retour-en-force-sur-le-marche-avec-lhybride-1566.html", "C"),
 "lm_smeia": ("Le Matin – SMEIA confirme la dynamique de Jaguar Land Rover (10-02-2026)", "https://lematin.ma/automobile/smeia-confirme-la-dynamique-de-jaguar-land-rover-sur-le-marche-du-luxe/329175/amp", "C"),
 "aj_nejma": ("Aujourd’hui le Maroc – Auto Nejma renforce sa présence (24-07-2019)", "https://aujourdhui.ma/automobile/auto-nejma-renforce-sa-presence-et-devoile-la-5eme-generation-de-lactros", "C"),
 "lm_man": ("Le Matin – Trois nouveaux points de vente MAN au Maroc (27-11-2016)", "https://lematin.ma/journal/2016/trois-nouveaux-points--de-vente-man-au-maroc/258811/amp", "C"),
 "rt_ma": ("Renault Trucks Maroc – web oficial", "https://www.renault-trucks.co.ma/dealer-locator", "A"),
 "af_toy_eg": ("Al-Futtaim – Toyota en Egipto desde 1979", "https://alfuttaim.com/?p=12521", "A"),
 "pe_man_eg": ("PlantAndEquipment.com – MAN nombra a Global Auto Group distribuidor en Egipto (11-12-2025)", "https://www.plantandequipment.com/news/trucks/man-appoints-global-auto-group-as-distributor-in-egypt", "C"),
 "ent_ford_eg": ("Enterprise – Ford deja de vender coches nuevos en Egipto (27-02-2025)", "https://enterpriseam.com/egypt/2025/02/27/ford-discontinues-new-vehicle-sales-in-the-local-market/", "C"),
 "jm_eg": ("Jameel Motors – 20 años en Egipto (24-07-2026)", "https://jameelmotors.com/en/quick-reads/jameel-motors-marks-20-years-in-egypt/", "A"),
 "dne_mti": ("Daily News Egypt – MTI lanza el Range Rover Velar (04-12-2017)", "https://www.dailynewsegypt.com/?p=642857", "C"),
 "agm_eg": ("Abou Ghaly Motors – Mercedes-Benz (quiénes somos)", "https://www.agm.mercedes-benz.com.eg/passengercars/about-us.html", "A"),
 "aw_man_me": ("Automotive World – Nuevo centro MAN Truck & Bus en Montenegro (04-07-2019)", "https://www.automotiveworld.com/news/new-man-truck-bus-centre-in-montenegro/", "C"),
 "ga_mr": ("GoAfrica – Concesionarios de automóviles en Mauritania", "https://www.goafricaonline.com/mr/annuaire/concessionnaires-automobiles-moto", "D"),
 "ae_toy_dz": ("Algérie Eco – Toyota prepara su red de distribución en Argelia (18-04-2024)", "https://www.algerie-eco.com/2024/04/18/automobile-toyota-se-prepare-a-lancer-son-reseau-de-distribution-en-algerie/", "C"),
 "ah_whm": ("AutoHebdo – Whitehorse Motors (Ford)", "https://www.autohebdo.net/concessionnaires/47943295", "D"),
}
CONSULTADO = "2026-12-18"

# id, país, marca, ciudad, nombre, fuente, notas, dirección, teléfono, lat, lon, fiabilidad, estado
W = [
 # ---------- Marruecos ----------
 ("C_MA_NEJMA","MA","mercedes","Casablanca (sede)","Auto Nejma – Mercedes-Benz","aj_nejma",
  "Distribuidor de Mercedes-Benz en Marruecos para todo tipo de vehículos: turismos, furgonetas (Vito, Sprinter), camiones (Actros) y autobuses.",
  "","",33.59,-7.60,"media","estimado"),
 ("C_MA_SCAMA","MA","ford","Casablanca (sede)","SCAMA (grupo Auto Hall) – Ford","mo_ford",
  "Distribuidor nacional de Ford; la red de Auto Hall tiene más de 50 sitios en todo el país.",
  "","",33.59,-7.60,"alta","confirmado"),
 ("C_MA_SMEIA","MA","land_rover","Casablanca (sede)","SMEIA – Land Rover","lm_smeia",
  "Importador exclusivo de Jaguar y Land Rover en Marruecos.",
  "","",33.59,-7.60,"alta","confirmado"),
 ("C_MA_SEFAMAR","MA","man","Agadir, Nador y Tánger","Sefamar – MAN","lm_man",
  "Concesionario exclusivo de MAN en Marruecos; en 2016 abrió puntos de venta en Agadir, Nador y Tánger.",
  "","",None,None,"media","estimado"),
 ("C_MA_RT","MA","renault_trucks","Todo el país","Renault Trucks Maroc","rt_ma",
  "Cinco puntos de servicio y un taller móvil; el buscador de su web da la dirección de cada uno.",
  "","",None,None,"alta","confirmado"),
 # ---------- Mauritania ----------
 ("C_MR_CMDA","MR","toyota","Nuakchot (Ksar)","Toyota CMDA","ga_mr",
  "Lleva Toyota en el nombre; el directorio no dice qué marcas atiende.",
  "Zona industrial 25-010, Ksar, BP 1517, Nuakchot","+222 45 25 47 30",18.09,-15.97,"baja","estimado"),
 # ---------- Argelia ----------
 ("C_DZ_TOYOTA","DZ","toyota","Todo el país","Toyota Algérie – red de agentes","ae_toy_dz",
  "Toyota volvió a Argelia con red propia de agentes autorizados en todo el país (convocatoria de abril de 2024).",
  "","",None,None,"baja","estimado"),
 # ---------- Túnez ----------
 ("C_TN_BSB","TN","toyota","Túnez (Sidi Daoud)","BSB Toyota","atn",
  "Concesionario Toyota en Túnez.",
  "Zona industrial Sidi Daoud, Route de la Marsa, Túnez","+216 36 404 600",36.86,10.25,"media","estimado"),
 ("C_TN_ALPHAFORD","TN","ford","Túnez (Les Berges du Lac)","Alpha Ford","atn",
  "Exposición en Les Berges du Lac; posventa en la autopista A1, salida Hammam-Lif (Mornag, Ben Arous).",
  "Boulevard B, Lotissement El Khalij, Les Berges du Lac, Túnez","+216 71 100 600",36.84,10.24,"media","estimado"),
 ("C_TN_ALPHAINT","TN","land_rover","Túnez (Les Berges du Lac)","Alpha International – Land Rover","atn",
  "Concesionario Land Rover en Túnez.",
  "Boulevard B, Lotissement El Khalij, Les Berges du Lac, Túnez","+216 70 011 370",36.84,10.24,"media","estimado"),
 ("C_TN_MOTEUR","TN","mercedes","Túnez (Charguia)","Le Moteur S.A. – Mercedes-Benz","atn",
  "Concesionario Mercedes-Benz en Túnez.",
  "8 Complexe Industriel Charguia 1, 2035 Túnez","+216 31 300 400",36.84,10.21,"media","estimado"),
 ("C_TN_ARTES","TN","renault","Túnez (Belvédère)","ARTES – Renault","atn",
  "Concesionario Renault en Túnez.",
  "39 Avenue Kheireddine Pacha, 1002 Túnez Belvédère","+216 71 188 700",36.82,10.18,"media","estimado"),
 # ---------- Egipto ----------
 ("C_EG_TOYOTA","EG","toyota","El Cairo","Toyota Egypt (Al-Futtaim)","af_toy_eg",
  "Al-Futtaim representa a Toyota en Egipto desde 1979.",
  "","",30.04,31.24,"alta","confirmado"),
 ("C_EG_MAN","EG","man","El Cairo","Global Auto Group – MAN","pe_man_eg",
  "Distribuidor oficial de camiones, autobuses y furgonetas MAN en Egipto desde diciembre de 2025.",
  "","",30.04,31.24,"alta","confirmado"),
 ("C_EG_JAMEEL","EG","ford","El Cairo (El Obour)","Jameel Motors – Ford","ent_ford_eg",
  "Ford dejó de vender coches nuevos en Egipto en febrero de 2025; Jameel Motors sigue con la posventa, los recambios y la garantía.",
  "","",30.23,31.48,"alta","confirmado"),
 ("C_EG_MTI","EG","land_rover","El Cairo","MTI Automotive – Land Rover","dne_mti",
  "Concesionario de Jaguar Land Rover en Egipto.",
  "","",30.04,31.24,"media","estimado"),
 ("C_EG_AGM","EG","mercedes","Carretera del desierto El Cairo–Ismailía","Abou Ghaly Motors – Mercedes-Benz","agm_eg",
  "Concesionario oficial de Mercedes-Benz desde 2019 (turismos).",
  "Carretera del desierto El Cairo–Ismailía","",30.12,31.55,"alta","confirmado"),
 # ---------- Montenegro ----------
 ("C_ME_DEWACO","ME","man","Danilovgrad","DEWACO – centro MAN Truck & Bus","aw_man_me",
  "Importador de MAN para Serbia y Montenegro; centro de camiones y autobuses abierto en 2019 a 2 km de Danilovgrad (17 km de Podgorica).",
  "","",42.55,19.12,"media","estimado"),
 # ---------- Canadá (Yukón, poca cobertura) ----------
 ("C_CA_WHM","CA","ford","Whitehorse (Yukón)","Whitehorse Motors – Ford","ah_whm",
  "Concesionario Ford en Whitehorse desde hace más de 50 años.",
  "4178 4th Ave, Whitehorse, YT Y1A 1J6","",60.72,-135.06,"media","estimado"),
]

# Avisos «Dato dudoso»
WARN = {
 "C_MA_SEFAMAR": "Dato de 2016: confirma que Sefamar sigue llevando MAN y dónde está cada punto.",
 "C_MR_CMDA": "Solo lo dice un directorio: llama antes de ir.",
 "C_DZ_TOYOTA": "La fuente es de 2024, cuando la red estaba empezando: confirma el agente más cercano.",
 "C_EG_MTI": "La fuente es de 2017: confirma que MTI sigue siendo el concesionario.",
}


def sources():
    """Fuentes de este módulo con el formato de build_db.py."""
    return {k: {"name": n, "url": u, "type": t, "consulted": CONSULTADO} for k, (n, u, t) in SRC.items()}


def workshops():
    """Fichas de concesionarios de otras marcas (se suman a la sección «workshops» de db.json)."""
    assert set(WARN) <= {w[0] for w in W}, "WARN con ids que no existen"
    out = []
    for (id_, c, brand, city, name, src, notes, addr, phone, lat, lon, rel, status) in W:
        s = SRC[src]
        out.append({"id": id_, "country": c, "brand": brand, "city": city, "name": name, "kind": "oficial", "address": addr, "phone": phone,
                    "lat": lat, "lon": lon, "approx": lat is not None, "notes": notes, "reliability": rel, "status": status,
                    "warning": WARN.get(id_, ""), "source": src, "source_name": s[0], "url": s[1], "consulted": CONSULTADO, "source_type": s[2]})
    return out
