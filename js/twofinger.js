// Mapas dentro de una página que se desplaza: en pantallas táctiles un dedo mueve la página y dos, el mapa.
// Con el arrastre de un dedo apagado, Leaflet deja al navegador desplazar la página (touch-action: pan-x pan-y,
// leaflet.css) y sigue moviendo y acercando el mapa al pellizcar con dos dedos (touchZoom también desplaza).
// Si se desliza un dedo sobre el mapa sale un aviso breve; con ratón todo sigue igual.
import {t} from './i18n.js';

/** ¿Pantalla táctil como puntero principal (móvil, tableta)? */
export const touchFirst = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches; // i18n: no (consulta CSS)

/** Opciones de L.map para un mapa que no debe atrapar el desplazamiento de la página. */
export const twoFingerOptions = () => ({dragging: !touchFirst()});

const HINT_MS = 1500;

/** Añade al mapa el aviso «usa dos dedos» y frena el desplazamiento de la página mientras hay dos dedos. */
export function twoFingerHint(map) {
  if (!touchFirst()) return;
  const box = map.getContainer(), hint = document.createElement('div');
  hint.className = 'map-hint';
  hint.textContent = t('map.twoFingers');
  hint.setAttribute('aria-hidden', 'true');
  box.append(hint);
  let timer;
  box.addEventListener('touchmove', e => {
    // dos dedos: el gesto es del mapa, que la página no se mueva a la vez
    if (e.touches.length > 1) { if (e.cancelable) e.preventDefault(); hint.classList.remove('on'); return; }
    hint.classList.add('on');
    clearTimeout(timer); timer = setTimeout(() => hint.classList.remove('on'), HINT_MS);
  }, {passive: false});
}
