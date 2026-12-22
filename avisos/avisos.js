// Página pública de avisos (avisos/index.html): lee el mismo seguridad.json que la app (workflow Seguridad, cada 6 horas)
// y enseña los cambios recientes de todos los países, agrupados por país. Sin innerHTML: todo el texto va como texto.
const API = 'https://huggingface.co/datasets/Laranxo/viajar-avisos/resolve/main/seguridad.json';
const DAYS = 30;
/** Nombre de cada país de la app (la página no carga data/db.json): uno que falte no sale en la lista. */
export const NAMES = {ES: 'España', FR: 'Francia', PT: 'Portugal', AD: 'Andorra', IT: 'Italia', MA: 'Marruecos', MR: 'Mauritania', DZ: 'Argelia',
  TN: 'Túnez', LY: 'Libia', EG: 'Egipto', SI: 'Eslovenia', HR: 'Croacia', BA: 'Bosnia y Herzegovina', RS: 'Serbia', ME: 'Montenegro',
  XK: 'Kosovo', AL: 'Albania', MK: 'Macedonia del Norte', BG: 'Bulgaria', GR: 'Grecia', TR: 'Turquía', US: 'Estados Unidos',
  CA: 'Canadá', MX: 'México', GB: 'Reino Unido', CH: 'Suiza', AT: 'Austria', DE: 'Alemania', BE: 'Bélgica', NL: 'Países Bajos',
  LU: 'Luxemburgo', DK: 'Dinamarca', IE: 'Irlanda', SE: 'Suecia', FI: 'Finlandia', NO: 'Noruega', IS: 'Islandia', PL: 'Polonia',
  CZ: 'Chequia', SK: 'Eslovaquia', HU: 'Hungría', LT: 'Lituania', LV: 'Letonia', EE: 'Estonia', RO: 'Rumanía', MD: 'Moldavia', RU: 'Rusia', BY: 'Bielorrusia', UA: 'Ucrania',
  CY: 'Chipre', MT: 'Malta', LI: 'Liechtenstein', MC: 'Mónaco', SM: 'San Marino', JP: 'Japón', KR: 'Corea del Sur',
  GE: 'Georgia', AM: 'Armenia', AZ: 'Azerbaiyán',
  KZ: 'Kazajistán', UZ: 'Uzbekistán', KG: 'Kirguistán', TJ: 'Tayikistán', TM: 'Turkmenistán', MN: 'Mongolia', IR: 'Irán', JO: 'Jordania', SA: 'Arabia Saudí', AE: 'Emiratos Árabes Unidos', OM: 'Omán', IN: 'India', NP: 'Nepal', PK: 'Pakistán', TH: 'Tailandia', MY: 'Malasia', LA: 'Laos', KH: 'Camboya', VN: 'Vietnam', ID: 'Indonesia', CN: 'China', KW: 'Kuwait', QA: 'Catar', BH: 'Baréin', LB: 'Líbano', IL: 'Israel', IQ: 'Irak', SY: 'Siria', YE: 'Yemen'};
const LEVELS = ['', 'tomar las precauciones normales', 'extremar la precaución', 'reconsiderar el viaje', 'no viajar'];

const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const since = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const fdate = d => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', {day: 'numeric', month: 'long', year: 'numeric'});
const https = u => typeof u === 'string' && u.startsWith('https://') ? u : null;

/** Elemento con hijos (texto o elementos). */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
}
const link = (u, text) => https(u) ? el('a', {href: u, rel: 'noopener'}, text) : text;

/** Cambios recientes de un país: [{date, lvl, parts}] (parts: texto y enlaces). */
export function items(x) {
  const out = [], recent = since(DAYS);
  if (isDay(x.maec?.d) && x.maec.d >= recent) out.push({date: x.maec.d, lvl: 1, parts: [`${fdate(x.maec.d)}: el MAEC ha cambiado su ficha. `, link(x.maec.u, 'Ver la ficha')]});
  if (isDay(x.fcdo?.d) && x.fcdo.d >= recent) out.push({date: x.fcdo.d, lvl: 1, parts: [`${fdate(x.fcdo.d)}: el Reino Unido ha cambiado su ficha${x.fcdo.n ? `: «${String(x.fcdo.n).slice(0, 300)}»` : ''}. `, link(x.fcdo.u, 'Ver la ficha')]});
  if (isDay(x.us?.d) && x.us.d >= recent && LEVELS[x.us.l]) out.push({date: x.us.d, lvl: x.us.l >= 3 ? 2 : 1, parts: [`${fdate(x.us.d)}: EE. UU. ha revisado su recomendación: nivel ${x.us.l} de 4, ${LEVELS[x.us.l]}. `, link(x.us.u, 'Ver')]});
  return out.sort((a, b) => (a.date < b.date) - (a.date > b.date));
}

/** Lo más grave de un país (2 si EE. UU. pide reconsiderar el viaje o no ir). */
const worst = l => Math.max(...l.map(i => i.lvl));

async function main() {
  const estado = document.getElementById('estado'), lista = document.getElementById('lista');
  try {
    const r = await fetch(API, {cache: 'no-store'});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const rows = Object.entries(j?.c || {}).filter(([c]) => NAMES[c]).map(([c, x]) => [c, items(x)]).filter(([, l]) => l.length)
      .sort(([, a], [, b]) => (worst(b) - worst(a)) || ((a[0].date < b[0].date) - (a[0].date > b[0].date)));
    const at = j?.at ? new Date(j.at).toLocaleString('es-ES', {dateStyle: 'long', timeStyle: 'short'}) : '—';
    estado.textContent = rows.length ? `Comprobado el ${at}. ${rows.length} países con cambios recientes.` : `Comprobado el ${at}. Sin cambios recientes en ningún país.`;
    lista.replaceChildren(...rows.map(([c, l]) => el('section', {class: 'card' + (worst(l) > 1 ? ' bad' : '')},
      el('h2', {}, NAMES[c]), el('ul', {}, l.map(i => el('li', {}, i.parts))))));
  } catch (e) {
    estado.textContent = `No se han podido cargar los avisos (${e.message}). Prueba más tarde o mira las fuentes de abajo.`;
  }
}
if (globalThis.document?.getElementById?.('lista')) main(); // solo en la página (los módulos se ejecutan con el HTML ya leído)
