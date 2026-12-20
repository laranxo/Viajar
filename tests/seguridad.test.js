// Cambios en las fichas de seguridad oficiales (js/safety.js, js/safetyui.js y tools/seguridad_cambios.py). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fresh} from './helpers.mjs';
import {S} from '../js/model.js';
import {cleanSecurity, securityNews, SEC_DAYS, SEC_ALERT_DAYS} from '../js/safety.js';
import {securityStrip} from '../js/safetyui.js';
import {handler} from '../js/events.js';
import * as panel from '../js/views/panel.js';

const NOW = new Date('2026-12-20T08:00:00Z');
const ago = n => new Date(NOW - n * 864e5).toISOString().slice(0, 10);
const FEED = {v: 1, at: '2026-12-20T06:00:00+00:00', c: {
  AL: {maec: {d: ago(19), h: 'x', u: 'https://www.exteriores.gob.es/a'}, fcdo: {d: ago(2), n: 'New information about demonstrations in Tirana.', u: 'https://www.gov.uk/foreign-travel-advice/albania'},
    us: {d: ago(40), l: 2, u: 'https://travel.state.gov/al'}, usa: [{d: ago(1), t: 'Demonstration Alert: Tirana', u: 'https://al.usembassy.gov/x'}, {d: ago(10), t: 'Old alert', u: 'https://al.usembassy.gov/y'}]},
  LY: {us: {d: ago(3), l: 4, u: 'https://travel.state.gov/ly'}},
  MA: {maec: {d: ago(SEC_DAYS + 1), h: 'y', u: 'https://www.exteriores.gob.es/m'}}
}};

test('el archivo publicado se limpia: países de dos letras, fechas válidas, niveles 1 a 4 y textos cortos', () => {
  assert.equal(cleanSecurity(null), null);
  assert.equal(cleanSecurity({v: 2, c: {}}), null);
  const c = cleanSecurity({v: 1, at: 'x', c: {al: {maec: {d: '2026-12-01'}}, AL: {maec: {d: 'ayer'}, fcdo: {d: '2026-12-01', n: 'a'.repeat(900)}, us: {d: '2026-12-01', l: 9}, usa: [{d: '2026-12-02', t: '<b>x</b>'}, {d: 'no'}]}, XX: 'nada'}}).c;
  assert.deepEqual(Object.keys(c), ['AL']);
  assert.equal(c.AL.maec, undefined);
  assert.equal(c.AL.us, undefined);
  assert.equal(c.AL.fcdo.n.length, 300);
  assert.equal(c.AL.usa.length, 1);
});

test('solo los cambios recientes de los países pedidos, sin los vistos y con lo grave primero', () => {
  const all = securityNews(FEED, ['AL', 'LY', 'MA', 'ES'], {}, {now: NOW});
  assert.deepEqual(all.map(x => x.src + x.c), ['usLY', 'usaAL', 'fcdoAL', 'maecAL']); // nivel 4 arriba; la alerta de hace 10 días y la ficha de hace 31, fuera
  assert.equal(all[0].lvl, 2);
  assert.match(all.find(x => x.src === 'fcdo').text, /demonstrations in Tirana/);
  assert.ok(SEC_ALERT_DAYS < 10);
  const seen = {[all[1].key]: '2026-12-20'};
  assert.deepEqual(securityNews(FEED, ['AL'], seen, {now: NOW}).map(x => x.src), ['fcdo', 'maec']);
  assert.deepEqual(securityNews(FEED, ['AL', 'LY'], {}, {now: NOW, us: false}).map(x => x.src), ['fcdo', 'maec']);
  assert.deepEqual(securityNews(null, ['AL']), []);
});

test('la franja sale en el Panel con su fuente y «Visto» la quita; con EE. UU. apagado no salen sus avisos', async () => {
  fresh();
  assert.equal(securityStrip(['AL']), ''); // nada descargado: nada que enseñar
  S.live.security = cleanSecurity({...FEED, c: {AL: {...FEED.c.AL, fcdo: {...FEED.c.AL.fcdo, d: new Date().toISOString().slice(0, 10)}}}});
  const h = String(securityStrip(['AL']));
  assert.match(h, /Cambios en la seguridad/);
  assert.match(h, /OGL v3\.0/);
  assert.match(h, /data-act="secSeen"/);
  const key = h.match(/data-k="(fcdo:[^"]+)"/)[1];
  await handler('click', 'secSeen')({dataset: {k: key}});
  assert.ok(S.secSeen[key]);
  assert.doesNotMatch(String(securityStrip(['AL'])), /demonstrations in Tirana/);
  S.settings.usAlerts = false;
  assert.doesNotMatch(String(securityStrip(['AL'])), /embajada/);
  assert.doesNotMatch(String(panel.view()), /NaN|undefined/);
});

test('el workflow: lee las fichas del MAEC, los niveles y alertas de EE. UU. y avisa solo de lo que cambia', () => {
  const py = String.raw`
import datetime as dt, json, sys
sys.path.insert(0, 'tools')
import seguridad_cambios as s
page = lambda txt, date='1 de diciembre de 2026': f'<html><nav>Menú</nav><p>Recomendaciones vigentes a 20 de diciembre de 2026</p><p>Última actualización el {date}.</p><h3>Notas importantes</h3><p>{txt}</p><h2>Más información</h2><p>noticias</p></html>'
d, h = s.maec_parse(page('Manifestaciones en Tirana'))
assert d == '2026-12-01', d
assert s.maec_parse(page('Manifestaciones en Tirana').replace('20 de diciembre', '21 de diciembre'))[1] == h  # la fecha de «vigentes a» no cuenta
assert s.maec_parse(page('Otra cosa'))[1] != h
assert s.maec_parse('<p>nada</p>') == (None, None)
rss = '<rss><channel><item><title>Albania - Level 2: Exercise Increased Caution</title><link>https://travel.state.gov/x/destination.alb.html</link><pubDate>Fri, 18 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>'
assert s.us_levels(rss)['AL'] == {'d': '2026-12-18', 'l': 2, 'u': 'https://travel.state.gov/x/destination.alb.html'}
alerts = '<rss><channel><item><title>Demonstration Alert: Tirana</title><link>https://al.usembassy.gov/a</link><pubDate>Sat, 19 Dec 2026 10:00:00 GMT</pubDate></item><item><title>Ambassador visits</title><link>https://al.usembassy.gov/b</link><pubDate>Sat, 19 Dec 2026 10:00:00 GMT</pubDate></item><item><title>Security Alert: old</title><link>https://al.usembassy.gov/c</link><pubDate>Mon, 01 Jun 2026 10:00:00 GMT</pubDate></item></channel></rss>'
today = dt.date(2026, 12, 20)
texts = {}
def fetch(url):
    if 'Recomendaciones-de-viaje' in url: return '<a href="Detalle-recomendaciones-de-viaje.aspx?trc=Albania">Albania</a>'
    if 'trc=' in url: return page(texts.get(url.split('trc=')[1], 'igual'))
    if 'TAsTWs' in url: return rss
    if 'gov.uk' in url: return json.dumps({'public_updated_at': '2026-10-15T16:44:54+01:00', 'details': {'change_description': 'New information about demonstrations in Tirana.'}}) if url.endswith('albania') else None
    if 'al.usembassy.gov/category' in url: return alerts
    return None
c, changed, note = s.build(None, today, fetch, pause=lambda x: None, fast=fetch)
assert c['AL']['maec']['d'] == '2026-12-01' and not changed and not note
assert c['AL']['fcdo'] == {'d': '2026-10-15', 'n': 'New information about demonstrations in Tirana.', 'u': 'https://www.gov.uk/foreign-travel-advice/albania'}
assert [a['t'] for a in c['AL']['usa']] == ['Demonstration Alert: Tirana'], c['AL']['usa']
assert c['XK']['maec']['u'] == c['RS']['maec']['u']  # Kosovo, en la ficha de Serbia
prev = {'c': c}
texts['Albania'] = 'Manifestaciones en Tirana'
c2, changed, note = s.build(prev, today, fetch, pause=lambda x: None, fast=fetch)
assert changed == ['AL'] and c2['AL']['maec']['d'] == '2026-12-20' and not note, (changed, note)
c3, changed, _ = s.build({'c': c2}, today, fetch, pause=lambda x: None, fast=fetch)
assert not changed and c3['AL']['maec']['d'] == '2026-12-20'  # el mismo cambio no se avisa dos veces
for k in list(texts): texts.pop(k)
for name in ['Francia', 'Italia', 'Grecia', 'Portugal', 'Andorra', 'Marruecos', 'Mauritania', 'Argelia', 'Libia', 'Egipto', 'Eslovenia', 'Croacia', 'Serbia', 'Montenegro', 'Bulgaria', 'Suiza', 'Austria']:
    texts[name.replace(' ', '+')] = 'web nueva'
_, changed, note = s.build(prev, today, fetch, pause=lambda x: None, fast=fetch)
assert not changed and 'formato' in note, (changed, note)
print('ok')
`;
  assert.equal(execFileSync('python3', ['-I', '-c', py], {cwd: new URL('..', import.meta.url).pathname}).toString().trim().split('\n').at(-1), 'ok');
});
