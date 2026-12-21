#!/usr/bin/env python3
"""Mapa ligero sin conexión de los países que Natural Earth 1:10m deja sin carreteras (Andorra y los microestados), de OpenStreetMap.

Natural Earth no tiene ninguna carretera de Andorra a escala 1:10m, así que su paquete se hace con las carreteras
principales (motorway, trunk, primary → clase 1; secondary → 2; tertiary → 3) y las poblaciones (city, town, village)
de OpenStreetMap, pedidas una vez a la API de Overpass (gratis, sin cuenta). Licencia ODbL: el paquete y su entrada en
data/offline/index.json llevan la atribución, que la app enseña en la lista y en el mapa.

El contenedor de Claude no siempre llega a Overpass, así que lo corre el workflow «Mapa ligero» (.github/workflows/mapa-ligero.yml)
y sube el resultado a la misma rama. Uso: python3 tools/mapa_ligero_osm.py [data/offline [AD LI …]]
"""
import datetime, json, os, sys, time, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_offline import simplify, TOL  # misma simplificación que el resto de zonas

ZONES = {"AD": "Andorra", "LI": "Liechtenstein", "MC": "Mónaco", "SM": "San Marino"}  # zona (código ISO del país): nombre
SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]
CLASS = {"motorway": 1, "trunk": 1, "primary": 1, "secondary": 2, "tertiary": 3}
SOURCE = "OpenStreetMap vía Overpass API (ODbL · © colaboradores de OpenStreetMap)"
LICENSE = "ODbL · © colaboradores de OpenStreetMap"


def query(iso):
    q = f"""[out:json][timeout:120];area["ISO3166-1"="{iso}"][admin_level=2]->.a;
(way["highway"~"^({'|'.join(CLASS)})$"](area.a);node["place"~"^(city|town|village)$"](area.a););out geom tags;"""
    body = urllib.parse.urlencode({"data": q}).encode()
    for attempt in range(3):
        for url in SERVERS:
            try:
                req = urllib.request.Request(url, body, {"User-Agent": "xeito-overland-mapa-ligero/1.0"})
                with urllib.request.urlopen(req, timeout=180) as r:
                    data = json.load(r)
                # con el servidor saturado, Overpass responde 200 sin datos y con «remark»: vale como fallo
                if data.get("remark") or not any(e["type"] == "way" for e in data.get("elements", [])):
                    raise ValueError(data.get("remark") or "respuesta sin carreteras")
                return data
            except Exception as e:  # servidor ocupado o caído: se prueba el siguiente
                print("  ", url, e)
        time.sleep(30 * (attempt + 1))
    raise SystemExit(f"Overpass no respondió para {iso}")


def pack(iso, name, data, day):
    roads, towns = [], []
    for e in data["elements"]:
        tags = e.get("tags", {})
        if e["type"] == "way" and e.get("geometry"):
            pts = simplify([(round(p["lon"], 3), round(p["lat"], 3)) for p in e["geometry"]], TOL)
            roads.append([CLASS[tags["highway"]], [list(p) for p in pts]])
        elif e["type"] == "node" and tags.get("name"):
            try: pop = int(str(tags.get("population", "0")).replace(".", "").replace(" ", ""))
            except ValueError: pop = 0
            towns.append([tags["name"], round(e["lon"], 3), round(e["lat"], 3), pop])
    if not roads:
        raise SystemExit(f"{iso}: Overpass no devolvió carreteras")
    towns.sort(key=lambda t: (-t[3], t[0]))
    xs = [p[0] for _, ln in roads for p in ln]; ys = [p[1] for _, ln in roads for p in ln]
    return {"zone": iso, "name": name, "bbox": [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)],
            "roads": roads, "towns": towns, "source": f"{SOURCE}, consultado el {day}", "license": LICENSE}


def main(out_dir="data/offline", *only):
    """Rehace las zonas pedidas (todas si no se nombra ninguna). Una que falla no impide guardar las demás."""
    day = datetime.date.today().isoformat()
    path_index = os.path.join(out_dir, "index.json")
    index = json.load(open(path_index))
    failed = []
    for iso, name in ZONES.items():
        if only and iso not in only:
            continue
        try:
            p = pack(iso, name, query(iso), day)
        except SystemExit as e:
            print(e); failed.append(iso); continue
        path = os.path.join(out_dir, iso + ".json")
        json.dump(p, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
        entry = {"zone": iso, "name": name, "bbox": p["bbox"], "file": f"data/offline/{iso}.json", "bytes": os.path.getsize(path),
                 "roads": len(p["roads"]), "towns": len(p["towns"]), "license": LICENSE}
        index = [z for z in index if z["zone"] != iso] + [entry]
        print(iso, entry["roads"], "carreteras", entry["towns"], "poblaciones", entry["bytes"] // 1024, "KB")
    json.dump(index, open(path_index, "w"), ensure_ascii=False, indent=1)
    if failed:
        raise SystemExit("Sin hacer: " + ", ".join(failed))


if __name__ == "__main__":
    main(*sys.argv[1:])
