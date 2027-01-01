// La ficha de un punto cualquiera del mapa, igual en todas partes (Manu 2027-01-01): un sitio útil, una gasolinera, un
// lugar, una frontera, una parada, un punto importado, un aviso del grupo o donde tocas. Siempre lo mismo y en el mismo
// orden: 🎯 Ir aquí y ＋ Añadir a la ruta a la vista y, en «⋯», ☆ Guardar en mis sitios, 📢 Avisar al grupo, 📍 Abrir en la
// app de mapas y lo propio de ese punto. En una lista van todos dentro de «⋯».
import {html} from './html.js';
import {t} from './i18n.js';
import {S} from './model.js';
import {moreMenu, mapsItem} from './components.js';

/** Identificador en «Mis sitios» de un punto: el del sitio o, si no es un sitio, sus coordenadas (unos 10 m). */
export const favId = p => p.id && /^(OSM|IO|PT)_/.test(p.id) ? p.id : `PT_${(+p.lat).toFixed(4)}_${(+p.lon).toFixed(4)}`;
/** Atributos del punto para los botones: dónde está y cómo se llama. */
const at = p => html`data-lat="${+p.lat}" data-lon="${+p.lon}" data-n="${p.name || ''}"`;

/** «🎯 Ir aquí»: lo pone de destino y abre Navegar. */
export const goBtn = p => html`<button class="sm" data-act="goHere" ${at(p)}>🎯 ${t('goal.here')}</button>`;
/** Botón que mete el punto en la ruta. w: 'start' (salir de él), 'end' (llegar) o 'best' (la parada, donde menos desvíe). */
export const addBtn = (p, w = '', label = `＋ ${t('map.addStop')}`) => html`<button class="sm" data-act="stopAdd" ${at(p)} data-c="${p.country || ''}" data-w="${w}">${label}</button>`;
/** ☆ para guardarlo en «Mis sitios» o ★ para quitarlo. */
export const favBtn = p => html`<button class="sm" data-act="siteFav" data-id="${favId(p)}" ${at(p)}>${
  S.siteFavs?.[favId(p)] ? `★ ${t('fav.remove')}` : `☆ ${t('fav.add')}`}</button>`;
/** «📢 Avisar al grupo» de ese punto. */
const groupBtn = p => html`<button class="sm" data-act="gaAt" ${at(p)}>📢 ${t('ga.at')}</button>`;

/**
 * Las opciones de un punto p ({lat, lon, name, country, id}), en su orden: {main, more}. stop: ya es una parada (no se
 * añade otra vez); ends: «Salir de aquí», «Parada aquí» y «Llegar aquí» en vez de «Añadir a la ruta»; group: false si
 * ya es un aviso del grupo; extra: lo propio de ese punto, al final (lo que borra, lo último).
 */
function items(p, {stop = false, ends = false, group = true, extra = []} = {}) {
  const add = stop ? [] : ends ? [['start', 'stops.from'], ['best', 'stops.via'], ['end', 'stops.to']].map(([w, k]) => addBtn(p, w, t(k))) : [addBtn(p)];
  return {main: [goBtn(p), ...add], more: [favBtn(p), group && groupBtn(p), mapsItem(p), ...extra]};
}
/** El «⋯» de un punto en una lista, con todas sus opciones. */
export const pointMenu = (p, o) => {
  const {main, more} = items(p, o);
  return moreMenu([...main, ...more], {label: t('site.more', {name: p.name || t('goal.kind.point')})});
};
/** Los botones de un punto al pie de su ventana del mapa (HTML como texto para Leaflet). */
export const pointBtns = (p, o) => { const {main, more} = items(p, o); return String(html`<div class="btns pt-acts">${main}${moreMenu(more)}</div>`); };
