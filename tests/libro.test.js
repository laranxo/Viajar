// Diario con fotos (D-06) y Libro del viaje (D-08, Pro): fotos de cada día en Hoy, con su límite, su borrado y su
// sitio en las copias; el libro con portada, mapa, países y días; el archivo HTML con las fotos dentro y sin nada de
// fuera; y la puerta de Pro (con Pro apagada, solo el administrador). Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, entry, els, toasts} from './helpers.mjs';
import {S, journal} from '../js/model.js';
import {handler} from '../js/events.js';
import * as apoyo from '../js/apoyo.js';
import {putPhoto, getPhoto, dataUrlToBlob, photoItems, dayPhotoIds, DAY_MAX, isImage} from '../js/photos.js';
import {packJournal, mergeJournal} from '../js/journal.js';
import {safeIds} from '../js/valid.js';
import {bookData, bookBody, bookFile, bookName, bookMap} from '../js/book.js';
import {screenOn, sectionOf, SECTIONS} from '../js/nav.js';
import * as hoy from '../js/views/hoy.js';
import * as diario from '../js/views/diario.js';
import * as libro from '../js/views/libro.js';
import * as ayuda from '../js/views/ayuda.js';

const JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 1, 2, 3]).toString('base64');

/** Entra como administrador con una clave de prueba (la pública de la app se cambia solo en esta prueba). */
async function asAdmin() {
  const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', pair.privateKey), old = {...apoyo.PUBLIC_KEY};
  Object.assign(apoyo.PUBLIC_KEY, {x: priv.x, y: priv.y});
  assert.equal((await apoyo.useCode(JSON.stringify(priv))).kind, 'author');
  return () => { apoyo.leaveAdmin(); Object.assign(apoyo.PUBLIC_KEY, old); };
}

/** Diario de dos días en Marruecos con texto, noche, km y una foto. */
async function trip() {
  fresh();
  const J = journal();
  S.days.push({id: 'd1', journal: J.id, date: '2027-01-10', odo: 100000, country: 'MA', place: {name: 'Camping <Atlas>', kind: 'camping', lat: 35.76, lon: -5.83}, notes: 'Llegada a Tánger.\nCena en el puerto.', photos: ['dia_a']},
    {id: 'd2', journal: J.id, date: '2027-01-11', odo: 100250, country: 'MA', place: {name: 'Fez', kind: 'libre', lat: 34.03, lon: -5.0}, notes: '', photos: []});
  S.expenses.push(entry({date: '2027-01-11', eur: 40, amount: 40}));
  await putPhoto('dia_a', dataUrlToBlob(JPG));
  return J;
}

test('Pro apagada: el libro solo lo ve el administrador; las fotos del día, todos', async () => {
  apoyo.forget(); apoyo.leaveAdmin();
  assert.equal(apoyo.PRO_ON, false);
  assert.equal(apoyo.has('libro'), false, 'usuario normal: sin libro mientras Pro esté apagada');
  assert.equal(apoyo.has('fotos'), true, 'fotos del día: abiertas a todos con Pro apagada');
  assert.equal(apoyo.has('excel'), true, 'lo demás de Pro sigue abierto');
  assert.equal(screenOn('libro'), false);
  const out = await asAdmin();
  try {
    assert.equal(apoyo.has('libro'), true, 'el administrador lo prueba');
    apoyo.setAdminView('gratis');
    assert.equal(apoyo.has('libro'), false, 'viendo la app como usuario gratis');
    apoyo.setAdminView('pro');
    assert.equal(apoyo.has('libro'), true, 'viendo la app como usuario Pro');
    apoyo.setAdminView('');
  } finally { out(); }
  apoyo.setProOn(true);
  try {
    assert.equal(apoyo.has('libro'), false, 'Pro encendida: sin código no hay libro');
    assert.equal(apoyo.canAdd('fotos', 1), true);
    assert.equal(apoyo.canAdd('fotos', apoyo.LIMITS.fotos), false, 'gratis: 2 fotos por día');
  } finally { apoyo.setProOn(false); }
});

test('sin acceso, el Libro no sale en Diario ni en la Ayuda completa, y abierto a mano lo explica', async () => {
  await trip();
  assert.doesNotMatch(String(diario.view()), /href="#libro"/);
  assert.doesNotMatch(String(ayuda.view()), /id="ay-libro"/);
  const v = String(libro.view());
  assert.match(v, /El Libro del viaje es de Xeito Pro/);
  assert.doesNotMatch(v, /Llegada a Tánger/, 'sin acceso no enseña el libro');
  const out = await asAdmin();
  try {
    assert.match(String(diario.view()), /<a class="btn sm" href="#libro">📕 Libro del viaje<\/a>/);
    assert.match(String(ayuda.view()), /id="ay-libro"/);
  } finally { out(); }
  assert.equal(sectionOf('libro').id, 'viaje', 'en la sección Viaje, sin pestaña propia');
  assert.ok(SECTIONS.find(s => s.id === 'viaje').sub.includes('libro'));
});

test('el libro: portada con cifras, países, días con noche, km, gasto, texto y fotos, todo escapado', async () => {
  const J = await trip(), out = await asAdmin();
  try {
    const B = bookData(J);
    assert.deepEqual(B.chapters.map(c => c.date), ['2027-01-10', '2027-01-11']);
    const v = String(libro.view());
    assert.match(v, /<h1>📕 Mi viaje<\/h1>|<h1>📕 [^<]+<\/h1>/);
    assert.match(v, /Del 10 ene 2027 al 11 ene 2027/);
    assert.match(v, /<li><b>2<\/b> días<\/li>/);
    assert.match(v, /<li><b>250 km<\/b> recorridos<\/li>/);
    assert.match(v, /<li><b>1<\/b> fotos<\/li>/);
    assert.match(v, /<td>Marruecos<\/td><td class="n">2<\/td><td class="n">250<\/td>/);
    assert.match(v, /🌙 Camping · Camping &lt;Atlas&gt; · cuentakilómetros 100\.000/, 'noche escapada y cuentakilómetros');
    assert.match(v, /<p class="lb-note">Llegada a Tánger\.\nCena en el puerto\.<\/p>/);
    assert.match(v, /<img data-ph="dia_a" alt="Foto del 10 ene 2027">/, 'sin carga diferida: al imprimir salen todas');
    assert.match(v, /250 km · cuentakilómetros 100\.250 · 40/, 'segundo día: km, cuentakilómetros y gasto');
    for (const k of ['portada', 'mapa', 'paises', 'dias', 'archivo']) assert.match(v, new RegExp(`data-hq="libro\\.${k}"`), `«?» de ${k}`);
    assert.match(v, /data-act="lbPrint"/);
    assert.match(v, /data-act="lbFile"/);
    assert.doesNotMatch(String(bookBody(B, '')), /data-hq|data-act/, 'el cuerpo del archivo no lleva botones');
  } finally { out(); }
});

test('sin días, el libro lo dice', async () => {
  fresh();
  const out = await asAdmin();
  try { assert.match(String(libro.view()), /Aún no hay días: apúntalos en Hoy/); } finally { out(); }
});

test('mapa del recorrido en SVG: países visitados y un punto por noche, con nombres escapados', async () => {
  const J = await trip(), svg = await bookMap(bookData(J));
  assert.match(svg, /^<svg class="lb-map" viewBox="0 0 800 520" role="img" aria-label="Recorrido">/);
  assert.match(svg, /fill="var\(--vis\)"/, 'Marruecos resaltado');
  assert.equal((svg.match(/<circle /g) || []).length, 2, 'dos noches con ubicación');
  assert.match(svg, /<title>Camping &lt;Atlas&gt;<\/title>/);
  assert.match(svg, /stroke="#c4621d"/, 'línea del recorrido');
});

test('archivo HTML: un solo archivo con las fotos dentro, sin nada de fuera ni código', async () => {
  const J = await trip();
  const page = await (await bookFile(J)).text();
  assert.match(page, /^<!DOCTYPE html><html lang="es">/);
  assert.match(page, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">/);
  assert.match(page, new RegExp(`<img src="${JPG.replace(/[+/]/g, '\\$&')}" alt="Foto del 10 ene 2027"`), 'la foto va dentro como data URL');
  assert.doesNotMatch(page, /data-ph=|<script|data-act|data-hq|https?:\/\//, 'sin huecos, código, botones ni enlaces de fuera');
  assert.match(page, /<svg class="lb-map"/);
  assert.match(page, /Camping &lt;Atlas&gt;/);
  assert.match(bookName({name: 'Marruecos: invierno 2027!'}), /^diario_Marruecos_invierno_2027_\d{4}-\d{2}-\d{2}\.html$/, 'como los demás archivos del diario');
});

test('archivo HTML: una foto que no es imagen (copia manipulada) no entra; una que falta, tampoco', async () => {
  const J = await trip();
  S.days[1].photos = ['dia_html', 'dia_falta'];
  await putPhoto('dia_html', 'data:text/html;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64'));
  assert.equal(isImage(await getPhoto('dia_html')), false);
  const page = await (await bookFile(J)).text();
  assert.doesNotMatch(page, /text\/html;base64|<script/);
  assert.equal((page.match(/<img hidden/g) || []).length, 2);
});

test('fotos del día: van en la copia y en los perfiles; no viajan al enviar el diario; sus ids se limpian', async () => {
  const J = await trip();
  assert.deepEqual(dayPhotoIds(S.days), ['dia_a', 'dia_a~o'], 'con su original (si lo hay)');
  assert.ok(photoItems(S).some(x => x.id === 'dia_a' && x.photo), 'la copia «con fotos» las lleva');
  const pkg = packJournal(J.id);
  assert.ok(pkg.days.every(d => !('photos' in d)), 'el paquete no lleva ids de fotos que no viajan');
  assert.deepEqual(S.days[0].photos, ['dia_a'], 'el diario propio no cambia');
  fresh();
  mergeJournal({...pkg, days: pkg.days.map(d => ({...d, photos: ['x']}))});
  assert.ok(S.days.every(d => d.photos.length === 0), 'lo recibido no trae fotos colgando');
  // sincronizar con otro móvil: los ids no viajan y se conservan los de aquí
  const {pack, mergeSync} = await import('../js/sync.js');
  const st = structuredClone(S);
  st.days = [{id: 'd9', journal: J.id, date: '2027-01-12', photos: ['dia_z']}];
  const sent = pack(st).pkg;
  assert.ok(sent.data.days.every(d => !('photos' in d)), 'el envío no lleva ids de fotos');
  const other = {...sent, from: 'otro', data: {...sent.data, days: [{id: 'd9', journal: J.id, date: '2027-01-12', photos: ['ajena'], notes: 'del otro'}]}};
  const mine = structuredClone(S); mine.days = [{id: 'd9', journal: J.id, date: '2027-01-12', photos: ['dia_z'], notes: ''}];
  const got = mergeSync(mine, other).state.days.find(d => d.id === 'd9');
  assert.deepEqual(got.photos, ['dia_z'], 'las fotos de este móvil se quedan; las del otro no llegan');
  const fake = mergeSync(mine, {...other, data: {...other.data, days: [{id: 'd8', journal: J.id, date: '2027-01-13', photos: ['dia_z']}]}}).state.days.find(d => d.id === 'd8');
  assert.equal(fake.photos, undefined, 'un día nuevo de otro móvil no nombra fotos de aquí');
  const o = safeIds({days: [{photos: ['a"><img src=x onerror=1>']}]});
  assert.doesNotMatch(o.days[0].photos[0], /[<>"]/, 'ids de fotos sin caracteres de HTML');
});

test('Hoy: hasta 6 fotos por día, cada una con ver y quitar, y el texto largo del día', async () => {
  await trip();
  hoy.openDay('2027-01-10');
  let v = String(hoy.view());
  assert.match(v, /Fotos del día \(1 de 6\)/);
  assert.match(v, /<img data-ph="dia_a" alt="">/);
  assert.match(v, /data-act="dayPhotoDel" data-id="dia_a"/);
  assert.match(v, /data-act="dayPhotoSee" data-id="dia_a"/);
  assert.match(v, /<input type="file" id="h_photo" accept="image\/\*" multiple data-ch="dayPhoto" data-id="" hidden>/);
  assert.match(v, /<textarea id="h_n" rows="2" maxlength="4000">Llegada a Tánger\.\nCena en el puerto\.<\/textarea>/);
  assert.match(v, /data-hq="hoy\.fotos"/);
  S.days[0].photos = Array.from({length: DAY_MAX}, (_, i) => 'dia_' + i);
  v = String(hoy.view());
  assert.match(v, /Fotos del día \(6 de 6\)/);
  assert.doesNotMatch(v, /id="h_photo"/, 'con 6 ya no se añaden más');
  apoyo.setProOn(true);
  try {
    S.days[0].photos = ['dia_a', 'dia_b'];
    v = String(hoy.view());
    assert.match(v, /data-act="dayPhotoPro"/, 'gratis con Pro encendida: la tercera avisa de Pro');
    assert.doesNotMatch(v, /id="h_photo"/, 'sin elegir archivos: el botón avisa');
    await handler('click', 'dayPhotoPro')();
    assert.match(toasts.at(-1), /La versión gratis guarda 2 fotos por día/);
  } finally { apoyo.setProOn(false); hoy.leave(); }
});

test('Hoy: quitar una foto la borra del móvil; guardar el día deja vaciar el texto', async () => {
  await trip();
  hoy.openDay('2027-01-10');
  globalThis.confirm = () => true;
  await handler('click', 'dayPhotoDel')({dataset: {id: 'dia_a'}});
  assert.deepEqual(S.days[0].photos, []);
  assert.equal(await getPhoto('dia_a'), null);
  const f = v => ({value: v});
  for (const [k, v] of Object.entries({h_odo: '100000', h_c: 'MA', h_name: '', h_kind: '', h_n: '  '})) els.set('#' + k, f(v));
  await handler('submit', 'hoyDay')();
  assert.equal(S.days[0].notes, '', 'el texto del día se puede borrar');
  assert.equal(S.days[0].place.name, '', 'y el sitio: lo que se ve es lo que se guarda');
  hoy.leave();
});

test('Diario: borrar un día con fotos avisa y borra sus fotos', async () => {
  await trip();
  let asked = '';
  globalThis.confirm = m => { asked = m; return true; };
  assert.match(String(diario.view()), /aria-label="1 fotos: abrir el día en Hoy">📷1<\/a>/);
  await handler('click', 'dayDel')({dataset: {id: 'd1'}});
  assert.equal(asked, '¿Borrar este día y sus 1 fotos?');
  assert.equal(S.days.some(d => d.id === 'd1'), false);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(await getPhoto('dia_a'), null, 'sin fotos huérfanas ocupando sitio');
});

test('al abrir, se borran las fotos de días que ya no existen (borrados en otro móvil), salvo las del «Deshacer»', async () => {
  const {prunePhotos, PREV} = await import('../js/profiles.js'), store = await import('../js/store.js');
  await trip();
  for (const id of ['dia_huerfana', 'dia_antes', 'ticket1', 'pto_huerfana', 'pto_viva']) await putPhoto(id, dataUrlToBlob(JPG));
  S.layers = [{id: 'ly_1', name: 'x', lines: [], pts: [{id: 'pt_1', lat: 1, lon: 1, at: 1, photo: 'pto_viva'}]}];
  await store.set(PREV, {date: '2027-01-12', state: {days: [{id: 'dx', photos: ['dia_antes']}]}});
  assert.ok(await prunePhotos(S) >= 1); // también las que dejaron otras pruebas
  assert.equal(await getPhoto('dia_huerfana'), null, 'la del día borrado, fuera');
  assert.ok(await getPhoto('dia_a'), 'la de un día que sigue, se queda');
  assert.ok(await getPhoto('dia_antes'), 'la que nombra «Deshacer», se queda');
  assert.ok(await getPhoto('ticket1'), 'las de tickets y papeles no se tocan');
  assert.equal(await getPhoto('pto_huerfana'), null, 'la de un punto marcado que ya no está, fuera');
  assert.ok(await getPhoto('pto_viva'), 'la de un punto que sigue, se queda');
  assert.equal(await prunePhotos(S), 0);
  S.layers = [];
  await store.del(PREV);
});
