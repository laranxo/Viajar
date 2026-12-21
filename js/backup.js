// Copia de seguridad: el archivo, cuándo se hizo la última y el recordatorio (hallazgo A-06 de la auditoría).
// Sin servidor, la copia es la única defensa si el móvil se pierde, se rompe o lo roban.
import {S} from './model.js';
import {t} from './i18n.js';
import {html} from './html.js';
import {today, download, shareFile, fdate} from './util.js';
import {on, commit} from './events.js';
import {act} from './stats.js';

/** Días sin copia a partir de los que se recuerda, si hay algo nuevo apuntado. */
export const BACKUP_DAYS = 14;
/** Apuntes nuevos (gastos y días del diario) a partir de los que se recuerda aunque no hayan pasado esos días. */
export const BACKUP_ITEMS = 30;
/** Sin ninguna copia: se recuerda en cuanto hay este número de apuntes (no al minuto de instalar). */
export const FIRST_ITEMS = 5;
/** Días que calla el recordatorio tras «Más tarde». */
export const SNOOZE_DAYS = 3;

/**
 * Apuntes que cuentan para el recordatorio, solo lo que escribe el viajero: gastos e ingresos, días del diario con
 * algo propio (km, nota o sitio; no los que se crean solos con un gasto) y papeles rellenos (no las plantillas).
 */
export const items = s => (s.expenses?.length || 0)
  + (s.days || []).filter(d => d.odo != null || d.notes || d.place?.name).length
  + (s.docs || []).filter(d => d.expires || d.number || d.notes || d.photo).length;
const daysSince = (d, now) => d ? Math.floor((Date.parse(now) - Date.parse(d)) / 864e5) : Infinity;

/**
 * ¿Toca recordar la copia? Devuelve null o {days, fresh}: días desde la última (Infinity si nunca) y apuntes nuevos.
 * Toca con algo nuevo y BACKUP_DAYS días, con BACKUP_ITEMS apuntes nuevos, o sin ninguna copia y FIRST_ITEMS apuntes;
 * nunca durante SNOOZE_DAYS tras «Más tarde».
 */
export function backupDue(s, now = today()) {
  const b = s.live?.backup || {}, fresh = items(s) - (b.items || 0), days = daysSince(b.date, now);
  if (daysSince(b.snooze, now) < SNOOZE_DAYS || fresh <= 0) return null;
  const due = b.date ? days >= BACKUP_DAYS || fresh >= BACKUP_ITEMS : fresh >= FIRST_ITEMS;
  return due ? {days, fresh} : null;
}

/** Marca de copia de lo que hay ahora: va dentro del propio archivo, así que restaurarlo lo deja al día. */
const stamp = (st = S) => ({date: today(), items: items(st)});
/** Si hay una copia de seguridad de menos de BACKUP_DAYS días (Panel y «¿Listo para desconectar?»). */
export const backupFresh = (now = new Date()) => daysSince(S.live.backup?.date, now) < BACKUP_DAYS;
/** Apunta en el móvil que ya hay copia (solo cuando el archivo ha salido de verdad: descargado, compartido o copiado). */
export function markBackup() { S.live.backup = stamp(); act('copia'); return commit(); }

/** Estado para la copia de seguridad (st: el perfil activo u otro guardado): sin la clave de OpenRouteService, que es personal y no debe ir en un archivo. */
export function backupJson(extra, st = S) {
  const {sync, ...rest} = st; // sin la identidad de sincronización de este móvil: restaurada en otro, los dos se clonarían (A-10)
  return JSON.stringify({...rest, settings: {...st.settings, orsKey: ''}, live: {...st.live, backup: stamp(st)}, ...extra}, null, extra ? 0 : 1);
}
/** Copia con fotos como archivo por partes (Blob): el estado y, en «photos», cada foto en su trozo (photos.photoParts). */
export function backupBlob(parts) {
  const head = backupJson({}); // sin sangría, como la copia con fotos de antes
  const list = parts.flatMap((p, i) => i ? [',', p] : [p]);
  return new Blob([head.slice(0, -1), ',"photos":{', ...list, '}}'], {type: 'application/json'}); // i18n: no (JSON)
}
/** Recuento de lo que lleva un estado o una copia, para decirlo antes de restaurarla. */
export const backupCounts = o => ({expenses: o.expenses?.length || 0, days: o.days?.length || 0, scen: o.scenarios?.length || 0});
/** Nombre del archivo de copia, con la fecha («-fotos» si lleva las fotos). */
export const backupName = photos => `xeito-overland-${photos ? 'fotos-' : ''}${today()}.json`;

// Hacer copia (descarga), compartirla (hoja del móvil: correo, Drive, WhatsApp…; si no puede, descarga) y «Más tarde»
const now = () => { download(backupName(), backupJson(), 'application/json'); return markBackup(); };
on('click', 'bkNow', now); // aviso de Panel y Hoy
on('click', 'backupDownload', now); // Ajustes › Copia de seguridad
on('click', 'bkShare', async () => { if (await shareFile(backupName(), backupJson(), t('bk.title')) !== 'cancel') return markBackup(); }); // cerrar la hoja sin mandarla no cuenta
on('click', 'bkLater', () => { S.live.backup = {...S.live.backup, snooze: today()}; return commit(); });

/** Línea «Última copia: …» para Ajustes. */
export const lastBackupLine = () => S.live.backup?.date ? t('bk.last', {date: fdate(S.live.backup.date)}) : t('bk.never');

/** Aviso para Panel y Hoy cuando toca hacer copia, con «Hacer copia», «Compartir copia» y «Más tarde». */
export function backupReminder() {
  const due = backupDue(S); if (!due) return '';
  const text = due.days === Infinity ? t('bk.dueNever', {n: due.fresh}) : t('bk.due', {days: due.days, n: due.fresh});
  return html`<div class="warn info bk-due" role="status">💾 ${text}
    <div class="row"><button class="sm pri" data-act="bkNow">${t('bk.now')}</button>${navigator.canShare ? html`<button class="sm" data-act="bkShare">${t('bk.share')}</button>` : ''}<button class="sm" data-act="bkLater">${t('bk.later')}</button></div></div>`;
}
