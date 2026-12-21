// Navegar con las viñetas del roadbook (fase 4 del editor de roadbooks, Manu 2026-12-21): qué viñeta viene, que
// avanza al PASARLA (no al acercarte: dos cruces seguidos no se saltan) y nunca de un salto del GPS (túnel, ida y vuelta
// por el mismo sitio): un salto solo cuenta si se repite. Con el mando o los botones se avanza o retrocede a mano, y lo
// que vuelves a mirar se queda hasta que sigas. Aviso una vez al acercarte a cada viñeta. Sin DOM.

/** Metros (en km) pasada una viñeta para darla por pasada (el GPS y la pista no coinciden al metro). */
export const PASS_KM = 0.02;
/** Un cambio de más de esto (km) entre dos lecturas es un salto: hace falta otra lectura que lo confirme. */
export const JUMP_KM = 0.6;
/** Formas de avanzar (Ajustes › Modo conducción): con el GPS y a mano, solo con el GPS o solo a mano. */
export const RB_ADVANCE = ['both', 'gps', 'hand'];

/** Tras ◀ o ▶, lo mirado se queda hasta que avances esto (km); luego el GPS manda otra vez. */
export const HOLD_KM = 0.3;
/** Si vuelves por la pista esto (km) antes de la viñeta pasada (te pasaste el cruce y das la vuelta), vuelve a salir. */
export const BACK_KM = 0.1;

/** Estado nuevo (total: km de la pista; la última viñeta, en el final, se pasa al llegar): i (viñeta que viene; null hasta la primera lectura), at, jump, hold, last y avisadas. */
export const rbNav = (total = Infinity) => ({total, i: null, at: null, jump: null, hold: null, last: undefined, warned: new Set()});

/** Km a partir del cual una viñeta está pasada (nunca más allá del final de la pista, donde el GPS se queda). */
const passAt = (N, r) => Math.min(r.km + PASS_KM, N.total);
/** Índice de la primera viñeta aún no pasada en along (rows.length si no queda ninguna). */
const upcoming = (N, rows, along) => { const i = rows.findIndex(r => along < passAt(N, r)); return i < 0 ? rows.length : i; };

/**
 * Con una lectura (along: km en la pista, o null sin GPS), la viñeta que viene (índice en rows, ordenadas por km;
 * rows.length al final). mode: 'hand' no avanza con el GPS; 'gps' no tiene ◀ ▶ y no guarda lo mirado a mano.
 * Tras moverla a mano, el GPS no la cambia hasta que avances HOLD_KM.
 */
export function rbStep(N, rows, along, mode = 'both') {
  if (N.i == null) {
    if (along == null) return upcoming(N, rows, 0); // aún sin lectura: no se fija nada
    N.i = upcoming(N, rows, along); N.at = N.last = along; return N.i;
  }
  // la misma lectura otra vez (se pinta y se avisa con ella): no confirma un salto ni mueve nada
  if (along === N.last || along == null || mode === 'hand') return N.i;
  N.last = along;
  if (N.at != null && Math.abs(along - N.at) > JUMP_KM) {
    // un salto: si la siguiente lectura sigue allí (otra vez cobertura, o la pista se retoma más adelante), se resitúa
    if (N.jump != null && Math.abs(along - N.jump) <= JUMP_KM) { N.i = upcoming(N, rows, along); N.at = along; N.jump = N.hold = null; }
    else N.jump = along;
    return N.i;
  }
  N.jump = null; N.at = along;
  if (mode === 'gps' || (N.hold != null && along > N.hold + HOLD_KM)) N.hold = null;
  if (N.hold != null) return N.i;
  while (N.i < rows.length && along >= passAt(N, rows[N.i])) N.i++;
  while (N.i > 0 && along < rows[N.i - 1].km - BACK_KM) N.i--;
  return N.i;
}

/** A mano (botón o mando): d = +1 la siguiente, −1 la anterior. along: donde estás (lo mirado se queda HOLD_KM). */
export function rbMove(N, rows, d, along = null) {
  N.i = Math.min(rows.length, Math.max(0, (N.i ?? 0) + d));
  N.hold = along ?? N.at;
  return N.i;
}

/** La viñeta que tienes delante por el GPS (no la que miras a mano) si está a menos de km y aún no se avisó (y la marca), o null. */
export function rbWarn(N, rows, along, km) {
  if (along == null) return null;
  const r = rows[upcoming(N, rows, along)], k = r && (r.id ?? `${r.km}`);
  if (!r || N.warned.has(k) || r.km < along || r.km - along > km) return null;
  N.warned.add(k);
  return r;
}
