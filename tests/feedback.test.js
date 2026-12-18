// «💡 Sugerir o avisar» (js/feedback.js): mensaje, direcciones de correo y foro, y dónde sale el botón.
// Ejecutar: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh, toasts, input} from './helpers.mjs';
import {handler} from '../js/events.js';
import {DB, S, correctionsText} from '../js/model.js';
import {feedbackBtn, feedbackEmail, compose, mailUrl, forumTopicUrl, techInfo, feedbackContent} from '../js/feedback.js';
import {aboutData, doubtNote} from '../js/components.js';
import {logError} from '../js/errors.js';
import {VERSION} from '../js/install.js';
import * as ajustes from '../js/views/ajustes.js';
import * as guia from '../js/views/guia.js';
import * as ayuda from '../js/views/ayuda.js';
import * as paises from '../js/views/paises.js';
import {helpContent} from '../js/help.js';
import {itemContent, item} from '../js/helpitems.js';

test('la base trae el correo de sugerencias y la categoría de ideas del foro', () => {
  fresh();
  assert.equal(feedbackEmail(), 'viajar.overland@gmail.com');
  assert.equal(DB.forum.categories.ideas.slug, 'ideas-app-viajar');
});

test('el mensaje lleva tipo, de qué va, el texto y lo técnico', () => {
  const m = compose({kind: 'dato', about: 'Marruecos · Gasóleo: 0.93 €/l', text: 'Ahora está a 1,05\nlo vi en Afriquia', tech: 'Xeito Overland 1'});
  assert.equal(m.subject, '[Xeito Overland] Dato erróneo: Ahora está a 1,05');
  assert.equal(m.body, 'Sobre: Marruecos · Gasóleo: 0.93 €/l\n\nAhora está a 1,05\nlo vi en Afriquia\n\n---\nXeito Overland 1');
  assert.equal(compose({kind: 'raro', text: ''}).subject, '[Xeito Overland] Idea');
});

test('correo y tema del foro, con el texto codificado', () => {
  fresh();
  const m = compose({kind: 'idea', text: 'Modo noche & más?'});
  assert.equal(mailUrl(m), 'mailto:viajar.overland@gmail.com?subject=%5BXeito%20Overland%5D%20Idea%3A%20Modo%20noche%20%26%20m%C3%A1s%3F&body=Modo%20noche%20%26%20m%C3%A1s%3F');
  const u = new URL(forumTopicUrl(m));
  assert.equal(u.origin + u.pathname, 'https://overlanders.discourse.group/new-topic');
  assert.equal(u.searchParams.get('category'), 'ideas-app-viajar');
  assert.equal(u.searchParams.get('title'), 'Idea: Modo noche & más?');
  assert.equal(u.searchParams.get('body'), 'Modo noche & más?');
  assert.equal(new URL(forumTopicUrl(compose({kind: 'idea'}))).searchParams.get('title'), 'Idea...........', 'Discourse pide 15 caracteres');
  assert.ok(forumTopicUrl({subject: 'x', body: 'y'.repeat(5000)}).length < 6000, 'texto largo recortado');
});

test('sin correo ni foro en la base no sale el botón; con uno de los dos, sí', () => {
  fresh();
  const {feedback, forum} = DB;
  try {
    DB.feedback = {email: 'no es un correo'};
    assert.equal(feedbackEmail(), '');
    assert.match(String(feedbackBtn()), /data-fb="idea"/, 'queda el foro');
    assert.doesNotMatch(String(feedbackContent('idea')), /data-fbsend="mail"/);
    DB.forum = {};
    assert.equal(feedbackBtn(), '');
    DB.feedback = feedback;
    assert.doesNotMatch(String(feedbackContent('idea')), /data-fbsend="foro"/);
  } finally { DB.feedback = feedback; DB.forum = forum; }
});

test('lo técnico: versión y, solo en fallos, los últimos errores', () => {
  fresh();
  logError(new Error('prueba de fallo'), 'test', false);
  assert.match(techInfo('idea'), new RegExp(`Xeito Overland ${VERSION.replace(/\./g, '\\.')} · navegador · pantalla panel`));
  assert.doesNotMatch(techInfo('idea'), /prueba de fallo/);
  assert.match(techInfo('fallo'), /Últimos errores:\n.* test: prueba de fallo/);
});

test('el aviso de error ofrece «Avisar» (data-fb) sin romper el texto del aviso', () => {
  fresh();
  logError(new Error('se rompió'), 'mapa');
  assert.match(toasts.at(-1), /Algo ha fallado \(se rompió\)/);
});

test('dato erróneo: de qué dato va y botón en los avisos de dato dudoso', () => {
  fresh();
  assert.equal(aboutData({country: 'MA', label: 'Gasóleo', value: 0.93, unit: '€/l', source_name: 'GlobalPetrolPrices'}), 'Marruecos · Gasóleo: 0.93 €/l · fuente GlobalPetrolPrices');
  assert.equal(aboutData({name: 'Taller X'}), 'Taller X');
  assert.match(String(doubtNote({status: 'contradictorio', country: 'EG', label: 'Iveco'})), /data-fb="dato" data-about="Egipto · Iveco"/);
});

test('sitios del botón: ayuda de pantalla y de bloque, Ajustes, Guía, Ayuda completa y Países', () => {
  fresh();
  assert.match(String(helpContent('panel')), /¿Falta algo o algo está mal\? <button[^>]*data-fb="idea"/);
  assert.match(String(itemContent(item('panel.avisos'))), /data-fb="idea" data-about="Avisos y datos pendientes"/);
  const a = String(ajustes.view());
  assert.match(a, /data-fb="idea">💡 Sugerir o avisar de un fallo/);
  assert.match(String(guia.view()), /fb-line/);
  assert.match(String(ayuda.view()), /fb-line/);
  assert.match(String(paises.view()), /data-fb="dato" data-about="[^"]+"/);
});

test('Países: cada dato o ferri lleva un solo «Avisar» (el del aviso de dato dudoso, si lo hay)', () => {
  fresh();
  for (const c of ['EG', 'MA']) {
    handler('change', 'country')(input(c, {type: 'select'}));
    const cards = String(paises.view()).split('<div class="card">').slice(1);
    assert.ok(cards.some(x => /class="warn"[^]*data-fb="dato"/.test(x)), `${c}: avisa desde un dato dudoso`);
    cards.forEach(x => assert.ok((x.match(/data-fb="dato"/g) || []).length <= 1, `${c}: dos «Avisar» en …${x.slice(0, 80)}`));
  }
});

test('traducción: el mensaje lleva idioma, texto que se ve y su clave; la hoja pide el texto actual', async () => {
  fresh();
  const {aboutTranslation} = await import('../js/feedback.js');
  assert.equal(aboutTranslation('fecha de salida'), 'Idioma es (Español) · texto actual «fecha de salida» · clave cal.start, hq.calendario.salida.t', 'el mismo texto en la pantalla y en su ayuda: las dos claves');
  assert.equal(aboutTranslation(''), 'Idioma es (Español)');
  assert.equal(compose({kind: 'traduccion', about: aboutTranslation('Ahora no'), text: 'Más tarde'}).subject, '[Xeito Overland] Traducción: Más tarde');
  const tr = String(feedbackContent('traduccion')), idea = String(feedbackContent('idea'));
  assert.match(tr, /<div id="fb_tr" >/, 'campo del texto actual a la vista');
  assert.match(tr, /Cómo debería decir/);
  assert.match(idea, /<div id="fb_tr" hidden>/);
  assert.match(idea, /data-fbk="traduccion"/, 'se puede elegir desde cualquier mensaje');
});

test('mandar mis correcciones al autor: todas de una vez, con el dato base, el mío y la nota (D-14)', () => {
  fresh();
  assert.doesNotMatch(String(paises.view()), /Mandarlos al autor/, 'sin correcciones, no sale');
  S.overrides['MA.aduanas.dias_max'] = {value: 20, note: 'en la frontera', date: '2026-12-13'};
  S.overrides['MA.visados.coste.DE'] = {value: 0, date: '2026-12-14'};
  const txt = correctionsText();
  assert.match(txt, /^MA\.aduanas\.dias_max: \S+ → 20 \(en la frontera\) · 2026-12-13$/m);
  assert.match(txt, /^MA\.visados\.coste\.DE: .* → 0 · 2026-12-14$/m);
  const out = String(paises.view());
  assert.match(out, /Tienes 2 datos corregidos por ti/);
  assert.match(out, /data-fb="dato" data-about="MA\.aduanas\.dias_max/);
});
