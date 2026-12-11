/* Xeito Overland – planificador overland offline (PWA).
   Datos base: data/db.json (cada dato con fuente, fecha, tipo A-F, fiabilidad y estado).
   Estado del usuario: IndexedDB (clave única "state"), con exportación/importación JSON. */
{
'use strict';
const VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';
const fmt = (n, d = 0) => n == null || isNaN(n) ? '—' : (Math.abs(n) < 0.5 * 10 ** -d ? 0 : Number(n)).toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
const eur = (n, d = 0) => n == null || isNaN(n) ? '—' : fmt(n, d) + ' €';
const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0'); };
const uid = () => Math.random().toString(36).slice(2, 9);
const toast = m => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 3500); };

/* ---------- Almacenamiento (IndexedDB con respaldo en localStorage) ---------- */
const store = {
  db: null,
  async open() {
    if (!('indexedDB' in window)) return null;
    return this.db || (this.db = await new Promise(r => {
      const q = indexedDB.open('xeito-overland', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => r(q.result); q.onerror = () => r(null);
    }));
  },
  async get(k) {
    try { const d = await this.open(); if (d) return await new Promise(r => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); } catch (e) {}
    try { return JSON.parse(localStorage.getItem('xo.' + k)); } catch (e) { return null; }
  },
  async set(k, v) {
    try { const d = await this.open(); if (d) { await new Promise(r => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = r; t.onerror = r; }); return; } } catch (e) {}
    try { localStorage.setItem('xo.' + k, JSON.stringify(v)); } catch (e) {}
  }
};

/* ---------- Estado ---------- */
const TERRAINS = {autopista:'Autopista', convencional:'Carretera convencional', montana:'Carretera de montaña', pista:'Pista de tierra', arena:'Arena', barro:'Barro', ferry:'Ferri'};
const CATS = {combustible:'Combustible', peajes:'Peajes', ferris:'Ferris', visados:'Visados', aduanas:'Aduanas y escoltas', seguros:'Seguros', vida:'Gastos de vida', mantenimiento:'Mantenimiento', generales:'Generales', imprevistos:'Imprevistos'};
const RECURRENT = ['combustible','peajes','vida','mantenimiento','generales'];
const defaultVehicle = () => ({
  name:'Iveco Xeito', make:'Iveco Eurocargo 95E21W 4x4', year:1999, engine:'Diésel mecánico 5,88 l (8060.45)', power:207,
  length:7.5, width:2.5, height:3.5, weight:null, mma:null, axles:2, fuel:'gasóleo',
  cons:22, tanks:[300,100,100], reserve:50, speed:60, occupants:2, tyres:'365/80R20 / 13R20',
  factors:{autopista:1.0, convencional:1.0, montana:1.15, pista:1.25, arena:1.6, barro:1.5},
  load:1.0
});
const defaultSettings = () => ({
  nationality:'ES', start:today(), fxMode:'oficial', initialFuel:500, budget:null,
  defFood:12, defCamp:10, defOther:5, defFuelEur:1.4, maintKm:0, healthDay:0, bankPct:0, contingency:0,
  dzEscort:true,
  hyp:{opt:{fuel:0.95, life:0.9, km:1.0, extra:0}, pro:{fuel:1, life:1, km:1, extra:0}, des:{fuel:1.15, life:1.15, km:1.1, extra:1500}}
});
let DB = null;          // base de datos cargada
let S = null;           // estado del usuario
let dbIndex = {};       // id -> dato

function newScenario(route) {
  const r = route || DB.routes[0];
  return {id: uid(), name: r ? r.name : 'Nuevo escenario', legs: (r ? r.legs : []).map(l => ({a:l[0], b:l[1], terrain:l[2], km:null, toll:null, ferryEur:null})), days: Object.assign({}, r ? r.days : {}), notes:''};
}
async function loadState() {
  S = await store.get('state');
  if (!S) S = {v:1, vehicle: defaultVehicle(), settings: defaultSettings(), scenarios: [], active: null, expenses: [], overrides: {}, live: {fx:{}, fxHistory:[], osrm:{}, lastUpdate:null}, dbHistory: [], dbVersion: null};
  S.settings = Object.assign(defaultSettings(), S.settings);
  S.vehicle = Object.assign(defaultVehicle(), S.vehicle);
}
const save = () => store.set('state', S);
const scn = () => S.scenarios.find(x => x.id === S.active) || S.scenarios[0];

/* ---------- Base de datos ---------- */
async function loadDB(network) {
  let fresh = null;
  try { const r = await fetch('data/db.json', {cache: network ? 'no-cache' : 'default'}); if (r.ok) fresh = await r.json(); } catch (e) {}
  const cached = await store.get('db');
  if (fresh && cached && fresh.meta.version !== cached.meta.version) {
    // no sobrescribir en silencio: guardar los valores anteriores que cambian
    const old = {}; cached.data.forEach(x => old[x.id] = x);
    fresh.data.forEach(x => { const o = old[x.id]; if (o && JSON.stringify(o.value) !== JSON.stringify(x.value)) S.dbHistory.push({id:x.id, date: today(), from:o.value, to:x.value, fromVersion: cached.meta.version, toVersion: fresh.meta.version}); });
  }
  DB = fresh || cached;
  if (fresh) await store.set('db', fresh);
  applyUser();
}
/* Capa de ediciones del usuario: todo lo de la base se puede cambiar o ampliar sin perder el dato original */
function applyUser() {
  const E = S.edit = S.edit || {ferries:{}, borders:{}, places:{}};
  S.customData = S.customData || []; S.customFerries = S.customFerries || []; S.customBorders = S.customBorders || [];
  DB = JSON.parse(JSON.stringify(DB));
  DB.ferries = DB.ferries.concat(S.customFerries); DB.borders = DB.borders.concat(S.customBorders);
  DB.ferries.forEach(f => { if (E.ferries[f.id]) { Object.assign(f, E.ferries[f.id]); f.status = 'usuario'; } });
  DB.borders.forEach(b => { if (E.borders[b.id]) { Object.assign(b, E.borders[b.id]); b.source_name = (b.source_name || '') + ' · editado por ti'; } });
  DB.places.forEach(p => { if (E.places[p.id]) Object.assign(p, E.places[p.id]); });
  DB.data = DB.data.concat(S.customData);
  dbIndex = {}; DB.data.forEach(x => dbIndex[x.id] = x);
}
const reapply = async () => { const base = await store.get('db'); if (base) DB = base; applyUser(); };
// Valor efectivo de un dato: el del usuario (si lo ha corregido) o el de la base
function datum(id) {
  const base = dbIndex[id]; const ov = S.overrides[id];
  if (ov) return Object.assign({}, base || {id}, {value: ov.value, status: 'usuario', notes: (ov.note || '') + (base ? ' (base: ' + base.value + ')' : ''), consulted: ov.date});
  return base || null;
}
const val = id => { const d = datum(id); return d && d.status !== 'pendiente' ? d.value : null; };
const place = id => DB.places.find(p => p.id === id) || (S.customPlaces || []).find(p => p.id === id);
const allPlaces = () => DB.places.concat(S.customPlaces || []);
const EXTRA_C = {SD:'Sudán', NE:'Níger', ML:'Malí', SN:'Senegal', TD:'Chad'};
const cname = c => (DB.countries[c] || {}).name || EXTRA_C[c] || c;
const ccur = c => (DB.countries[c] || {}).cur || 'EUR';

/* Tipo de cambio: unidades de moneda local por 1 EUR */
function fxRate(cur, country) {
  if (cur === 'EUR') return 1;
  if (S.settings.fxMode === 'paralelo' && country) { const p = val(country + '.economia.fx_paralelo'); if (p) return p; }
  const live = S.live.fx[cur]; if (live) return live.rate;
  const c = Object.keys(DB.countries).find(k => DB.countries[k].cur === cur);
  if (c) { const v = val(c + '.economia.fx_eur'); if (v) return v; }
  if (cur === 'USD') return S.live.fx.USD ? S.live.fx.USD.rate : 1.0762;
  return null;
}
const toEur = (amount, cur, country) => { const r = fxRate(cur, country); return r ? amount / r : null; };

/* ---------- Geografía ---------- */
function hav(a, b) { const R = 6371, t = Math.PI/180; const dLa = (b.lat-a.lat)*t, dLo = (b.lon-a.lon)*t; const h = Math.sin(dLa/2)**2 + Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
const legKey = l => [l.a, l.b].join('>');
function legKm(l) {
  if (l.terrain === 'ferry') return {km:0, src:'ferri'};
  if (l.km != null && l.km !== '') return {km:+l.km, src:'usuario'};
  const o = S.live.osrm[legKey(l)] || S.live.osrm[[l.b, l.a].join('>')];
  if (o) return {km:o.km, src:'osrm', date:o.date};
  const a = place(l.a), b = place(l.b); if (!a || !b) return {km:0, src:'?'};
  return {km: Math.round(hav(a, b) * 1.25), src:'estimado'};
}
function findFerry(a, b) { return DB.ferries.find(f => (f.from === a && f.to === b) || (f.from === b && f.to === a)); }
function findToll(a, b) { return DB.tolls.find(t => (t.a === a && t.b === b) || (t.a === b && t.b === a)); }
function borderStatus(c1, c2) {
  if (c1 === c2) return null;
  const list = DB.borders.filter(x => (x.a === c1 && x.b === c2) || (x.a === c2 && x.b === c1));
  if (!list.length) return {status:'desconocida', list};
  return {status: list.some(x => x.status === 'abierta') ? 'abierta' : 'cerrada', list};
}

/* ---------- Motor de cálculo ---------- */
function dieselEur(pl, mult) {
  const c = pl.country; const d = datum(c + '.combustible.gasoleo');
  let local = d && d.status !== 'pendiente' ? d.value : null, flag = d ? d.status : 'pendiente';
  if (local != null && pl.region === 'sahara') { const f = val('MA.combustible.factor_sahara'); if (f) { local *= f; flag = 'estimado'; } }
  let e = local != null ? toEur(local, ccur(c), c) : null;
  if (e == null) { e = S.settings.defFuelEur; flag = 'supuesto'; local = null; }
  return {eur: e * mult, local, cur: ccur(c), flag};
}

function simulateFuel(legs, stops, cap, res, fuel, mode) {
  const out = []; let cost = 0;
  for (let i = 0; i < legs.length; i++) {
    const s = stops[i]; const need = legs[i].liters;
    if (s) {
      let remain = 0; for (let j = i; j < legs.length; j++) remain += legs[j].liters;
      let buy = 0;
      if (mode === 'opt') {
        // si hay otra parada más barata al alcance, comprar solo lo justo para llegar; si no, llenar sin pasar de lo que queda de viaje
        let acc = 0, target = null;
        for (let j = i; j < legs.length; j++) { acc += legs[j].liters; if (acc > cap - res) break; const nx = stops[j+1]; if (nx && nx.eur < s.eur) { target = acc; break; } }
        buy = target != null ? Math.max(0, target + res - fuel) : Math.max(0, Math.min(cap, remain + res) - fuel);
        // no hacer repostajes pequeños si se llega con margen a la siguiente parada y no es más cara
        let k = i + 1; while (k < legs.length && !stops[k]) k++;
        let toNext = 0; for (let j = i; j < k; j++) toNext += legs[j].liters;
        const nx = stops[k];
        if (target == null && fuel - toNext >= res && nx && nx.eur <= s.eur * 1.001 && k < legs.length) buy = 0;
        if (buy < 40 && fuel - toNext >= res) buy = 0;
      } else if (fuel - need < res) buy = cap - fuel; // llenar del todo al quedarse sin margen
      buy = Math.min(buy, cap - fuel);
      if (buy > 0.5) { const c = legs[i].A.country; out.push({place: legs[i].A, country: c, liters: buy, eurL: s.eur, local: s.local, cur: s.cur, flag: s.flag, eur: buy * s.eur, fuelBefore: fuel}); cost += buy * s.eur; fuel += buy; }
      legs[i].fuelStart = fuel;
    }
    fuel -= need; if (mode === 'opt') legs[i].fuelEnd = fuel; if (fuel < 0) fuel = 0;
  }
  return {refuels: out, cost, fuelEnd: fuel};
}
function compute(sc, hk) {
  hk = hk || 'pro';
  const H = S.settings.hyp[hk] || {fuel:1, life:1, km:1, extra:0};
  const V = S.vehicle, st = S.settings, occ = +V.occupants || 1;
  const warn = []; const flags = new Set();
  const cost = {}; Object.keys(CATS).forEach(k => cost[k] = 0);
  const byCountry = {}; const addC = (c, cat, v) => { if (!v) return; (byCountry[c] = byCountry[c] || {})[cat] = (byCountry[c][cat] || 0) + v; cost[cat] += v; };
  const kmC = {}, litC = {};
  const legs = sc.legs.map((l, i) => {
    const A = place(l.a), B = place(l.b);
    if (!A || !B) { warn.push(['bad', 'Tramo ' + (i+1) + ': lugar desconocido.']); return null; }
    const k = legKm(l); const km = k.km * H.km;
    if (k.src === 'estimado') flags.add('km');
    const r = {i, l, A, B, km, kmSrc: k.src, liters: 0};
    if (l.terrain === 'ferry') {
      const f = findFerry(l.a, l.b); r.ferry = f;
      let e = l.ferryEur != null && l.ferryEur !== '' ? +l.ferryEur : (f && f.price_camper_from_eur);
      if (l.ferryEur == null || l.ferryEur === '') { flags.add('ferry'); }
      if (!f) warn.push(['bad', 'No hay ferri registrado entre ' + A.name + ' y ' + B.name + '. Introduce el precio a mano.']);
      if (e == null) { warn.push(['warn', 'Ferri ' + A.name + '–' + B.name + ': precio pendiente. Introdúcelo en la pestaña Ruta (cotización para 7,5 m × 3,5 m).']); e = 0; }
      r.ferryEur = e; addC(B.country === 'ES' || B.country === 'IT' || B.country === 'FR' ? A.country : B.country, 'ferris', e);
      return r;
    }
    const fac = (V.factors[l.terrain] || 1) * (V.load || 1);
    r.liters = km * V.cons / 100 * fac;
    // reparto entre países si el tramo cruza frontera
    const parts = A.country === B.country ? [[A.country, 1]] : [[A.country, .5], [B.country, .5]];
    parts.forEach(([c, p]) => { kmC[c] = (kmC[c] || 0) + km * p; litC[c] = (litC[c] || 0) + r.liters * p; });
    if (A.country !== B.country) {
      const bs = borderStatus(A.country, B.country);
      if (bs && bs.status === 'cerrada') warn.push(['bad', 'Frontera ' + cname(A.country) + '–' + cname(B.country) + ' CERRADA: ' + bs.list.map(x => x.notes).join(' ')]);
      if (bs && bs.status === 'desconocida') warn.push(['warn', 'Frontera ' + cname(A.country) + '–' + cname(B.country) + ': sin datos. Verificar antes de planificar.']);
    }
    const t = l.toll != null && l.toll !== '' ? {cost:+l.toll, cur:'EUR'} : findToll(l.a, l.b);
    if (t) { r.toll = toEur(t.cost, t.cur, A.country); addC(A.country, 'peajes', r.toll); }
    return r;
  }).filter(Boolean);

  /* Simulación de repostajes: en cada parada, si hay una más barata al alcance, comprar lo justo para llegar; si no, llenar (sin pasar de lo que queda de viaje) */
  const cap = V.tanks.reduce((a, b) => a + (+b || 0), 0), res = +V.reserve || 0;
  let fuel = Math.min(+st.initialFuel || 0, cap); const fuel0 = fuel;
  const stops = legs.map(r => r.l.terrain === 'ferry' || r.A.fuel === false ? null : Object.assign({r}, dieselEur(r.A, H.fuel)));
  const refuels = []; let autonomyOk = true;
  legs.forEach(r => { if (r.liters > cap - res) { autonomyOk = false; warn.push(['bad', 'Tramo ' + r.A.name + '–' + r.B.name + ': necesita ' + fmt(r.liters) + ' l y la capacidad útil es ' + fmt(cap - res) + ' l. Lleva bidones o parte el tramo.']); } });
  const sim = simulateFuel(legs, stops, cap, res, fuel0, 'opt');
  sim.refuels.forEach(x => { refuels.push(x); addC(x.country, 'combustible', x.eur); if (x.flag === 'supuesto') flags.add('fuel'); });
  fuel = sim.fuelEnd;
  // Comparación: llenar del todo cada vez que el siguiente tramo dejaría el depósito por debajo de la reserva
  const simB = simulateFuel(JSON.parse(JSON.stringify(legs.map(r => ({liters: r.liters, A: r.A})))), stops, cap, res, fuel0, 'llenar');
  const lastPrice = (stops.filter(Boolean).slice(-1)[0] || {eur: st.defFuelEur}).eur;
  const fuelCompare = {opt: sim.cost, base: simB.cost, endOpt: sim.fuelEnd, endBase: simB.fuelEnd, lastPrice,
    // se valora el gasóleo que sobra al final al último precio, para comparar en igualdad
    saving: (simB.cost - simB.fuelEnd * lastPrice) - (sim.cost - sim.fuelEnd * lastPrice), stopsOpt: sim.refuels.length, stopsBase: simB.refuels.length};
  /* Países, días y calendario */
  const seq = []; legs.forEach(r => { [r.A.country, r.B.country].forEach(c => { if (seq[seq.length-1] !== c) seq.push(c); }); });
  const visited = [...new Set(seq)].filter(c => DB.countries[c] && DB.countries[c].region !== 'europa');
  const days = {}; visited.forEach(c => days[c] = +(sc.days[c] || 0));
  const totalDays = Object.values(days).reduce((a, b) => a + b, 0) || 1;
  const cal = []; let d0 = new Date(st.start + 'T12:00:00');
  const appearances = {}; seq.forEach(c => appearances[c] = (appearances[c] || 0) + 1);
  seq.forEach(c => { if (!days[c] && days[c] !== 0) return; const n = Math.round(days[c] / appearances[c]); const s = new Date(d0); d0 = new Date(d0.getTime() + n * 864e5); cal.push({c, n, from: s, to: new Date(d0)}); });

  /* Administrativos, seguros y vida por país */
  visited.forEach(c => {
    const nat = st.nationality;
    const vc = datum(c + '.visados.coste.' + nat);
    if (!vc || vc.status === 'pendiente') { warn.push(['warn', cname(c) + ': coste de visado para pasaporte ' + nat + ' pendiente.']); flags.add('visa'); }
    else { const curV = vc.currency || 'EUR'; addC(c, 'visados', toEur(vc.value, curV, c) * occ); }
    const vmax = val(c + '.visados.dias_max.' + nat);
    if (vmax && cal.filter(x => x.c === c).some(x => x.n > vmax)) warn.push(['bad', cname(c) + ': estancia prevista supera los ' + vmax + ' días del visado.']);
    const imp = val(c + '.aduanas.coste'); if (imp) addC(c, 'aduanas', toEur(imp, datum(c + '.aduanas.coste').currency || 'EUR', c));
    const imax = val(c + '.aduanas.dias_max'); if (imax && days[c] > imax) warn.push(['bad', cname(c) + ': ' + days[c] + ' días supera el máximo de importación temporal del vehículo (' + imax + ').']);
    if (c === 'DZ' && st.dzEscort) { const e = val('DZ.aduanas.escolta_dia') || 90; addC(c, 'aduanas', e * days[c]); }
    if (c === 'LY') warn.push(['bad', 'Libia: solo con agencia, invitación y escoltas obligatorias. Coste de agencia pendiente.']);
    if (c === 'EG') warn.push(['warn', 'Egipto: probablemente exige Carnet de Passage (garantía, no gasto) y no hay acceso por tierra para extranjeros.']);
    const ins = datum(c + '.seguros.coste');
    if (ins && ins.status !== 'pendiente') addC(c, 'seguros', toEur(ins.value, ins.currency, c)); else flags.add('seguro');
    // vida
    const cur = ccur(c);
    const food = val(c + '.vida.comida_pp_dia'), camp = val(c + '.vida.camping_noche');
    const foodE = food != null ? toEur(food, cur, c) : st.defFood; if (food == null) flags.add('vida');
    const campE = camp != null ? toEur(camp, cur, c) : st.defCamp;
    addC(c, 'vida', (foodE * occ + campE + st.defOther * occ) * days[c] * H.life);
    addC(c, 'generales', (+st.healthDay || 0) * occ * days[c]);
  });
  const kmTotal = legs.reduce((a, r) => a + r.km, 0);
  cost.mantenimiento += kmTotal * (+st.maintKm || 0);
  const foreign = Object.keys(byCountry).filter(c => !['ES','FR','IT'].includes(c)).reduce((a, c) => a + Object.values(byCountry[c]).reduce((x, y) => x + y, 0), 0);
  cost.generales += foreign * (+st.bankPct || 0) / 100;
  cost.imprevistos += (+st.contingency || 0) + (+H.extra || 0);
  const total = Object.values(cost).reduce((a, b) => a + b, 0);
  const recurrent = RECURRENT.reduce((a, k) => a + cost[k], 0);
  const litersTotal = legs.reduce((a, r) => a + r.liters, 0);
  return {legs, refuels, cost, byCountry, kmC, litC, kmTotal, litersTotal, total, recurrent, punctual: total - recurrent,
    days, totalDays, visited, seq, cal, warn, flags, fuel0, fuelEnd: fuel, cap, autonomyOk, occ, fuelCompare};
}

/* ---------- Actualización con conexión ---------- */
async function updateFx() {
  const urls = [['https://open.er-api.com/v6/latest/EUR', j => j.rates, 'ExchangeRate-API (open.er-api.com)'],
    ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json', j => { const o = {}; Object.entries(j.eur).forEach(([k, v]) => o[k.toUpperCase()] = v); return o; }, 'fawazahmed0 currency-api (jsDelivr)']];
  for (const [u, pick, name] of urls) {
    try {
      const r = await fetch(u, {cache:'no-store'}); if (!r.ok) continue; const rates = pick(await r.json());
      const curs = ['MAD','TND','DZD','EGP','MRU','LYD','USD']; let n = 0;
      curs.forEach(c => { if (rates[c]) { const old = S.live.fx[c]; if (old && Math.abs(old.rate - rates[c]) / old.rate > 0.0001) S.live.fxHistory.push({cur:c, date:today(), from:old.rate, to:rates[c]}); S.live.fx[c] = {rate: rates[c], date: today(), src: name, url: u}; n++; } });
      if (S.live.fxHistory.length > 500) S.live.fxHistory = S.live.fxHistory.slice(-500);
      return n;
    } catch (e) {}
  }
  return 0;
}
async function updateOsrm(sc, onProgress) {
  let n = 0; const todo = sc.legs.filter(l => l.terrain !== 'ferry' && !S.live.osrm[legKey(l)]);
  for (const l of todo) {
    const A = place(l.a), B = place(l.b); if (!A || !B) continue;
    try {
      const u = 'https://router.project-osrm.org/route/v1/driving/' + A.lon + ',' + A.lat + ';' + B.lon + ',' + B.lat + '?overview=simplified&geometries=geojson';
      const r = await fetch(u); if (!r.ok) continue; const j = await r.json();
      if (j.routes && j.routes[0]) {
        const g = j.routes[0].geometry.coordinates; const step = Math.max(1, Math.floor(g.length / 120));
        S.live.osrm[legKey(l)] = {km: Math.round(j.routes[0].distance / 1000), hours: +(j.routes[0].duration / 3600).toFixed(1), date: today(), geom: g.filter((_, i) => i % step === 0 || i === g.length - 1).map(p => [+p[0].toFixed(3), +p[1].toFixed(3)])};
        n++; onProgress && onProgress(n, todo.length);
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 1100));
  }
  return n;
}
async function updateAll(manual) {
  if (!navigator.onLine) { if (manual) toast('Sin conexión: se usan los datos guardados.'); return; }
  toast('Actualizando datos…');
  await loadDB(true);
  const nf = await updateFx();
  const sc = scn(); let no = 0;
  if (sc) no = await updateOsrm(sc, (i, t) => toast('Kilómetros por carretera: ' + i + ' de ' + t));
  S.live.lastUpdate = new Date().toISOString(); await save();
  toast('Actualizado: ' + nf + ' divisas, ' + no + ' tramos con km reales.');
  render();
}

/* ---------- Mapa (SVG sin conexión) ---------- */
let MAP = null;
async function loadMap() { if (MAP) return MAP; try { const r = await fetch('data/map.json'); MAP = await r.json(); } catch (e) { MAP = []; } return MAP; }
function drawMap(svg, R) {
  const W = svg.clientWidth || 600, Hh = svg.clientHeight || 400;
  const pts = []; R.legs.forEach(r => { pts.push(r.A, r.B); });
  let [x0, y0, x1, y1] = pts.length ? [Math.min(...pts.map(p => p.lon)), Math.min(...pts.map(p => p.lat)), Math.max(...pts.map(p => p.lon)), Math.max(...pts.map(p => p.lat))] : [-18, 15, 36, 45];
  const padX = Math.max(1.5, (x1 - x0) * .12), padY = Math.max(1.5, (y1 - y0) * .12); x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
  const my = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  const Y0 = my(y0), Y1 = my(y1); const sx = W / (x1 - x0), sy = Hh / ((Y1 - Y0) * 180 / Math.PI); const s = Math.min(sx, sy);
  const ox = (W - (x1 - x0) * s) / 2, oy = (Hh - (Y1 - Y0) * 180 / Math.PI * s) / 2;
  const P = (lon, lat) => [(ox + (lon - x0) * s).toFixed(1), (oy + (Y1 - my(lat)) * 180 / Math.PI * s).toFixed(1)];
  const vis = new Set(R.visited);
  let h = '';
  (MAP || []).forEach(c => c.p.forEach(poly => { let d = ''; for (let i = 0; i < poly.length; i += 2) { const q = P(poly[i], poly[i+1]); d += (i ? 'L' : 'M') + q[0] + ',' + q[1]; } h += '<path d="' + d + 'Z" fill="var(' + (vis.has(c.iso) ? '--vis' : '--land') + ')" stroke="var(--line)" stroke-width="0.7"><title>' + esc(c.n) + '</title></path>'; }));
  R.legs.forEach(r => {
    const o = S.live.osrm[legKey(r.l)] || S.live.osrm[[r.l.b, r.l.a].join('>')];
    let d;
    if (o && o.geom) d = o.geom.map((p, i) => (i ? 'L' : 'M') + P(p[0], p[1]).join(',')).join('');
    else { const a = P(r.A.lon, r.A.lat), b = P(r.B.lon, r.B.lat); d = 'M' + a.join(',') + 'L' + b.join(','); }
    const ferry = r.l.terrain === 'ferry';
    h += '<path d="' + d + '" fill="none" stroke="' + (ferry ? '#2b6cb0' : '#c4621d') + '" stroke-width="' + (ferry ? 2 : 3) + '" ' + (ferry || !o ? 'stroke-dasharray="6 4"' : '') + ' stroke-linecap="round"/>';
  });
  const seen = new Set();
  R.legs.forEach(r => [r.A, r.B].forEach(p => { if (seen.has(p.id)) return; seen.add(p.id); const q = P(p.lon, p.lat); h += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="4" fill="#2b2a26" stroke="#fff" stroke-width="1.5"/><text x="' + (+q[0] + 6) + '" y="' + (+q[1] - 5) + '" font-size="11" fill="var(--ink)" paint-order="stroke" stroke="var(--bg)" stroke-width="3">' + esc(p.name) + '</text>'; }));
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.innerHTML = h;
}

/* ---------- Vistas ---------- */
const stBadge = s => '<span class="st st-' + esc(s) + '">' + esc(s) + '</span>';
const flagText = {km:'Kilómetros estimados en línea recta × 1,25 (se recalculan con OSRM al actualizar con conexión).', ferry:'Precio de ferri «desde» para autocaravana estándar o pendiente: pide cotización para el Xeito.', fuel:'En algún país falta el precio del gasóleo: se usa tu precio por defecto.', visa:'Falta el coste de algún visado.', seguro:'Falta el coste del seguro fronterizo en algún país.', vida:'Coste de vida sin fuente en algún país: se usan tus valores por defecto.'};
function warnHtml(R) {
  return R.warn.map(([k, t]) => '<div class="warn ' + (k === 'bad' ? 'bad' : '') + '">' + esc(t) + '</div>').join('') +
    [...R.flags].map(f => '<div class="warn info">' + esc(flagText[f]) + '</div>').join('');
}
function catBars(cost, total) {
  return '<div class="bars">' + Object.keys(CATS).filter(k => cost[k] > 0.5).sort((a, b) => cost[b] - cost[a]).map(k => '<div class="b"><span>' + CATS[k] + '</span><span class="t"><i style="width:' + (cost[k] / total * 100).toFixed(1) + '%"></i></span><span class="n">' + eur(cost[k]) + '</span></div>').join('') + '</div>';
}

const views = {};
views.panel = () => {
  const sc = scn(); if (!sc) return '<p>No hay escenarios.</p>';
  const R = compute(sc), Ro = compute(sc, 'opt'), Rd = compute(sc, 'des');
  const spent = S.expenses.reduce((a, e) => a + (+e.eur || 0), 0);
  const bud = +S.settings.budget || null;
  return '<h1>' + esc(sc.name) + '</h1>' +
  '<div class="kpis">' +
   '<div class="kpi"><b>' + eur(R.total) + '</b><span>Presupuesto probable</span></div>' +
   '<div class="kpi"><b>' + fmt(R.kmTotal) + ' km</b><span>' + R.visited.map(cname).join(', ') + '</span></div>' +
   '<div class="kpi"><b>' + fmt(R.totalDays) + ' días</b><span>' + eur(R.total / R.totalDays) + ' por día</span></div>' +
   '<div class="kpi"><b>' + eur(R.total / R.occ) + '</b><span>por persona (' + R.occ + ')</span></div>' +
   '<div class="kpi"><b>' + eur(R.kmTotal ? R.total / R.kmTotal : 0, 2) + '</b><span>por km</span></div>' +
   '<div class="kpi"><b>' + eur(Ro.total) + ' – ' + eur(Rd.total) + '</b><span>optimista – desfavorable</span></div>' +
   (bud ? '<div class="kpi"><b>' + eur(bud - spent) + '</b><span>saldo (presupuesto ' + eur(bud) + ', gastado ' + eur(spent) + ')</span></div>' : '') +
  '</div>' +
  '<svg id="map" role="img" aria-label="Mapa de la ruta"></svg>' +
  '<p class="small muted">Línea continua: kilómetros reales por carretera (OSRM). Discontinua: tramo estimado o ferri.</p>' +
  '<h2>Dónde se va el dinero</h2>' + catBars(R.cost, R.total || 1) +
  '<h2>Avisos y datos pendientes</h2>' + (warnHtml(R) || '<p class="muted">Sin avisos.</p>');
};
views.ruta = () => {
  const sc = scn(); const R = compute(sc);
  const opts = sel => allPlaces().slice().sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name)).map(p => '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(cname(p.country) + ' · ' + p.name) + '</option>').join('');
  const tops = sel => Object.entries(TERRAINS).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + v + '</option>').join('');
  return '<h1>Ruta</h1>' +
  '<div class="card"><div class="row"><div><label for="nm">Nombre del escenario</label><input id="nm" value="' + esc(sc.name) + '" style="width:min(420px,80vw)"></div>' +
  '<div><label for="preset">Cargar ruta base</label><select id="preset"><option value="">—</option>' + DB.routes.map(r => '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>').join('') + '</select></div></div></div>' +
  '<h2>Tramos</h2><div class="scroll"><table class="legs stack"><thead><tr><th>#</th><th>Desde</th><th>Hasta</th><th>Tipo</th><th class="n">km</th><th class="n">Peaje € / Ferri €</th><th></th></tr></thead><tbody>' +
  sc.legs.map((l, i) => { const r = R.legs.find(x => x.i === i) || {}; const k = legKm(l);
    return '<tr data-i="' + i + '"><td>' + (i+1) + '</td><td><select data-f="a">' + opts(l.a) + '</select></td><td><select data-f="b">' + opts(l.b) + '</select></td><td><select data-f="terrain">' + tops(l.terrain) + '</select></td>' +
    '<td class="n">' + (l.terrain === 'ferry' ? '—' : '<input type="number" data-f="km" placeholder="' + k.km + '" value="' + esc(l.km ?? '') + '" style="width:80px"><br><span class="small muted">' + (k.src === 'osrm' ? 'OSRM ' + esc(k.date) : k.src) + '</span>') + '</td>' +
    '<td class="n">' + (l.terrain === 'ferry' ? '<input type="number" data-f="ferryEur" placeholder="' + (r.ferry && r.ferry.price_camper_from_eur || '?') + '" value="' + esc(l.ferryEur ?? '') + '" style="width:80px">' : '<input type="number" data-f="toll" placeholder="' + (r.toll ? Math.round(r.toll) : 0) + '" value="' + esc(l.toll ?? '') + '" style="width:80px">') + '</td>' +
    '<td><button class="sm" data-act="up">↑</button> <button class="sm" data-act="del" aria-label="Borrar tramo">✕</button></td></tr>'; }).join('') +
  '</tbody></table></div><div class="row"><button id="addLeg">Añadir tramo</button><button id="osrm" class="pri">Calcular km reales (con conexión)</button></div>' +
  '<p class="small muted">Los km vacíos usan OSRM si ya se calcularon o una estimación en línea recta × 1,25. Escribe un valor para fijarlo a mano. OSRM usa el perfil de coche, no de camión: no tiene en cuenta altura ni peso.</p>' +
  '<h2>Días por país</h2><div class="row">' + R.visited.map(c => '<div><label for="d_' + c + '">' + esc(cname(c)) + '</label><input type="number" id="d_' + c + '" data-c="' + c + '" class="days" value="' + esc(sc.days[c] || 0) + '"></div>').join('') + '</div>' +
  '<h2>Lugar nuevo</h2><div class="card row"><div><label for="pn">Nombre</label><input id="pn"></div><div><label for="pc">País</label><select id="pc">' + Object.keys(DB.countries).map(c => '<option value="' + c + '">' + esc(cname(c)) + '</option>').join('') + '</select></div><div><label for="pla">Latitud</label><input id="pla" type="number" step="0.0001"></div><div><label for="plo">Longitud</label><input id="plo" type="number" step="0.0001"></div><button id="addPlace">Añadir lugar</button></div>';
};
views.combustible = () => {
  const R = compute(scn());
  const V = S.vehicle;
  const byC = Object.keys(R.kmC).map(c => '<tr><td>' + esc(cname(c)) + '</td><td class="n">' + fmt(R.kmC[c]) + '</td><td class="n">' + fmt(R.litC[c]) + '</td><td class="n">' + eur((R.byCountry[c] || {}).combustible || 0) + '</td></tr>').join('');
  return '<h1>Combustible</h1>' +
  '<div class="kpis"><div class="kpi"><b>' + fmt(R.litersTotal) + ' l</b><span>consumidos</span></div><div class="kpi"><b>' + fmt(R.refuels.reduce((a, x) => a + x.liters, 0)) + ' l</b><span>repostados</span></div><div class="kpi"><b>' + eur(R.cost.combustible) + '</b><span>coste repostajes</span></div><div class="kpi"><b>' + fmt(R.cap) + ' l</b><span>capacidad (' + V.tanks.join(' + ') + '), reserva ' + V.reserve + ' l</span></div><div class="kpi"><b>' + fmt(R.fuel0) + ' → ' + fmt(R.fuelEnd) + ' l</b><span>al salir → al llegar</span></div></div>' +
  '<div class="card row"><div><label for="if">Gasóleo al salir (l)</label><input type="number" id="if" value="' + esc(S.settings.initialFuel) + '"></div><div><label for="dfe">Precio por defecto si falta dato (€/l)</label><input type="number" step="0.01" id="dfe" value="' + esc(S.settings.defFuelEur) + '"></div></div>' +
  (() => { const f = R.fuelCompare; const pct = f.base ? f.saving / (f.base - f.endBase * f.lastPrice) * 100 : 0; return '<h2>Ahorro por repostar con cabeza</h2><div class="kpis"><div class="kpi"><b>' + eur(f.saving) + '</b><span>ahorro (' + fmt(pct, 1) + ' %)</span></div><div class="kpi"><b>' + eur(f.opt) + '</b><span>optimizado · ' + f.stopsOpt + ' repostajes · sobran ' + fmt(f.endOpt) + ' l</span></div><div class="kpi"><b>' + eur(f.base) + '</b><span>llenar al llegar a la reserva · ' + f.stopsBase + ' repostajes · sobran ' + fmt(f.endBase) + ' l</span></div></div><p class="small muted">Comparación: llenar los ' + fmt(R.cap) + ' l cada vez que el siguiente tramo te dejaría por debajo de la reserva, sin mirar precios. Para comparar en igualdad, el gasóleo que sobra al final se valora al último precio (' + fmt(f.lastPrice, 3) + ' €/l). Salida con ' + fmt(R.fuel0) + ' l en ambos casos.</p>'; })() +
  '<h2>Repostajes simulados</h2><p class="small muted">Regla: en cada parada, si hay otra más barata al alcance, se compra solo lo justo para llegar a ella (más la reserva); si no, se llena hasta lo que queda de viaje. No se reposta menos de 40 l si se llega con margen, ni en pasos fronterizos sin gasolinera conocida.</p>' +
  '<div class="scroll"><table class="stack"><thead><tr><th>Dónde</th><th class="n">Litros</th><th class="n">Precio local</th><th class="n">€/l</th><th class="n">Coste</th><th>Dato</th></tr></thead><tbody>' +
  R.refuels.map(x => '<tr><td>' + esc(x.place.name) + ' (' + esc(cname(x.country)) + ')</td><td class="n">' + fmt(x.liters) + '</td><td class="n">' + (x.local != null ? fmt(x.local, 2) + ' ' + esc(x.cur) : '—') + '</td><td class="n">' + fmt(x.eurL, 3) + '</td><td class="n">' + eur(x.eur) + '</td><td>' + stBadge(x.flag) + '</td></tr>').join('') + '</tbody></table></div>' +
  '<h2>Por país</h2><div class="scroll"><table><thead><tr><th>País</th><th class="n">km</th><th class="n">Litros</th><th class="n">Coste</th></tr></thead><tbody>' + byC + '</tbody></table></div>' +
  '<h2>Autonomía por tramo</h2><div class="scroll"><table class="stack"><thead><tr><th>Tramo</th><th>Tipo</th><th class="n">km</th><th class="n">Litros</th><th class="n">Depósito al llegar</th></tr></thead><tbody>' +
  R.legs.filter(r => r.l.terrain !== 'ferry').map(r => '<tr><td>' + esc(r.A.name + ' → ' + r.B.name) + '</td><td>' + TERRAINS[r.l.terrain] + '</td><td class="n">' + fmt(r.km) + '</td><td class="n">' + fmt(r.liters) + '</td><td class="n" style="color:' + (r.fuelEnd < V.reserve ? 'var(--bad)' : 'inherit') + '">' + fmt(r.fuelEnd) + ' l</td></tr>').join('') + '</tbody></table></div>';
};
views.presupuesto = () => {
  const sc = scn(); const H = S.settings.hyp; const Rs = {opt: compute(sc, 'opt'), pro: compute(sc, 'pro'), des: compute(sc, 'des')}; const R = Rs.pro;
  const st = S.settings;
  const rows = Object.keys(CATS).map(k => '<tr><td>' + CATS[k] + (RECURRENT.includes(k) ? '' : ' <span class="small muted">(puntual)</span>') + '</td><td class="n">' + eur(Rs.opt.cost[k]) + '</td><td class="n"><b>' + eur(R.cost[k]) + '</b></td><td class="n">' + eur(Rs.des.cost[k]) + '</td></tr>').join('');
  const hypIn = (h, k, lab, step) => '<div><label for="h_' + h + '_' + k + '">' + lab + '</label><input type="number" step="' + step + '" id="h_' + h + '_' + k + '" data-h="' + h + '" data-k="' + k + '" class="hyp" value="' + esc(H[h][k]) + '"></div>';
  const countries = Object.keys(R.byCountry);
  return '<h1>Presupuesto</h1>' +
  '<div class="kpis"><div class="kpi"><b>' + eur(R.total) + '</b><span>probable</span></div><div class="kpi"><b>' + eur(R.total / R.occ) + '</b><span>por persona</span></div><div class="kpi"><b>' + eur(R.total / R.totalDays) + '</b><span>por día</span></div><div class="kpi"><b>' + eur(R.kmTotal ? R.total / R.kmTotal : 0, 2) + '</b><span>por km</span></div><div class="kpi"><b>' + eur(R.recurrent) + '</b><span>recurrentes</span></div><div class="kpi"><b>' + eur(R.punctual) + '</b><span>puntuales</span></div></div>' +
  '<div class="scroll"><table><thead><tr><th>Categoría</th><th class="n">Optimista</th><th class="n">Probable</th><th class="n">Desfavorable</th></tr></thead><tbody>' + rows +
  '<tr><td><b>Total</b></td><td class="n"><b>' + eur(Rs.opt.total) + '</b></td><td class="n"><b>' + eur(R.total) + '</b></td><td class="n"><b>' + eur(Rs.des.total) + '</b></td></tr></tbody></table></div>' +
  '<h2>Hipótesis de cada presupuesto (tuyas, editables)</h2><p class="small muted">Multiplicadores sobre el escenario probable. «Extra» es un colchón en euros para averías y retrasos. No son datos: son supuestos que decides tú.</p>' +
  ['opt','des'].map(h => '<div class="card"><h3>' + (h === 'opt' ? 'Optimista' : 'Desfavorable') + '</h3><div class="row">' + hypIn(h, 'fuel', 'Precio gasóleo ×', '0.01') + hypIn(h, 'life', 'Gastos de vida ×', '0.01') + hypIn(h, 'km', 'Kilómetros ×', '0.01') + hypIn(h, 'extra', 'Extra €', '50') + '</div></div>').join('') +
  '<h2>Parámetros generales</h2><div class="card row">' +
   [['defFood','Comida por persona y día si falta dato (€)'],['defCamp','Pernocta por noche si falta dato (€)'],['defOther','Otros por persona y día (€)'],['maintKm','Mantenimiento (€/km)'],['healthDay','Seguro médico por persona y día (€)'],['bankPct','Comisiones bancarias y cambio (%)'],['contingency','Imprevistos fijos (€)'],['budget','Dinero disponible (€)']].map(([k, l]) => '<div><label for="s_' + k + '">' + l + '</label><input type="number" step="0.01" id="s_' + k + '" data-s="' + k + '" class="set" value="' + esc(st[k] ?? '') + '"></div>').join('') +
   '<div><label for="fxm">Tipo de cambio</label><select id="fxm"><option value="oficial"' + (st.fxMode === 'oficial' ? ' selected' : '') + '>Oficial</option><option value="paralelo"' + (st.fxMode === 'paralelo' ? ' selected' : '') + '>Paralelo (Argelia, Libia)</option></select></div>' +
   '<div><label for="esc">Escolta de agencia en Argelia</label><select id="esc"><option value="1"' + (st.dzEscort ? ' selected' : '') + '>Incluir</option><option value="0"' + (!st.dzEscort ? ' selected' : '') + '>No incluir</option></select></div></div>' +
  '<h2>Por país (probable)</h2><div class="scroll"><table class="stack"><thead><tr><th>País</th><th class="n">Días</th><th class="n">Total</th><th class="n">€/día</th><th>Mayor partida</th></tr></thead><tbody>' +
  countries.map(c => { const o = R.byCountry[c]; const t = Object.values(o).reduce((a, b) => a + b, 0); const top = Object.keys(o).sort((a, b) => o[b] - o[a])[0]; return '<tr><td>' + esc(cname(c)) + '</td><td class="n">' + (R.days[c] ?? '—') + '</td><td class="n">' + eur(t) + '</td><td class="n">' + (R.days[c] ? eur(t / R.days[c]) : '—') + '</td><td>' + CATS[top] + '</td></tr>'; }).join('') + '</tbody></table></div>' +
  '<h2>Garantías (no son gasto)</h2><p>' + (R.visited.includes('EG') ? 'Egipto: Carnet de Passage, garantía que puede llegar al 200 % del valor del vehículo (Overlanding Association, 2019; verificar).' : 'Ninguna en esta ruta según los datos actuales.') + '</p>' +
  '<h2>Avisos</h2>' + warnHtml(R);
};
views.calendario = () => {
  const R = compute(scn()); const nat = S.settings.nationality; const f = d => d.toLocaleDateString('es-ES', {day:'numeric', month:'short', year:'numeric'});
  return '<h1>Calendario</h1><div class="card row"><div><label for="start">Fecha de salida</label><input type="date" id="start" value="' + esc(S.settings.start) + '"></div></div>' +
  '<div class="scroll"><table class="stack"><thead><tr><th>País</th><th>Entrada</th><th>Salida</th><th class="n">Días</th><th>Visado</th><th>Vehículo</th></tr></thead><tbody>' +
  R.cal.map(x => { const vm = val(x.c + '.visados.dias_max.' + nat), im = val(x.c + '.aduanas.dias_max'); return '<tr><td>' + esc(cname(x.c)) + '</td><td>' + f(x.from) + '</td><td>' + f(x.to) + '</td><td class="n">' + x.n + '</td><td>' + (vm ? (x.n > vm ? '<b style="color:var(--bad)">' : '') + 'máx. ' + vm + ' días' + (x.n > vm ? '</b>' : '') : '<span class="muted">—</span>') + '</td><td>' + (im ? 'máx. ' + im + ' días' : '<span class="muted">—</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
  '<p class="small muted">Los días de un país que aparece dos veces (ida y vuelta) se reparten a partes iguales. Clima, temporadas y festividades: pendiente de investigar con fuentes.</p>';
};
views.escenarios = () => {
  const list = S.scenarios.map(s => ({s, R: compute(s)})); const base = list.find(x => x.s.id === S.active) || list[0];
  const pct = (a, b) => b ? ((a - b) / b * 100).toFixed(1) + ' %' : '—';
  const rowsDef = [['Coste total', R => R.total], ['Por persona', R => R.total / R.occ], ['Por día', R => R.total / R.totalDays], ['Por km', R => R.kmTotal ? R.total / R.kmTotal : 0, 2], ['Kilómetros', R => R.kmTotal, 0, 'km'], ['Días', R => R.totalDays, 0, 'd'], ['Combustible', R => R.cost.combustible], ['Administrativos', R => R.cost.visados + R.cost.aduanas + R.cost.seguros], ['Ferris y peajes', R => R.cost.ferris + R.cost.peajes], ['Vida', R => R.cost.vida], ['Mantenimiento', R => R.cost.mantenimiento]];
  const sens = base ? sensitivity(base.s) : [];
  return '<h1>Escenarios</h1><div class="row"><button id="dup" class="pri">Duplicar el activo</button><button id="newS">Nuevo desde ruta base</button></div>' +
  '<div class="scroll"><table><thead><tr><th></th>' + list.map(x => '<th class="n">' + esc(x.s.name) + (x === base ? ' ★' : '') + '</th>').join('') + '</tr></thead><tbody>' +
  rowsDef.map(([lab, fn, d, u]) => '<tr><td>' + lab + '</td>' + list.map(x => { const v = fn(x.R), b = fn(base.R); return '<td class="n">' + (u ? fmt(v) + ' ' + u : eur(v, d || 0)) + (x !== base ? '<br><span class="small muted">' + pct(v, b) + '</span>' : '') + '</td>'; }).join('') + '</tr>').join('') +
  '<tr><td></td>' + list.map(x => '<td class="n"><button class="sm" data-act="use" data-id="' + x.s.id + '">Activar</button> <button class="sm" data-act="rm" data-id="' + x.s.id + '">Borrar</button></td>').join('') + '</tr></tbody></table></div>' +
  '<h2>Qué variables pesan más (escenario activo)</h2><p class="small muted">Efecto en el total de subir cada variable un 10 %.</p><div class="bars">' +
  sens.map(x => '<div class="b"><span>' + x.lab + '</span><span class="t"><i style="width:' + (x.d / (sens[0].d || 1) * 100).toFixed(0) + '%"></i></span><span class="n">+' + eur(x.d) + '</span></div>').join('') + '</div>';
};
function sensitivity(sc) {
  const t0 = compute(sc).total; const out = [];
  const tryIt = (lab, apply, undo) => { apply(); out.push({lab, d: compute(sc).total - t0}); undo(); };
  const V = S.vehicle, st = S.settings, H = st.hyp.pro;
  tryIt('Consumo', () => V.cons *= 1.1, () => V.cons /= 1.1);
  tryIt('Precio gasóleo', () => H.fuel *= 1.1, () => H.fuel /= 1.1);
  tryIt('Kilómetros', () => H.km *= 1.1, () => H.km /= 1.1);
  tryIt('Días de viaje', () => Object.keys(sc.days).forEach(c => sc.days[c] *= 1.1), () => Object.keys(sc.days).forEach(c => sc.days[c] /= 1.1));
  tryIt('Gastos de vida', () => H.life *= 1.1, () => H.life /= 1.1);
  tryIt('Ocupantes', () => V.occupants = (+V.occupants) * 1.1, () => V.occupants = Math.round(V.occupants / 1.1));
  return out.sort((a, b) => b.d - a.d);
}
views.gastos = () => {
  const R = compute(scn()); const ex = S.expenses.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const spent = ex.reduce((a, e) => a + (+e.eur || 0), 0); const byCat = {}; ex.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + (+e.eur || 0));
  const dates = ex.map(e => e.date).filter(Boolean).sort(); const nd = dates.length ? Math.max(1, Math.round((new Date(dates[dates.length-1]) - new Date(dates[0])) / 864e5) + 1) : 0;
  const perDay = nd ? spent / nd : 0; const remainingDays = Math.max(0, R.totalDays - nd);
  const forecast = spent + perDay * remainingDays;
  const curOpts = ['EUR','MAD','MRU','DZD','TND','LYD','EGP','USD'].map(c => '<option>' + c + '</option>').join('');
  return '<h1>Gastos reales</h1>' +
  '<div class="kpis"><div class="kpi"><b>' + eur(spent) + '</b><span>gastado (' + ex.length + ' apuntes)</span></div><div class="kpi"><b>' + eur(perDay) + '</b><span>real por día (' + nd + ' días)</span></div><div class="kpi"><b>' + eur(R.total / R.totalDays) + '</b><span>previsto por día</span></div><div class="kpi"><b>' + eur(forecast) + '</b><span>previsión final al ritmo real</span></div><div class="kpi"><b>' + eur(forecast - R.total) + '</b><span>desviación prevista</span></div>' + (S.settings.budget ? '<div class="kpi"><b>' + eur(S.settings.budget - spent) + '</b><span>dinero restante</span></div>' : '') + '</div>' +
  '<form id="exf" class="card"><div class="row">' +
  '<div><label for="e_date">Fecha</label><input type="date" id="e_date" value="' + today() + '" required></div>' +
  '<div><label for="e_c">País</label><select id="e_c">' + Object.keys(DB.countries).map(c => '<option value="' + c + '">' + esc(cname(c)) + '</option>').join('') + '</select></div>' +
  '<div><label for="e_city">Ciudad</label><input id="e_city"></div>' +
  '<div><label for="e_cat">Categoría</label><select id="e_cat">' + Object.entries(CATS).map(([k, v]) => '<option value="' + k + '">' + v + '</option>').join('') + '</select></div>' +
  '<div><label for="e_amt">Importe</label><input type="number" step="0.01" id="e_amt" required></div>' +
  '<div><label for="e_cur">Moneda</label><select id="e_cur">' + curOpts + '</select></div>' +
  '<div><label for="e_rate">Cambio (por 1 €, vacío = actual)</label><input type="number" step="0.0001" id="e_rate"></div>' +
  '<div><label for="e_l">Litros (si es gasóleo)</label><input type="number" step="0.1" id="e_l"></div>' +
  '<div style="flex:1 1 200px"><label for="e_n">Observaciones</label><input id="e_n" style="width:100%"></div>' +
  '<button class="pri">Apuntar</button></div></form>' +
  '<h2>Real frente a previsto</h2><div class="scroll"><table><thead><tr><th>Categoría</th><th class="n">Real</th><th class="n">Previsto</th></tr></thead><tbody>' + Object.keys(CATS).map(k => '<tr><td>' + CATS[k] + '</td><td class="n">' + eur(byCat[k] || 0) + '</td><td class="n">' + eur(R.cost[k]) + '</td></tr>').join('') + '</tbody></table></div>' +
  '<h2>Apuntes</h2><div class="scroll"><table class="stack"><thead><tr><th>Fecha</th><th>País</th><th>Categoría</th><th class="n">Importe</th><th class="n">€</th><th>Notas</th><th></th></tr></thead><tbody>' +
  ex.map(e => '<tr><td>' + esc(e.date) + '</td><td>' + esc(cname(e.country)) + ' ' + esc(e.city || '') + '</td><td>' + esc(CATS[e.cat] || e.cat) + '</td><td class="n">' + fmt(e.amount, 2) + ' ' + esc(e.cur) + '</td><td class="n">' + eur(e.eur, 2) + '</td><td>' + esc(e.notes || '') + (e.liters ? ' · ' + fmt(e.liters, 1) + ' l' : '') + '</td><td><button class="sm" data-act="delx" data-id="' + esc(e.id) + '">✕</button></td></tr>').join('') + '</tbody></table></div>' +
  '<div class="row"><button id="csv">Copiar en CSV</button><label class="btn" for="csvin" style="margin:0;display:inline-flex;align-items:center">Importar CSV</label><input type="file" id="csvin" accept=".csv,text/csv" hidden></div>' +
  '<p class="small muted">CSV: fecha;país(código);ciudad;categoría;importe;moneda;cambio;observaciones</p>';
};
views.paises = () => {
  const cs = Object.keys(DB.countries).filter(c => DB.countries[c].region !== 'europa');
  const sel = views.paises.sel || cs[0];
  const items = DB.data.filter(x => x.country === sel && (!x.nationality || x.nationality === S.settings.nationality));
  const catN = {economia:'Economía y moneda', combustible:'Combustible', visados:'Visados (pasaporte ' + S.settings.nationality + ')', aduanas:'Aduanas y vehículo', seguros:'Seguros', carreteras:'Carreteras y seguridad', vida:'Coste de vida', mantenimiento:'Mantenimiento'};
  const bs = DB.borders.filter(b => b.a === sel || b.b === sel);
  const fr = DB.ferries.filter(f => (place(f.from) || {}).country === sel || (place(f.to) || {}).country === sel);
  const live = S.live.fx[ccur(sel)];
  return '<h1>Ficha de país</h1><div class="row">' + cs.map(c => '<button class="sm' + (c === sel ? ' pri' : '') + '" data-act="pais" data-c="' + c + '">' + esc(cname(c)) + '</button>').join('') + '</div>' +
  (live ? '<p class="small">Cambio actualizado: 1 € = ' + fmt(live.rate, 3) + ' ' + esc(ccur(sel)) + ' (' + esc(live.src) + ', ' + esc(live.date) + ')</p>' : '') +
  Object.keys(catN).map(cat => { const L = items.filter(x => x.category === cat); if (!L.length) return ''; return '<h2>' + catN[cat] + '</h2>' + L.map(x => { const d = datum(x.id); return '<div class="card"><div class="row" style="justify-content:space-between"><b>' + esc(x.label) + '</b>' + stBadge(d.status) + '</div>' +
    '<div style="font-size:18px;margin:4px 0">' + (d.value == null ? '<span class="muted">Pendiente de verificar</span>' : esc(typeof d.value === 'number' ? fmt(d.value, d.value % 1 ? 2 : 0) : d.value) + ' ' + esc(x.currency && typeof d.value === 'number' ? x.currency : '') + ' ' + esc(x.unit)) + '</div>' +
    (d.notes ? '<p class="small">' + esc(d.notes) + '</p>' : '') +
    '<p class="small muted">' + (x.source ? 'Fuente ' + esc(x.source_type) + ': ' + (safeUrl(x.url) ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.source_name) + '</a>' : esc(x.source_name)) + ' · consultado ' + esc(x.consulted) + ' · fiabilidad ' + esc(x.reliability || '—') : 'Sin fuente todavía') + '</p>' +
    '<details><summary class="small">Corregir con dato propio</summary><div class="row"><input data-ov="' + esc(x.id) + '" placeholder="Nuevo valor" value="' + esc(S.overrides[x.id] ? S.overrides[x.id].value : '') + '"><input data-ovn="' + esc(x.id) + '" placeholder="De dónde sale" value="' + esc(S.overrides[x.id] ? S.overrides[x.id].note : '') + '"><button class="sm" data-act="ov" data-id="' + esc(x.id) + '">Guardar</button>' + (S.overrides[x.id] ? '<button class="sm" data-act="ovx" data-id="' + esc(x.id) + '">Volver al dato base</button>' : '') + '</div></details></div>'; }).join(''); }).join('') +
  '<h2>Fronteras</h2>' + (bs.length ? bs.map(b => '<div class="warn ' + (b.status === 'cerrada' ? 'bad' : 'info') + '"><b>' + esc(b.name) + '</b>: ' + esc(b.status) + '. ' + esc(b.notes) + ' <span class="small muted">(' + (safeUrl(b.url) ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.source_name) + '</a>' : '') + ')</span></div>').join('') : '<p class="muted">Sin datos.</p>') +
  '<h2>Ferris</h2>' + (fr.length ? fr.map(f => '<div class="card"><b>' + esc((place(f.from) || {}).name + ' ⇄ ' + (place(f.to) || {}).name) + '</b> ' + stBadge(f.status) + '<p class="small">' + esc(f.operators) + ' · ' + (f.hours ? fmt(f.hours, 1) + ' h' : 'duración pendiente') + ' · ' + esc(f.frequency) + ' · autocaravana ' + (f.price_camper_from_eur ? 'desde ' + f.price_camper_from_eur + ' €' : 'precio pendiente') + '</p><p class="small">' + esc(f.notes) + '</p><p class="small muted">Fuente ' + esc(f.source_type) + ': ' + (safeUrl(f.url) ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.source_name) + '</a>' : '') + '</p>' +
    '<details><summary class="small">Editar ferri</summary><div class="row" data-ferry="' + esc(f.id) + '">' + fld('operators', 'Navieras', f.operators, 'text') + fld('price_camper_from_eur', 'Precio para el Xeito (€)', f.price_camper_from_eur) + fld('hours', 'Duración (h)', f.hours) + fld('frequency', 'Frecuencia', f.frequency, 'text') + fld('season', 'Temporada', f.season, 'text') + fld('notes', 'Notas', f.notes, 'text') + '<button class="sm" data-act="saveFerry">Guardar</button>' + (S.edit.ferries[f.id] ? '<button class="sm" data-act="resetFerry">Volver al original</button>' : '') + '</div></details></div>').join('') : '<p class="muted">Sin ferris registrados.</p>') +
  '<details class="card"><summary>Añadir ferri</summary><div class="row" id="nf">' + fld('from', 'Puerto de salida', '', 'select', allPlaces().filter(p => p.type === 'puerto')) + fld('to', 'Puerto de llegada', '', 'select', allPlaces().filter(p => p.type === 'puerto')) + fld('operators', 'Navieras', '', 'text') + fld('price_camper_from_eur', 'Precio (€)', '') + fld('hours', 'Duración (h)', '') + fld('notes', 'Notas y fuente', '', 'text') + '<button class="sm pri" data-act="addFerry">Añadir</button></div></details>' +
  '<h2>Editar fronteras</h2>' + bs.map(b => '<details class="card"><summary>' + esc(b.name) + '</summary><div class="row" data-border="' + esc(b.id) + '">' + fld('status', 'Estado', b.status, 'status') + fld('notes', 'Notas', b.notes, 'text') + '<button class="sm" data-act="saveBorder">Guardar</button>' + (S.edit.borders[b.id] ? '<button class="sm" data-act="resetBorder">Volver al original</button>' : '') + '</div></details>').join('') +
  '<details class="card"><summary>Añadir paso fronterizo</summary><div class="row" id="nb">' + fld('b', 'País vecino', '', 'country') + fld('name', 'Nombre del paso', '', 'text') + fld('status', 'Estado', 'abierta', 'status') + fld('notes', 'Notas y fuente', '', 'text') + '<button class="sm pri" data-act="addBorder">Añadir</button></div></details>' +
  '<h2>Lugares</h2><details class="card"><summary>Editar lugares de ' + esc(cname(sel)) + '</summary>' + allPlaces().filter(p => p.country === sel).map(p => '<div class="row" data-place="' + esc(p.id) + '">' + fld('name', 'Nombre', p.name, 'text') + fld('lat', 'Latitud', p.lat) + fld('lon', 'Longitud', p.lon) + fld('type', 'Tipo', p.type, 'text') + '<button class="sm" data-act="savePlace">Guardar</button></div>').join('') + '</details>' +
  '<h2>Añadir dato nuevo</h2><div class="card row" id="nd">' + fld('category', 'Categoría', 'vida', 'cat') + fld('label', 'Qué es', '', 'text') + fld('value', 'Valor', '', 'text') + fld('unit', 'Unidad', '', 'text') + fld('currency', 'Moneda', ccur(sel), 'text') + fld('notes', 'Fuente o de dónde sale', '', 'text') + '<button class="sm pri" data-act="addData" data-c="' + esc(sel) + '">Añadir</button></div>' +
  (S.customData.filter(x => x.country === sel).length ? '<p class="small">Tus datos añadidos: ' + S.customData.filter(x => x.country === sel).map(x => esc(x.label) + ' <button class="sm" data-act="delData" data-id="' + esc(x.id) + '">✕</button>').join(' · ') + '</p>' : '');
};
function fld(k, l, v, type, opts) {
  const id = 'f_' + uid();
  let input;
  if (type === 'select') input = '<select id="' + id + '" data-k="' + k + '">' + opts.map(p => '<option value="' + esc(p.id) + '">' + esc(cname(p.country) + ' · ' + p.name) + '</option>').join('') + '</select>';
  else if (type === 'status') input = '<select id="' + id + '" data-k="' + k + '">' + ['abierta','restringida','cerrada','desconocida'].map(x => '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  else if (type === 'country') input = '<select id="' + id + '" data-k="' + k + '">' + Object.keys(DB.countries).concat(['SD','NE','ML','SN','TD']).map(c => '<option value="' + c + '">' + esc(cname(c)) + '</option>').join('') + '</select>';
  else if (type === 'cat') input = '<select id="' + id + '" data-k="' + k + '">' + ['economia','combustible','visados','aduanas','seguros','carreteras','vida','mantenimiento'].map(c => '<option' + (c === v ? ' selected' : '') + '>' + c + '</option>').join('') + '</select>';
  else input = '<input id="' + id + '" data-k="' + k + '" type="' + (type || 'number') + '" step="any" value="' + esc(v ?? '') + '">';
  return '<div><label for="' + id + '">' + esc(l) + '</label>' + input + '</div>';
}
const readRow = el => { const o = {}; el.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value; }); return o; };
views.vehiculo = () => {
  const V = S.vehicle;
  const f = (k, l, t = 'number', step = 'any') => '<div><label for="v_' + k + '">' + l + '</label><input type="' + t + '" step="' + step + '" id="v_' + k + '" data-v="' + k + '" class="veh" value="' + esc(V[k] ?? '') + '"></div>';
  return '<h1>Vehículo</h1><div class="card row">' + f('name', 'Nombre', 'text') + f('make', 'Marca y modelo', 'text') + f('year', 'Año') + f('engine', 'Motor', 'text') + f('power', 'Potencia (CV)') + f('fuel', 'Combustible', 'text') + '</div>' +
  '<div class="card row">' + f('length', 'Largo (m)') + f('width', 'Ancho (m)') + f('height', 'Alto (m)') + f('weight', 'Peso en orden de marcha (kg)') + f('mma', 'MMA (kg)') + f('axles', 'Ejes') + f('tyres', 'Neumáticos', 'text') + '</div>' +
  '<div class="card row">' + f('cons', 'Consumo de referencia (l/100 km)') + '<div><label for="v_tanks">Depósitos (l, separados por +)</label><input id="v_tanks" value="' + esc(V.tanks.join(' + ')) + '"></div>' + f('reserve', 'Reserva mínima (l)') + f('speed', 'Velocidad media (km/h)') + f('occupants', 'Ocupantes') + f('load', 'Factor por carga') + '</div>' +
  '<h2>Factor de consumo por terreno</h2><p class="small muted">Multiplica el consumo de referencia. Los valores iniciales son supuestos, no datos medidos: ajústalos con tus repostajes reales (en Gastos, apunta los litros).</p><div class="card row">' +
  Object.keys(V.factors).map(k => '<div><label for="t_' + k + '">' + TERRAINS[k] + '</label><input type="number" step="0.01" id="t_' + k + '" data-t="' + k + '" class="terr" value="' + esc(V.factors[k]) + '"></div>').join('') + '</div>' +
  '<p class="small">Autonomía teórica con todos los depósitos: <b>' + fmt((V.tanks.reduce((a, b) => a + (+b || 0), 0) - V.reserve) / V.cons * 100) + ' km</b> en carretera convencional.</p>' +
  realCons();
};
function realCons() {
  const f = S.expenses.filter(e => e.cat === 'combustible' && +e.liters > 0);
  if (f.length < 2) return '<p class="small muted">Con dos o más repostajes apuntados con litros y km del cuentakilómetros en observaciones podrás comparar el consumo real.</p>';
  return '<p class="small">Litros apuntados en gastos: ' + fmt(f.reduce((a, e) => a + +e.liters, 0)) + ' l.</p>';
}
views.datos = () => {
  const all = DB.data.map(x => datum(x.id)); const cnt = {}; all.forEach(d => cnt[d.status] = (cnt[d.status] || 0) + 1);
  const old = DB.data.filter(x => x.consulted && (Date.now() - new Date(x.consulted)) / 864e5 > (x.category === 'combustible' ? 30 : x.category === 'economia' ? 7 : 180));
  return '<h1>Datos y fiabilidad</h1>' +
  '<div class="kpis">' + ['confirmado','estimado','contradictorio','pendiente','usuario'].map(s => '<div class="kpi"><b>' + (cnt[s] || 0) + '</b><span>' + stBadge(s) + '</span></div>').join('') + '<div class="kpi"><b>' + old.length + '</b><span>desactualizados</span></div></div>' +
  '<div class="card"><p>Base de datos <b>' + esc(DB.meta.version) + '</b> (' + esc(DB.meta.region) + '). Última actualización con conexión: <b>' + esc(S.live.lastUpdate ? new Date(S.live.lastUpdate).toLocaleString('es-ES') : 'nunca') + '</b>.</p>' +
  '<div class="row"><button id="upd" class="pri">Actualizar ahora</button><button id="exp">Copiar copia de seguridad</button><label class="btn" for="imp" style="margin:0;display:inline-flex;align-items:center">Restaurar copia</label><input type="file" id="imp" accept=".json,application/json" hidden><button id="dl">Descargar copia</button></div>' +
  '<p class="small muted">Al abrir la app con conexión se actualizan solos: la base de datos (si hay versión nueva), los tipos de cambio y los km reales de los tramos de la ruta activa. Gasóleo, visados, aduanas y ferris se revisan en el proyecto y llegan con la nueva versión de la base.</p></div>' +
  '<h2>Tipos de fuente</h2><p class="small">A oficial · B organismo internacional · C empresa u operador · D asociación profesional · E experiencia verificable de viajeros · F estimación estadística · U dato tuyo</p>' +
  '<h2>Pendientes de investigar</h2><ul>' + DB.data.filter(x => datum(x.id).status === 'pendiente').map(x => '<li>' + esc(cname(x.country)) + ': ' + esc(x.label) + '</li>').join('') + '</ul>' +
  '<h2>Desactualizados</h2>' + (old.length ? '<ul>' + old.map(x => '<li>' + esc(cname(x.country)) + ': ' + esc(x.label) + ' (' + esc(x.consulted) + ')</li>').join('') + '</ul>' : '<p class="muted">Ninguno.</p>') +
  '<h2>Histórico de cambios</h2>' + ((S.dbHistory.length + S.live.fxHistory.length) ? '<div class="scroll"><table><thead><tr><th>Fecha</th><th>Dato</th><th class="n">Antes</th><th class="n">Ahora</th></tr></thead><tbody>' +
   S.dbHistory.slice(-60).reverse().map(h => '<tr><td>' + esc(h.date) + '</td><td>' + esc(h.id) + '</td><td class="n">' + esc(h.from) + '</td><td class="n">' + esc(h.to) + '</td></tr>').join('') +
   S.live.fxHistory.slice(-60).reverse().map(h => '<tr><td>' + esc(h.date) + '</td><td>Cambio ' + esc(h.cur) + '</td><td class="n">' + fmt(h.from, 4) + '</td><td class="n">' + fmt(h.to, 4) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">Todavía sin cambios.</p>') +
  '<h2>Notas generales</h2><ul>' + DB.meta.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' +
  '<p class="small muted">Xeito Overland ' + VERSION + '. Visados y aduanas: contrastar siempre con consulado o embajada antes de viajar.</p>';
};

/* ---------- Mapa con capas, buscador y planificador (necesita conexión para teselas, búsqueda y rutas) ---------- */
const BASES = {
  osm: ['Callejero (OpenStreetMap)', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© colaboradores de OpenStreetMap', 19],
  topo: ['Relieve (OpenTopoMap)', 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenStreetMap, SRTM · estilo © OpenTopoMap (CC-BY-SA)', 17],
  sat: ['Satélite (Esri World Imagery)', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imágenes © Esri, Maxar, Earthstar Geographics', 19]
};
let LM = null;
const plan = () => (S.plan = S.plan || {stops: [], legs: [], engine: 'osrm'});
const nearestCountry = (lat, lon) => { let best = null, d = 1e9; allPlaces().forEach(p => { const x = hav({lat, lon}, p); if (x < d) { d = x; best = p; } }); return best ? best.country : 'ES'; };
async function nominatim(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&accept-language=es&q=' + encodeURIComponent(q));
  if (!r.ok) throw 0; return (await r.json()).map(x => ({name: x.display_name, short: x.name || x.display_name.split(',')[0], lat: +x.lat, lon: +x.lon, country: (x.address && x.address.country_code || '').toUpperCase()}));
}
async function reverseCountry(lat, lon) {
  try { const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=es&lat=' + lat + '&lon=' + lon); const j = await r.json(); return {cc: (j.address && j.address.country_code || '').toUpperCase(), name: j.name || (j.address && (j.address.town || j.address.city || j.address.village || j.address.county)) || ''}; } catch (e) { return {cc: nearestCountry(lat, lon), name: ''}; }
}
async function routePair(a, b) {
  const V = S.vehicle, P = plan();
  if (P.engine === 'ors' && S.settings.orsKey) {
    const body = {coordinates: [[a.lon, a.lat], [b.lon, b.lat]], options: {vehicle_type: 'hgv', profile_params: {restrictions: {height: +V.height || 3.5, width: +V.width || 2.5, length: +V.length || 7.5, weight: (+V.mma || 12000) / 1000}}}};
    const r = await fetch('https://api.openrouteservice.org/v2/directions/driving-hgv/geojson', {method: 'POST', headers: {'Authorization': S.settings.orsKey, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    if (!r.ok) throw new Error('OpenRouteService ' + r.status); const j = await r.json(); const f = j.features[0];
    return {km: Math.round(f.properties.summary.distance / 1000), hours: +(f.properties.summary.duration / 3600).toFixed(1), geom: f.geometry.coordinates, engine: 'ORS camión'};
  }
  const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=simplified&geometries=geojson');
  if (!r.ok) throw new Error('OSRM ' + r.status); const j = await r.json(); if (!j.routes || !j.routes[0]) throw new Error('Sin ruta por carretera');
  return {km: Math.round(j.routes[0].distance / 1000), hours: +(j.routes[0].duration / 3600).toFixed(1), geom: j.routes[0].geometry.coordinates, engine: 'OSRM coche'};
}
const thin = g => { const step = Math.max(1, Math.floor(g.length / 150)); return g.filter((_, i) => i % step === 0 || i === g.length - 1).map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]); };

views.mapa = () => {
  const P = plan(); const st = S.settings;
  const tot = P.legs.reduce((a, l) => a + (l ? l.km : 0), 0), hrs = P.legs.reduce((a, l) => a + (l ? l.hours : 0), 0);
  return '<h1>Mapa y planificador</h1>' +
  '<div class="card"><div class="srch"><input id="q" placeholder="Buscar lugar, ciudad, puerto, frontera…" aria-label="Buscar lugar"><button id="qgo" class="pri">Buscar</button></div><ul class="res" id="qres"></ul>' +
  '<p class="small muted">También puedes tocar el mapa para añadir un punto. La búsqueda usa Nominatim (OpenStreetMap) con conexión; sin conexión busca en los lugares guardados.</p></div>' +
  '<div id="lmap"></div>' +
  '<p class="small"><span class="lg" style="background:#c4621d"></span>ruta del escenario <span class="lg" style="background:#7b2cbf"></span>ruta planificada <span class="lg" style="background:#2b6cb0"></span>ferris <span class="lg" style="background:#2e7d4f"></span>frontera abierta <span class="lg" style="background:#b3261e"></span>cerrada</p>' +
  '<h2>Paradas de la ruta planificada</h2>' + (P.stops.length ? '<ol class="stops">' + P.stops.map((s, i) => '<li><span>' + esc(s.name) + ' <span class="small muted">(' + esc(cname(s.country)) + ')' + (P.legs[i] ? ' → ' + fmt(P.legs[i].km) + ' km, ' + fmt(P.legs[i].hours, 1) + ' h' : '') + '</span></span><span><button class="sm" data-act="sup" data-i="' + i + '">↑</button> <button class="sm" data-act="sdel" data-i="' + i + '">✕</button></span></li>').join('') + '</ol>' : '<p class="muted">Busca o toca el mapa para añadir la salida, paradas y destino.</p>') +
  '<div class="card row"><div><label for="eng">Motor de rutas</label><select id="eng"><option value="osrm"' + (P.engine !== 'ors' ? ' selected' : '') + '>OSRM (coche, sin clave)</option><option value="ors"' + (P.engine === 'ors' ? ' selected' : '') + '>OpenRouteService camión (altura, peso…)</option></select></div>' +
  '<div><label for="orsk">Clave gratuita de OpenRouteService</label><input id="orsk" value="' + esc(st.orsKey || '') + '" placeholder="pega aquí tu clave"></div>' +
  '<button id="calc" class="pri">Calcular ruta</button><button id="toScn">Guardar como escenario</button><button id="clrPlan">Vaciar</button></div>' +
  (tot ? '<p><b>' + fmt(tot) + ' km · ' + fmt(hrs, 1) + ' h de conducción</b> <span class="small muted">(' + esc(P.legs[0] && P.legs[0].engine || '') + '; las horas son de coche, el Xeito irá más lento)</span></p>' : '') +
  '<h2>OsmAnd y archivos GPX</h2><div class="card"><div class="row"><button id="gpxScn">Exportar escenario activo a GPX</button><button id="gpxPlan">Exportar ruta planificada a GPX</button><label class="btn" for="gpxIn" style="margin:0;display:inline-flex;align-items:center">Importar GPX o KML</label><input type="file" id="gpxIn" accept=".gpx,.kml,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden></div>' +
  '<p class="small muted">El GPX lleva la ruta y los puntos clave (repostajes, fronteras, ferris). Ábrelo con OsmAnd (Mis lugares → Pistas → Importar, o «Abrir con» desde Descargas) y navega con sus mapas sin conexión. Desde OsmAnd puedes exportar tus favoritos o pistas en GPX e importarlos aquí como capa.</p>' +
  ((S.layers || []).length ? '<p class="small">Capas importadas: ' + S.layers.map((l, i) => esc(l.name) + ' (' + l.pts.length + ' puntos, ' + l.lines.length + ' líneas) <button class="sm" data-act="ldel" data-i="' + i + '">✕</button>').join(' · ') + '</p>' : '') + '</div>';
};
function initLeaflet() {
  const el = $('#lmap'); if (!el || !window.L) { if (el) el.innerHTML = '<p class="muted" style="padding:12px">Mapa no disponible.</p>'; return; }
  if (LM) { try { LM.remove(); } catch (e) {} }
  LM = L.map(el, {zoomControl: true, preferCanvas: true});
  const base = {}; Object.entries(BASES).forEach(([k, b]) => base[b[0]] = L.tileLayer(b[1], {attribution: b[2], maxZoom: b[3], subdomains: 'abc'}));
  const off = L.layerGroup(); (MAP || []).forEach(c => c.p.forEach(poly => { const ll = []; for (let i = 0; i < poly.length; i += 2) ll.push([poly[i+1], poly[i]]); off.addLayer(L.polygon(ll, {weight: .7, color: '#9a8f7a', fillColor: '#ece3cf', fillOpacity: 1})); }));
  base['Sin conexión (solo fronteras)'] = off;
  const pick = S.settings.mapBase && base[S.settings.mapBase] ? S.settings.mapBase : (navigator.onLine ? BASES.osm[0] : 'Sin conexión (solo fronteras)');
  base[pick].addTo(LM);
  LM.on('baselayerchange', e => { S.settings.mapBase = e.name; save(); });
  const R = compute(scn());
  // Capas de datos a elegir
  const lyRoute = L.layerGroup(), lyPlan = L.layerGroup(), lyPlaces = L.layerGroup(), lyFerry = L.layerGroup(), lyBorders = L.layerGroup(), lyFuel = L.layerGroup(), lyRefuel = L.layerGroup(), lyUser = L.layerGroup();
  const pop = p => '<b>' + esc(p.name) + '</b><br>' + esc(cname(p.country)) + ' · ' + esc(p.type) + '<br><a href="geo:' + p.lat + ',' + p.lon + '?q=' + p.lat + ',' + p.lon + '">Abrir en OsmAnd / app de mapas</a><br><button class="sm" data-act="addStop" data-lat="' + p.lat + '" data-lon="' + p.lon + '" data-n="' + esc(p.name) + '" data-c="' + esc(p.country) + '">Añadir a la ruta planificada</button>';
  R.legs.forEach(r => { const o = S.live.osrm[legKey(r.l)] || S.live.osrm[[r.l.b, r.l.a].join('>')]; const ll = o && o.geom ? o.geom.map(p => [p[1], p[0]]) : [[r.A.lat, r.A.lon], [r.B.lat, r.B.lon]]; lyRoute.addLayer(L.polyline(ll, {color: r.l.terrain === 'ferry' ? '#2b6cb0' : '#c4621d', weight: 4, dashArray: r.l.terrain === 'ferry' || !o ? '6 6' : null}).bindTooltip(r.A.name + ' → ' + r.B.name + ' · ' + fmt(r.km) + ' km')); });
  const P = plan(); P.legs.forEach(l => { if (l && l.geom) lyPlan.addLayer(L.polyline(l.geom.map(p => [p[1], p[0]]), {color: '#7b2cbf', weight: 5})); });
  P.stops.forEach((s, i) => lyPlan.addLayer(L.circleMarker([s.lat, s.lon], {radius: 8, color: '#fff', weight: 2, fillColor: '#7b2cbf', fillOpacity: 1}).bindTooltip((i + 1) + '. ' + s.name)));
  allPlaces().forEach(p => { const fr = p.type === 'frontera'; lyPlaces.addLayer(L.circleMarker([p.lat, p.lon], {radius: fr ? 6 : 5, color: '#fff', weight: 1.5, fillColor: p.type === 'puerto' ? '#2b6cb0' : fr ? '#2e7d4f' : '#2b2a26', fillOpacity: .95}).bindPopup(pop(p))); });
  DB.ferries.forEach(f => { const a = place(f.from), b = place(f.to); if (a && b) lyFerry.addLayer(L.polyline([[a.lat, a.lon], [b.lat, b.lon]], {color: '#2b6cb0', weight: 2, dashArray: '4 6'}).bindPopup('<b>' + esc(a.name + ' ⇄ ' + b.name) + '</b><br>' + esc(f.operators) + '<br>' + (f.hours ? fmt(f.hours, 1) + ' h · ' : '') + esc(f.frequency) + '<br>Autocaravana: ' + (f.price_camper_from_eur ? 'desde ' + f.price_camper_from_eur + ' €' : 'pendiente'))); });
  DB.borders.forEach(b => { const ps = allPlaces().filter(p => p.type === 'frontera' && (p.country === b.a || p.country === b.b)); const ctr = (MAP || []).find(c => c.iso === b.a); if (!ps.length && !ctr) return; const p = ps[0] || null; if (!p) return; lyBorders.addLayer(L.circleMarker([p.lat, p.lon], {radius: 9, color: b.status === 'abierta' ? '#2e7d4f' : '#b3261e', weight: 3, fillOpacity: 0}).bindPopup('<b>' + esc(b.name) + '</b>: ' + esc(b.status) + '<br>' + esc(b.notes))); });
  // gasóleo por país (€/l, color)
  const prices = {}; Object.keys(DB.countries).forEach(c => { const pl = allPlaces().find(p => p.country === c && p.region !== 'sahara'); if (pl) { const d = dieselEur(pl, 1); if (d.flag !== 'supuesto') prices[c] = d.eur; } });
  const mx = Math.max(...Object.values(prices), 0.01);
  (MAP || []).filter(c => prices[c.iso] != null).forEach(c => c.p.forEach(poly => { const ll = []; for (let i = 0; i < poly.length; i += 2) ll.push([poly[i+1], poly[i]]); const t = prices[c.iso] / mx; lyFuel.addLayer(L.polygon(ll, {weight: 0, fillColor: 'hsl(' + (120 - 120 * t) + ',65%,45%)', fillOpacity: .4}).bindTooltip(cname(c.iso) + ': gasóleo ' + fmt(prices[c.iso], 3) + ' €/l', {sticky: true})); }));
  R.refuels.forEach(x => lyRefuel.addLayer(L.circleMarker([x.place.lat, x.place.lon], {radius: 7, color: '#fff', weight: 2, fillColor: '#e8a23a', fillOpacity: 1}).bindTooltip('Repostar ' + fmt(x.liters) + ' l en ' + x.place.name + ' (' + eur(x.eur) + ')')));
  (S.layers || []).forEach(ly => { ly.lines.forEach(l => lyUser.addLayer(L.polyline(l.map(p => [p[1], p[0]]), {color: '#0f766e', weight: 3}).bindTooltip(ly.name))); ly.pts.forEach(p => lyUser.addLayer(L.circleMarker([p.lat, p.lon], {radius: 5, color: '#fff', weight: 1, fillColor: '#0f766e', fillOpacity: 1}).bindPopup(pop({name: p.name || ly.name, lat: p.lat, lon: p.lon, country: nearestCountry(p.lat, p.lon), type: 'importado'})))); });
  const over = {'Ruta del escenario': lyRoute, 'Ruta planificada': lyPlan, 'Lugares (ciudades, puertos, fronteras)': lyPlaces, 'Ferris': lyFerry, 'Estado de fronteras': lyBorders, 'Precio del gasóleo por país': lyFuel, 'Repostajes simulados': lyRefuel, 'Capas importadas (GPX/KML)': lyUser};
  const on = S.settings.mapLayers || ['Ruta del escenario', 'Ruta planificada', 'Lugares (ciudades, puertos, fronteras)', 'Estado de fronteras', 'Repostajes simulados', 'Capas importadas (GPX/KML)'];
  Object.entries(over).forEach(([k, l]) => { if (on.includes(k)) l.addTo(LM); });
  L.control.layers(base, over, {collapsed: true}).addTo(LM);
  LM.on('overlayadd overlayremove', () => { S.settings.mapLayers = Object.keys(over).filter(k => LM.hasLayer(over[k])); save(); });
  L.control.scale({imperial: false}).addTo(LM);
  const b = L.featureGroup(lyRoute.getLayers().concat(lyPlan.getLayers())).getBounds(); if (b.isValid()) LM.fitBounds(b, {padding: [20, 20]}); else LM.setView([30, 2], 4);
  LM.on('click', async e => { const lat = +e.latlng.lat.toFixed(5), lon = +e.latlng.lng.toFixed(5); L.popup().setLatLng(e.latlng).setContent('<b>' + lat + ', ' + lon + '</b><br><button class="sm" data-act="addStop" data-lat="' + lat + '" data-lon="' + lon + '" data-n="" data-c="">Añadir a la ruta planificada</button><br><a href="geo:' + lat + ',' + lon + '?q=' + lat + ',' + lon + '">Abrir en OsmAnd</a>').openOn(LM); });
  el.addEventListener('click', ev => { const bt = ev.target.closest('button[data-act=addStop]'); if (bt) { ev.stopPropagation(); addStop(+bt.dataset.lat, +bt.dataset.lon, bt.dataset.n, bt.dataset.c); } });
}
async function doSearch() {
  const q = ($('#q') || {}).value; if (!q || !q.trim()) return; const ul = $('#qres'); ul.innerHTML = '<li class="muted">Buscando…</li>';
  let res = [];
  if (navigator.onLine) { try { res = await nominatim(q); } catch (e) { toast('Búsqueda en línea no disponible; busco en lugares guardados.'); } }
  if (!res.length) { const k = q.toLowerCase(); res = allPlaces().filter(p => p.name.toLowerCase().includes(k)).map(p => ({name: p.name + ', ' + cname(p.country), short: p.name, lat: p.lat, lon: p.lon, country: p.country})); }
  doSearch.res = res;
  ul.innerHTML = res.length ? res.map((r, i) => '<li><span>' + esc(r.name) + '</span><span><button class="sm" data-act="qsee" data-i="' + i + '">Ver</button> <button class="sm pri" data-act="qadd" data-i="' + i + '">Añadir a la ruta</button></span></li>').join('') : '<li class="muted">Sin resultados.</li>';
}
async function addStop(lat, lon, name, cc) {
  if (!name || !cc || !DB.countries[cc]) { const r = navigator.onLine ? await reverseCountry(lat, lon) : {cc: nearestCountry(lat, lon), name: ''}; name = name || r.name || (lat + ', ' + lon); cc = DB.countries[r.cc] ? r.cc : (DB.countries[cc] ? cc : nearestCountry(lat, lon)); }
  const P = plan(); P.stops.push({name: name.split(',')[0], lat, lon, country: cc}); P.legs = []; await save(); toast('Añadido: ' + name.split(',')[0]); render();
}
async function calcPlan() {
  const P = plan(); if (P.stops.length < 2) return toast('Añade al menos salida y destino.');
  if (!navigator.onLine) return toast('Calcular la ruta necesita conexión.');
  if (P.engine === 'ors' && !S.settings.orsKey) return toast('Para la ruta de camión pega tu clave de OpenRouteService.');
  P.legs = [];
  for (let i = 0; i < P.stops.length - 1; i++) {
    toast('Calculando tramo ' + (i + 1) + ' de ' + (P.stops.length - 1));
    try { const r = await routePair(P.stops[i], P.stops[i + 1]); r.geom = thin(r.geom); P.legs.push(r); }
    catch (e) { P.legs.push(null); toast('Tramo ' + (i + 1) + ': ' + (e.message || 'error') + '. Puede ser un ferri o no haber carretera.'); }
    await new Promise(r => setTimeout(r, 1100));
  }
  await save(); render();
}
async function planToScenario() {
  const P = plan(); if (P.stops.length < 2) return toast('Faltan paradas.');
  S.customPlaces = S.customPlaces || [];
  const ids = P.stops.map(s => { let p = allPlaces().find(x => Math.abs(x.lat - s.lat) < 0.01 && Math.abs(x.lon - s.lon) < 0.01); if (!p) { p = {id: 'U_' + uid(), name: s.name, country: s.country, lat: s.lat, lon: s.lon, type: 'usuario', region: ''}; S.customPlaces.push(p); } return p.id; });
  const legs = []; const days = {};
  for (let i = 0; i < ids.length - 1; i++) {
    const l = {a: ids[i], b: ids[i + 1], terrain: findFerry(ids[i], ids[i + 1]) || !P.legs[i] ? (findFerry(ids[i], ids[i + 1]) ? 'ferry' : 'convencional') : 'convencional', km: null, toll: null, ferryEur: null};
    if (P.legs[i]) S.live.osrm[legKey(l)] = {km: P.legs[i].km, hours: P.legs[i].hours, date: today(), geom: P.legs[i].geom, engine: P.legs[i].engine};
    legs.push(l); [P.stops[i].country, P.stops[i + 1].country].forEach(c => { if (DB.countries[c] && DB.countries[c].region !== 'europa') days[c] = days[c] || 7; });
  }
  const sc = {id: uid(), name: P.stops[0].name + ' → ' + P.stops[P.stops.length - 1].name, legs, days, notes: ''};
  S.scenarios.push(sc); S.active = sc.id; await save(); toast('Escenario creado. Revisa tipos de tramo y días en Ruta.'); location.hash = '#ruta';
}
function gpx(name, lines, pts) {
  const x = s => esc(s);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Xeito Overland" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + x(name) + '</name></metadata>\n' +
    pts.map(p => '<wpt lat="' + p.lat + '" lon="' + p.lon + '"><name>' + x(p.name) + '</name>' + (p.desc ? '<desc>' + x(p.desc) + '</desc>' : '') + '</wpt>').join('\n') + '\n' +
    '<trk><name>' + x(name) + '</name>' + lines.map(l => '<trkseg>' + l.map(p => '<trkpt lat="' + p[1] + '" lon="' + p[0] + '"/>').join('') + '</trkseg>').join('') + '</trk>\n</gpx>';
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function exportScenarioGpx() {
  const sc = scn(), R = compute(sc); const lines = [], pts = [], seen = new Set();
  R.legs.forEach(r => { if (r.l.terrain === 'ferry') return; const o = S.live.osrm[legKey(r.l)] || S.live.osrm[[r.l.b, r.l.a].join('>')]; lines.push(o && o.geom ? o.geom : [[r.A.lon, r.A.lat], [r.B.lon, r.B.lat]]); [r.A, r.B].forEach(p => { if (!seen.has(p.id)) { seen.add(p.id); pts.push({lat: p.lat, lon: p.lon, name: p.name, desc: p.type}); } }); });
  R.refuels.forEach(x => pts.push({lat: x.place.lat, lon: x.place.lon, name: 'Repostar ' + Math.round(x.liters) + ' l', desc: x.place.name}));
  R.legs.filter(r => r.l.terrain === 'ferry').forEach(r => pts.push({lat: r.A.lat, lon: r.A.lon, name: 'Ferri a ' + r.B.name, desc: r.ferry ? r.ferry.operators : ''}));
  download(sc.name.replace(/[^\w\- ]+/g, '').slice(0, 60) + '.gpx', gpx(sc.name, lines, pts), 'application/gpx+xml');
}
function exportPlanGpx() { const P = plan(); if (!P.stops.length) return toast('No hay ruta planificada.'); download('ruta-planificada.gpx', gpx('Ruta planificada', P.legs.filter(Boolean).map(l => l.geom), P.stops.map((s, i) => ({lat: s.lat, lon: s.lon, name: (i + 1) + '. ' + s.name}))), 'application/gpx+xml'); }
function importGeo(name, text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'); const pts = [], lines = [];
  const num = v => +v;
  doc.querySelectorAll('wpt').forEach(w => pts.push({lat: num(w.getAttribute('lat')), lon: num(w.getAttribute('lon')), name: (w.querySelector('name') || {}).textContent || ''}));
  doc.querySelectorAll('trkseg, rte').forEach(s => { const l = [...s.querySelectorAll('trkpt, rtept')].map(p => [num(p.getAttribute('lon')), num(p.getAttribute('lat'))]); if (l.length > 1) lines.push(thin(l)); });
  doc.querySelectorAll('Placemark').forEach(pm => { const nm = (pm.querySelector('name') || {}).textContent || ''; pm.querySelectorAll('Point coordinates').forEach(c => { const [lo, la] = c.textContent.trim().split(',').map(Number); pts.push({lat: la, lon: lo, name: nm}); }); pm.querySelectorAll('LineString coordinates').forEach(c => { const l = c.textContent.trim().split(/\s+/).map(t => t.split(',').map(Number)).map(q => [q[0], q[1]]); if (l.length > 1) lines.push(thin(l)); }); });
  if (!pts.length && !lines.length) return toast('No he encontrado puntos ni líneas en el archivo.');
  (S.layers = S.layers || []).push({name, pts: pts.filter(p => !isNaN(p.lat)).slice(0, 3000), lines}); save(); toast('Importado: ' + pts.length + ' puntos y ' + lines.length + ' líneas.'); render();
}

/* ---------- Render y eventos ---------- */
let view = 'panel';
function render() {
  const h = (location.hash || '#panel').slice(1); view = views[h] ? h : 'panel';
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + view));
  $('#scnSel').innerHTML = S.scenarios.map(s => '<option value="' + esc(s.id) + '"' + (s.id === S.active ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('');
  $('#net').textContent = navigator.onLine ? 'con conexión' : 'sin conexión';
  $('#main').innerHTML = views[view]();
  if (view === 'mapa') loadMap().then(initLeaflet); else if (LM) { try { LM.remove(); } catch (e) {} LM = null; }
  const svg = $('#map'); if (svg) loadMap().then(() => { const R = compute(scn()); drawMap(svg, R); if (!render.ro) { render.ro = new ResizeObserver(() => { const s = $('#map'); if (s) drawMap(s, compute(scn())); }); } render.ro.disconnect(); render.ro.observe(svg); });
}
// etiquetas de columnas para tablas apiladas en móvil
new MutationObserver(() => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, q = c; while ((q = q.previousElementSibling)) i += q.colSpan; const h = c.closest('table').rows[0].cells[i]; c.dataset.l = h ? h.textContent : ''; } }).observe(document.documentElement, {childList: true, subtree: true});
const commit = async () => { await save(); render(); };
const commitDB = async () => { await save(); await reapply(); render(); };
function bind() {
  window.addEventListener('hashchange', render);
  window.addEventListener('online', () => { updateAll(false); });
  window.addEventListener('offline', render);
  $('#scnSel').addEventListener('change', e => { S.active = e.target.value; commit(); });
  const M = $('#main');
  M.addEventListener('change', e => {
    const t = e.target, sc = scn();
    if (t.id === 'nm') { sc.name = t.value; return commit(); }
    if (t.id === 'preset' && t.value) { const r = DB.routes.find(x => x.id === t.value); const n = newScenario(r); sc.legs = n.legs; sc.days = n.days; sc.name = r.name; return commit(); }
    const tr = t.closest('tr[data-i]');
    if (tr && t.dataset.f) { const l = sc.legs[+tr.dataset.i]; const f = t.dataset.f; l[f] = ['km','toll','ferryEur'].includes(f) ? (t.value === '' ? null : +t.value) : t.value; if (f === 'a' || f === 'b') l.km = null; return commit(); }
    if (t.classList.contains('days')) { sc.days[t.dataset.c] = +t.value || 0; return commit(); }
    if (t.classList.contains('hyp')) { S.settings.hyp[t.dataset.h][t.dataset.k] = +t.value; return commit(); }
    if (t.classList.contains('set')) { S.settings[t.dataset.s] = t.value === '' ? null : +t.value; return commit(); }
    if (t.id === 'fxm') { S.settings.fxMode = t.value; return commit(); }
    if (t.id === 'esc') { S.settings.dzEscort = t.value === '1'; return commit(); }
    if (t.id === 'if') { S.settings.initialFuel = +t.value; return commit(); }
    if (t.id === 'dfe') { S.settings.defFuelEur = +t.value; return commit(); }
    if (t.id === 'start') { S.settings.start = t.value; return commit(); }
    if (t.classList.contains('veh')) { const k = t.dataset.v; S.vehicle[k] = t.type === 'number' ? (t.value === '' ? null : +t.value) : t.value; return commit(); }
    if (t.id === 'v_tanks') { S.vehicle.tanks = t.value.split('+').map(x => +x.trim()).filter(x => x > 0); return commit(); }
    if (t.classList.contains('terr')) { S.vehicle.factors[t.dataset.t] = +t.value; return commit(); }
    if (t.id === 'eng') { plan().engine = t.value; plan().legs = []; return commit(); }
    if (t.id === 'orsk') { S.settings.orsKey = t.value.trim(); return save(); }
    if (t.id === 'gpxIn') { const f = t.files[0]; if (f) f.text().then(x => importGeo(f.name, x)); return; }
    if (t.id === 'imp') { const f = t.files[0]; if (!f) return; f.text().then(async s => { try { const o = JSON.parse(s); if (!o.scenarios) throw 0; S = o; await commitDB(); toast('Copia restaurada.'); } catch (e) { toast('El archivo no es una copia válida.'); } }); }
    if (t.id === 'csvin') { const f = t.files[0]; if (!f) return; f.text().then(s => { let n = 0; s.split(/\r?\n/).forEach(line => { const p = line.split(';'); if (p.length < 6 || isNaN(+p[4])) return; const rate = p[6] ? +p[6] : fxRate(p[5], p[1]); S.expenses.push({id: uid(), date: p[0], country: p[1], city: p[2], cat: CATS[p[3]] ? p[3] : 'imprevistos', amount: +p[4], cur: p[5], rate, eur: rate ? +p[4] / rate : null, notes: p[7] || ''}); n++; }); commit(); toast(n + ' gastos importados.'); }); }
  });
  M.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const sc = scn(); const act = b.dataset.act;
    if (act === 'del') { sc.legs.splice(+b.closest('tr').dataset.i, 1); return commit(); }
    if (act === 'up') { const i = +b.closest('tr').dataset.i; if (i > 0) { [sc.legs[i-1], sc.legs[i]] = [sc.legs[i], sc.legs[i-1]]; } return commit(); }
    if (b.id === 'addLeg') { const last = sc.legs[sc.legs.length - 1]; sc.legs.push({a: last ? last.b : 'ALG', b: last ? last.b : 'TNM', terrain: 'convencional', km: null, toll: null, ferryEur: null}); return commit(); }
    if (b.id === 'osrm') { if (!navigator.onLine) return toast('Sin conexión.'); toast('Calculando…'); const n = await updateOsrm(sc, (i, t) => toast('Tramo ' + i + ' de ' + t)); await save(); toast(n + ' tramos actualizados.'); return render(); }
    if (b.id === 'addPlace') { const n = $('#pn').value.trim(), la = +$('#pla').value, lo = +$('#plo').value; if (!n || !la || !lo) return toast('Faltan nombre, latitud o longitud.'); (S.customPlaces = S.customPlaces || []).push({id: 'U_' + uid(), name: n, country: $('#pc').value, lat: la, lon: lo, type: 'usuario', region: ''}); return commit(); }
    if (b.id === 'dup') { const c = JSON.parse(JSON.stringify(sc)); c.id = uid(); c.name = sc.name + ' (copia)'; S.scenarios.push(c); S.active = c.id; return commit(); }
    if (b.id === 'newS') { const c = newScenario(DB.routes[0]); S.scenarios.push(c); S.active = c.id; location.hash = '#ruta'; return commit(); }
    if (act === 'use') { S.active = b.dataset.id; return commit(); }
    if (act === 'rm') { if (S.scenarios.length < 2) return toast('Tiene que quedar al menos un escenario.'); if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = '¿Seguro?'; return; } S.scenarios = S.scenarios.filter(x => x.id !== b.dataset.id); if (S.active === b.dataset.id) S.active = S.scenarios[0].id; return commit(); }
    if (act === 'pais') { views.paises.sel = b.dataset.c; return render(); }
    if (act === 'ov') { const id = b.dataset.id; const v = document.querySelector('[data-ov="' + CSS.escape(id) + '"]').value.trim(); const n = document.querySelector('[data-ovn="' + CSS.escape(id) + '"]').value.trim(); if (!v) return; S.overrides[id] = {value: isNaN(+v.replace(',', '.')) ? v : +v.replace(',', '.'), note: n, date: today()}; S.dbHistory.push({id, date: today(), from: (dbIndex[id] || {}).value, to: S.overrides[id].value}); return commit(); }
    if (act === 'ovx') { delete S.overrides[b.dataset.id]; return commit(); }
    if (act === 'saveFerry') { const r = b.closest('[data-ferry]'); S.edit.ferries[r.dataset.ferry] = readRow(r); return commitDB(); }
    if (act === 'resetFerry') { delete S.edit.ferries[b.closest('[data-ferry]').dataset.ferry]; return commitDB(); }
    if (act === 'addFerry') { const o = readRow($('#nf')); if (o.from === o.to) return toast('Elige dos puertos distintos.'); S.customFerries.push(Object.assign({id: 'UF_' + uid(), frequency: '', season: '', source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), source_type: 'U', reliability: '', status: 'usuario', price_basis: ''}, o)); return commitDB(); }
    if (act === 'saveBorder') { const r = b.closest('[data-border]'); S.edit.borders[r.dataset.border] = readRow(r); return commitDB(); }
    if (act === 'resetBorder') { delete S.edit.borders[b.closest('[data-border]').dataset.border]; return commitDB(); }
    if (act === 'addBorder') { const o = readRow($('#nb')); const c = views.paises.sel; S.customBorders.push(Object.assign({id: 'UB_' + uid(), a: c, source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), source_type: 'U', reliability: ''}, o)); return commitDB(); }
    if (act === 'savePlace') { const r = b.closest('[data-place]'); S.edit.places[r.dataset.place] = readRow(r); const cp = (S.customPlaces || []).find(p => p.id === r.dataset.place); if (cp) Object.assign(cp, S.edit.places[r.dataset.place]); return commitDB(); }
    if (act === 'addData') { const o = readRow($('#nd')); if (!o.label || o.value === '') return toast('Faltan «qué es» y el valor.'); const v = isNaN(+String(o.value).replace(',', '.')) ? o.value : +String(o.value).replace(',', '.'); const c = b.dataset.c; S.customData.push({id: c + '.' + o.category + '.u_' + uid(), country: c, category: o.category, key: 'u', label: o.label, value: v, unit: o.unit, currency: o.currency, nationality: '', source: 'usuario', source_name: 'Dato tuyo', url: '', consulted: today(), valid_until: '', source_type: 'U', reliability: '', status: 'usuario', notes: o.notes, history: []}); return commitDB(); }
    if (act === 'delData') { S.customData = S.customData.filter(x => x.id !== b.dataset.id); return commitDB(); }
    if (act === 'delx') { S.expenses = S.expenses.filter(x => x.id !== b.dataset.id); return commit(); }
    if (b.id === 'upd') return updateAll(true);
    if (b.id === 'qgo') return doSearch();
    if (act === 'qadd') { const r = doSearch.res[+b.dataset.i]; return addStop(r.lat, r.lon, r.short, r.country); }
    if (act === 'qsee') { const r = doSearch.res[+b.dataset.i]; if (LM) LM.setView([r.lat, r.lon], 12); return; }
    if (act === 'sdel') { const P = plan(); P.stops.splice(+b.dataset.i, 1); P.legs = []; return commit(); }
    if (act === 'sup') { const P = plan(), i = +b.dataset.i; if (i > 0) { [P.stops[i-1], P.stops[i]] = [P.stops[i], P.stops[i-1]]; P.legs = []; } return commit(); }
    if (b.id === 'calc') return calcPlan();
    if (b.id === 'toScn') return planToScenario();
    if (b.id === 'clrPlan') { S.plan = null; return commit(); }
    if (b.id === 'gpxScn') return exportScenarioGpx();
    if (b.id === 'gpxPlan') return exportPlanGpx();
    if (act === 'ldel') { S.layers.splice(+b.dataset.i, 1); return commit(); }
    if (b.id === 'exp') { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Copia de seguridad copiada al portapapeles.'); } catch (x) { toast('No se pudo copiar; usa «Descargar copia».'); } return; }
    if (b.id === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], {type: 'application/json'})); a.download = 'xeito-overland-' + today() + '.json'; a.click(); return; }
    if (b.id === 'csv') { const s = S.expenses.map(e => [e.date, e.country, e.city, e.cat, e.amount, e.cur, e.rate, (e.notes || '').replace(/;/g, ',')].join(';')).join('\n'); try { await navigator.clipboard.writeText(s); toast('CSV copiado.'); } catch (x) { toast('No se pudo copiar.'); } }
  });
  M.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') { e.preventDefault(); doSearch(); } });
  M.addEventListener('submit', e => {
    if (e.target.id !== 'exf') return; e.preventDefault();
    const amt = +$('#e_amt').value, cur = $('#e_cur').value, c = $('#e_c').value; const rate = $('#e_rate').value ? +$('#e_rate').value : fxRate(cur, c);
    S.expenses.push({id: uid(), date: $('#e_date').value, country: c, city: $('#e_city').value, cat: $('#e_cat').value, amount: amt, cur, rate, eur: rate ? amt / rate : null, liters: $('#e_l').value ? +$('#e_l').value : null, notes: $('#e_n').value});
    commit(); toast('Gasto apuntado.');
  });
}

(async () => {
  await loadState();
  await loadDB(false);
  if (!DB) { $('#main').innerHTML = '<p>No se pudo cargar la base de datos. Abre la app una vez con conexión.</p>'; return; }
  if (!S.scenarios.length) { DB.routes.forEach(r => S.scenarios.push(newScenario(r))); S.active = S.scenarios[0].id; await save(); }
  bind(); render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.onLine) updateAll(false);
})();
}
