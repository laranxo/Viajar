#!/usr/bin/env python3
"""Escribe la descripción (README.md, la «dataset card») de los dos repositorios de datos de Hugging Face
de la app: los mapas (tools/mapas.json) y el relieve (tools/relieve.json). La lista de países y zonas sale de
tools/mapas.json y los nombres de data/db.json, así que la descripción no se queda vieja al añadir países:
el workflow «Fichas HF» la vuelve a subir cada vez que cambian las zonas.

Uso: python3 tools/hf_fichas.py --out DIR   → DIR/mapas/README.md y DIR/relieve/README.md
"""
import argparse
import json
import os
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = 'Xeito Overland'
APP_URL = 'https://laranxo.github.io/Viajar/'
REPO_URL = 'https://github.com/laranxo/viajar'
# las regiones de data/db.json, agrupadas como se cuentan al usuario
GROUPS = OrderedDict([
    ('Europa', ('europa', 'ue', 'resto_europa', 'este')),
    ('Balcanes y Turquía', ('balcanes', 'turquia')),
    ('Norte de África', ('norte_africa',)),
    ('Cáucaso y Asia central', ('ruta_seda',)),
    ('Oriente Medio', ('oriente_medio',)),
    ('Subcontinente indio', ('subcontinente',)),
    ('Sudeste asiático', ('sudeste_asiatico',)),
    ('Asia', ('asia',)),
    ('Norteamérica', ('america',)),
])


def load(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as f:
        return json.load(f)


def coverage(mapas, names):
    """Países con sus zonas, agrupados por región: [(grupo, [(código, nombre, [zonas])])]."""
    by_country = OrderedDict()
    for zone, z in mapas['countries'].items():
        by_country.setdefault(z.get('country', zone), []).append(zone)
    unknown = [c for c in by_country if c not in names]
    if unknown:
        raise SystemExit('Países de tools/mapas.json sin nombre en data/db.json: ' + ', '.join(unknown))
    out = []
    for group, regions in GROUPS.items():
        rows = [(c, names[c]['name'], sorted(zs)) for c, zs in by_country.items() if names[c].get('region') in regions]
        if rows:
            out.append((group, sorted(rows, key=lambda r: r[1])))
    listed = {c for _, rows in out for c, _, _ in rows}
    missing = [c for c in by_country if c not in listed]
    if missing:
        raise SystemExit('Países sin grupo en tools/hf_fichas.py (región nueva en data/db.json): ' + ', '.join(missing))
    return out


def coverage_md(cov):
    countries = sum(len(rows) for _, rows in cov)
    zones = sum(len(zs) for _, rows in cov for _, _, zs in rows)
    lines = [f'**{countries} países en {zones} zonas:**', '']
    for group, rows in cov:
        items = [name + (f' ({len(zs)} zonas)' if len(zs) > 1 else '') for _, name, zs in rows]
        lines.append(f'- **{group}**: ' + ', '.join(items) + '.')
    return '\n'.join(lines), countries, zones


def summary(cov):
    return ', '.join(g for g, _ in cov[:-1]) + ' y ' + cov[-1][0] if len(cov) > 1 else cov[0][0]


def front(license_, title, tags):
    # viewer: false oculta la tabla «Dataset Viewer», que no sirve para archivos de mapa
    return '\n'.join(['---', f'license: {license_}', f'pretty_name: {title}', 'viewer: false', 'tags:',
                      *[f'- {t}' for t in tags], '---', ''])


def top_zoom(mapas):
    return max([mapas['maxzoom']] + [z.get('maxzoom', 0) for z in mapas['countries'].values()])


def card_mapas(mapas, cov):
    md, n, z = coverage_md(cov)
    title = f'{APP} · mapas sin conexión'
    return front('odbl', title, ['pmtiles', 'openstreetmap', 'maps', 'offline']) + f"""
# {title}

Mapas vectoriales PMTiles por país o zona que descarga la app [{APP}]({APP_URL}), una aplicación web gratuita
para planificar viajes overland en camión, furgoneta, autocaravana, coche, moto o bici. Cada usuario baja en
su móvil solo las zonas de su ruta y así tiene el mapa **sin conexión**. Cubren {summary(cov)}.

{md}

Son recortes del [mapa base diario de Protomaps](https://docs.protomaps.com/basemaps/downloads), hechos a
partir de OpenStreetMap. Cada zona pesa como mucho {mapas['maxMB']} MB: si no cabe, se le baja el zoom máximo
(entre {mapas['minzoom']} y {top_zoom(mapas)}).

- `index.json`: lista de zonas (nombre, país, archivo, tamaño en bytes, zoom máximo y bbox) y la fecha de la copia.
- `*.pmtiles`: un archivo por zona.

Los genera y sube automáticamente el workflow `.github/workflows/mapas.yml` del repositorio
[laranxo/viajar]({REPO_URL}), según `tools/mapas.json`. No se editan a mano. Cada subida sustituye a la anterior
y el historial se compacta para no acumular copias viejas. Esta descripción la escribe `tools/hf_fichas.py`.

Datos © colaboradores de OpenStreetMap, licencia [ODbL](https://www.openstreetmap.org/copyright).
Mapa base de [Protomaps](https://protomaps.com).
"""


def card_relieve(relieve, cov):
    md, n, z = coverage_md(cov)
    title = f'{APP} · relieve sin conexión'
    return front('other', title, ['pmtiles', 'elevation', 'hillshade', 'copernicus-dem', 'offline']) + f"""
# {title}

Sombreado del relieve en PMTiles (imágenes) por país o zona que descarga la app [{APP}]({APP_URL}) para ver
montañas y valles en el mapa **sin conexión**. Las zonas son las mismas que las de los mapas
([Laranxo/viajar-mapas](https://huggingface.co/datasets/Laranxo/viajar-mapas)) y cubren {summary(cov)}.

{md}

Hecho con el modelo digital de elevaciones Copernicus DEM GLO-90 (celdas de unos 90 m), de la
[copia pública de AWS Open Data](https://registry.opendata.aws/copernicus-dem/). Zoom {relieve['minzoom']} a {relieve['maxzoom']};
cada zona pesa como mucho {relieve['maxMB']} MB (si no cabe, se baja el zoom máximo).

- `index.json`: lista de zonas (nombre, archivo, tamaño en bytes, zoom máximo y bbox).
- `*.pmtiles`: un archivo por zona.

Los genera y sube automáticamente el workflow `.github/workflows/relieve.yml` del repositorio
[laranxo/viajar]({REPO_URL}) con `tools/relieve.py`. No se editan a mano. Esta descripción la escribe
`tools/hf_fichas.py`.

Fuente: © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, suministrado en el marco del
programa Copernicus de la Unión Europea (ESA). Uso libre citando la fuente.
"""


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--out', required=True, help='carpeta donde escribir mapas/README.md y relieve/README.md')
    a = ap.parse_args()
    mapas, relieve = load('tools/mapas.json'), load('tools/relieve.json')
    cov = coverage(mapas, load('data/db.json')['countries'])
    for name, repo, text in (('mapas', mapas['repo'], card_mapas(mapas, cov)),
                             ('relieve', relieve['repo'], card_relieve(relieve, cov))):
        os.makedirs(os.path.join(a.out, name), exist_ok=True)
        with open(os.path.join(a.out, name, 'README.md'), 'w', encoding='utf-8') as f:
            f.write(text)
        print(f'{repo}: {a.out}/{name}/README.md')


if __name__ == '__main__':
    main()
