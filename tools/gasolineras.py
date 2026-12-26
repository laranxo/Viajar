#!/usr/bin/env python3
"""Precio del gasóleo y la gasolina en cada gasolinera de España, Francia e Italia (D-11), de sus datos abiertos oficiales.

Las fuentes no dejan que la app las lea desde el navegador (sin CORS) o son ficheros grandes: el workflow Gasolineras
lo ejecuta cada día y sube un archivo pequeño por país a Hugging Face (Laranxo/viajar-avisos, gasolineras/XX.json).

    python tools/gasolineras.py --out gasolineras      # escribe gasolineras/ES.json, FR.json e IT.json

Formato de cada archivo: {"date": "AAAA-MM-DD", "src": clave de fuente, "s": [[lat, lon, gasóleo, gasolina, nombre, fecha], …]}
(precios en €/l o null si no lo vende; fecha del precio AAAA-MM-DD).
- ES: Ministerio para la Transición Ecológica (Geoportal de gasolineras), reutilización libre citando la fuente.
- FR: prix-carburants.gouv.fr (Ministère de l'Économie), Licence Ouverte 2.0.
- IT: Ministero delle Imprese e del Made in Italy (Osservaprezzi carburanti), IODL 2.0.
El Ministerio no suele contestar a los servidores de GitHub: la app le pide los de España directamente (js/pumpprices.js)
y este archivo es solo el respaldo.
Portugal (DGEG) no permite reutilizar sus precios fuera de uso personal y Austria (E-Control) solo da las 5 más baratas
por consulta: no se incluyen.
"""
import argparse, csv, io, json, os, sys, time, urllib.request, zipfile, datetime
import xml.etree.ElementTree as ET

MAX_AGE_DAYS = 14
UA = {"User-Agent": "Mozilla/5.0 (compatible; xeito-overland-datos)"}
ES_URL = "https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/"
FR_URL = "https://donnees.roulez-eco.fr/opendata/instantane"
IT_ANAG = "https://www.mimit.gov.it/images/exportCSV/anagrafica_impianti_attivi.csv"
IT_PREZZI = "https://www.mimit.gov.it/images/exportCSV/prezzo_alle_8.csv"


def get(url, tries=3):
    """Descarga con reintentos: un corte suelto no deja al país sin precios ese día."""
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read()
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(10 * (i + 1))


def num(s):
    """«1,459», «1.459» o «1459» (milésimas, en el formato antiguo francés) → 1.459; vacío o 0 → None."""
    try:
        v = float(str(s).strip().replace(",", "."))
    except ValueError:
        return None
    if v > 10:
        v /= 1000
    return round(v, 3) if 0.3 < v < 5 else None


def row(lat, lon, diesel, petrol, name, date):
    """Una gasolinera, o None si no tiene sitio o precio."""
    try:
        lat, lon = round(float(str(lat).replace(",", ".")), 5), round(float(str(lon).replace(",", ".")), 5)
    except ValueError:
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0) or (diesel is None and petrol is None):
        return None
    return [lat, lon, diesel, petrol, " ".join(str(name or "").split())[:60], date]


def spain():
    j = json.loads(get(ES_URL))
    d = datetime.datetime.strptime(j["Fecha"].split()[0], "%d/%m/%Y").date().isoformat()
    out = [row(x.get("Latitud"), x.get("Longitud (WGS84)"), num(x.get("Precio Gasoleo A")), num(x.get("Precio Gasolina 95 E5")),
               f'{x.get("Rótulo", "")} {x.get("Localidad", "").title()}', d) for x in j["ListaEESSPrecio"] if x.get("Tipo Venta") != "R"]  # R: venta restringida (solo socios)
    return d, out


def france():
    z = zipfile.ZipFile(io.BytesIO(get(FR_URL)))
    root = ET.fromstring(z.read(z.namelist()[0]))
    out, last = [], ""
    for p in root.iter("pdv"):
        prices = {}
        for pr in p.iter("prix"):
            nom, maj = pr.get("nom"), (pr.get("maj") or "")[:10]
            if nom in ("Gazole", "SP95", "E10") and (v := num(pr.get("valeur"))):
                prices.setdefault(nom, (v, maj))
        if not prices:
            continue
        diesel, petrol = prices.get("Gazole"), prices.get("SP95") or prices.get("E10")
        date = max(x[1] for x in prices.values())
        last = max(last, date)
        town = (p.findtext("ville") or "").strip().title()
        # latitud y longitud en grados × 100 000
        out.append(row(float(p.get("latitude") or 0) / 1e5, float(p.get("longitude") or 0) / 1e5, diesel and diesel[0], petrol and petrol[0],
                       f'{(p.findtext("adresse") or "").strip()} {town}', date))
    return last, out


def italian_csv(raw):
    """Los CSV del MIMIT: una primera línea «Estrazione del …» y luego cabecera; separador «|» o «;»."""
    text = raw.decode("utf-8", "replace").splitlines()
    head = 1 if text and text[0].lower().startswith("estrazione") else 0
    sep = "|" if text[head].count("|") > text[head].count(";") else ";"
    return list(csv.DictReader(text[head:], delimiter=sep))


def italy():
    anag = {r["idImpianto"]: r for r in italian_csv(get(IT_ANAG))}
    best = {}
    for p in italian_csv(get(IT_PREZZI)):
        a = anag.get(p.get("idImpianto"))
        v, desc = num(p.get("prezzo")), (p.get("descCarburante") or "").lower()
        k = {"gasolio": 1, "benzina": 2}.get(desc)  # columna de [anagrafica, gasóleo, gasolina, fecha]
        if not a or not v or not k:
            continue
        r = best.setdefault(p["idImpianto"], [a, None, None, ""])
        r[k] = v if r[k] is None else min(r[k], v)  # el autoservicio suele ser el más barato
        dt = p.get("dtComu", "")[:10]  # «18/12/2026 08:00:00»
        if "/" in dt:
            dd, mm, yy = dt.split("/")
            dt = f"{yy}-{mm}-{dd}"
        r[3] = max(r[3], dt)
    out = [row(a.get("Latitudine"), a.get("Longitudine"), di, pe, f'{a.get("Bandiera", "")} {a.get("Comune", "").title()}', dt)
           for a, di, pe, dt in best.values()]
    return max((x[5] for x in out if x), default=""), out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="gasolineras")
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    ok = 0
    for c, fn, src in (("ES", spain, "miteco_eess"), ("FR", france, "prix_carb"), ("IT", italy, "mimit_carb")):
        try:
            date, rows = fn()
            # precios sin actualizar en semanas (gasolineras cerradas o que dejaron de informar) no cuentan
            old = (datetime.date.fromisoformat(date) - datetime.timedelta(days=MAX_AGE_DAYS)).isoformat()
            rows = [r for r in rows if r and r[5] >= old]
            if len(rows) < 1000:
                raise ValueError(f"solo {len(rows)} gasolineras")
        except Exception as e:  # un país que falla no impide los demás; su archivo anterior sigue publicado
            print(f"{c}: FALLO {e}", file=sys.stderr)
            continue
        with open(os.path.join(args.out, f"{c}.json"), "w", encoding="utf-8") as f:
            json.dump({"date": date, "src": src, "s": rows}, f, ensure_ascii=False, separators=(",", ":"))
        ok += 1
        print(f"{c}: {len(rows)} gasolineras, {date}; ejemplo {rows[0]}")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
