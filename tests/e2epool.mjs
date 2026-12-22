// Reparto de los grupos de pruebas de pantalla (tests/e2e.mjs), sin navegador para poder probarlo (tests/e2epool.test.js).

// los que más tardan, primero: si uno largo empieza el último, los demás acaban y la tanda le espera a él solo
export const SLOW = ['inicio', 'varios', 'navegar', 'accesibilidad', 'pro'];

/** Los grupos sin repetir, con los lentos delante y el resto en orden alfabético. */
export const inOrder = names => {
  const rank = n => SLOW.includes(n) ? SLOW.indexOf(n) : SLOW.length;
  return [...new Set(names)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
};

/** Pasa run a cada elemento, con jobs a la vez como mucho; devuelve los resultados en el orden de items. */
export async function pool(items, jobs, run) {
  const out = [], queue = items.entries();
  await Promise.all(Array.from({length: Math.min(jobs, items.length)}, async () => { for (const [i, x] of queue) out[i] = await run(x); }));
  return out;
}
