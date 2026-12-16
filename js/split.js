// Gastos repartidos: quién pagó cada gasto y para quién, cuánto ha puesto y cuánto le toca a cada uno, y las
// transferencias mínimas para quedar en paz. Sin servidor: cada diario lleva sus personas (J.people) y cada gasto su
// pagador (e.by) y, si no es de todos, para quién (e.for). Sin DOM: se prueba con node --test.

/** Personas de un diario, sin vacíos ni repetidas. */
export const peopleOf = J => [...new Set((J?.people || []).map(s => String(s).trim()).filter(Boolean))];

/** Lista escrita a mano («Manu, Ana y Luis» o con comas o punto y coma) → nombres. */
export const parsePeople = s => [...new Set(String(s || '').split(/\s*(?:[,;\n]|\s+y\s+|\s+and\s+|\s+et\s+)\s*/i).map(x => x.trim()).filter(Boolean))];

/** Para quién es un gasto: los de e.for que siguen en el diario o, si no dice, todos. */
export const shareOf = (e, people) => { const f = (e.for || []).filter(p => people.includes(p)); return f.length ? f : people; };

/**
 * Cuentas del diario. Solo gastos (los ingresos no se reparten) en la moneda de casa (e.eur).
 * Devuelve {per: {nombre: {paid, share, net}}, transfers: [{from, to, eur}], unassigned: apuntes sin pagador conocido, total}.
 * net > 0: le deben; net < 0: debe.
 */
export function balances(entries, people) {
  const per = Object.fromEntries(people.map(p => [p, {paid: 0, share: 0, net: 0}]));
  let unassigned = 0, total = 0;
  if (people.length < 2) return {per, transfers: [], unassigned, total};
  for (const e of entries) {
    if (e.kind === 'ingreso' || !(+e.eur > 0)) continue;
    if (!people.includes(e.by)) { unassigned++; continue; }
    const v = +e.eur, who = shareOf(e, people);
    total += v;
    per[e.by].paid += v;
    for (const p of who) per[p].share += v / who.length;
  }
  for (const p of people) per[p].net = per[p].paid - per[p].share;
  return {per, transfers: settle(per), unassigned, total};
}

/** Transferencias para quedar en paz: el que más debe paga al que más le deben, hasta cuadrar (céntimos fuera). */
export function settle(per) {
  const debt = Object.entries(per).map(([p, x]) => [p, x.net]).filter(([, v]) => Math.abs(v) >= 0.005);
  const out = [], give = debt.filter(([, v]) => v < 0).map(([p, v]) => [p, -v]), get = debt.filter(([, v]) => v > 0);
  give.sort((a, b) => b[1] - a[1]); get.sort((a, b) => b[1] - a[1]);
  let i = 0, j = 0;
  while (i < give.length && j < get.length) {
    const v = Math.min(give[i][1], get[j][1]);
    if (v >= 0.005) out.push({from: give[i][0], to: get[j][0], eur: Math.round(v * 100) / 100});
    give[i][1] -= v; get[j][1] -= v;
    if (give[i][1] < 0.005) i++;
    if (get[j][1] < 0.005) j++;
  }
  return out;
}

/** Quién pagó el último gasto con pagador del diario (para proponerlo en el siguiente). */
export const lastPayer = (entries, people) => [...entries].filter(e => people.includes(e.by)).sort((a, b) => (a.date || '').localeCompare(b.date || '')).at(-1)?.by || people[0] || '';
