// «Compartir el plan»: resumen del escenario activo en texto para mandarlo por WhatsApp, correo o SMS a la familia
// o a quien viaje contigo (fechas, paradas, países con sus días y presupuesto). Sin DOM: se prueba con node --test.
import {t} from './i18n.js';
import {fmt, fdate, days} from './util.js';
import {eur} from './money.js';
import {stopsOf} from './route.js';

/** Paradas seguidas que son el mismo lugar (ida y vuelta por el mismo sitio) no se repiten en la lista. */
const names = (sc, place) => stopsOf(sc).map(id => place(id)?.name || id).filter((n, i, a) => n !== a[i - 1]);

/** «Del 10 ene al 2 feb (24 días)», o solo los días si no hay calendario. R: compute(sc). Plan y Cuaderno de ruta. */
export function datesLine(R) {
  const start = R.cal[0]?.from;
  return start ? t('share.dates', {from: fdate(start, 'day'), to: fdate(R.cal.at(-1).to, 'day'), days: days(R.totalDays)}) : days(R.totalDays);
}

/**
 * Texto del plan. sc: escenario; R: compute(sc); V: vehículo; deps: {place, cname, url} (la base y la dirección de la app).
 * Una línea por dato, sin formato: se lee igual en WhatsApp que en un SMS.
 */
export function planText(sc, R, V, {place, cname, url}) {
  const stops = names(sc, place);
  return [
    `🧭 ${sc.name}`,
    R.cal.length ? datesLine(R) : '',
    t('share.km', {km: fmt(R.kmTotal), veh: V.name || t('u.unnamed')}),
    '',
    t('share.stops'),
    ...stops.map((n, i) => `${i + 1}. ${n}`),
    '',
    R.cal.length ? t('share.countries') : '',
    ...R.cal.map(x => `• ${cname(x.c)}: ${fdate(x.from, 'day')} – ${fdate(x.to, 'day')} (${days(x.n)})`),
    '',
    t('share.budget', {total: eur(R.total), person: eur(R.total / R.occ), n: R.occ}),
    t('share.foot', {app: t('app.name'), url})
  ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i < a.length - 1)).join('\n');
}
