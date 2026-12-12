// Datos dudosos: fuentes que se contradicen o fiabilidad baja. Sirve para cualquier registro con fuente
// (dato de país, ferri, frontera, taller…): basta con status «contradictorio» o reliability «baja»,
// y opcionalmente «warning» con el texto del aviso. Si el usuario lo corrige (status «usuario»), deja de avisar.

/** ¿Hay que avisar de este registro? */
export const isDoubtful = x => !!x && x.status !== 'usuario' && (x.status === 'contradictorio' || x.reliability === 'baja');

/** Texto del aviso: el propio del registro o uno genérico según el motivo. */
export const doubtText = x => x.warning || (x.status === 'contradictorio'
  ? 'Las fuentes se contradicen: compruébalo antes de ir.'
  : 'Dato poco seguro (fiabilidad baja): compruébalo antes de ir.');

const labels = xs => xs.map(x => `«${x.label}»`).join(', ');

/**
 * Avisos del viaje: uno por país y motivo, y uno por ferri dudoso.
 * data: registros de los países (DB.data); overrides: datos corregidos por el usuario (no avisan);
 * ferries: [{name, status, reliability, warning}] de los tramos en barco.
 */
export function doubtWarnings({data, overrides = {}, countries, nat, ferries = [], cname = c => c}) {
  const w = [];
  for (const c of countries) {
    const own = data.filter(x => x.country === c && (!x.nationality || x.nationality === nat) && !overrides[x.id] && isDoubtful(x));
    const contra = own.filter(x => x.status === 'contradictorio'), low = own.filter(x => x.status !== 'contradictorio');
    if (contra.length) w.push(['warn', `${cname(c)}: las fuentes se contradicen en ${labels(contra)}. Compruébalo antes de ir (detalle en Países).`]);
    if (low.length) w.push(['warn', `${cname(c)}: datos poco seguros en ${labels(low)} (fiabilidad baja).`]);
  }
  ferries.filter(isDoubtful).forEach(f => w.push(['warn', `Ferri ${f.name}: ${doubtText(f)}`]));
  return w;
}
