#!/usr/bin/env python3
"""Lluvia, viento, sol y punto de rocío de cada estación climática, de NASA POWER (gratis, sin cuenta, dominio público).

Lee las estaciones de data/db.json («climate») y las nuevas de tools/estaciones.py, y escribe tools/clima_power.json, que
build_db.py añade a cada estación. De las nuevas también lee las máximas y mínimas de su tabla de Wikipedia («wiki»).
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
import json, os, re, sys, time, urllib.parse, urllib.request
from calendar import monthrange
from estaciones import STATIONS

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


MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
WIKI = 'https://en.wikipedia.org/w/index.php?action=raw&title='
WIKI_V = 2  # súbelo para volver a leer las tablas de Wikipedia
UA = {'User-Agent': 'ViajarApp/1.0 (https://github.com/laranxo/Viajar)'}


def wikitext(title):
    req = urllib.request.Request(WIKI + urllib.parse.quote(title.replace(' ', '_')), headers=UA)
    for n in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode('utf-8')
        except Exception as e:
            print(f'  Wikipedia {title}, intento {n + 1}: {e}', file=sys.stderr)
            time.sleep(5 * (n + 1))
    return ''


def weather_box(title, depth=0):
    """Primera tabla «Weather box» de la página (o de la plantilla que la incluye): máximas y mínimas medias por mes."""
    raw = wikitext(title)
    i = raw.lower().find('{{weather box')
    if i < 0:
        if depth > 1:
            return None
        m = re.search(r'\{\{\s*([^{}|\n]*(?:weatherbox|weather box|climate)[^{}|\n]*)\s*\}\}', raw, re.I)
        return weather_box('Template:' + m.group(1).strip(), depth + 1) if m else None
    box = raw[i:]
    j = box.lower().find('{{weather box', 5)
    box = box[:j] if j > 0 else box
    num = lambda k: (m := re.search(r'\|\s*' + k + r'\s*=\s*([−-]?[\d.]+)', box)) and float(m.group(1).replace('−', '-'))
    tmax, tmin = [num(f'{m} high C') for m in MONTHS], [num(f'{m} low C') for m in MONTHS]
    if None in tmax or None in tmin:  # las tablas de EE. UU. van en °F (la plantilla calcula los °C al mostrarla)
        f2c = lambda f: None if f is None else round((f - 32) * 5 / 9, 1)
        tmax, tmin = [f2c(num(f'{m} high F')) for m in MONTHS], [f2c(num(f'{m} low F')) for m in MONTHS]
    if None in tmax or None in tmin:
        return None
    loc = (re.search(r'\|\s*location\s*=\s*(.*)', box) or [None, ''])[1].strip()
    # periodo de las normales: en el nombre de la tabla o en sus fuentes (a menudo dentro de la cita)
    src = ' '.join([loc] + re.findall(r'\|\s*source(?: \d)?\s*=(.*)', box))
    per = re.search(r'((?:18|19|20)\d{2})\s*(?:[–-]|to|bis|a|à)\s*((?:19|20)\d{2})', src)
    return {'tmax': tmax, 'tmin': tmin, 'period': f'{per.group(1)}-{per.group(2)}' if per else '',
            'location': re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', loc)[:80]}


def main():
    stations = json.load(open(os.path.join(ROOT, 'data', 'db.json'), encoding='utf-8'))['climate']
    known = {s['id'] for s in stations}
    stations += [{'id': i, 'name': n, 'lat': la, 'lon': lo, 'wiki': w} for i, n, c, la, lo, w in STATIONS if i not in known]
    old = json.load(open(DEST, encoding='utf-8'))['stations'] if os.path.exists(DEST) else {}
    res = {}
    for s in stations:
        at = f"{s['lat']},{s['lon']}"
        prev = old.get(s['id'], {})
        if prev.get('at') == at and (not s.get('wiki') or prev.get('wiki', {}).get('v') == WIKI_V):
            res[s['id']] = prev
            continue
        print(s['id'], s['name'], file=sys.stderr)
        res[s['id']] = prev if prev.get('at') == at else {'at': at, **monthly(fetch(s['lat'], s['lon']))}
        if s.get('wiki'):
            box = weather_box(s['wiki'])
            print('  Wikipedia:', 'sin tabla' if not box else box['period'] or 'sin periodo', file=sys.stderr)
            if box:  # la dirección de la página de la ciudad, aunque la tabla venga de una plantilla
                res[s['id']]['wiki'] = {**box, 'v': WIKI_V, 'url': 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(s['wiki'].replace(' ', '_'))}
    out = {'source': 'NASA POWER (Prediction Of Worldwide Energy Resources), datos diarios MERRA-2 y CERES',
           'url': 'https://power.larc.nasa.gov/docs/services/api/temporal/daily/', 'period': f'{Y0}-{Y1}',
           'generated': time.strftime('%Y-%m-%d'), 'stations': res}
    with open(DEST, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main()
