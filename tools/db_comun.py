# Piezas comunes de los tools/db_<zona>.py (los lotes de países): alta de las fuentes con su fecha de consulta,
# ficha de seguridad del MAEC y coste de vida con la acampada acotada por el hotel. Lo importa cada db_<zona>.py.

MAEC_NAME = "MAEC – Recomendaciones de viaje"
# Coste de vida: sin precio de acampada con fuente, el del hotel sirve de cota alta (nunca 0)
COTA = "Dato dudoso: sin precio de camping con fuente, se toma el del hotel como cota alta para que el presupuesto no lo dé por gratis."


def registrar(g, hoy, src):
    """Da de alta las fuentes SRC con su fecha de consulta y pone HOY (lo leen d(), b() y f() de build_db).
    Devuelve el HOY anterior, que el lote restaura al final con g["HOY"] = prev."""
    prev, g["HOY"] = g["HOY"], hoy
    for k, v in src.items():
        g["sources"][k] = {"name": v[0], "url": v[1], "type": v[2], "consulted": hoy}
    return prev


def maec(url, updated, worst, summary, hoy):
    """Ficha de seguridad del MAEC (orden de claves fijo: sale tal cual en data/db.json)."""
    return {"source_name": MAEC_NAME, "url": url, "source_type": "A", "updated": updated,
            "consulted": hoy, "worst": worst, "summary": summary, "status": "confirmado"}


def fichas_maec(g, src, hoy):
    """safety(c, fecha, peor, resumen[, avoid]) que guarda en g["safety"] la ficha del MAEC con la fuente maec_<c>."""
    def safety(c, updated, worst, summary, avoid=None):
        g["safety"][c] = maec(src["maec_" + c.lower()][1], updated, worst, summary, hoy)
        if avoid:  # tramo que el MAEC desaconseja en concreto: aviso rojo si la ruta pasa por esos lugares (js/safety.js)
            g["safety"][c]["avoid"] = avoid
    return safety


EUR_USD = 1.0704  # BCE, 18-12-2026: dólares por euro para los cambios que salen de un precio en dólares
COMIDA = "Estimado como 1,5 veces una comida en restaurante barato ({}): una comida fuera y compra para el resto del día."


def vida_cota(d, vida, hotel_cur=None):
    """Comida, hotel y pernocta (= hotel como cota alta) de cada fila (país, comida, hotel, moneda, fuente y nota de la
    comida, fuente y nota del hotel). hotel_cur(país, moneda) da la moneda del hotel si no es la del país."""
    for c, food, hotel, cur, fs, fn, hs, hn in vida:
        hcur = hotel_cur(c, cur) if hotel_cur else cur
        d(c, "vida", "comida_pp_dia", "Comida por persona y día", food, "/persona/día", cur, fs, "estimado", "baja", fn)
        d(c, "vida", "hotel_noche", "Hotel, habitación doble por noche", hotel, "/noche", hcur, hs, "estimado", "baja", hn)
        d(c, "vida", "camping_noche", "Pernocta por noche (sin camping con precio: hotel)", hotel, "/noche", hcur, hs, "estimado", "baja", COTA)


def iveco_sin_red(d, countries, src):
    """Países sin concesionario IVECO con fuente: el buscador oficial (fuente src) y talleres de OpenStreetMap."""
    for c in countries:
        d(c, "mantenimiento", "iveco", "Recambios Iveco y talleres de camión", "Sin concesionario con fuente: búscalo en el buscador oficial de IVECO", "", "",
          src, "estimado", "baja", "También puedes usar «Buscar talleres en OpenStreetMap» en Mantenimiento.")
