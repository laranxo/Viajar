// Salidas (entrega 2 del viaje multimodal, fase 1): una pista de Mapas y pistas (S.layers) grabada o importada puede
// colgar de un día del Diario (layer.day = id del día) y llevar su medio (layer.mode, de MODES): la salida a pie, en
// bici o en kayak de ese día, con el vehículo parado. Campos opcionales: sin ellos la pista es una pista como siempre,
// así que los datos de antes no cambian. Borrar el día no toca la pista (se lee como suelta): así una sincronización
// que devuelve el día no la deja sin su salida. Sin DOM: se prueba con node --test.

/** Medios de una salida, con su icono. */
export const MODES = {pie: '🥾', bici: '🚲', moto: '🏍', kayak: '🛶', otro: '🧭'};

/**
 * Deja las salidas en orden al abrir, restaurar o recibir datos: un día que no es un id de texto, o un medio que no está
 * en MODES, se quitan. Un día que ya no existe NO se quita: la pista se lee como suelta (outingDay) y, si el día vuelve
 * al sincronizar (el otro móvil lo cambió), vuelve con su salida. Devuelve cuántas arregló.
 */
export function cleanOutings(st) {
  let n = 0;
  for (const l of Array.isArray(st.layers) ? st.layers : []) {
    if (!l || typeof l !== 'object') continue;
    if ('day' in l && typeof l.day !== 'string') { delete l.day; n++; }
    if ('mode' in l && !(l.day && Object.hasOwn(MODES, l.mode))) { delete l.mode; n++; }
  }
  return n;
}

/** El día del que cuelga una pista, o null si es suelta (sin día o con uno que ya no existe). */
export const outingDay = (l, st) => (l?.day && Array.isArray(st.days) && st.days.find(d => d?.id === l.day)) || null;

/** Las salidas de un día (pistas con layer.day = su id), en el orden de la lista. */
export const outingsOf = (dayId, st) => (Array.isArray(st.layers) ? st.layers : []).filter(l => l?.day === dayId);

/** Cuelga una pista de un día con su medio, o la suelta (dayId vacío). */
export function setOuting(layer, dayId, mode = 'pie') {
  if (!dayId) { delete layer.day; delete layer.mode; return layer; }
  layer.day = dayId; layer.mode = Object.hasOwn(MODES, mode) ? mode : 'otro';
  return layer;
}
