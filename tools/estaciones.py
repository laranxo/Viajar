"""Estaciones climáticas añadidas para planificar desde casa (pedido por Manu 2026-12-13): Península, Francia y Andorra,
y más puntos del Magreb, Libia y Egipto donde la estación más cercana quedaba lejos.

Máximas y mínimas: tabla «Climate data» de Wikipedia de cada ciudad (tools/clima.py las lee en GitHub Actions, porque
el contenedor de Claude no llega a Wikipedia). Lluvia, viento, sol y punto de rocío: NASA POWER, como el resto.
(id, nombre, país, latitud, longitud, página de Wikipedia en inglés)
"""
STATIONS = [
    ("C_MAD", "Madrid", "ES", 40.41, -3.68, "Madrid"),
    ("C_SVQ", "Sevilla", "ES", 37.39, -5.98, "Seville"),
    ("C_BCN", "Barcelona", "ES", 41.39, 2.17, "Barcelona"),
    ("C_BIO", "Bilbao", "ES", 43.26, -2.93, "Bilbao"),
    ("C_VLC", "Valencia", "ES", 39.47, -0.38, "Valencia"),
    ("C_LEI", "Almería", "ES", 36.84, -2.46, "Almería"),
    ("C_LIS", "Lisboa", "PT", 38.72, -9.14, "Lisbon"),
    ("C_OPO", "Oporto", "PT", 41.15, -8.61, "Porto"),
    ("C_FAO", "Faro", "PT", 37.02, -7.93, "Faro, Portugal"),
    ("C_PAR", "París", "FR", 48.86, 2.35, "Paris"),
    ("C_LYS", "Lyon", "FR", 45.76, 4.84, "Lyon"),
    ("C_MRS", "Marsella", "FR", 43.30, 5.37, "Marseille"),
    ("C_BOD", "Burdeos", "FR", 44.84, -0.58, "Bordeaux"),
    ("C_TLS", "Toulouse", "FR", 43.60, 1.44, "Toulouse"),
    ("C_ALV", "Andorra la Vella", "AD", 42.51, 1.52, "Andorra la Vella"),
    ("C_TNG", "Tánger", "MA", 35.76, -5.83, "Tangier"),
    ("C_FEZ", "Fez", "MA", 34.03, -5.00, "Fez, Morocco"),
    ("C_IFR", "Ifrane (Medio Atlas)", "MA", 33.53, -5.11, "Ifrane"),
    ("C_OZZ", "Ouarzazate", "MA", 30.92, -6.89, "Ouarzazate"),
    ("C_AGA", "Agadir", "MA", 30.42, -9.60, "Agadir"),
    ("C_ALG", "Argel", "DZ", 36.75, 3.06, "Algiers"),
    ("C_CZL", "Constantina", "DZ", 36.37, 6.61, "Constantine, Algeria"),
    ("C_GHA", "Ghardaïa", "DZ", 32.49, 3.67, "Ghardaïa"),
    ("C_INZ", "In Salah", "DZ", 27.20, 2.47, "In Salah"),
    ("C_GAE", "Gabès", "TN", 33.88, 10.10, "Gabès"),
    ("C_TIP", "Trípoli", "LY", 32.89, 13.19, "Tripoli, Libya"),
    ("C_BEN", "Bengasi", "LY", 32.12, 20.07, "Benghazi"),
    ("C_CAI", "El Cairo", "EG", 30.04, 31.24, "Cairo"),
    ("C_ASW", "Asuán", "EG", 24.09, 32.90, "Aswan"),
]
