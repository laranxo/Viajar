# Miembros de la UE y de Schengen, compartidos por tools/build_db.py y tools/visados.py (en la app: js/countries.js).
# Schengen: año en que cada país entró de pleno (sin controles en sus fronteras interiores), consultado el 18-12-2026.
# Los 29 miembros, también los que aún no están en la app (un país que añade el usuario, p. ej. Alemania, se reconoce).
SCHENGEN = {"BE": 1995, "DE": 1995, "ES": 1995, "FR": 1995, "LU": 1995, "NL": 1995, "PT": 1995, "AT": 1997, "IT": 1997,
            "GR": 2000, "DK": 2001, "FI": 2001, "IS": 2001, "NO": 2001, "SE": 2001, "CZ": 2007, "EE": 2007, "HU": 2007,
            "LT": 2007, "LV": 2007, "MT": 2007, "PL": 2007, "SI": 2007, "SK": 2007, "CH": 2008, "LI": 2011, "HR": 2023,
            "BG": 2025, "RO": 2025}
EU = {"AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT", "LT", "LU", "LV",
      "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK"}
# Mónaco y San Marino no son miembros, pero no tienen controles con Francia e Italia (js/countries.js SCHENGEN_OPEN)
SCHENGEN_OPEN = {"MC", "SM"}
