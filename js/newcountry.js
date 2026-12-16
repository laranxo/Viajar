// Alta de un país nuevo desde la app: ficha estándar con los datos que usa el cálculo.
import {parseValue} from './util.js';
import {t} from './i18n.js';

/**
 * Datos estándar de un país. Los ids son los que lee el cálculo (calc.js), así que cuentan desde el primer momento.
 * cur: 'local' = moneda del país, 'EUR' = euros. nat: el dato depende del pasaporte.
 */
// i18n: claves nc.f.* (nombre del campo; el dato creado guarda el nombre corto, sin el paréntesis).
// Las unidades van en español, como en db.json (calc.js lee «/30 días»); al enseñarlas se traducen con data/db.<idioma>.json.
export const STD_FIELDS = [
  {cat: 'economia', key: 'fx_eur', get label() { return t('nc.f.fx_eur'); }, unit: '{cur}/EUR'}, // como en la base: «MAD/EUR»
  {cat: 'combustible', key: 'gasoleo', get label() { return t('nc.f.gasoleo'); }, unit: '/l', cur: 'local'},
  {cat: 'combustible', key: 'gasolina', get label() { return t('nc.f.gasolina'); }, unit: '/l', cur: 'local'},
  {cat: 'visados', key: 'coste', get label() { return t('nc.f.visa_coste'); }, cur: 'EUR', nat: true},
  {cat: 'visados', key: 'dias_max', get label() { return t('nc.f.visa_dias'); }, unit: 'días', nat: true}, // i18n: no (unidad de la base)
  {cat: 'aduanas', key: 'coste', get label() { return t('nc.f.adu_coste'); }, cur: 'EUR'},
  {cat: 'aduanas', key: 'dias_max', get label() { return t('nc.f.adu_dias'); }, unit: 'días'}, // i18n: no (unidad de la base)
  {cat: 'seguros', key: 'coste', get label() { return t('nc.f.seg_coste'); }, unit: '/30 días', cur: 'EUR'}, // i18n: no (unidad de la base)
  {cat: 'seguros', key: 'carta_verde', get label() { return t('nc.f.carta_verde'); }},
  {cat: 'vida', key: 'comida_pp_dia', get label() { return t('nc.f.comida'); }, unit: '/persona/día', cur: 'local'}, // i18n: no (unidad de la base)
  {cat: 'vida', key: 'camping_noche', get label() { return t('nc.f.camping'); }, unit: '/noche', cur: 'local'} // i18n: no (unidad de la base)
];

/** Id del dato estándar f en el país c (con pasaporte nat si depende de él). */
export const fieldId = (f, c, nat) => `${c}.${f.cat}.${f.key}${f.nat ? '.' + nat : ''}`;

/**
 * Datos de un país nuevo a partir del formulario. Los campos vacíos no se crean: el cálculo los trata como pendientes.
 * values: {id: texto}; src: {name, url, type, date}.
 */
export function countryData(c, cur, nat, values, src) {
  return STD_FIELDS.flatMap(f => {
    const id = fieldId(f, c, nat), raw = values[id];
    if (raw == null || String(raw).trim() === '') return [];
    return [{id, country: c, category: f.cat, key: f.key, label: f.label.replace(/ \(.*\)$/, ''), value: parseValue(raw),
      unit: (f.unit || '').replace('{cur}', cur), currency: f.cur === 'local' ? cur : f.cur === 'EUR' ? 'EUR' : '', nationality: f.nat ? nat : '',
      source: 'usuario', source_name: src.name || t('ws.mine'), url: src.url || '', consulted: src.date, valid_until: '',
      source_type: src.type || 'U', reliability: '', status: src.name ? 'estimado' : 'usuario', notes: t('nc.note'), history: []}];
  });
}
