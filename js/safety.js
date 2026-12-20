// Seguridad por país: recomendaciones de viaje del Ministerio de Asuntos Exteriores (MAEC), con fecha y enlace.
import {t, labels} from './i18n.js';
import {fdate} from './util.js';

/** Peor zona de riesgo que señala el MAEC en el país. */
export const LEVELS = labels('risk', ['bajo', 'medio', 'alto', 'extremo']); // i18n: claves risk.*

/**
 * Avisos para el panel: países del viaje con zonas de riesgo alto o extremo,
 * y fichas que el MAEC ha actualizado desde la última vez que las marcaste como vistas.
 * seen: {país: fecha 'updated' que viste}.
 */
export function safetyWarnings(safety, countries, seen = {}, cname = c => c) {
  const w = [];
  for (const c of countries) {
    const x = safety?.[c];
    if (!x) continue;
    const v = {c: cname(c), date: fdate(x.updated, 'num'), seen: fdate(seen[c], 'num')};
    if (x.worst === 'extremo') w.push(['bad', t('safety.w.extreme', v)]);
    else if (x.worst === 'alto') w.push(['warn', t('safety.w.high', v)]);
    if (seen[c] && seen[c] !== x.updated) w.push(['warn', t('safety.w.new', v)]);
  }
  return w;
}

/**
 * Cambios recientes en las recomendaciones de viaje oficiales (workflow Seguridad, tools/seguridad_cambios.py, cada 6 h
 * en Hugging Face): ficha del MAEC, del Ministerio de Exteriores británico (GOV.UK, licencia OGL v3.0) y, si no las
 * apagas en Ajustes, recomendación y alertas de embajada de EE. UU. (dominio público).
 */
export const SEC_SRC = {
  api: 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/seguridad.json', // i18n: no
  maec: {name: 'MAEC', url: 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Recomendaciones-de-viaje.aspx'}, // i18n: no
  fcdo: {name: 'GOV.UK (FCDO)', url: 'https://www.gov.uk/foreign-travel-advice', licence: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'}, // i18n: no
  us: {name: 'travel.state.gov', url: 'https://travel.state.gov/en/international-travel/travel-advisories.html'} // i18n: no
};
/** Días que un cambio de ficha (MAEC, Reino Unido, nivel de EE. UU.) sigue saliendo; una alerta de embajada, menos. */
export const SEC_DAYS = 30;
export const SEC_ALERT_DAYS = 7;
/** Horas a partir de las cuales se vuelve a pedir al abrir En ruta. */
export const SEC_STALE = 3;

const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

/** El seguridad.json publicado, limpio: solo países de dos letras, fechas AAAA-MM-DD y textos cortos. null si no vale. */
export function cleanSecurity(j) {
  if (!j || j.v !== 1 || typeof j.c !== 'object') return null;
  const c = {};
  for (const [k, x] of Object.entries(j.c)) {
    if (!/^[A-Z]{2}$/.test(k) || !x || typeof x !== 'object') continue;
    const o = {};
    if (isDay(x.maec?.d)) o.maec = {d: x.maec.d, u: x.maec.u};
    if (isDay(x.fcdo?.d)) o.fcdo = {d: x.fcdo.d, n: clip(x.fcdo.n, 300), u: x.fcdo.u};
    if (isDay(x.us?.d) && x.us.l >= 1 && x.us.l <= 4) o.us = {d: x.us.d, l: Math.round(x.us.l), u: x.us.u};
    if (Array.isArray(x.usa)) o.usa = x.usa.filter(a => isDay(a?.d)).slice(0, 5).map(a => ({d: a.d, t: clip(a.t, 200), u: a.u}));
    if (Object.keys(o).length) c[k] = o;
  }
  return {at: typeof j.at === 'string' ? j.at : null, c};
}

/**
 * Cambios por mirar en los países dados (sin repetir y sin los marcados «Visto»), del más nuevo al más viejo:
 * [{key, c, src, date, lvl, text, url}]. lvl 2 si EE. UU. pide no ir o reconsiderar el viaje (nivel 3 o 4).
 * us: false si apagaste las fuentes de EE. UU.; now para las pruebas.
 */
export function securityNews(feed, countries, seen = {}, {us = true, cname = c => c, now = new Date()} = {}) {
  const since = n => new Date(now - n * 864e5).toISOString().slice(0, 10);
  const recent = since(SEC_DAYS), alerts = since(SEC_ALERT_DAYS), out = [];
  for (const c of new Set(countries)) {
    const x = feed?.c?.[c];
    if (!x) continue;
    const v = {c: cname(c)}, add = (src, date, text, url, lvl = 1, id = date) => {
      const key = `${src}:${c}:${id}`;
      if (!seen[key]) out.push({key, c, src, date, lvl, text, url});
    };
    if (x.maec?.d >= recent) add('maec', x.maec.d, t('sec.maec', {...v, date: fdate(x.maec.d, 'num')}), x.maec.u);
    if (x.fcdo?.d >= recent) {
      const f = {...v, date: fdate(x.fcdo.d, 'num'), note: x.fcdo.n};
      add('fcdo', x.fcdo.d, f.note ? t('sec.fcdo', f) : t('sec.fcdo0', f), x.fcdo.u);
    }
    if (!us) continue;
    if (x.us?.d >= recent) add('us', x.us.d, t('sec.us', {...v, date: fdate(x.us.d, 'num'), l: x.us.l}), x.us.u, x.us.l >= 3 ? 2 : 1);
    (x.usa || []).filter(a => a.d >= alerts).forEach(a => add('usa', a.d, t('sec.usa', {...v, date: fdate(a.d, 'num'), title: a.t}), a.u, 1, `${a.d}~${a.t.slice(0, 40)}`));
  }
  return out.sort((a, b) => b.lvl - a.lvl || (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
}
