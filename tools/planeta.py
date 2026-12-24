#!/usr/bin/env python3
"""Vuelca por la salida estándar la última copia mundial de OpenStreetMap (planet.osm.pbf, unos 100 GB), sin guardarla:
en el disco de GitHub Actions no cabe, así que se filtra al vuelo (tools/sitios.sh).

Sale del almacén oficial de OpenStreetMap en Amazon (datos abiertos, gratis y sin cuenta:
https://registry.opendata.aws/osm/). Se pide por trozos, varios a la vez y en orden; el trozo que falla se repite.

Uso: python3 tools/planeta.py ultima        → escribe la clave de la última copia (planet/pbf/2026/planet-261214.osm.pbf)
     python3 tools/planeta.py CLAVE > ...   → vuelca esa copia
"""
import collections
import concurrent.futures
import datetime
import re
import sys
import time
import urllib.request

BUCKET = 'https://osm-planet-eu-central-1.s3.dualstack.eu-central-1.amazonaws.com/'
CHUNK = 32 << 20
WORKERS = 8  # trozos en memoria a la vez: 8 × 32 MB
TRIES = 8


def request(path, headers=None, method='GET'):
    return urllib.request.urlopen(urllib.request.Request(BUCKET + path, headers=headers or {}, method=method), timeout=120)


def latest(year=None):
    """Clave de la copia más reciente; en los primeros días de enero, la última del año anterior."""
    year = year or datetime.date.today().year
    for y in (year, year - 1):
        with request(f'?list-type=2&prefix=planet/pbf/{y}/') as r:
            keys = re.findall(r'<Key>(planet/pbf/\d+/planet-\d{6}\.osm\.pbf)</Key>', r.read().decode())
        if keys:
            return max(keys)
    raise SystemExit('No hay copias del planeta en ' + BUCKET)


def chunk(key, start, end):
    """Bytes start a end (sin incluirlo) de la copia, repitiendo si se corta."""
    for n in range(TRIES):
        try:
            with request(key, {'Range': f'bytes={start}-{end - 1}'}) as r:
                data = r.read()
            if len(data) == end - start:
                return data
            error = f'{len(data)} bytes de {end - start}'
        except OSError as e:
            error = e
        print(f'Trozo {start}: {error}', file=sys.stderr)
        time.sleep(min(60, 2 ** n))
    raise SystemExit(f'No se pudo bajar el trozo {start} de {key}')


def dump(key, out):
    with request(key, method='HEAD') as r:
        size = int(r.headers['Content-Length'])
    with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        starts, queue = iter(range(0, size, CHUNK)), collections.deque()
        while True:
            while len(queue) < WORKERS and (s := next(starts, None)) is not None:
                queue.append(pool.submit(chunk, key, s, min(size, s + CHUNK)))
            if not queue:
                break
            out.write(queue.popleft().result())


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    if sys.argv[1] == 'ultima':
        print(latest())
    else:
        dump(sys.argv[1], sys.stdout.buffer)
