#!/usr/bin/env python3
"""Lluvia, viento, sol y punto de rocío de cada estación climática, de NASA POWER (gratis, sin cuenta, dominio público).

Lee las estaciones de data/db.json («climate») y escribe tools/clima_power.json, que build_db.py añade a cada estación.
No hace falta correrlo a mano: lo lanza el workflow «Clima» (GitHub Actions) al cambiar este archivo y sube el resultado.
Las normales no cambian: basta con repetirlo al añadir o mover estaciones (las ya hechas se conservan).

Por mes, medias de 1991-2020 a partir de los datos diarios de la cuadrícula de NASA POWER (unos 50 km):
  prcp  lluvia total (mm)                PRECTOTCORR (MERRA-2 corregida con pluviómetros)
  rdays días con 1 mm o más              PRECTOTCORR
  wind  viento medio a 10 m (km/h)       WS10M
  wdays días con viento fuerte           WS10M_MAX ≥ 10,8 m/s (39 km/h, fuerza 6 de Beaufort)
  sun   radiación solar (kWh/m² al día)  ALLSKY_SFC_SW_DWN, igual a las horas de sol pico
  td    punto de rocío (°C)              T2MDEW, para el índice de calor (bochorno)
"""
import json, os, sys, time, urllib.request
from calendar import monthrange

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, 'tools', 'clima_power.json')
API = 'https://power.larc.nasa.gov/api/temporal/daily/point'
PARAMS = {'prcp': 'PRECTOTCORR', 'wind': 'WS10M', 'wmax': 'WS10M_MAX', 'sun': 'ALLSKY_SFC_SW_DWN', 'td': 'T2MDEW'}
Y0, Y1 = 1991, 2020
STRONG = 10.8  # m/s


def fetch(lat, lon):
    url = (f'{API}?parameters={",".join(PARAMS.values())}&community=RE&latitude={lat}&longitude={lon}'
           f'&start={Y0}0101&end={Y1}1231&format=JSON')
    for n in range(5):
        try:
            with urllib.request.urlopen(url, timeout=180) as r:
                return json.load(r)['properties']['parameter']
        except Exception as e:  # el servidor corta a veces: reintenta con espera creciente
            print(f'  intento {n + 1}: {e}', file=sys.stderr)
            time.sleep(15 * (n + 1))
    raise SystemExit(f'NASA POWER no responde para {lat},{lon}')


def monthly(p):
    """Medias por mes (0-11) con los días válidos de cada variable (NASA marca los huecos con -999)."""
    acc = [{k: [] for k in PARAMS} for _ in range(12)]
    for k, src in PARAMS.items():
        for day, x in p[src].items():
            if x is not None and x > -900:
                acc[int(day[4:6]) - 1][k].append(x)
    mean = lambda a: sum(a) / len(a)
    share = lambda a, f: sum(map(f, a)) / len(a)
    out = {k: [] for k in ('prcp', 'rdays', 'wind', 'wdays', 'sun', 'td')}
    for m, a in enumerate(acc):
        days = monthrange(2001, m + 1)[1] + (0.25 if m == 1 else 0)  # febrero, con los bisiestos
        out['prcp'].append(round(mean(a['prcp']) * days))
        out['rdays'].append(round(share(a['prcp'], lambda x: x >= 1) * days, 1))
        out['wind'].append(round(mean(a['wind']) * 3.6, 1))
        out['wdays'].append(round(share(a['wmax'], lambda x: x >= STRONG) * days, 1))
        out['sun'].append(round(mean(a['sun']), 1))
        out['td'].append(round(mean(a['td']), 1))
    return out


def main():
    stations = json.load(open(os.path.join(ROOT, 'data', 'db.json'), encoding='utf-8'))['climate']
    old = json.load(open(DEST, encoding='utf-8'))['stations'] if os.path.exists(DEST) else {}
    res = {}
    for s in stations:
        at = f"{s['lat']},{s['lon']}"
        if old.get(s['id'], {}).get('at') == at:
            res[s['id']] = old[s['id']]
            continue
        print(s['id'], s['name'], file=sys.stderr)
        res[s['id']] = {'at': at, **monthly(fetch(s['lat'], s['lon']))}
    out = {'source': 'NASA POWER (Prediction Of Worldwide Energy Resources), datos diarios MERRA-2 y CERES',
           'url': 'https://power.larc.nasa.gov/docs/services/api/temporal/daily/', 'period': f'{Y0}-{Y1}',
           'generated': time.strftime('%Y-%m-%d'), 'stations': res}
    with open(DEST, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main()
