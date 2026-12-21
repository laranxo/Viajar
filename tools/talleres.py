# Recambios Iveco y talleres de camión por país (lo importa build_db.py). Todas llevan brand="iveco": la app solo
# las enseña si el vehículo activo es Iveco (js/brands.js); las demás marcas tienen su ficha en tools/marcas.py.
# Cada ficha lleva su fuente (nombre, URL, tipo A-F), fiabilidad y estado, como el resto de la base.
# kind: «oficial» (concesionario o servicio oficial Iveco), «recambios» (tienda de recambios), «taller» (taller de camión),
# «asistencia» (teléfono de asistencia en carretera). Coordenadas aproximadas (centro de la zona) salvo approx=False.

SRC = {
 "iv_ma": ("IVECO – IVECO in Morocco (AVI, distribuidor exclusivo; sucursal de Agadir)", "https://www.iveco.com/africa-mideast-en/Events/Pages/IVECO-In-Morocco.aspx", "A"),
 "iv_ma26": ("IVECO – AVI entrega 50 S-Way en Marruecos (20-04-2026)", "https://www.iveco.com/africa-mideast-en/discover-iveco/press-room/Press-Releases-en/2026/IVECO-and-Atlas-Vehicules-Industries-Group-supplies-50-IVECO-S-Way-units-to-Abrar-Industries-company-in-Morocco", "A"),
 "kerix_avi": ("Kerix – ficha de Atlas Véhicules Industriels (AVI)", "https://www.kerix.net/fr/annuaire-entreprise/atlas-vehicules-industriels-avi", "D"),
 "tc_cpar": ("Telecontact (Páginas Amarillas de Marruecos) – CPAR, recambios de camión", "https://www.telecontact.ma/annonceur/cpar/3336571/casablanca.php", "D"),
 "tc_iveco": ("Telecontact (Páginas Amarillas de Marruecos) – marca Iveco", "https://www.telecontact.ma/marque/iveco", "D"),
 "iv_wa": ("IVECO – Premium Group, distribuidor en África Occidental (no cita Mauritania)", "https://www.iveco.com/en-us/press-room/release/Pages/IVECO-consolidates-its-presence-in-West-Africa-with-its-partner-Premium-Group.aspx", "A"),
 "go_mr": ("GoAfrica – Recambios de automóvil en Mauritania", "https://www.goafricaonline.com/mr/annuaire/pieces-detachees-automobile-voiture-moto", "D"),
 "ma_ival": ("Motorsactu – etiqueta IVAL / Iveco Algérie (2019-2020)", "https://motorsactu.com/tag/iveco-algerie", "C"),
 "ae_ival": ("Algérie Eco – IVAL abre representación en Ouargla (13-03-2018)", "https://algerie-eco.com/?p=28275", "C"),
 "tsa_ival": ("TSA Algérie – Descuento en filtros y aceite en IVAL; cita en taller en ival.dz (03-09-2019)", "https://www.tsa-algerie.com/25-de-remise-sur-filtration-et-vidange-chez-ival/", "C"),
 "iv_tn": ("IVECO – Ital Car SA entrega 12 S-Way al grupo SMID (Túnez)", "https://www.iveco.com/africa-mideast-en/Events/Pages/IVECO-and-Ital-Car-SA-supply-12-IVECO-S-Way-units-to-SMID-Group-in-Tunisia.aspx", "A"),
 "iv_tn_msk": ("IVECO – Italcar abre instalaciones en M'saken (12-11-2020)", "https://www.iveco.com/africa-mideast-en/discover-iveco/press-room/Press-Releases-en/2020/IVECO-and-its-dealer-ITALCAR-open-new-facilities-in-Msaken-Tunisia", "A"),
 "kap_sfx": ("Kapitalis – Italcar inaugura su agencia de Sfax (17-10-2018)", "https://kapitalis.com/tunisie/2018/10/17/auto-italcar-inaugure-sa-deuxieme-agence-agreee-a-sfax/", "C"),
 "tun_djb": ("Tuniscope – Italcar abre agencia en Yerba (2019)", "https://www.tuniscope.com/article/174522/automobile/business/agence-a-djerba-563522", "C"),
 "tun_17": ("Tuniscope – Italcar abre su 17.ª agencia autorizada (06-05-2026)", "https://www.tuniscope.com/article/431134/automobile/business/italcar-tunisie-335115", "C"),
 "iv_ly": ("IVECO – IVECO in Libya (distribuidores)", "https://www.iveco.com/libya-en", "A"),
 "imt_ly": ("Al Imtiyaz Group – IVECO", "https://alimtiyazgroup.com/iveco/", "C"),
 "edri_ly": ("EDRI – agente autorizado IVECO en Libia", "https://edri-company.com/", "C"),
 "iv_eg": ("IVECO – Armada Egypt Co., concesionario oficial (21-11-2024)", "https://www.iveco.com/africa-mideast-en/discover-iveco/press-room/Press-Releases-en/2024/IVECO-and-Armada-Egypt-Co-deliver-20-IVECO-T-Way-units-to-Cemex-in-Egypt", "A"),
 "yp_eg": ("Yellow Pages Egypt – marca Iveco", "https://yellowpages.com.eg/en/brand/iveco", "D"),
 "iv_ians": ("IVECO – Número único de Iveco Assistance Non-Stop (2008)", "https://www.iveco.com/global/Press/PressReleases/2008/New-single-number-for-Iveco-Assistance-NonStop", "A"),
 "iv_eth_ians": ("IVECO – Assistance Non-Stop (página de servicio)", "https://www.iveco.com/ethiopia-en/Services/Pages/after-sales-assistance-non-stop.aspx", "A"),
 "ti_eu": ("Trasporti-Italia – Iveco: más de 1.800 puntos de asistencia en Europa (01-09-2022)", "https://trasporti-italia.com/?p=53160", "C"),
 "isl_verk": ("Island.is – List of approved car repair workshops (Islandia)", "https://island.is/en/authorised-rights-workshop", "A"),
 "bulauto": ("Bulauto – contacto (importador Iveco en Bulgaria)", "https://bulauto-bulgaria.com/en/company/contact-us/", "C"),
 "vrisko_gr": ("Vrisko.gr – Truck Center Iveco Parts (Salónica)", "https://www.vrisko.gr/advdetails/71bbd6a64g_d43c6bc5j_6dfd4__61_06da5b30gah604f213i0g406210c_503g", "D"),
 "yell_slodes": ("Yell.rs (Páginas Amarillas de Serbia) – Slodes", "https://yell.rs/profil/slodes/", "D"),
 "slovis": ("Slovis – recambios Iveco (Belgrado y Novi Sad)", "https://www.slovis.rs/iveco-rezervni-delovi.php", "C"),
 "trm_tr": ("Technical Review Middle East – Iveco abre en Antalya; 27 puntos de venta y 54 talleres en Turquía (05-05-2019)", "https://technicalreviewmiddleeast.com/logistics/automotive/iveco-opens-new-sales-and-service-premises-in-antalya", "C"),
 "am_tr": ("Automobile Magazine – Iveco y Haser abren en el lado asiático de Estambul (22-12-2025)", "https://automobilemagazine.com.tr/?p=100946", "C"),
 "md_benussi_si": ("Moja dejavnost (directorio de Eslovenia) – Benussi d.o.o., servicio Iveco en Liubliana", "https://www.moja-dejavnost.si/servis-vozil-iveco-ljubljana/benussi-doo/MM1_Wia6", "D"),
 "am_hr": ("Automagister d.o.o. – «ovlašteni partner IVECO S.p.A. Torino» (Osijek)", "https://automagister.hr/", "C"),
 "ec_benussi_hr": ("eCroatia (directorio) – Benussi d.o.o., representante autorizado de Iveco (Vodnjan)", "https://www.ecroatia.info/istra-vodnjan/benussi-d-o-o-ovlasteni-zastupnik-za-iveco-iznajmljivanje-kombija-gospodarska-vozila-rabljena-vozila-servis-rent-a-car/111", "D"),
 "aci_ba": ("A.C.I. Auto Centar Italy – servicio y venta autorizados IVECO para Bosnia y Herzegovina", "https://aci.ba/?p=1", "C"),
 "md_euromodus": ("Moja djelatnost (directorio de BiH) – Euromodus, venta y servicio Iveco", "https://www.moja-djelatnost.ba/prodaja-i-servis-iveco-vozila-bih/euromodus-doo/MMdVEh8NQR", "D"),
 "av_al": ("Autovision – «official Dealer of IVECO S.p.A in Albania» y servicio autorizado", "https://autovision.com.al/en/company/about-us/", "C"),
 "iv_dl": ("IVECO – Dealer Locator (buscador oficial de concesionarios; consultado por Manu)", "https://dealerlocator.iveco.com", "A"),
 "cmx_mk": ("Cargomax – «the sole official dealer of Iveco vehicles for Macedonia» (desde 2007)", "https://cargomax.com.mk/en/company/about-us/", "C"),
}
# Consultadas el 16-12-2026 (las demás el 12-12-2026)
SRC_16 = {"md_benussi_si", "am_hr", "ec_benussi_hr", "aci_ba", "md_euromodus", "av_al", "cmx_mk"}
# Consultada el 18-12-2026 (Manu miró el buscador oficial de Iveco desde Montenegro)
SRC_18 = {"iv_dl"}

# id, país, ciudad, nombre, tipo, fuente, notas, dirección, teléfono, lat, lon, fiabilidad, estado
W = [
 # ---------- Marruecos ----------
 ("W_MA_AVI","MA","Casablanca (Aïn Sebaâ)","Atlas Véhicules Industriels (AVI) – sede","oficial","iv_ma",
  "Distribuidor exclusivo de Iveco en Marruecos desde 1996 (IVECO). Taller y recambios originales: pedir por referencia del Eurocargo 95E21W. Teléfono y fax según Kerix.",
  "Route de Rabat (R.P. 1), km 6, Aïn Sebaâ, 20600 Casablanca","+212 522 355 070",33.605,-7.535,"alta","confirmado"),
 ("W_MA_AVI_AGA","MA","Agadir","Atlas Véhicules Industriels (AVI) – sucursal de Agadir","oficial","iv_ma",
  "Sucursal citada por IVECO (año no indicado). La última oficial antes del Sáhara y Mauritania: buen sitio para revisar antes de bajar.",
  "","",30.42,-9.60,"media","estimado"),
 ("W_MA_CPAR","MA","Casablanca (Sidi Moumen)","Comptoir Pièces Rechange Alougm (CPAR)","recambios","tc_cpar",
  "Importador y distribuidor de recambios originales para camiones, semirremolques y autocares. No cita marcas: llamar antes.",
  "72 av. Lhoussine Assoussi, Hay Sidi Moumen, 20400 Casablanca","+212 522 68 51 81 / +212 661 19 23 77",33.585,-7.515,"media","estimado"),
 ("W_MA_GAF","MA","Casablanca (Sidi Bernoussi)","GAF Distribution","recambios","tc_iveco",
  "Mayorista de recambios de automóvil que figura bajo la marca Iveco en Telecontact. Sin teléfono publicado allí.",
  "Lot. S.N.C.I., bd Al Binaâ n.º 7, Z.I. Sidi Bernoussi, 20600 Casablanca","",33.60,-7.50,"baja","estimado"),
 # ---------- Mauritania ----------
 ("W_MR_EMOS","MR","Nuakchot","EMOS (recambios)","recambios","go_mr",
  "No hay concesionario Iveco en Mauritania en las fuentes consultadas (el distribuidor de África Occidental, Premium Group, no cubre MR). Tienda de recambios generalista, empezó con Renault: llamar para preguntar por camión.",
  "373, rue 24-037, Ksar, Nuakchot","+222 42 32 71 72",18.09,-15.97,"baja","estimado"),
 ("W_MR_BOUYA","MR","Nuadibú","Bouya Frères (recambios)","recambios","go_mr",
  "Recambios generalistas en Nuadibú, la primera ciudad tras la frontera de Guerguerat. Confirmar si tienen piezas de camión.",
  "Dakhlet, BP 291, Nuadibú","+222 45 74 54 61",20.94,-17.04,"baja","estimado"),
 # ---------- Argelia ----------
 ("W_DZ_IVAL","DZ","Argel (red nacional)","IVAL – representante de Iveco en Argelia","oficial","ma_ival",
  "Grupo IVAL: importa y monta Iveco (fábrica de Ouled Haddadj, Bumerdés). Red de agentes con taller; cita en taller en ival.dz (TSA, 2019). Lista de agentes por wilaya pendiente.",
  "","",None,None,"media","estimado"),
 ("W_DZ_OUA","DZ","Uargla","IVAL – El Hoggar Motors (Uargla)","oficial","ae_ival",
  "Representación Iveco, Fiat Professional y New Holland abierta en marzo de 2018: taller de 1.500 m² y almacén de recambios originales de 500 m², en la nacional Uargla–Ghardaia–Argel.",
  "","",31.95,5.33,"media","estimado"),
 ("W_DZ_EOU","DZ","El Oued","IVAL – El Hoggar Motors (El Oued)","oficial","ae_ival",
  "El mismo operador (Sarl El Hoggar Motors) ya tenía sede en El Oued en 2018. Útil en la ruta hacia Taleb Larbi y Túnez.",
  "","",33.37,6.87,"baja","estimado"),
 # ---------- Túnez ----------
 ("W_TN_ITAL","TN","Mégrine (Túnez)","Ital Car SA – sede","oficial","iv_tn",
  "Concesionario oficial de Iveco en Túnez; venta y posventa sobre todo en Túnez y Mégrine, con red de subagentes en todo el país (17 agencias autorizadas en 2026). Taller y recambios originales.",
  "","",36.77,10.23,"alta","confirmado"),
 ("W_TN_MSK","TN","M'saken (Susa)","Italcar M'saken","oficial","iv_tn_msk",
  "Instalación «3S» (venta, taller, recambios) de 2.000 m² con taller mecánico y de chapa de 1.500 m² (2020).",
  "","",35.73,10.58,"alta","confirmado"),
 ("W_TN_SFX","TN","Sfax","Le Moteur House (agencia Italcar Fiat-Iveco)","oficial","kap_sfx",
  "Agencia autorizada Fiat-Iveco: tienda de recambios originales y taller con 20 personas formadas por Italcar (2018).",
  "","",34.74,10.76,"media","estimado"),
 ("W_TN_DJB","TN","Yerba (Djerba)","Ulysse Auto Service (agencia Italcar)","oficial","tun_djb",
  "Agencia Italcar con recambios originales y taller (2019). La más cercana a la ruta del sur y a Ras Ajdir.",
  "","",33.88,10.86,"media","estimado"),
 # ---------- Libia ----------
 ("W_LY_IMT","LY","Libia (sede sin publicar)","Al Imtiyaz Group – concesionario Iveco","oficial","imt_ly",
  "Concesionario autorizado Iveco (IVECO lo cita en su web de Libia); mantenimiento y garantía. Email info@alimtiyazgroup.com. Expuso en la feria Libya Build de Bengasi (2024).",
  "","+218 91 832 2253",None,None,"media","estimado"),
 ("W_LY_EDRI","LY","Libia (sede sin publicar)","EDRI – agente autorizado Iveco","oficial","edri_ly",
  "Agente autorizado para Daily, Eurocargo, S-Way y T-Way; mantenimiento y garantía. WhatsApp en el mismo número; email info@edri-company.com.",
  "","+218 92 111 4265",None,None,"media","estimado"),
 # ---------- Egipto ----------
 ("W_EG_ARM","EG","El Cairo (red nacional)","Armada Egypt Co. (grupo Kasrawy) – concesionario oficial","oficial","iv_eg",
  "IVECO lo llama concesionario oficial en Egipto (nov-2024), con «amplia cobertura de talleres y exposiciones». Direcciones pendientes. Antes (2017) la marca la llevaba FAMCO (Al-Futtaim).",
  "","",None,None,"media","estimado"),
 ("W_EG_SHUB","EG","El Cairo (Shubra, El Khalafawy)","Calle Shubra: tiendas de recambios Iveco","recambios","yp_eg",
  "Concentración de tiendas con la marca Iveco en Yellow Pages: El Dawleya (258 Shoubra St.), El Mohandes (275 Shoubra St.), Ayyad Labib Faleh (234 Shoubra St.), El Italeya (2 Zein El Abedeen St.), El Moheet (23 Dawletian St.).",
  "Shoubra St., El Khalafawy, El Cairo","",30.095,31.245,"media","estimado"),
 ("W_EG_FDS","EG","El Cairo (Salam City)","Foresight Diesel Services","taller","yp_eg",
  "Reparación de inyección diésel, listado bajo la marca Iveco. Útil para la bomba de inyección mecánica del motor 8060.45.",
  "46 Farouk El Naggar St., junto a El Trolly St., Salam City","+20 100 080 8147 (WhatsApp)",30.17,31.42,"media","estimado"),
 ("W_EG_NADA","EG","Alejandría (Borg El Arab)","El Nada For Heavy Transport Spare Parts","recambios","yp_eg",
  "Recambios de camión pesado en la carretera de Borg El Arab, listado bajo Iveco.",
  "Borg El Arab Rd., Alejandría","",30.92,29.57,"media","estimado"),
 # ---------- Bulgaria ----------
 ("W_BG_SOF","BG","Sofía","Bulauto – Sofía (Iveco)","oficial","bulauto",
  "Importador Iveco: venta, taller y recambios. Recambios +359 884 708 596; recepción de taller +359 887 200 430; office_sofia@bulauto.com. El buscador oficial de Iveco (18-12-2026) la da con el teléfono +359 2 810 0200.",
  "757 Okolovrasten pat blvd., 1336 Sofía","+359 884 708 596",42.69,23.24,"alta","confirmado"),
 ("W_BG_VAR","BG","Varna","Bulauto – Varna (Iveco)","oficial","bulauto",
  "Recambios +359 885 550 508; recepción de taller +359 888 313 242; varna@bulauto.com.",
  "262 Vladislav Varnenchik blvd., 9009 Varna","+359 52 505 036",43.22,27.87,"alta","confirmado"),
 ("W_BG_BUR","BG","Burgas","Bulauto – Burgas (Iveco)","oficial","bulauto",
  "Recambios +359 884 844 488; recepción de taller +359 884 844 490; burgas@bulauto.com.",
  "124 Odrin str., 8001 Burgas","+359 56 530 027",42.51,27.46,"alta","confirmado"),
 # ---------- Grecia ----------
 ("W_GR_TCI","GR","Salónica (Ionia)","Truck Center Iveco Parts (Kastanopoulos)","recambios","vrisko_gr",
  "Recambios nuevos y usados Iveco y Fiat de camión (mecánica, electricidad, carrocería, cabinas); envíos a toda Grecia. L-V 8:30-17:00. No dice que tenga taller.",
  "Km 11 de la antigua carretera Salónica–Veria, 57008 Ionia","+30 2310 722105",40.68,22.85,"media","estimado"),
 # ---------- Serbia ----------
 ("W_RS_SLODES","RS","Belgrado","Slodes – importador, concesionario y taller Iveco","oficial","yell_slodes",
  "Importador autorizado, concesionario y taller de camiones Iveco para Serbia; recambios originales e ITV.",
  "Borska 92f, Belgrado","+381 11 359 3372",44.75,20.43,"media","estimado"),
 ("W_RS_CACAK","RS","Čačak","Auto Čačak Komerc – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026).",
  "Braće Stanić 45, 32000 Čačak","+381 32 376 224",43.89,20.35,"alta","confirmado"),
 ("W_RS_PRESTIGE","RS","Kragujevac","Prestige Plus – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026).",
  "Slobode 5/A, 34000 Kragujevac","+381 34 6340 504",44.01,20.91,"alta","confirmado"),
 ("W_RS_NIS","RS","Niš","Auto M.G. Commerce – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026). En la carretera vieja Belgrado–Niš.",
  "Stari put Beograd–Niš bb, 18000 Niš","+381 18 4583 640",43.33,21.87,"alta","confirmado"),
 ("W_RS_SLOVIS","RS","Belgrado","Slovis – recambios Iveco","recambios","slovis",
  "Recambios para toda la gama Iveco, con sección de Eurocargo. Sucursal en Novi Sad (Veternik): Novosadski put 59, +381 21 677 6687.",
  "Ustanička 128b, 11010 Belgrado","+381 11 347 35 32",44.78,20.50,"media","estimado"),
 # ---------- Eslovenia ----------
 ("W_SI_BENUSSI","SI","Liubliana (Moste)","Benussi – venta y taller Iveco","oficial","md_benussi_si",
  "Se presenta como concesionario y servicio autorizado de Iveco desde hace años.",
  "Cvetkova ulica 1, 1000 Liubliana","+386 8 205 33 47",46.056,14.535,"media","estimado"),
 # ---------- Croacia ----------
 ("W_HR_AMAG","HR","Osijek","Automagister – venta y taller Iveco","oficial","am_hr",
  "Socio autorizado de IVECO S.p.A. desde 1999: venta y taller. Jefe de taller +385 31 298 784; asistencia en carretera 24 h +385 91 508 5833.",
  "Ulica Sv. L. B. Mandića 27, 31000 Osijek","+385 31 298 784",45.545,18.70,"alta","confirmado"),
 ("W_HR_BENUSSI","HR","Vodnjan (Istria)","Benussi – representante y taller Iveco","oficial","ec_benussi_hr",
  "Representante autorizado de Iveco con taller y vehículos industriales; cerca de Pula y del ferri de Istria.",
  "Fažanska cesta 86, 52215 Vodnjan","+385 52 385 200",44.96,13.85,"media","estimado"),
 # ---------- Bosnia y Herzegovina ----------
 ("W_BA_ACI","BA","Sarajevo","Auto Centar Italy (A.C.I.) – venta y taller Iveco","oficial","aci_ba",
  "Servicio y venta autorizados IVECO para Bosnia y Herzegovina; anuncia taller para autocaravanas sobre Daily y Eurocargo. Taller +387 33 712 001; service@aci.ba.",
  "Safeta Zajke 175, 71000 Sarajevo","+387 33 712 001",43.84,18.31,"alta","confirmado"),
 ("W_BA_EUROMODUS","BA","Laktaši (cerca de Banja Luka)","Euromodus – venta y taller Iveco","oficial","md_euromodus",
  "Se presenta como socio autorizado de venta y servicio IVECO en BiH desde 1999.",
  "Svetosavska 221, 78250 Glamočani","+387 51 585 011",44.87,17.28,"media","estimado"),
 # ---------- Montenegro ----------
 ("W_ME_BENKOV_DAN","ME","Danilovgrad","BEN-KOV – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026). A unos 20 km de Podgorica, en la carretera de Nikšić.",
  "Nikšićki put b.b., 81410 Danilovgrad","+382 77 200 050",42.55,19.10,"alta","confirmado"),
 ("W_ME_BENKOV_TIV","ME","Tivat","BEN-KOV – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026). En la costa, cerca de Kotor.",
  "Kukoljina b.b., 85320 Tivat","+382 32 363 049",42.43,18.70,"alta","confirmado"),
 # ---------- Kosovo ----------
 ("W_XK_CARGOMAX","XK","Glogovac / Komoran (Drenas)","Cargomax Prishtina – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026). El buscador da el teléfono con el prefijo antiguo +381; el actual de Kosovo es +383.",
  "Magjistralja Komoran–Carralevë NN, 13050 Glogovac","+381 38 587 700",42.62,20.93,"alta","confirmado"),
 # (Bosnia y Herzegovina, también en el buscador de Iveco)
 ("W_BA_ANIMO","BA","Mostar","Auto Animo – concesionario y taller Iveco","oficial","iv_dl",
  "Aparece en el buscador oficial de concesionarios de Iveco (consultado el 18-12-2026).",
  "Put za Aluminij bb, 88000 Mostar","+387 36 351 566",43.32,17.80,"alta","confirmado"),
 # ---------- Albania ----------
 ("W_AL_AUTOVISION","AL","Durrës (autopista de Tirana)","Autovision – concesionario y taller oficial Iveco","oficial","av_al",
  "Concesionario oficial de IVECO en Albania con taller autorizado para toda la gama (Eurocargo incluido). Taller: service.iveco@autovision.com.al. El buscador oficial de Iveco (18-12-2026) la da con el teléfono +355 4 240 8090.",
  "Autostrada Tiranë–Durrës, km 22, Durrës","+355 69 80 72 222",41.370,19.589,"alta","confirmado"),
 # ---------- Macedonia del Norte ----------
 ("W_MK_CARGOMAX","MK","Skopje (Miladinovci)","Cargomax – concesionario y taller oficial Iveco","oficial","cmx_mk",
  "Único concesionario oficial de Iveco en el país desde 2007; taller de 14 puestos y lavado de camiones. L-V 8-16; service@cargomax.com.mk. Confirmado en el buscador oficial de Iveco (18-12-2026), como «Kargomaks».",
  "Ulica 10 n.º 152 B, Miladinovci, 1042 Ilinden (Skopje)","+389 2 2551 050",41.99,21.65,"alta","confirmado"),
 # ---------- Turquía ----------
 ("W_TR_NET","TR","Turquía (red nacional)","Red oficial IVECO Türkiye","oficial","trm_tr",
  "27 puntos de venta y 54 talleres oficiales en 2019. Ej.: SAMKO en Antalya, de los talleres autorizados más antiguos del país.",
  "","",None,None,"media","estimado"),
 ("W_TR_HASER","TR","Estambul (lado asiático)","Haser Motorlu Taşıtlar – venta y taller Iveco","oficial","am_tr",
  "Punto de venta y taller abierto en dic-2025: 2.000 m² cubiertos y capacidad para unos 30 vehículos al día.",
  "","",40.98,29.15,"media","estimado"),
]

# Avisos: fuentes que se contradicen o datos de los que no estamos seguros (la app los muestra como «Dato dudoso»)
WARN = {
 "W_MA_AVI_AGA": "IVECO no dice desde cuándo existe la sucursal de Agadir ni da dirección: llama a la sede antes de ir.",
 "W_MA_GAF": "Solo figura bajo la marca Iveco en un directorio; no consta que tenga piezas de camión.",
 "W_MR_EMOS": "No consta que tenga piezas de camión ni de Iveco: llama antes.",
 "W_MR_BOUYA": "No consta que tenga piezas de camión ni de Iveco: llama antes.",
 "W_DZ_IVAL": "Las fuentes son de 2018-2020: la red de IVAL puede haber cambiado.",
 "W_DZ_OUA": "Dato de 2018: confirma que sigue abierto.",
 "W_DZ_EOU": "Solo se cita de pasada en un artículo de 2018: confirma que existe y que atiende camiones.",
 "W_TN_DJB": "Las fechas de la fuente no cuadran (publicado en 2018, inauguración en 2019) y no da dirección.",
 "W_LY_IMT": "Sin dirección publicada; Libia exige agencia y escolta: pide a la agencia que confirme el taller.",
 "W_LY_EDRI": "Sin dirección publicada; Libia exige agencia y escolta: pide a la agencia que confirme el taller.",
 "W_EG_ARM": "Las fuentes no coinciden en el concesionario: FAMCO (Al-Futtaim) en 2017 y Armada Egypt en 2024. Se toma el más reciente; sin direcciones.",
 "W_EG_SHUB": "Tiendas de un directorio: no consta que tengan piezas del Eurocargo de 1999.",
 "W_TR_NET": "La cifra de talleres es de 2019: puede haber cambiado.",
 "W_SI_BENUSSI": "Solo lo dice un directorio de empresas (la web de Benussi y el localizador de Iveco no se pudieron consultar): llama antes.",
 "W_BA_EUROMODUS": "Lo dice la propia empresa en un directorio; no consta en una fuente de Iveco.",
}

# Asistencia Iveco 24 h en Europa (número gratuito único). Países de Europa, de la ruta de los Balcanes y Turquía, Reino Unido y los Alpes.
IANS_COUNTRIES = ["ES","FR","IT","SI","HR","BA","RS","ME","XK","AL","MK","BG","GR","TR","GB","CH","AT","DE","BE","NL","LU","DK","IE","SE","FI","NO","PL","CZ","SK","HU","LT","LV","EE","RO","MD","CY","MT","LI","MC","SM"]

# Resumen por país para la ficha de país (categoría mantenimiento, clave iveco): valor, fuente, estado, fiabilidad, notas
SUMMARY = {
 "MA": ("Distribuidor exclusivo: Atlas Véhicules Industriels (AVI), Casablanca y Agadir","iv_ma","confirmado","alta",
        "Recambios de camión también en Sidi Moumen y Sidi Bernoussi (Casablanca). Ver las fichas en Mantenimiento."),
 "MR": ("Sin concesionario Iveco; solo recambios generalistas en Nuakchot y Nuadibú","go_mr","estimado","baja",
        "Ninguna fuente sitúa a Premium Group (distribuidor Iveco de África Occidental) en Mauritania. Llevar de casa filtros, correas y juntas."),
 "DZ": ("Representante: grupo IVAL, con agentes con taller y recambios (p. ej. Uargla y El Oued)","ma_ival","estimado","media",
        "Artículos de 2018-2020. Lista completa de agentes pendiente (ival.dz)."),
 "TN": ("Concesionario oficial: Ital Car SA (Mégrine) y 17 agencias (Sfax, M'saken, Yerba…)","iv_tn","confirmado","alta",""),
 "LY": ("Agentes autorizados: Al Imtiyaz Group y EDRI","iv_ly","estimado","media","Sin direcciones publicadas; teléfono en las fichas de Mantenimiento."),
 "EG": ("Concesionario oficial: Armada Egypt Co.; recambios en la calle Shubra (El Cairo) y Alejandría","iv_eg","contradictorio","media",
        "En 2017 la marca la llevaba FAMCO (Al-Futtaim); IVECO cita a Armada Egypt en 2024. Se toma el más reciente."),
 "IT": ("País de Iveco: red oficial muy densa. Asistencia 24 h gratis 00800 48326 000","iv_ians","confirmado","alta",
        "Iveco cita más de 1.800 puntos de asistencia en Europa (2022). Busca el más cercano con «Buscar en OpenStreetMap» en Mantenimiento."),
 "BG": ("Importador: Bulauto (Sofía, Varna, Burgas)","bulauto","confirmado","alta",""),
 "GR": ("Recambios Iveco en Salónica (Truck Center Iveco Parts); concesionario oficial pendiente","vrisko_gr","estimado","media",""),
 "RS": ("Importador y taller: Slodes (Belgrado); concesionarios en Niš, Čačak y Kragujevac; recambios en Slovis (Belgrado, Novi Sad)","iv_dl","confirmado","alta",
        "Niš, Čačak y Kragujevac salen en el buscador oficial de Iveco (18-12-2026); Slodes, solo en un directorio de empresas."),
 "TR": ("Red oficial: 27 puntos de venta y 54 talleres (2019)","trm_tr","estimado","media",""),
 "SI": ("Venta y taller Iveco: Benussi (Liubliana)","md_benussi_si","estimado","media","Fuente: directorio de empresas. Llama antes de ir."),
 "HR": ("Socios oficiales: Automagister (Osijek) y Benussi (Vodnjan, Istria)","am_hr","confirmado","media",
        "No hemos podido consultar el localizador de Iveco para Zagreb, Split o Rijeka: usa «Buscar en OpenStreetMap» en Mantenimiento."),
 "BA": ("Oficial: Auto Centar Italy (Sarajevo) y Euromodus (Laktaši, junto a Banja Luka)","aci_ba","confirmado","alta",
        "Auto Centar Italy anuncia taller para autocaravanas sobre Daily y Eurocargo."),
 "AL": ("Concesionario y taller oficial: Autovision (autopista Tirana–Durrës, km 22)","av_al","confirmado","alta",""),
 "MK": ("Concesionario y taller oficial único: Cargomax (Miladinovci, Skopje)","cmx_mk","confirmado","alta",""),
 "ME": ("Concesionario y taller Iveco: BEN-KOV (Danilovgrad, junto a Podgorica, y Tivat, en la costa)","iv_dl","confirmado","alta",""),
 "XK": ("Concesionario y taller Iveco: Cargomax Prishtina (Glogovac / Komoran)","iv_dl","confirmado","alta",""),
 "IS": ("Sin concesionario Iveco verificado: talleres de camiones en Reikiavik y Akureyri","isl_verk","estimado","baja",
        "No se encontró representante de Iveco en Islandia. La lista oficial de talleres autorizados está en island.is. Lleva filtros, correas y juntas de casa: "
        "los recambios llegan en barco."),
 **{c: ("Red oficial Iveco en todo el país (sin concesionario concreto verificado). Asistencia 24 h gratis 00800 48326 000","ti_eu","estimado","media",
          "Iveco cita más de 1.800 puntos de asistencia en Europa (2022). El localizador de Iveco no se pudo consultar desde aquí: "
          "busca el más cercano en dealerlocator.iveco.com o con «Buscar en OpenStreetMap» en Mantenimiento.") for c in ("GB", "CH", "AT", "DE", "BE", "NL", "LU", "DK", "IE", "SE", "FI", "NO", "PL", "CZ", "SK", "HU", "LT", "LV", "EE", "RO", "MD", "CY", "MT", "LI", "MC", "SM")},
}
# Países sin concesionario verificado: quedan pendientes con esta nota (ahora ninguno)
PENDING = []
PENDING_NOTE = ("Concesionario Iveco sin verificar todavía. Usa «Buscar en OpenStreetMap» en Mantenimiento y la asistencia "
                "Iveco 24 h (00800 48326 000, gratis desde Europa; confirmar cobertura fuera de la UE).")


CONSULTADO = "2026-12-12"  # fecha en que se consultaron estas fuentes (salvo las de SRC_16)
CONSULTADO_16 = "2026-12-16"


def consultado(src):
    """Fecha de consulta de una fuente de este módulo."""
    return "2026-12-18" if src in SRC_18 else CONSULTADO_16 if src in SRC_16 else CONSULTADO
NON_EU = ("BA", "RS", "ME", "XK", "AL", "MK", "TR", "GB", "CH", "NO", "MD", "LI", "MC", "SM")


def sources():
    """Fuentes de este módulo con el formato de build_db.py."""
    return {k: {"name": n, "url": u, "type": t, "consulted": consultado(k)} for k, (n, u, t) in SRC.items()}


def _ficha(src, **campos):
    s = SRC[src]
    return {**campos, "source": src, "source_name": s[0], "url": s[1], "consulted": consultado(src), "source_type": s[2]}


def workshops():
    """Fichas de talleres y recambios (sección «workshops» de db.json)."""
    assert set(WARN) <= {w[0] for w in W}, "WARN con ids que no existen"
    out = [_ficha(src, id=id_, country=c, brand="iveco", city=city, name=name, kind=kind, address=addr, phone=phone,
                  lat=lat, lon=lon, approx=lat is not None, notes=notes, reliability=rel, status=status, warning=WARN.get(id_, ""))
           for (id_, c, city, name, kind, src, notes, addr, phone, lat, lon, rel, status) in W]
    for c in IANS_COUNTRIES:
        notes = ("Número gratuito único para toda Europa (48326 = IVECO en el teclado). "
                 "Da un número de expediente y busca el taller Iveco más cercano.")
        warning = "Cobertura fuera de la UE sin confirmar: lleva también el teléfono del importador." if c in NON_EU else ""
        out.append(_ficha("iv_ians", id=f"W_{c}_IANS", country=c, brand="iveco", city="Todo el país", name="IVECO Assistance Non-Stop (asistencia 24 h)",
                          kind="asistencia", address="", phone="00800 48326 000", lat=None, lon=None, approx=False,
                          notes=notes, reliability="media", status="estimado", warning=warning))
    return out
