#!/usr/bin/env python3
"""Cambios recientes en las recomendaciones de viaje oficiales, para avisar en la app (En ruta y Panel).

Fuentes (gratis y sin clave):
- MAEC (Ministerio de Asuntos Exteriores de España): fecha de «Última actualización» de cada ficha y una huella del
  texto de sus recomendaciones (de «Notas importantes» a «Más información», sin menús ni la fecha de «vigentes a»).
  No se guarda su texto: solo la fecha, la huella y el enlace.
- FCDO (Ministerio de Exteriores del Reino Unido), API de contenidos de GOV.UK: fecha del último cambio importante
  (public_updated_at; las correcciones menores no la cambian) y su nota de una línea. Licencia Open Government
  Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
- Departamento de Estado de EE. UU. (dominio público): nivel de la recomendación (RSS de travel.state.gov) y alertas
  de seguridad de cada embajada (RSS de <país>.usembassy.gov), las de los últimos US_DAYS días.

Ninguna deja que la app la lea desde el navegador con garantías (CORS), así que el workflow Seguridad la baja cada
6 horas y sube el resultado a Hugging Face (Laranxo/viajar-avisos/seguridad.json), donde la app lo lee.
Con --prev (el seguridad.json publicado) compara: si cambia la huella del MAEC sin cambiar su fecha, el cambio cuenta
desde hoy; y escribe --issue con las fichas del MAEC que cambiaron, para revisar el resumen de data/db.json.
Si falla una fuente, se queda lo anterior. Si cambia a la vez más de la mitad de las huellas, es la web la que ha
cambiado de formato: se guardan las nuevas sin avisar.

Salida: {"v": 1, "at": ISO, "c": {"AL": {"maec": {"d", "h", "u"}, "fcdo": {"d", "n", "u"}, "us": {"d", "l", "u"},
         "usa": [{"d", "t", "u"}]}}}
Uso: python tools/seguridad_cambios.py --out avisos/seguridad.json [--prev viejo.json] [--issue cambios.md]
"""
import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

UA = 'xeito-overland-seguridad'
US_DAYS = 14  # alertas de embajada: las de las últimas 2 semanas (la app enseña las de 7 días)
US_MAX = 5  # como mucho, por país
MAEC_BASE = 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/'
MAEC_INDEX = MAEC_BASE + 'Recomendaciones-de-viaje.aspx'
FCDO_API = 'https://www.gov.uk/api/content/foreign-travel-advice/'
US_RSS = 'https://travel.state.gov/_res/rss/TAsTWs.xml'
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

# país: (nombre en el MAEC, ruta en GOV.UK, códigos ISO3 que usa travel.state.gov, subdominio de la embajada de EE. UU.)
# Sin ficha propia: España en el MAEC, el Reino Unido en GOV.UK y EE. UU. en el Departamento de Estado. Kosovo va en la
# ficha de Serbia del MAEC. Andorra no tiene embajada de EE. UU. (la lleva la de España).
COUNTRIES = {
    'ES': (None, 'spain', ['esp'], 'es'), 'FR': ('Francia', 'france', ['fra'], 'fr'), 'PT': ('Portugal', 'portugal', ['prt'], 'pt'),
    'AD': ('Andorra', 'andorra', ['and'], None), 'IT': ('Italia', 'italy', ['ita'], 'it'), 'MA': ('Marruecos', 'morocco', ['mar'], 'ma'),
    'MR': ('Mauritania', 'mauritania', ['mrt'], 'mr'), 'DZ': ('Argelia', 'algeria', ['dza'], 'dz'), 'TN': ('Túnez', 'tunisia', ['tun'], 'tn'),
    'LY': ('Libia', 'libya', ['lby'], 'ly'), 'EG': ('Egipto', 'egypt', ['egy'], 'eg'), 'SI': ('Eslovenia', 'slovenia', ['svn'], 'si'),
    'HR': ('Croacia', 'croatia', ['hrv'], 'hr'), 'BA': ('Bosnia y Herzegovina', 'bosnia-and-herzegovina', ['bih'], 'ba'),
    'RS': ('Serbia', 'serbia', ['srb'], 'rs'), 'ME': ('Montenegro', 'montenegro', ['mne'], 'me'), 'XK': ('Serbia', 'kosovo', ['xkx', 'xks', 'kos'], 'xk'),
    'AL': ('Albania', 'albania', ['alb'], 'al'), 'MK': ('Macedonia del Norte', 'north-macedonia', ['mkd'], 'mk'),
    'BG': ('Bulgaria', 'bulgaria', ['bgr'], 'bg'), 'GR': ('Grecia', 'greece', ['grc'], 'gr'), 'TR': ('Turquía', 'turkey', ['tur'], 'tr'),
    'US': ('Estados Unidos', 'usa', [], None), 'CA': ('Canadá', 'canada', ['can'], 'ca'), 'MX': ('México', 'mexico', ['mex'], 'mx'),
    'GB': ('Reino Unido', None, ['gbr'], 'uk'), 'CH': ('Suiza', 'switzerland', ['che'], 'ch'), 'AT': ('Austria', 'austria', ['aut'], 'at'),
}


def get(url, tries=3, timeout=45):
    """Texto de una URL (None si no llega tras varios intentos: esa fuente se queda como estaba)."""
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'es'}), timeout=timeout) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001 (red: se reintenta)
            if k == tries - 1:
                print('  falla', url, '·', e)
                return None
            time.sleep(5 * (k + 1))


def norm(s):
    """Sin tildes, en minúsculas y con espacios en lugar de + y -: para casar nombres de países."""
    s = unicodedata.normalize('NFKD', urllib.parse.unquote_plus(s or '')).encode('ascii', 'ignore').decode()
    return re.sub(r'[\s+\-_]+', ' ', s).strip().lower()


def text_of(page):
    """Texto visible de una página HTML, con los espacios juntos."""
    page = re.sub(r'(?is)<(script|style|noscript)\b.*?</\1>', ' ', page)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', page))).strip()


def maec_links(index):
    """{nombre normalizado: URL} de las fichas que enlaza la página índice del MAEC."""
    out = {}
    for href in re.findall(r'href="([^"]*Detalle-recomendaciones-de-viaje\.aspx\?trc=[^"]+)"', index or '', re.I):
        href = html.unescape(href)
        out.setdefault(norm(href.split('trc=', 1)[1]), urllib.parse.urljoin(MAEC_BASE, href))
    return out


def maec_parse(page):
    """(fecha de «Última actualización» AAAA-MM-DD, huella del texto) de una ficha; (None, None) si no se entiende."""
    txt = text_of(page)
    m = re.search(r'[ÚU]ltima actualizaci[óo]n(?: el)?:? (\d{1,2}) de (\w+) de (\d{4})', txt, re.I)
    if not m or m.group(2).lower() not in MESES:
        return None, None
    date = f'{m.group(3)}-{MESES.index(m.group(2).lower()) + 1:02d}-{int(m.group(1)):02d}'
    start = txt.find('Notas importantes')
    end = txt.find('Más información', start + 1) if start >= 0 else -1
    body = txt[start:end] if start >= 0 and end > start else txt[m.end():]
    body = re.sub(r'(?i)recomendaciones vigentes a [^.]*?\d{4}', '', body)  # cambia cada día
    return date, hashlib.sha1(body.encode()).hexdigest()[:12]


def fcdo(slug, fetch=get):
    """Último cambio importante de la ficha de GOV.UK: {"d", "n", "u"} o None."""
    raw = fetch(FCDO_API + slug)
    if not raw:
        return None
    j = json.loads(raw)
    d = (j.get('public_updated_at') or '')[:10]
    note = re.sub(r'\s+', ' ', (j.get('details') or {}).get('change_description') or '').strip()[:300]
    return {'d': d, 'n': note, 'u': 'https://www.gov.uk/foreign-travel-advice/' + slug} if d else None


def rss_items(raw):
    """[(título, enlace, fecha AAAA-MM-DD, categorías)] de un RSS; [] si no se entiende."""
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return []
    out = []
    for it in root.iter('item'):
        try:
            d = email.utils.parsedate_to_datetime((it.findtext('pubDate') or '').strip()).date().isoformat()
        except (TypeError, ValueError):
            continue
        out.append(((it.findtext('title') or '').strip(), (it.findtext('link') or '').strip(), d, [c.text or '' for c in it.findall('category')]))
    return out


def us_levels(raw):
    """{país: {"d", "l", "u"}} del RSS de recomendaciones del Departamento de Estado (el código ISO3 va en el enlace)."""
    by3 = {k3: c for c, x in COUNTRIES.items() for k3 in x[2]}
    out = {}
    for title, link, d, _ in rss_items(raw or ''):
        m = re.search(r'destination\.(\w+)\.html', link)
        lv = re.search(r'Level (\d)', title)
        c = m and by3.get(m.group(1).lower())
        if c and lv:
            out[c] = {'d': d, 'l': int(lv.group(1)), 'u': link}
    return out


def quick(url):
    """Un solo intento corto: las embajadas son muchas y, si una no contesta, no debe frenar a las demás."""
    return get(url, tries=1, timeout=20)


def us_alerts(sub, today, fetch=quick):
    """Alertas de la embajada de EE. UU. de los últimos US_DAYS días: [{"d", "t", "u"}] (None si no llega)."""
    raw = fetch(f'https://{sub}.usembassy.gov/category/alert/feed/') or fetch(f'https://{sub}.usembassy.gov/feed/')
    if raw is None:
        return None
    since = (today - dt.timedelta(days=US_DAYS)).isoformat()
    items = [(t, u, d) for t, u, d, cats in rss_items(raw) if d >= since and re.search(r'\balert\b', t + ' ' + ' '.join(cats), re.I)]
    return [{'d': d, 't': t[:200], 'u': u} for t, u, d in sorted(items, key=lambda x: x[2], reverse=True)[:US_MAX]]


def maec_date(prev, upd, h, today):
    """Fecha del último cambio de una ficha: la suya si es más nueva; hoy si cambió el texto y no la fecha."""
    if not prev:
        return upd
    if upd > prev['d']:
        return upd
    return today if prev.get('h') != h else prev['d']


def build(prev, today, fetch=get, pause=time.sleep, fast=quick):
    """Junta las tres fuentes (fast: la descarga de las embajadas); prev = lo publicado la vez anterior. Devuelve (países, fichas del MAEC que cambiaron, aviso)."""
    old = (prev or {}).get('c', {})
    out = {c: {k: v for k, v in old.get(c, {}).items()} for c in COUNTRIES}
    links = maec_links(fetch(MAEC_INDEX))
    pages, changed, note = {}, [], ''
    for c, (name, _, _, _) in COUNTRIES.items():
        if not name:
            continue
        url = links.get(norm(name)) or f'{MAEC_BASE}Detalle-recomendaciones-de-viaje.aspx?trc={urllib.parse.quote_plus(name)}'
        if url not in pages:
            raw = fetch(url)
            pages[url] = maec_parse(raw) if raw else (None, None)
            pause(0.5)
        upd, h = pages[url]
        if not upd:
            print('  MAEC sin fecha:', c, url)
            continue
        out[c]['maec'] = {'d': upd, 'h': h, 'u': url}
    seen = [c for c in out if 'maec' in out[c] and old.get(c, {}).get('maec')]
    moved = [c for c in seen if old[c]['maec'].get('h') != out[c]['maec']['h']]
    if seen and len(moved) * 2 > len(seen):  # la web ha cambiado de formato, no las fichas
        note = f'Cambian a la vez {len(moved)} de {len(seen)} huellas del MAEC: se toma como cambio de formato de la web.'
        for c in moved:
            out[c]['maec']['d'] = max(old[c]['maec']['d'], out[c]['maec']['d'])
    else:
        for c in out:
            if 'maec' in out[c]:
                p = old.get(c, {}).get('maec')
                out[c]['maec']['d'] = maec_date(p, out[c]['maec']['d'], out[c]['maec']['h'], today.isoformat())
                if p and out[c]['maec']['d'] != p['d']:
                    changed.append(c)
    for c, (_, slug, _, _) in COUNTRIES.items():
        if slug:
            f = fcdo(slug, fetch)
            if f:
                out[c]['fcdo'] = f
            pause(0.3)
    print('MAEC:', sum('maec' in v for v in out.values()), 'fichas')
    levels = us_levels(fetch(US_RSS))
    for c, v in levels.items():
        out[c]['us'] = v
    for c, (_, _, _, sub) in COUNTRIES.items():
        if sub:
            a = us_alerts(sub, today, fast)
            if a is not None:
                out[c]['usa'] = a
            pause(0.3)
    return {c: v for c, v in out.items() if v}, changed, note


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--out', required=True)
    a.add_argument('--prev', help='seguridad.json publicado (para comparar)')
    a.add_argument('--issue', help='dónde escribir las fichas del MAEC que cambiaron (si alguna)')
    o = a.parse_args()
    prev = None
    if o.prev and os.path.exists(o.prev):
        try:
            with open(o.prev) as fh:
                prev = json.load(fh)
        except ValueError:
            print('El seguridad.json anterior no se entiende: se empieza de cero')
    today = dt.datetime.now(dt.timezone.utc).date()
    data, changed, note = build(prev, today)
    os.makedirs(os.path.dirname(o.out) or '.', exist_ok=True)
    with open(o.out, 'w') as fh:
        json.dump({'v': 1, 'at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'c': data}, fh, ensure_ascii=False, separators=(',', ':'))
    n = {k: sum(k in v for v in data.values()) for k in ('maec', 'fcdo', 'us', 'usa')}
    print(f'{len(data)} países · MAEC {n["maec"]}, GOV.UK {n["fcdo"]}, EE. UU. {n["us"]} niveles y {n["usa"]} embajadas · {os.path.getsize(o.out)} bytes')
    if note:
        print(note)
    if o.issue and (changed or note):
        with open(o.issue, 'w') as fh:
            fh.write('Revisar el resumen de seguridad (tools/db_europa.py, db_america.py o db_gb_alpes.py → data/db.json):\n\n')
            fh.writelines(f'- {c}: ficha del MAEC cambiada ({data[c]["maec"]["d"]}) · {data[c]["maec"]["u"]}\n' for c in changed)
            if note:
                fh.write(f'\n{note}\n')
    if not n['maec'] and not n['fcdo']:
        sys.exit('No llegó ninguna ficha: algo falla en la red o en las fuentes')


if __name__ == '__main__':
    main()
