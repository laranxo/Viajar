#!/usr/bin/env python3
"""Incendios forestales recientes de Europa, norte de África y Oriente Próximo para En ruta.

Fuente: EFFIS (Sistema Europeo de Información sobre Incendios Forestales, Copernicus), áreas quemadas de la temporada
en curso, licencia CC BY 4.0 (https://forest-fire.emergency.copernicus.eu/about-effis/data-license). Su API no manda
cabeceras CORS, así que la app no puede pedirla desde el navegador: el workflow Incendios la baja cada 3 horas, se queda
con los de los últimos DAYS días y lo sube a Hugging Face (con CORS), donde la app lo lee.

Salida (incendios.json): {"at": ISO, "days": n, "src": url, "fires": [[lat, lon, ha, "AAAA-MM-DD", "país", "lugar"], ...]}
Cambios respecto a EFFIS (lo pide CC BY): solo el centro del área quemada, superficie redondeada y fecha sin hora.
Uso: python tools/incendios.py --out salida/incendios.json [--days 7]
"""
import argparse
import datetime as dt
import json
import os
import time
import urllib.request

API = 'https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/'
SRC = 'https://forest-fire.emergency.copernicus.eu/'
PAGE = 500


def get(url, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'xeito-overland-incendios'}), timeout=120) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001 (red: se reintenta)
            if k == tries - 1:
                raise
            print('Reintento por', e)
            time.sleep(10 * (k + 1))


def when(x):
    """Fecha del incendio: la última si sigue ardiendo (lastfiredate), si no la de inicio."""
    d = x.get('lastfiredate') or x.get('firedate')
    return dt.datetime.fromisoformat(d) if d else None


def fires(days, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    since, out, url = now - dt.timedelta(days=days), [], f'{API}?limit={PAGE}&ordering=-firedate'
    while url:
        page = get(url)
        rows = page.get('results') or []
        for x in rows:
            d, c = when(x), (x.get('centroid') or {}).get('coordinates')
            if not d or d < since or not c:
                continue
            place = ', '.join(v for v in (x.get('commune'), x.get('province')) if v and v != 'N.A.')
            out.append([round(c[1], 4), round(c[0], 4), round(float(x.get('area_ha') or 0)), d.date().isoformat(), x.get('country') or '', place])
        # va de la fecha de inicio más nueva a la más vieja: al pasar de la ventana, se para
        oldest = min((dt.datetime.fromisoformat(x['firedate']) for x in rows if x.get('firedate')), default=None)
        url = page.get('next') if oldest and oldest >= since else None
        if url:
            url = url.replace('http://', 'https://')
    return sorted(out, key=lambda f: f[3], reverse=True)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--out', required=True)
    a.add_argument('--days', type=int, default=7)
    o = a.parse_args()
    f = fires(o.days)
    os.makedirs(os.path.dirname(o.out) or '.', exist_ok=True)
    with open(o.out, 'w') as fh:
        json.dump({'at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'days': o.days, 'src': SRC, 'fires': f}, fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(f)} incendios en {o.days} días, {os.path.getsize(o.out)} bytes')


if __name__ == '__main__':
    main()
