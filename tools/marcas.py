# Marcas de vehículo: buscador oficial de concesionarios y asistencia 24 h de cada marca (lo importa build_db.py).
# La app saca la marca de «Marca y modelo» del vehículo (js/brands.js) y enseña su ficha en Mantenimiento › Recambios
# y talleres. Una marca sin ficha aquí también funciona: se busca por su nombre en OpenStreetMap y en la web.
#
# Cada ficha: id, nombre, palabras que la reconocen en «Marca y modelo» (en minúsculas y sin tildes), truck
# (True = solo camiones, False = solo lo que no es camión, None = todos; GROUP = grupo de marcas: la app enseña la que
# escribió el usuario, no el nombre del grupo), buscador oficial, teléfono de asistencia,
# otro teléfono, notas, fuente, fiabilidad y estado. Solo se pone el teléfono si la página oficial lo publica.

import talleres  # la fuente de la asistencia Iveco ya está allí («iv_ians»)

SRC = {
 "man_m24": ("MAN – MAN Mobile24 (asistencia 24 h en Europa)", "https://www.man.eu/uk/en/service/man-mobile24.html", "A"),
 "mb_s24": ("Mercedes-Benz Trucks – Breakdown assistance / Service24h", "https://mercedes-benz-trucks.com/gb/en/business-and-services/maintenance-and-repairs/roadside-assistance.html", "A"),
 "daf_its": ("DAF – International Truck Service (ITS)", "https://www.daf.com/en/products-and-services/daf-services/its", "A"),
 "volvo_ra": ("Volvo Trucks – Roadside assistance", "https://volvotrucks.com/en-en/services/vehicle-service/roadside-assistance.html", "A"),
 "scania_ie": ("Scania Irlanda – Scania Assistance", "https://scania.com/ie/en/home/services/repair-and-maintenance/scania-assistance.html", "A"),
 "rt_afr": ("Renault Trucks Afrique – Find a dealer", "https://www.renault-trucks.africa/en-afr/find-a-dealer", "A"),
 "fiat_camper": ("Fiat Reino Unido – Fiat Camper Assistance", "https://www.fiat.co.uk/camper", "A"),
 "vw_vans": ("Volkswagen Commercial Vehicles Reino Unido – Roadside assistance", "https://volkswagen-vans.co.uk/en/service/roadside-assistance.html", "A"),
}
CONSULTADO = "2026-12-18"
GROUP = {"stellantis"}

# id, nombre, palabras, truck, buscador, teléfono, otro teléfono, notas, fuente, fiabilidad, estado
B = [
 ("iveco", "Iveco", ["iveco"], None, "https://dealerlocator.iveco.com",
  "00800 48326 000", "",
  "IVECO Assistance Non-Stop, 24 h: gratis desde Europa (48326 = IVECO en el teclado). Da un número de expediente y busca el taller Iveco más cercano. Fuera de la UE, lleva también el teléfono del importador.",
  "iv_ians", "media", "estimado"),
 ("man", "MAN", ["man"], None, "https://settlement.man.eu/settlement/public/client/index.html?lang=en",
  "00800 66 24 53 24", "+49 180 53 53 53 330",
  "MAN Mobile24, 24 h: más de 2.000 talleres MAN y asociados en Europa. Si tu operador no deja llamar a los 00800, usa el otro número.",
  "man_m24", "alta", "confirmado"),
 ("mercedes", "Mercedes-Benz", ["mercedes", "benz", "unimog"], True, "https://www.mercedes-benz-trucks.com/gb/en/dealer-locator.html",
  "00800 5 777 7777", "",
  "Service24h de camiones Mercedes-Benz (también Unimog), gratis y 24 h en 34 países. En Rumanía +40 800672393, en Serbia 0800 191053 y en Turquía +90 4446284.",
  "mb_s24", "alta", "confirmado"),
 ("daf", "DAF", ["daf"], None, "https://www.daf.com/en/dealer-locator-page",
  "", "",
  "DAF International Truck Service (ITS): ayuda gratis las 24 h en toda Europa. El teléfono de cada país está en la página de ITS.",
  "daf_its", "media", "estimado"),
 ("volvo", "Volvo Trucks", ["volvo"], True, "https://www.volvotrucks.com/en-en/dealer-locator.html",
  "", "",
  "Volvo Action Service: centro internacional 24 h que manda la grúa al taller Volvo más cercano. La página no publica el teléfono.",
  "volvo_ra", "media", "estimado"),
 ("scania", "Scania", ["scania"], None, "https://www.scania.com/ie/en/home/admin/misc/dealer/contact-locator.html",
  "", "",
  "Scania Assistance atiende las 24 h, todo el año. Cada web de país de Scania da su teléfono.",
  "scania_ie", "media", "estimado"),
 ("renault_trucks", "Renault Trucks", ["renault"], True, "https://www.renault-trucks.africa/en-afr/find-a-dealer",
  "", "",
  "Buscador oficial de Renault Trucks para África y Oriente Medio (Marruecos, Argelia…). Para Europa, mira la web de Renault Trucks de tu país.",
  "rt_afr", "media", "estimado"),
 ("stellantis", "Stellantis", ["fiat", "peugeot", "citroen", "opel", "vauxhall", "jeep", "alfa", "lancia"], None, "",
  "00800 3428 1111", "+44 20 3450 8702",
  "Número único y gratuito de asistencia de todas las marcas de Stellantis (Fiat, Peugeot, Citroën, Opel, Jeep…); para autocaravanas sobre Ducato es Fiat Camper Assistance. La fuente es la página británica: confirma la cobertura en tu libro de garantía.",
  "fiat_camper", "media", "estimado"),
 ("volkswagen", "Volkswagen", ["volkswagen", "vw"], None, "",
  "00800 1330 3939", "+33 472 171 258",
  "Asistencia de Volkswagen Vehículos Comerciales desde el extranjero (Europa). La fuente es la página británica: confirma la cobertura en tu libro de garantía.",
  "vw_vans", "media", "estimado"),
]


def sources():
    """Fuentes de este módulo con el formato de build_db.py."""
    return {k: {"name": n, "url": u, "type": t, "consulted": CONSULTADO} for k, (n, u, t) in SRC.items()}


def brands():
    """Fichas de marca (sección «brands» de db.json)."""
    out = []
    for (id_, name, match, truck, locator, phone, phone2, notes, src, rel, status) in B:
        assert all(m == m.lower() for m in match), id_
        s, date = (SRC[src], CONSULTADO) if src in SRC else (talleres.SRC[src], talleres.consultado(src))
        out.append({"id": id_, "name": name, "match": match, "truck": truck, "group": id_ in GROUP, "locator": locator, "phone": phone, "phone2": phone2,
                    "notes": notes, "source": src, "source_name": s[0], "url": s[1], "consulted": date, "source_type": s[2],
                    "reliability": rel, "status": status})
    return out
