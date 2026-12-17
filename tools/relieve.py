#!/usr/bin/env python3
"""Sombreado de relieve sin conexión: un .pmtiles por zona de tools/mapas.json, hecho con Copernicus DEM GLO-90.

Copernicus DEM (© DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, programa Copernicus de la UE y la
ESA) es de uso libre, también comercial, citando la fuente. Se baja de la copia pública de AWS Open Data, sin cuenta.
Por zona: mosaico de las hojas de 1° → Web Mercator con la resolución del zoom máximo → sombreado de GDAL (varias
luces) → gris donde el llano es blanco (la app lo pinta en modo «multiplicar»: el blanco no tapa nada) → teselas WebP
→ PMTiles. Las zonas son las de tools/mapas.json; zoom y tamaño máximo, los de tools/relieve.json. Lo usa
.github/workflows/relieve.yml, que lo sube a Hugging Face (repositorio «repo» de tools/relieve.json).

Uso: python3 tools/relieve.py [--zones MA-N,MA-S] [--out relieve] [--cache /tmp/dem]
Necesita gdal-bin (gdalbuildvrt, gdalwarp, gdaldem, gdal_translate, gdaladdo) y el paquete pmtiles de pip.
"""
import argparse, datetime, json, math, os, subprocess, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEM = 'https://copernicus-dem-90m.s3.amazonaws.com/'
EARTH = 2 * math.pi * 6378137  # ancho del mundo en Web Mercator (m)
# valor de un llano en el sombreado multidireccional de GDAL (luz a 45°): 255 × sen 45° ≈ 180
FLAT = 180
# exageración del relieve: con 120 m por píxel las laderas salen suaves y, sin ella, casi no se ven
EXAG = 2
QUALITY = 70  # WebP con pérdida: medido con teselas de prueba, ~4 KB por tesela de 256 px
LICENSE = 'Copernicus DEM GLO-90 · © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, Copernicus (UE y ESA)'


def run(*cmd):
    subprocess.run([str(c) for c in cmd], check=True, stdout=subprocess.DEVNULL)


def fetch(url, dest, tries=4):
    """Descarga con reintentos (la red de Actions a veces corta)."""
    for k in range(tries):
        try:
            tmp = dest.with_suffix('.part')
            with urllib.request.urlopen(url, timeout=120) as r, open(tmp, 'wb') as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
            tmp.rename(dest)
            return dest
        except OSError as e:
            if k == tries - 1:
                raise
            print(f'  reintento {k + 1} de {url}: {e}', flush=True)
            time.sleep(5 * (k + 1))


def sheet(lat, lon):
    """Nombre de la hoja de 1° de Copernicus cuya esquina suroeste es (lat, lon)."""
    return f"Copernicus_DSM_COG_30_{'N' if lat >= 0 else 'S'}{abs(lat):02d}_00_{'E' if lon >= 0 else 'W'}{abs(lon):03d}_00_DEM"


def merc(lon, lat):
    x = lon * EARTH / 360
    y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * EARTH / (2 * math.pi)
    return x, y


def shade(code, vrt, bbox, maxzoom, minzoom, out, work):
    """Del mosaico vrt al .pmtiles de la zona con zoom de minzoom a maxzoom."""
    w, s, e, n = bbox
    res = EARTH / 256 / 2 ** maxzoom
    # encuadre en la rejilla de teselas del zoom máximo, para que no se remuestree otra vez al teselar
    snap = lambda v, up: (math.ceil if up else math.floor)((v + EARTH / 2) / (res * 256)) * res * 256 - EARTH / 2
    (x0, y0), (x1, y1) = merc(w, s), merc(e, n)
    x0, y0, x1, y1 = snap(x0, False), snap(y0, False), snap(x1, True), snap(y1, True)
    dem, hs, mb = (work / f'{code}.{x}' for x in ('dem.tif', 'hs.tif', 'mbtiles'))
    mb.unlink(missing_ok=True)
    # fuera de las hojas (mar) queda a 0 m: llano, sin sombra
    run('gdalwarp', '-q', '-overwrite', '-t_srs', 'EPSG:3857', '-te', x0, y0, x1, y1, '-tr', res, res, '-r', 'bilinear',
        '-ot', 'Float32', '-wo', 'INIT_DEST=0', '-co', 'COMPRESS=DEFLATE', '-co', 'TILED=YES', vrt, dem)
    # en Mercator los metros del plano se estiran 1/cos(lat): se compensa para no aplanar el relieve (y se exagera EXAG)
    z = EXAG / math.cos(math.radians((s + n) / 2))
    run('gdaldem', 'hillshade', '-q', '-multidirectional', '-compute_edges', '-z', f'{z:.3f}', dem, hs)
    # llano = FLAT en el sombreado de GDAL con luz a 45°: se lleva a blanco; las sombras quedan en gris
    run('gdal_translate', '-q', '-of', 'MBTILES', '-b', 1, '-b', 1, '-b', 1, '-scale', 0, FLAT, 0, 255,
        '-co', 'TILE_FORMAT=WEBP', '-co', f'QUALITY={QUALITY}', '-co', f'NAME=Relieve {code}', '-co', 'TYPE=overlay', hs, mb)
    run('gdaladdo', '-q', '-r', 'average', mb, *[2 ** k for k in range(1, maxzoom - minzoom + 1)])
    dest = out / f'{code}.pmtiles'
    dest.unlink(missing_ok=True)
    run('pmtiles-convert', mb, dest)
    for f in (dem, hs, mb):
        f.unlink(missing_ok=True)
    return dest


def zone(code, info, cfg, sheets, cache, out, work):
    """Sombreado de una zona (bajando el zoom si pasa de cfg maxMB); devuelve su ficha para index.json o None si es todo mar."""
    w, s, e, n = info['bbox']
    names = [sheet(la, lo) for la in range(math.floor(s), math.ceil(n)) for lo in range(math.floor(w), math.ceil(e))]
    names = [x for x in names if x in sheets]
    if not names:
        print(f'{code}: todo mar, sin relieve', flush=True)
        return None
    files = [cache / f'{x}.tif' if (cache / f'{x}.tif').exists() else fetch(f'{DEM}{x}/{x}.tif', cache / f'{x}.tif') for x in names]
    vrt = work / f'{code}.vrt'
    run('gdalbuildvrt', '-q', vrt, *files)
    for maxzoom in range(cfg['maxzoom'], cfg['minzoom'] - 1, -1):
        dest = shade(code, vrt, (w, s, e, n), maxzoom, cfg['minzoom'], out, work)
        size = dest.stat().st_size
        if size <= cfg['maxMB'] * 1e6:
            break
        print(f'{code}: {size / 1e6:.1f} MB con zoom {maxzoom}, se baja uno', flush=True)
    vrt.unlink(missing_ok=True)
    size = dest.stat().st_size
    print(f'{code}: {len(names)} hojas, zoom {maxzoom}, {size / 1e6:.1f} MB', flush=True)
    return {'name': info['name'], 'country': info.get('country', code), 'file': dest.name, 'bytes': size, 'maxzoom': maxzoom, 'bbox': info['bbox']}


def main():
    maps, cfg = (json.loads((ROOT / f'tools/{f}.json').read_text()) for f in ('mapas', 'relieve'))
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--zones', help='zonas separadas por comas; vale el principio del nombre (US- = todas las de EE. UU.; por defecto, todas)')
    ap.add_argument('--out', default='relieve')
    ap.add_argument('--cache', default='/tmp/dem')
    a = ap.parse_args()
    out, cache, work = Path(a.out), Path(a.cache), Path(a.cache) / 'work'
    for d in (out, cache, work):
        d.mkdir(parents=True, exist_ok=True)
    lst = cache / 'tileList.txt'
    if not lst.exists():
        fetch(DEM + 'tileList.txt', lst)
    sheets = set(lst.read_text().split())
    pre = tuple(a.zones.split(',')) if a.zones else ('',)
    zones = {k: v for k, v in maps['countries'].items() if k.startswith(pre)}
    if not zones:
        sys.exit(f'Ninguna zona empieza por {a.zones}')
    index = {}
    for code, info in zones.items():
        item = zone(code, info, cfg, sheets, cache, out, work)
        if item:
            index[code] = item
    (out / 'index.json').write_text(json.dumps({
        'generated': datetime.date.today().isoformat(), 'source': 'Copernicus DEM GLO-90 (AWS Open Data)',
        'url': 'https://registry.opendata.aws/copernicus-dem/', 'license': LICENSE, 'countries': index}, ensure_ascii=False, indent=1))
    total = sum(x['bytes'] for x in index.values())
    print(f'Total: {len(index)} zonas, {total / 1e6:.0f} MB')


if __name__ == '__main__':
    sys.exit(main())
