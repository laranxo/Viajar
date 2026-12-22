#!/usr/bin/env python3
"""Paquetes de mapa sin conexión por zona (país) a partir de Natural Earth 1:10m (dominio público).

Uso:
  curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_roads.geojson
  curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson
  python3 tools/build_offline.py ne_10m_roads.geojson ne_10m_populated_places_simple.geojson data/map.json data/offline

Salida: data/offline/<ZONA>.json = {"zone", "name", "bbox", "roads": [[clase, [[lon,lat],...]]], "towns": [[nombre, lon, lat, población]], "source"}
y data/offline/index.json con las zonas y su tamaño. No usa teselas de OpenStreetMap: su política prohíbe descargarlas para uso sin conexión.
"""
import json, os, sys

ZONES = {  # zona: (nombre, países de map.json que incluye)
    "MA": ("Marruecos y Sáhara Occidental", ["MA", "EH"]),
    "MR": ("Mauritania", ["MR"]),
    "DZ": ("Argelia", ["DZ"]),
    "TN": ("Túnez", ["TN"]),
    "LY": ("Libia", ["LY"]),
    "EG": ("Egipto", ["EG"]),
    # Andorra no va: Natural Earth 1:10m no tiene ninguna carretera suya; su paquete sale de OpenStreetMap (tools/mapa_ligero_osm.py)
    "ES": ("España", ["ES"]),
    "PT": ("Portugal", ["PT"]),
    "FR": ("Francia y Mónaco", ["FR", "MC"]),
    "IT": ("Italia", ["IT", "SM", "VA"]),
    "SI": ("Eslovenia", ["SI"]),
    "HR": ("Croacia", ["HR"]),
    "BA": ("Bosnia y Herzegovina", ["BA"]),
    "RS": ("Serbia", ["RS"]),
    "ME": ("Montenegro", ["ME"]),
    "XK": ("Kosovo", ["XK"]),
    "AL": ("Albania", ["AL"]),
    "MK": ("Macedonia del Norte", ["MK"]),
    "BG": ("Bulgaria", ["BG"]),
    "GR": ("Grecia", ["GR"]),
    "TR": ("Turquía", ["TR"]),
    "US": ("Estados Unidos", ["US"]),
    "GB": ("Reino Unido", ["GB"]),
    "CH": ("Suiza", ["CH"]),
    "AT": ("Austria", ["AT"]),
    "DE": ("Alemania", ["DE"]),
    "BE": ("Bélgica", ["BE"]),
    "NL": ("Países Bajos", ["NL"]),
    "LU": ("Luxemburgo", ["LU"]),
    "DK": ("Dinamarca", ["DK"]),
    "IE": ("Irlanda", ["IE"]),
    "SE": ("Suecia", ["SE"]),
    "FI": ("Finlandia", ["FI"]),
    "NO": ("Noruega", ["NO"]),
    "IS": ("Islandia", ["IS"]),
    "PL": ("Polonia", ["PL"]),
    "CZ": ("Chequia", ["CZ"]),
    "SK": ("Eslovaquia", ["SK"]),
    "HU": ("Hungría", ["HU"]),
    "LT": ("Lituania", ["LT"]),
    "LV": ("Letonia", ["LV"]),
    "EE": ("Estonia", ["EE"]),
    "RO": ("Rumanía", ["RO"]),
    "MD": ("Moldavia", ["MD"]),
    "CY": ("Chipre", ["CY"]),
    "MT": ("Malta", ["MT"]),
    "JP": ("Japón", ["JP"]),
    "KR": ("Corea del Sur", ["KR"]),
    "GE": ("Georgia", ["GE"]),
    "KZ": ("Kazajistán", ["KZ"]),
    "UZ": ("Uzbekistán", ["UZ"]),
    "KG": ("Kirguistán", ["KG"]),
    "TJ": ("Tayikistán", ["TJ"]),
    "TM": ("Turkmenistán", ["TM"]),
    "MN": ("Mongolia", ["MN"]),
    "IR": ("Irán", ["IR"]),
    "JO": ("Jordania", ["JO"]),
    "SA": ("Arabia Saudí", ["SA"]),
    "AE": ("Emiratos Árabes Unidos", ["AE"]),
    "OM": ("Omán", ["OM"]),
    "IN": ("India", ["IN"]),
    "NP": ("Nepal", ["NP"]),
    "PK": ("Pakistán", ["PK"]),
    "TH": ("Tailandia", ["TH"]),
    "MY": ("Malasia", ["MY"]),
    "LA": ("Laos", ["LA"]),
    "KH": ("Camboya", ["KH"]),
    "VN": ("Vietnam", ["VN"]),
    "ID": ("Indonesia", ["ID"]),
    "CN": ("China", ["CN"]),
    "KW": ("Kuwait", ["KW"]),
    "QA": ("Catar", ["QA"]),
    "BH": ("Baréin", ["BH"]),
    "LB": ("Líbano", ["LB"]),
    "IL": ("Israel", ["IL"]),
    "IQ": ("Irak", ["IQ"]),
    "SY": ("Siria", ["SY"]),
    "YE": ("Yemen", ["YE"]),
    "RU": ("Rusia", ["RU"]),
    "BY": ("Bielorrusia", ["BY"]),
    "UA": ("Ucrania", ["UA"]),
    "AM": ("Armenia", ["AM"]),
    "AZ": ("Azerbaiyán", ["AZ"]),
    "CA": ("Canadá", ["CA"]),
    "MX": ("México", ["MX"]),
}
CLASS = {"Major Highway": 1, "Road": 2, "Secondary Highway": 2, "Unknown": 3}
TOL = 0.004  # grados (~400 m) para simplificar líneas


def rings(country):
    # map.json: p = lista de polígonos, cada uno [lon, lat, lon, lat, ...] (anillo exterior)
    for poly in country["p"]:
        yield [(poly[i], poly[i + 1]) for i in range(0, len(poly) - 1, 2)]


def box(ring):
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    return min(xs), min(ys), max(xs), max(ys)


def inbox(p, b):
    return b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3]


def inside(pt, ring):
    x, y, c = pt[0], pt[1], False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]; xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi:
            c = not c
        j = i
    return c


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    n = (dx * dx + dy * dy) ** 0.5 or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / n
        if d > dmax:
            dmax, idx = d, i
    if dmax <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def lines(geom):
    if geom["type"] == "LineString":
        return [geom["coordinates"]]
    if geom["type"] == "MultiLineString":
        return geom["coordinates"]
    return []


def main(roads_path, towns_path, map_path, out_dir):
    world = {c["iso"]: c for c in json.load(open(map_path))}
    # cada tramo de carretera una sola vez: (punto medio, clase, línea); cada zona solo mira cuáles caen dentro
    roads = [(ln[len(ln) // 2], CLASS.get(f["properties"].get("type"), 3), ln)
             for f in json.load(open(roads_path))["features"] for ln in lines(f["geometry"])]
    towns = json.load(open(towns_path))["features"]
    os.makedirs(out_dir, exist_ok=True)
    index = []
    for zone, (name, isos) in ZONES.items():
        polys = [(r, box(r)) for iso in isos for r in rings(world[iso])]  # cada anillo con su caja: las islas se descartan rápido
        bbox = [min(b[0] for _, b in polys), min(b[1] for _, b in polys), max(b[2] for _, b in polys), max(b[3] for _, b in polys)]
        inz = lambda p: inbox(p, bbox) and any(inbox(p, b) and inside(p, r) for r, b in polys)
        out_roads = []
        for mid, cls, ln in roads:
            if not inz(mid):
                continue
            s = simplify([(round(x, 3), round(y, 3)) for x, y in ln], TOL)
            out_roads.append([cls, [list(p) for p in s]])
        out_towns = []
        for f in towns:
            pr = f["properties"]
            p = (pr["longitude"], pr["latitude"])
            if inz(p):
                out_towns.append([pr["name"], round(p[0], 3), round(p[1], 3), int(pr.get("pop_max") or 0)])
        out_towns.sort(key=lambda t: -t[3])
        pack = {"zone": zone, "name": name, "bbox": [round(v, 2) for v in bbox], "roads": out_roads, "towns": out_towns,
                "source": "Natural Earth 1:10m (dominio público): ne_10m_roads, ne_10m_populated_places_simple"}
        path = os.path.join(out_dir, zone + ".json")
        json.dump(pack, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
        size = os.path.getsize(path)
        index.append({"zone": zone, "name": name, "bbox": pack["bbox"], "file": f"data/offline/{zone}.json", "bytes": size,
                      "roads": len(out_roads), "towns": len(out_towns)})
        print(zone, len(out_roads), "carreteras", len(out_towns), "poblaciones", size // 1024, "KB")
    # se conservan las zonas hechas con OpenStreetMap (tools/mapa_ligero_osm.py), que llevan su licencia
    path_index = os.path.join(out_dir, "index.json")
    if os.path.exists(path_index):
        index += [z for z in json.load(open(path_index)) if z.get("license") and z["zone"] not in ZONES]
    json.dump(index, open(path_index, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(*sys.argv[1:5])
