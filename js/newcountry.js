// Alta de un país nuevo desde la app: ficha estándar con los datos que usa el cálculo.
import {parseValue} from './util.js';

/**
 * Datos estándar de un país. Los ids son los que lee el cálculo (calc.js), así que cuentan desde el primer momento.
 * cur: 'local' = moneda del país, 'EUR' = euros. nat: el dato depende del pasaporte.
 */
export const STD_FIELDS = [
  {cat: 'economia', key: 'fx_eur', label: 'Tipo de cambio oficial (moneda local por 1 €)', unit: 'por EUR'},
  {cat: 'combustible', key: 'gasoleo', label: 'Gasóleo (precio por litro)', unit: '/l', cur: 'local'},
  {cat: 'combustible', key: 'gasolina', label: 'Gasolina 95 (precio por litro)', unit: '/l', cur: 'local'},
  {cat: 'visados', key: 'coste', label: 'Coste del visado (€)', cur: 'EUR', nat: true},
  {cat: 'visados', key: 'dias_max', label: 'Estancia máxima (días)', unit: 'días', nat: true},
  {cat: 'aduanas', key: 'coste', label: 'Importación temporal del vehículo (€)', cur: 'EUR'},
  {cat: 'aduanas', key: 'dias_max', label: 'Días máximos del vehículo', unit: 'días'},
  {cat: 'seguros', key: 'coste', label: 'Seguro fronterizo por 30 días (€)', unit: '/30 días', cur: 'EUR'},
  {cat: 'seguros', key: 'carta_verde', label: '¿Vale la Carta Verde? (sí/no)'},
  {cat: 'vida', key: 'comida_pp_dia', label: 'Comida por persona y día', unit: '/persona/día', cur: 'local'},
  {cat: 'vida', key: 'camping_noche', label: 'Camping o pernocta por noche', unit: '/noche', cur: 'local'}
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
      unit: f.unit || '', currency: f.cur === 'local' ? cur : f.cur === 'EUR' ? 'EUR' : '', nationality: f.nat ? nat : '',
      source: 'usuario', source_name: src.name || 'Dato tuyo', url: src.url || '', consulted: src.date, valid_until: '',
      source_type: src.type || 'U', reliability: '', status: src.name ? 'estimado' : 'usuario', notes: 'Alta de país desde la app.', history: []}];
  });
}
