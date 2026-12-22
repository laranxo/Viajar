// Ir hacia un punto por rumbo y distancia, y qué hacer al salirte de una pista (fase 1 de las ideas de apps 4x4 y moto,
// Manu 2026-12-21). Es la tercera forma de navegar, junto a la ruta por carretera y seguir una pista: hacia un punto
// aunque no haya camino en el mapa, como en DMD2 u OsmAnd. Al salirte de la pista la app no te obliga a volver al punto
// que te saltaste (la queja de los moteros con MyRouteApp y Calimoto): eliges volver por lo más corto, seguir hasta el
// siguiente punto de la pista o no hacer caso. Sin DOM ni red: se prueba con node --test.
import {haversine} from './util.js';
import {pointAt} from './rbedit.js';

/** Metros a los que se da por llegado a un punto, por grupo de vehículo (drive.js driveGroup): a pie o en bici, más cerca. */
export const ARRIVE_M = {foot: 30, bike: 50, other: 100};
/** Metros de llegada del grupo g. */
export const arriveM = g => ARRIVE_M[g] || ARRIVE_M.other;
/** Qué es el destino: un punto que elegiste, volver a la pista o seguir hasta su siguiente punto (textos goal.kind.*). */
export const GOAL_KINDS = ['point', 'back', 'skip'];

/**
 * Destino para volver a la pista por lo más corto: el punto de la pista T (follow.prepare) más cerca de ti.
 * st: el estado de followState (along: km de la pista a la altura de donde estás). trk: la firma de la pista (T.sig), para
 * olvidar el destino si dejas de seguirla o la inviertes (driveui.js se la pone a T).
 */
export const backGoal = (T, st) => ({...pointAt(T, st.along), along: st.along, kind: 'back', trk: T.sig});

/**
 * Destino para seguir sin volver atrás: el siguiente punto de la pista T por delante de from (km de la pista: lo más
 * lejos que llegaste, por ella o a su altura fuera de ella) o, si no queda ninguno, el final (end). Su nombre, vacío si no lo tiene.
 */
export function skipGoal(T, from) {
  const p = T.pts.find(x => x.kind === 'pt' && x.along > from + 0.05);
  const along = p ? p.along : T.total;
  return {...pointAt(T, along), along, name: p?.name || '', kind: 'skip', end: !p, trk: T.sig};
}

/** ¿Llegaste al destino? at: tu posición {lat, lon}; m: metros de llegada (arriveM). */
export const reached = (at, goal, m) => !!(at && goal) && haversine(at, goal) * 1000 <= m;

/** ¿El destino es de la pista (volver o seguir) y ya no vale con la que sigues (otra, invertida o ninguna: sig null)? */
export const staleGoal = (goal, sig) => !!goal && goal.kind !== 'point' && goal.trk !== sig;

/**
 * ¿Has vuelto a la pista? Volver o seguir se dan por hechos al estar otra vez en la pista (st.out falso) cerca del punto
 * elegido: a menos de 1 km de él por la pista, para que pasar junto a otro tramo de la misma pista no lo borre.
 */
export const rejoined = (goal, st) => !!(goal && st && goal.kind !== 'point' && !st.out && Math.abs(st.along - goal.along) < 1);

/**
 * Un destino limpio para guardarlo, o null si no vale: coordenadas en rango, nombre de texto corto y su tipo. Lo que no
 * se reconoce se quita (llega de un clic en el mapa o de una copia de seguridad).
 */
export function cleanGoal(g) {
  const lat = +g?.lat, lon = +g?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const out = {lat: +lat.toFixed(5), lon: +lon.toFixed(5), name: String(g.name || '').slice(0, 120), kind: GOAL_KINDS.includes(g.kind) ? g.kind : 'point'};
  if (out.kind !== 'point') {
    if (Number.isFinite(+g.along)) out.along = +g.along;
    if (typeof g.trk === 'string') out.trk = g.trk.slice(0, 60);
    if (g.end === true) out.end = true;
  }
  return out;
}
