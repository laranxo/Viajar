// Cambios en las fichas de seguridad oficiales (js/safety.js, js/safetyui.js y tools/seguridad_cambios.py). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {cleanSecurity, securityNews, SEC_DAYS} from '../js/safety.js';
import {securityStrip} from '../js/safetyui.js';
import {handler} from '../js/events.js';
import * as panel from '../js/views/panel.js';

const NOW = new Date('2026-12-20T08:00:00Z');
const ago = n => new Date(NOW - n * 864e5).toISOString().slice(0, 10);
const FEED = {v: 1, at: '2026-12-20T06:00:00+00:00', c: {
  AL: {maec: {d: ago(19), h: 'x', u: 'https://www.exteriores.gob.es/a'}, fcdo: {d: ago(2), n: 'New information about demonstrations in Tirana.', u: 'https://www.gov.uk/foreign-travel-advice/albania'},
    us: {d: ago(40), l: 2, u: 'https://travel.state.gov/al'}},
  LY: {us: {d: ago(3), l: 4, u: 'https://travel.state.gov/ly'}},
  MA: {maec: {d: ago(SEC_DAYS + 1), h: 'y', u: 'https://www.exteriores.gob.es/m'}}
}};

test('el archivo publicado se limpia: países de dos letras, fechas válidas, niveles 1 a 4 y textos cortos', () => {
  assert.equal(cleanSecurity(null), null);
  assert.equal(cleanSecurity({v: 2, c: {}}), null);
  const c = cleanSecurity({v: 1, at: 'x', c: {al: {maec: {d: '2026-12-01'}}, AL: {maec: {d: 'ayer'}, fcdo: {d: '2026-12-01', n: 'a'.repeat(900)}, us: {d: '2026-12-01', l: 9}, usa: [{d: '2026-12-02', t: 'x'}]}, XX: 'nada'}}).c;
  assert.deepEqual(Object.keys(c), ['AL']);
  assert.equal(c.AL.maec, undefined);
  assert.equal(c.AL.us, undefined);
  assert.equal(c.AL.fcdo.n.length, 300);
  assert.equal(c.AL.usa, undefined, 'solo lo que la app sabe leer');
});

test('solo los cambios recientes de los países pedidos, sin los vistos y con lo grave primero', () => {
  const all = securityNews(FEED, ['AL', 'LY', 'MA', 'ES'], {}, {now: NOW});
  assert.deepEqual(all.map(x => x.src + x.c), ['usLY', 'fcdoAL', 'maecAL']); // nivel 4 arriba; el nivel de hace 40 días y la ficha de hace 31, fuera
  assert.equal(all[0].lvl, 2);
  assert.match(all.find(x => x.src === 'fcdo').text, /demonstrations in Tirana/);
  const seen = {[all[1].key]: '2026-12-20'};
  assert.deepEqual(securityNews(FEED, ['AL'], seen, {now: NOW}).map(x => x.src), ['maec']);
  assert.deepEqual(securityNews(FEED, ['AL', 'LY'], {}, {now: NOW, us: false}).map(x => x.src), ['fcdo', 'maec']);
  assert.ok(SEC_DAYS >= 30);
  assert.deepEqual(securityNews(null, ['AL']), []);
});

test('la franja sale en el Panel con su fuente y «Visto» la quita; con EE. UU. apagado no salen sus avisos', async () => {
  fresh();
  assert.equal(securityStrip(['AL']), ''); // nada descargado: nada que enseñar
  const today = new Date().toISOString().slice(0, 10);
  S.live.security = cleanSecurity({...FEED, c: {AL: {...FEED.c.AL, fcdo: {...FEED.c.AL.fcdo, d: today}, us: {d: today, l: 3, u: 'https://travel.state.gov/al'}}}});
  const h = String(securityStrip(['AL']));
  assert.match(h, /Cambios en la seguridad/);
  assert.match(h, /OGL v3\.0/);
  assert.match(h, /data-act="secSeen"/);
  const key = h.match(/data-k="(fcdo:[^"]+)"/)[1];
  await handler('click', 'secSeen')({dataset: {k: key}});
  assert.ok(S.secSeen[key]);
  assert.doesNotMatch(String(securityStrip(['AL'])), /demonstrations in Tirana/);
  assert.match(String(securityStrip(['AL'])), /nivel 3 de 4/);
  assert.match(String(securityStrip(['AL'])), /class="warn bad/, 'en rojo con el nivel 3');
  S.settings.usAlerts = false;
  assert.doesNotMatch(String(securityStrip(['AL'])), /EE\. UU\./);
  assert.doesNotMatch(String(panel.view()), /NaN|undefined/);
});

test('el workflow: lee las fichas del MAEC, el Reino Unido y los niveles de EE. UU., avisa solo de lo que cambia y aguanta fuentes caídas', () => {
  const py = String.raw`
import datetime as dt, json, sys
sys.path.insert(0, 'tools')
import seguridad_cambios as s
page = lambda txt, date='1 de diciembre de 2026': f'<html><nav>Menú</nav><p>Recomendaciones vigentes a 20 de diciembre de 2026</p><p>Última actualización el {date}.</p><h3>Notas importantes</h3><p>{txt}</p><h2>Más información</h2><p>noticias</p></html>'
d, h = s.maec_parse(page('Manifestaciones en Tirana'))
assert d == '2026-12-01' and h, (d, h)
assert s.maec_parse(page('Manifestaciones en Tirana').replace('20 de diciembre', '21 de diciembre'))[1] == h  # la fecha de «vigentes a» no cuenta
assert s.maec_parse(page('Otra cosa'))[1] != h
assert s.maec_parse(page('x').replace('Notas importantes', 'Otro título')) == ('2026-12-01', None)  # sin sus apartados, sin huella
assert s.maec_parse('<p>nada</p>') == (None, None)
rss = '<rss><channel>' + ''.join(f'<item><title>{t} - Level {l}: x</title><link>{u}</link><pubDate>Fri, 18 Dec 2026</pubDate>{c}</item>' for t, l, u, c in [
  ('Albania', 2, 'https://travel.state.gov/x/destination.alb.html', ''), ('Libya', 4, 'https://travel.state.gov/x/libya.html', '<category domain="Country-Tag">LY</category>'),
  ('Kosovo', 2, 'https://travel.state.gov/x/kosovo-advisory.html', ''), ('Narnia', 1, 'https://travel.state.gov/x/n.html', '')]) + '</channel></rss>'
L = s.us_levels(rss)
assert L['AL'] == {'d': '2026-12-18', 'l': 2, 'u': 'https://travel.state.gov/x/destination.alb.html'} and L['LY']['l'] == 4 and L['XK']['l'] == 2 and len(L) == 3, L
assert s.us_levels('<html>Access denied</html>') == {}
assert s.fcdo('libya', lambda u: '<html>maintenance</html>') is None  # una página de error en lugar de JSON: se queda lo anterior
today = dt.date(2026, 12, 20)
texts, down = {}, set()
def fetch(url):
    if any(x in url for x in down): return None
    if 'Recomendaciones-de-viaje' in url: return '<a href="Detalle-recomendaciones-de-viaje.aspx?trc=Albania">Albania</a>'
    if 'trc=' in url: return page(texts.get(url.split('trc=')[1], 'igual'), '5 de enero de 2027' if url.split('trc=')[1] in texts.get('nuevas', '') else '1 de diciembre de 2026')
    if 'TAsTWs' in url: return rss
    if 'gov.uk' in url: return json.dumps({'public_updated_at': '2026-10-15T16:44:54+01:00', 'details': {'change_description': 'New information about demonstrations in Tirana.'}}) if url.endswith('albania') else None
    return None
nop = lambda x: None
c, changed, note = s.build(None, today, fetch, nop)
assert c['AL']['maec']['d'] == '2026-12-01' and not changed and not note
assert c['AL']['fcdo'] == {'d': '2026-10-15', 'n': 'New information about demonstrations in Tirana.', 'u': 'https://www.gov.uk/foreign-travel-advice/albania'}
assert c['AL']['us']['l'] == 2 and c['LY']['us']['l'] == 4
assert c['XK']['maec']['u'] == c['RS']['maec']['u']  # Kosovo, en la ficha de Serbia
prev = {'c': c}
texts['Albania'] = 'Manifestaciones en Tirana'
c2, changed, note = s.build(prev, today, fetch, nop)
assert changed == ['AL'] and c2['AL']['maec']['d'] == '2026-12-20' and not note, (changed, note)
c3, changed, _ = s.build({'c': c2}, today, fetch, nop)
assert not changed and c3['AL']['maec']['d'] == '2026-12-20'  # el mismo cambio no se avisa dos veces
down.update(['gov.uk', 'TAsTWs', 'trc='])  # todo caído: se queda lo anterior y el MAEC deja de preguntar tras unas pocas
calls = []
c4, changed, _ = s.build({'c': c3}, today, lambda u: calls.append(u) or fetch(u), nop)
assert c4 == c3 and not changed, 'sin respuesta, lo de antes'
assert sum('trc=' in u for u in calls) == s.MAEC_FAILS, calls
down.clear(); texts.clear()
for name in ['Rusia', 'Bielorrusia', 'Ucrania', 'Kuwait', 'Catar', 'Bahrein', 'Libano', 'Israel', 'Irak', 'Siria', 'Yemen', 'Francia', 'Italia', 'Grecia', 'Portugal', 'Andorra', 'Marruecos', 'Mauritania', 'Argelia', 'Libia', 'Egipto', 'Eslovenia', 'Croacia', 'Serbia', 'Montenegro', 'Bulgaria', 'Suiza', 'Austria', 'Alemania', 'Belgica', 'Suecia', 'Noruega', 'Polonia', 'Hungria', 'Lituania', 'Rumania', 'Malta', 'Georgia', 'Armenia', 'Azerbaiyan', 'Kazajstan', 'Uzbekistan', 'Kirguistan', 'Tayikistan', 'Turkmenistan', 'Mongolia', 'Iran', 'Tailandia', 'Malasia', 'Laos', 'Camboya', 'Vietnam', 'Indonesia', 'China']:
    texts[name] = 'web nueva'
texts['nuevas'] = 'Grecia'
_, changed, note = s.build(prev, today, fetch, nop)
assert changed == ['GR'] and 'formato' in note, (changed, note)  # web cambiada: solo cuenta la fecha oficial (la de Grecia es nueva)
print('ok')
`;
  assert.equal(execFileSync('python3', ['-I', '-c', py], {cwd: new URL('..', import.meta.url).pathname}).toString().trim().split('\n').at(-1), 'ok');
});

test('la página pública de avisos sabe el nombre de cada país de la app (sin él, sus cambios no salen)', async () => {
  const {NAMES} = await import('../avisos/avisos.js');
  const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
  assert.deepEqual(Object.keys(db.countries).filter(c => !NAMES[c]), []);
});

test('cada país de la app está en la revisión automática de seguridad (MAEC, Reino Unido y EE. UU.)', () => {
  const py = `
import json, sys
sys.path.insert(0, 'tools')
import seguridad_cambios as s
db = json.load(open('data/db.json'))
# EE. UU. no se da aviso a sí mismo: US_TAG y US_NAME no lo llevan
print(json.dumps({k: sorted(c for c in db['countries'] if c not in getattr(s, k) and not (c == 'US' and k != 'COUNTRIES')) for k in ('COUNTRIES', 'US_TAG', 'US_NAME')}))
`;
  const out = JSON.parse(execFileSync('python3', ['-I', '-c', py], {cwd: new URL('..', import.meta.url).pathname}).toString().trim().split('\n').at(-1));
  assert.deepEqual(out, {COUNTRIES: [], US_TAG: [], US_NAME: []});
});

test('cada país de la app tiene teléfonos de emergencia y zona horaria', async () => {
  const {EMERGENCY} = await import('../js/retplan.js');
  const {tzAt} = await import('../js/stages.js');
  const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
  assert.deepEqual(Object.keys(db.countries).filter(c => !EMERGENCY[c]?.src), [], 'sin teléfonos de emergencia con fuente');
  assert.deepEqual(Object.keys(db.countries).filter(c => tzAt(c, 0, 0) === 'UTC'), [], 'sin zona horaria: la hora del sol saldría en UTC');
});
