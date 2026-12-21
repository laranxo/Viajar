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

/** Estado nuevo: i (índice de la viñeta que viene; null hasta la primera lectura), at (km de la última lectura), jump, hold y avisadas. */
export const rbNav = () => ({i: null, at: null, jump: null, hold: null, last: undefined, warned: new Set()});

/** Índice de la primera viñeta aún no pasada en along (rows.length si no queda ninguna). */
const upcoming = (rows, along) => { const i = rows.findIndex(r => along < r.km + PASS_KM); return i < 0 ? rows.length : i; };

/**
 * Con una lectura (along: km en la pista, o null sin GPS), la viñeta que viene (índice en rows, ordenadas por km;
 * rows.length al final). mode: 'hand' no avanza con el GPS. Tras moverla a mano, el GPS no pasa de las que quedan
 * detrás de donde estabas (hold) hasta que avances.
 */
export function rbStep(N, rows, along, mode = 'both') {
  if (N.i == null) { N.i = upcoming(rows, along ?? 0); N.at = N.last = along; return N.i; }
  // la misma lectura otra vez (se pinta y se avisa con ella): no confirma un salto ni mueve nada
  if (along === N.last || along == null || mode === 'hand') return N.i;
  N.last = along;
  if (N.at != null && Math.abs(along - N.at) > JUMP_KM) {
    // un salto: si la siguiente lectura sigue allí (otra vez cobertura, o la pista se retoma más adelante), se resitúa
    if (N.jump != null && Math.abs(along - N.jump) <= JUMP_KM) { N.i = upcoming(rows, along); N.at = along; N.jump = N.hold = null; }
    else N.jump = along;
    return N.i;
  }
  N.jump = null; N.at = along;
  while (N.i < rows.length && along >= rows[N.i].km + PASS_KM && !(N.hold != null && rows[N.i].km <= N.hold)) N.i++;
  return N.i;
}

/** A mano (botón o mando): d = +1 la siguiente, −1 la anterior. along: donde estás (lo de detrás no avanza solo). */
export function rbMove(N, rows, d, along = null) {
  N.i = Math.min(rows.length, Math.max(0, (N.i ?? 0) + d));
  N.hold = along ?? N.at;
  if (d > 0 && N.i >= rows.length) N.hold = null;
  return N.i;
}

/** La viñeta que viene si está a menos de km y aún no se avisó (y la marca), o null. */
export function rbWarn(N, rows, along, km) {
  const r = rows[N.i], k = r && (r.id ?? `${r.km}`);
  if (!r || along == null || N.warned.has(k) || r.km < along || r.km - along > km) return null;
  N.warned.add(k);
  return r;
}
