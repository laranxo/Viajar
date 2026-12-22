#!/usr/bin/env python3
"""Cambios recientes en las recomendaciones de viaje oficiales, para avisar en la app (En ruta y Panel).

Fuentes (gratis y sin clave):
- MAEC (Ministerio de Asuntos Exteriores de España): fecha de «Última actualización» de cada ficha y una huella del
  texto de sus recomendaciones (de «Notas importantes» a «Más información», sin menús ni la fecha de «vigentes a»).
  No se guarda su texto: solo la fecha, la huella y el enlace.
- FCDO (Ministerio de Exteriores del Reino Unido), API de contenidos de GOV.UK: fecha del último cambio importante
  (public_updated_at; las correcciones menores no la cambian) y su nota de una línea. Licencia Open Government
  Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
- Departamento de Estado de EE. UU. (dominio público): nivel de la recomendación (RSS de travel.state.gov). Las alertas
  de cada embajada (<país>.usembassy.gov) no se pueden leer: sus webs rechazan las descargas automáticas (HTTP 403).

Ninguna deja que la app la lea desde el navegador con garantías (CORS), así que el workflow Seguridad la baja cada
6 horas y sube el resultado a Hugging Face (Laranxo/viajar-avisos/seguridad.json), donde la app lo lee.
Con --prev (el seguridad.json publicado) compara: si cambia la huella del MAEC sin cambiar su fecha, el cambio cuenta
desde hoy; y escribe --issue con las fichas del MAEC que cambiaron, para revisar el resumen de data/db.json.
Si falla una fuente, se queda lo anterior. Si cambia a la vez más de la mitad de las huellas, es la web la que ha
cambiado de formato: se guardan las nuevas sin avisar.

Salida: {"v": 1, "at": ISO, "c": {"AL": {"maec": {"d", "h", "u"}, "fcdo": {"d", "n", "u"}, "us": {"d", "l", "u"}}}}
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
MAEC_BASE = 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/'
MAEC_INDEX = MAEC_BASE + 'Recomendaciones-de-viaje.aspx'
FCDO_API = 'https://www.gov.uk/api/content/foreign-travel-advice/'
US_RSS = 'https://travel.state.gov/_res/rss/TAsTWs.xml'
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

# país: (nombre en la dirección de la ficha del MAEC, «trc=», sin tildes como las suyas; ruta en GOV.UK; códigos ISO3 de travel.state.gov)
# Sin ficha propia: España en el MAEC, el Reino Unido en GOV.UK y EE. UU. en el Departamento de Estado. Kosovo va en la
# ficha de Serbia del MAEC.
COUNTRIES = {
    'ES': (None, 'spain', ['esp']), 'FR': ('Francia', 'france', ['fra']), 'PT': ('Portugal', 'portugal', ['prt']),
    'AD': ('Andorra', 'andorra', ['and']), 'IT': ('Italia', 'italy', ['ita']), 'MA': ('Marruecos', 'morocco', ['mar']),
    'MR': ('Mauritania', 'mauritania', ['mrt']), 'DZ': ('Argelia', 'algeria', ['dza']), 'TN': ('Tunez', 'tunisia', ['tun']),
    'LY': ('Libia', 'libya', ['lby']), 'EG': ('Egipto', 'egypt', ['egy']), 'SI': ('Eslovenia', 'slovenia', ['svn']),
    'HR': ('Croacia', 'croatia', ['hrv']), 'BA': ('Bosnia y Herzegovina', 'bosnia-and-herzegovina', ['bih']),
    'RS': ('Serbia', 'serbia', ['srb']), 'ME': ('Montenegro', 'montenegro', ['mne']), 'XK': ('Serbia', 'kosovo', ['xkx', 'xks', 'kos']),
    'AL': ('Albania', 'albania', ['alb']), 'MK': ('Macedonia del Norte', 'north-macedonia', ['mkd']),
    'BG': ('Bulgaria', 'bulgaria', ['bgr']), 'GR': ('Grecia', 'greece', ['grc']), 'TR': ('Turquia', 'turkey', ['tur']),
    'US': ('Estados Unidos', 'usa', []), 'CA': ('Canada', 'canada', ['can']), 'MX': ('Mexico', 'mexico', ['mex']),
    'GB': ('Reino-Unido', None, ['gbr']), 'CH': ('Suiza', 'switzerland', ['che']), 'AT': ('Austria', 'austria', ['aut']),
    'DE': ('Alemania', 'germany', ['deu']), 'BE': ('Belgica', 'belgium', ['bel']), 'NL': ('Paises-Bajos', 'netherlands', ['nld']),
    'LU': ('Luxemburgo', 'luxembourg', ['lux']), 'DK': ('Dinamarca', 'denmark', ['dnk']), 'IE': ('Irlanda', 'ireland', ['irl']),
    'SE': ('Suecia', 'sweden', ['swe']), 'FI': ('Finlandia', 'finland', ['fin']), 'NO': ('Noruega', 'norway', ['nor']),
    'IS': ('Islandia', 'iceland', ['isl']), 'PL': ('Polonia', 'poland', ['pol']), 'CZ': ('Republica-checa', 'czech-republic', ['cze']),
    'SK': ('Eslovaquia', 'slovakia', ['svk']), 'HU': ('Hungria', 'hungary', ['hun']), 'LT': ('Lituania', 'lithuania', ['ltu']),
    'LV': ('Letonia', 'latvia', ['lva']), 'EE': ('Estonia', 'estonia', ['est']),
    'RO': ('Rumania', 'romania', ['rou']), 'MD': ('Moldavia', 'moldova', ['mda']), 'RU': ('Rusia', 'russia', ['rus']), 'BY': ('Bielorrusia', 'belarus', ['blr']), 'UA': ('Ucrania', 'ukraine', ['ukr']), 'CY': ('Chipre', 'cyprus', ['cyp']),
    'MT': ('Malta', 'malta', ['mlt']), 'LI': ('Liechtenstein', 'liechtenstein', ['lie']), 'MC': ('Monaco', 'monaco', ['mco']),
    'SM': ('San-Marino', 'san-marino', ['smr']),
    'JP': ('Japon', 'japan', ['jpn']), 'KR': ('Corea', 'south-korea', ['kor']),
    'GE': ('Georgia', 'georgia', ['geo']), 'AM': ('Armenia', 'armenia', ['arm']), 'AZ': ('Azerbaiyan', 'azerbaijan', ['aze']),
    'KZ': ('Kazajstan', 'kazakhstan', ['kaz']), 'UZ': ('Uzbekistan', 'uzbekistan', ['uzb']), 'KG': ('Kirguistan', 'kyrgyzstan', ['kgz']),
    'TJ': ('Tayikistan', 'tajikistan', ['tjk']), 'TM': ('Turkmenistan', 'turkmenistan', ['tkm']),
    'MN': ('Mongolia', 'mongolia', ['mng']), 'IR': ('Iran', 'iran', ['irn']),
    'JO': ('Jordania', 'jordan', ['jor']), 'SA': ('Arabia-Saudi', 'saudi-arabia', ['sau']),
    'AE': ('Emiratos-Arabes-Unidos', 'united-arab-emirates', ['are']), 'OM': ('Oman', 'oman', ['omn']),
    'IN': ('India', 'india', ['ind']), 'NP': ('Nepal', 'nepal', ['npl']), 'PK': ('Pakistan', 'pakistan', ['pak']),
    'TH': ('Tailandia', 'thailand', ['tha']), 'MY': ('Malasia', 'malaysia', ['mys']), 'LA': ('Laos', 'laos', ['lao']),
    'KH': ('Camboya', 'cambodia', ['khm']), 'VN': ('Vietnam', 'vietnam', ['vnm']), 'ID': ('Indonesia', 'indonesia', ['idn']),
    'CN': ('China', 'china', ['chn']),
    'KW': ('Kuwait', 'kuwait', ['kwt']), 'QA': ('Catar', 'qatar', ['qat']), 'BH': ('Bahrein', 'bahrain', ['bhr']),
    'LB': ('Libano', 'lebanon', ['lbn']), 'IL': ('Israel', 'israel', ['isr']), 'IQ': ('Irak', 'iraq', ['irq']),
    'SY': ('Siria', 'syria', ['syr']), 'YE': ('Yemen', 'yemen', ['yem']),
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
    """(fecha de «Última actualización» AAAA-MM-DD, huella del texto o None) de una ficha; (None, None) si no se entiende."""
    txt = text_of(page)
    m = re.search(r'[ÚU]ltima actualizaci[óo]n(?: el)?:? (\d{1,2}) de (\w+) de (\d{4})', txt, re.I)
    if not m or m.group(2).lower() not in MESES:
        return None, None
    date = f'{m.group(3)}-{MESES.index(m.group(2).lower()) + 1:02d}-{int(m.group(1)):02d}'
    low = txt.lower()
    start = low.find('notas importantes')
    end = low.find('más información', start + 1) if start >= 0 else -1
    if start < 0 or end <= start:  # sin sus apartados, la huella cogería menús y noticias: solo la fecha
        return date, None
    body = re.sub(r'(?i)recomendaciones vigentes a [^.]*?\d{4}', '', txt[start:end])  # cambia cada día
    return date, hashlib.sha1(body.encode()).hexdigest()[:12]


def fcdo(slug, fetch=get):
    """Último cambio importante de la ficha de GOV.UK: {"d", "n", "u"} o None."""
    raw = fetch(FCDO_API + slug)
    if not raw:
        return None
    try:
        j = json.loads(raw)
        d = str(j.get('public_updated_at') or '')[:10]
        note = re.sub(r'\s+', ' ', str((j.get('details') or {}).get('change_description') or '')).strip()[:300]
    except (ValueError, AttributeError):  # una página de error en lugar de JSON: se queda lo anterior
        print('  GOV.UK no es JSON:', slug)
        return None
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', d):
        return None
    return {'d': d, 'n': note, 'u': 'https://www.gov.uk/foreign-travel-advice/' + slug}


def rss_date(s):
    """AAAA-MM-DD de la fecha de un RSS, con hora («Fri, 18 Dec 2026 10:00:00 GMT») o sin ella, como travel.state.gov."""
    s = (s or '').strip()
    try:
        return email.utils.parsedate_to_datetime(s).date().isoformat()
    except (TypeError, ValueError):
        pass
    try:
        return dt.datetime.strptime(re.sub(r'^\w+,\s*', '', s), '%d %b %Y').date().isoformat()
    except ValueError:
        return None


def rss_items(raw):
    """[(título, enlace, fecha AAAA-MM-DD, {dominio: categoría})] de un RSS; None si no es un RSS (p. ej. una página de error)."""
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        return None
    if root.tag != 'rss' and not root.tag.endswith('feed'):
        return None
    out = []
    for it in root.iter('item'):
        d = rss_date(it.findtext('pubDate'))
        if not d:
            continue
        out.append(((it.findtext('title') or '').strip(), (it.findtext('link') or '').strip(), d, {c.get('domain', ''): (c.text or '').strip() for c in it.findall('category')}))
    return out


# Códigos FIPS que usa el RSS del Departamento de Estado en <category domain="Country-Tag"> y nombre en inglés del título
US_TAG = {'ES': 'SP', 'FR': 'FR', 'PT': 'PO', 'AD': 'AN', 'IT': 'IT', 'MA': 'MO', 'MR': 'MR', 'DZ': 'AG', 'TN': 'TS', 'LY': 'LY', 'EG': 'EG',
          'SI': 'SI', 'HR': 'HR', 'BA': 'BK', 'RS': 'RI', 'ME': 'MJ', 'XK': 'KV', 'AL': 'AL', 'MK': 'MK', 'BG': 'BU', 'GR': 'GR', 'TR': 'TU',
          'CA': 'CA', 'MX': 'MX', 'GB': 'UK', 'CH': 'SZ', 'AT': 'AU',
          'DE': 'GM', 'BE': 'BE', 'NL': 'NL', 'LU': 'LU', 'DK': 'DA', 'IE': 'EI', 'SE': 'SW', 'FI': 'FI', 'NO': 'NO', 'IS': 'IC',
          'PL': 'PL', 'CZ': 'EZ', 'SK': 'LO', 'HU': 'HU', 'LT': 'LH', 'LV': 'LG', 'EE': 'EN',
          'RO': 'RO', 'MD': 'MD', 'RU': 'RS', 'BY': 'BO', 'UA': 'UP', 'CY': 'CY', 'MT': 'MT', 'LI': 'LS', 'MC': 'MN', 'SM': 'SM', 'JP': 'JA', 'KR': 'KS', 'GE': 'GG', 'AM': 'AM', 'AZ': 'AJ',
          'KZ': 'KZ', 'UZ': 'UZ', 'KG': 'KG', 'TJ': 'TI', 'TM': 'TX', 'MN': 'MG', 'IR': 'IR',
          'JO': 'JO', 'SA': 'SA', 'AE': 'AE', 'OM': 'MU', 'IN': 'IN', 'NP': 'NP', 'PK': 'PK', 'TH': 'TH', 'MY': 'MY', 'LA': 'LA', 'KH': 'CB', 'VN': 'VM', 'ID': 'ID', 'CN': 'CH', 'KW': 'KU', 'QA': 'QA', 'BH': 'BA', 'LB': 'LE', 'IL': 'IS', 'IQ': 'IZ', 'SY': 'SY', 'YE': 'YM'}
US_NAME = {'ES': 'Spain', 'FR': 'France', 'PT': 'Portugal', 'AD': 'Andorra', 'IT': 'Italy', 'MA': 'Morocco', 'MR': 'Mauritania', 'DZ': 'Algeria',
           'TN': 'Tunisia', 'LY': 'Libya', 'EG': 'Egypt', 'SI': 'Slovenia', 'HR': 'Croatia', 'BA': 'Bosnia and Herzegovina', 'RS': 'Serbia',
           'ME': 'Montenegro', 'XK': 'Kosovo', 'AL': 'Albania', 'MK': 'North Macedonia', 'BG': 'Bulgaria', 'GR': 'Greece', 'TR': 'Turkey',
           'CA': 'Canada', 'MX': 'Mexico', 'GB': 'United Kingdom', 'CH': 'Switzerland', 'AT': 'Austria',
           'DE': 'Germany', 'BE': 'Belgium', 'NL': 'Netherlands', 'LU': 'Luxembourg', 'DK': 'Denmark', 'IE': 'Ireland',
           'SE': 'Sweden', 'FI': 'Finland', 'NO': 'Norway', 'IS': 'Iceland',
           'PL': 'Poland', 'CZ': 'Czechia', 'SK': 'Slovakia', 'HU': 'Hungary', 'LT': 'Lithuania', 'LV': 'Latvia', 'EE': 'Estonia',
           'RO': 'Romania', 'MD': 'Moldova', 'RU': 'Russia', 'BY': 'Belarus', 'UA': 'Ukraine', 'CY': 'Cyprus', 'MT': 'Malta', 'LI': 'Liechtenstein', 'MC': 'Monaco', 'SM': 'San Marino', 'JP': 'Japan', 'KR': 'South Korea', 'GE': 'Georgia', 'AM': 'Armenia', 'AZ': 'Azerbaijan',
           'KZ': 'Kazakhstan', 'UZ': 'Uzbekistan', 'KG': 'Kyrgyzstan', 'TJ': 'Tajikistan', 'TM': 'Turkmenistan', 'MN': 'Mongolia', 'IR': 'Iran',
           'JO': 'Jordan', 'SA': 'Saudi Arabia', 'AE': 'United Arab Emirates', 'OM': 'Oman', 'IN': 'India', 'NP': 'Nepal', 'PK': 'Pakistan', 'TH': 'Thailand', 'MY': 'Malaysia', 'LA': 'Laos', 'KH': 'Cambodia', 'VN': 'Vietnam', 'ID': 'Indonesia', 'CN': 'China', 'KW': 'Kuwait', 'QA': 'Qatar', 'BH': 'Bahrain', 'LB': 'Lebanon', 'IL': 'Israel', 'IQ': 'Iraq', 'SY': 'Syria', 'YE': 'Yemen'}


def us_levels(raw):
    """{país: {"d", "l", "u"}} del RSS de recomendaciones del Departamento de Estado: el país por el código ISO3 del
    enlace, por su etiqueta FIPS o por el nombre del título («Albania - Level 2: …»)."""
    by3 = {k3: c for c, x in COUNTRIES.items() for k3 in x[2]}
    by_tag = {v: c for c, v in US_TAG.items()}
    by_name = {norm(v): c for c, v in US_NAME.items()} | {'turkiye': 'TR', 'turkey': 'TR'}
    out = {}
    for title, link, d, cats in rss_items(raw or '') or []:
        lv = re.search(r'Level (\d)', title)
        m = re.search(r'destination\.(\w+)\.html', link)
        c = (m and by3.get(m.group(1).lower())) or by_tag.get(cats.get('Country-Tag', '')) or by_name.get(norm(title.split(' - ')[0]))
        if c and lv and 1 <= int(lv.group(1)) <= 4:
            out[c] = {'d': d, 'l': int(lv.group(1)), 'u': link}
    return out


def maec_date(prev, upd, h, today):
    """Fecha del último cambio de una ficha: la suya si es más nueva; hoy si cambió el texto (y se pudo medir) y no la fecha."""
    if not prev:
        return upd
    if upd > prev['d']:
        return upd
    return today if h and prev.get('h') and prev['h'] != h else prev['d']


MAEC_FAILS = 3  # fichas seguidas sin respuesta: el MAEC está caído y no se le pregunta más en esta vuelta


def maec(old, today, fetch, pause):
    """Fichas del MAEC: ({país: {"d", "h", "u"}}, países que cambiaron, aviso). Si una no llega, se queda la anterior."""
    links, pages, fails, out = maec_links(fetch(MAEC_INDEX)), {}, 0, {}
    for c, (name, _, _) in COUNTRIES.items():
        if not name or fails >= MAEC_FAILS:
            continue
        url = links.get(norm(name)) or f'{MAEC_BASE}Detalle-recomendaciones-de-viaje.aspx?trc={urllib.parse.quote_plus(name)}'
        if url not in pages:
            raw = fetch(url)
            fails = 0 if raw else fails + 1
            pages[url] = maec_parse(raw) if raw else (None, None)
            pause(0.5)
        upd, h = pages[url]
        if not upd:
            print('  MAEC sin fecha:', c, url)
            continue
        p = old.get(c, {}).get('maec')
        out[c] = {'d': upd, 'h': h or (p or {}).get('h'), 'u': url}
    if fails >= MAEC_FAILS:
        print(f'  El MAEC no contesta ({MAEC_FAILS} fichas seguidas): se quedan las de antes')
    prev = {c: old[c]['maec'] for c in out if old.get(c, {}).get('maec')}
    moved = [c for c in prev if out[c]['h'] and prev[c].get('h') and prev[c]['h'] != out[c]['h']]
    layout = len(prev) > 3 and len(moved) * 2 > len(prev)  # la web ha cambiado de formato, no las fichas
    for c, x in out.items():
        p = prev.get(c)
        # con la web cambiada, solo cuenta la fecha oficial de cada ficha
        x['d'] = max(p['d'], x['d']) if layout and p else maec_date(p, x['d'], x['h'], today.isoformat())
    changed = [c for c in out if c in prev and out[c]['d'] != prev[c]['d']]
    note = f'Cambian a la vez {len(moved)} de {len(prev)} huellas del MAEC: se toma como cambio de formato de la web.' if layout else ''
    return out, changed, note


def build(prev, today, fetch=get, pause=time.sleep):
    """Junta las tres fuentes; prev = lo publicado la vez anterior.
    Devuelve (países, fichas del MAEC que cambiaron, aviso). Lo que no llega se queda como estaba."""
    old = (prev or {}).get('c', {})
    out = {c: dict(old.get(c, {})) for c in COUNTRIES}
    fichas, changed, note = maec(old, today, fetch, pause)
    for c, x in fichas.items():
        out[c]['maec'] = x
    print('MAEC:', len(fichas), 'fichas')
    for c, (_, slug, _) in COUNTRIES.items():
        if slug:
            f = fcdo(slug, fetch)
            if f:
                out[c]['fcdo'] = f
            pause(0.3)
    raw = fetch(US_RSS)
    levels = us_levels(raw)
    print('EE. UU.:', len(levels), 'niveles')
    if raw and not levels:  # para ver en el registro qué devolvió (¿otro formato, una página de bloqueo?)
        print('  travel.state.gov no trae niveles:', re.sub(r'\s+', ' ', raw[:300]))
    for c, v in levels.items():
        out[c]['us'] = v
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
    n = {k: sum(k in v for v in data.values()) for k in ('maec', 'fcdo', 'us')}
    print(f'{len(data)} países · MAEC {n["maec"]}, GOV.UK {n["fcdo"]}, EE. UU. {n["us"]} niveles · {os.path.getsize(o.out)} bytes')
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
