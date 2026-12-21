# Equipo obligatorio en el vehículo por país (D-16), de Your Europe (Comisión Europea), «Normas de tráfico» de cada
# país (sección de equipo de seguridad). Solo lo que dice la fuente; países sin fuente oficial publicada, fuera.
# items: claves de la lista de equipaje (locales pack.i.*) que se exigen a todos los vehículos de motor;
# heavy: además, para camiones y autobuses de más de 3,5 t; winter: invierno (from/to = mes-día; sign: donde lo marca
# la señal; heavy: solo >3,5 t; snow: con nieve); moto: además, para motos. checked: «Last checked» de la página.
YE = "https://europa.eu/youreurope/citizens/travel/driving-abroad/road-rules-and-safety/{}/index_en.htm"
SOURCE = "Comisión Europea, Your Europe: normas de tráfico"
CONSULTED = "2026-12-18"  # los del resto de Europa, el 2026-12-21 (misma fuente y forma)
_EQ = {
    # V16 solo para matrícula española; las extranjeras pueden llevar los triángulos de su país
    "ES": ("spain", "2026-10-01", ["spare", "triangles", "vest"], ["extinguisher"], {"snow": True}),
    "FR": ("france", "2024-09-18", ["triangles", "vest"], [], {"from": "11-01", "to": "03-31", "sign": True}),
    "PT": ("portugal", "2024-09-18", ["triangles", "vest"], [], None),
    "IT": ("italy", "2024-09-18", ["triangles", "vest"], [], {"sign": True}),
    "SI": ("slovenia", "2024-09-18", ["spare", "triangles", "firstAid", "bulbs", "vest"], [], {"from": "11-15", "to": "03-15"}),
    "HR": ("croatia", "2024-09-18", ["firstAid", "triangles", "vest", "bulbs"], [], {"from": "11-15", "to": "04-15"}),
    "BG": ("bulgaria", "2024-09-18", ["vest", "triangles", "firstAid", "extinguisher"], [], None),
    "GR": ("greece", "2026-10-01", ["triangles", "firstAid", "extinguisher"], [], None),
    "AT": ("austria", "2024-10-29", ["firstAid", "triangles", "vest"], [], {"from": "11-01", "to": "04-15", "heavy": True}),
    # Resto de Europa (consultado el 2026-12-21). Irlanda no va: su página no pide ningún equipo en el vehículo.
    "DE": ("germany", "2025-07-01", ["firstAid", "triangles", "vest"], [], {"snow": True}),
    "BE": ("belgium", "2024-09-18", ["triangles", "vest"], [], None),
    "NL": ("netherlands", "2024-09-18", ["triangles"], [], None),
    "LU": ("luxembourg", "2024-09-18", ["vest"], [], {"snow": True}),
    "DK": ("denmark", "2025-04-24", ["triangles"], [], None),
    # Islandia no va: su página no da normas de equipo
    "SE": ("sweden", "2024-09-18", ["triangles"], [], {"from": "12-01", "to": "03-31", "snow": True}),
    "FI": ("finland", "2024-09-18", ["triangles"], [], {"snow": True}),
    "NO": ("norway", "2024-09-18", ["triangles", "vest"], [], {"from": "11-15", "to": "03-31", "heavy": True}),
    # Bloque 3. Estonia pide además un calzo de rueda (no está en la lista de equipaje); Letonia, «señal de emergencia» (triángulo)
    "PL": ("poland", "2024-09-18", ["extinguisher", "triangles"], [], None),
    "CZ": ("czechia", "2024-09-18", ["firstAid"], [], {"from": "11-01", "to": "03-31", "snow": True}),
    "SK": ("slovakia", "2024-09-18", ["vest", "triangles"], [], {"snow": True}),
    "HU": ("hungary", "2024-09-18", ["triangles"], [], None),
    "LT": ("lithuania", "2026-04-24", ["extinguisher", "triangles", "firstAid", "vest"], [], {"from": "11-10", "to": "03-31"}),
    "LV": ("latvia", "2024-09-18", ["triangles", "firstAid", "extinguisher"], [], {"from": "12-01", "to": "03-01"}),
    "EE": ("estonia", "2024-09-18", ["extinguisher", "triangles", "vest"], [], {"from": "12-01", "to": "03-01"}),
    # Bloque 4. Chipre y Malta no van: sus páginas no piden equipo en el vehículo (Malta, solo en los de alquiler)
    "RO": ("romania", "2024-09-18", ["triangles", "extinguisher"], ["vest"], {"snow": True}),
}
# motos: Francia, «All motorcycle and moped riders (including passengers) must wear certified gloves» (casco y guantes)
MOTO = {"FR": ["helmet"], "BE": ["helmet", "boots"]}  # Bélgica: guantes, chaqueta y pantalón largos y botas que tapen el tobillo
EQUIPMENT = {c: {"items": items, "heavy": heavy, **({"moto": MOTO[c]} if c in MOTO else {}), **({"winter": w} if w else {}), "source": SOURCE, "url": YE.format(slug),
                 "checked": checked, "consulted": CONSULTED} for c, (slug, checked, items, heavy, w) in _EQ.items()}
