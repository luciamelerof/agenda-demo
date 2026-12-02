// gestos.js — Detecta cuándo se desliza el dedo a izquierda o derecha.
//
// Usa Pointer Events (funcionan igual con dedo y con lápiz). El ratón se
// ignora: en escritorio están los botones ‹ › y el teclado.
// En CSS, la zona debe tener `touch-action: pan-y` para que el navegador
// deje el desplazamiento vertical normal y nos ceda el horizontal.

const DISTANCIA_MINIMA = 50; // px que hay que recorrer
const TIEMPO_MAXIMO = 700;   // ms: más lento ya no es un "deslizar"

/**
 * @param {HTMLElement} zona
 * @param {object} acciones
 * @param {() => void} acciones.izquierda  dedo hacia la izquierda (ir a lo siguiente)
 * @param {() => void} acciones.derecha    dedo hacia la derecha (volver a lo anterior)
 */
export function alDeslizar(zona, { izquierda, derecha }) {
  let inicio = null;
  let acabaDeDeslizar = false;

  zona.addEventListener('pointerdown', (evento) => {
    if (evento.pointerType === 'mouse') return;
    inicio = { x: evento.clientX, y: evento.clientY, t: Date.now() };
  });

  zona.addEventListener('pointerup', (evento) => {
    if (!inicio) return;
    const dx = evento.clientX - inicio.x;
    const dy = evento.clientY - inicio.y;
    const rapido = Date.now() - inicio.t < TIEMPO_MAXIMO;
    inicio = null;

    // Horizontal de verdad: bastante recorrido y mucho más en X que en Y
    if (rapido && Math.abs(dx) > DISTANCIA_MINIMA && Math.abs(dx) > Math.abs(dy) * 1.5) {
      acabaDeDeslizar = true;
      if (dx < 0) izquierda();
      else derecha();
    }
  });

  zona.addEventListener('pointercancel', () => {
    inicio = null;
  });

  // Al terminar de deslizar sobre un día, el navegador puede disparar un
  // "clic" en ese día: se descarta para que no se seleccione sin querer
  zona.addEventListener('click', (evento) => {
    if (acabaDeDeslizar) {
      evento.stopPropagation();
      evento.preventDefault();
      acabaDeDeslizar = false;
    }
  }, true);
  zona.addEventListener('pointerdown', () => {
    acabaDeDeslizar = false;
  });
}
