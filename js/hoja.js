// hoja.js — Paneles inferiores ("bottom sheets") a partir de <dialog>.
//   · En el móvil salen desde abajo y se cierran arrastrando el asa hacia abajo,
//     tocando fuera o con el botón Cerrar.
//   · En escritorio (≥ 1024 px) el CSS los convierte en un panel a la derecha.
// Al ser <dialog> con showModal(), el foco queda dentro y Esc cierra.

const UMBRAL_CIERRE = 80; // px que hay que arrastrar el asa para cerrar

// --- El teclado del móvil no debe tapar el botón Guardar ---
// Chrome Android ya encoge la página (interactive-widget en el meta viewport);
// en iPhone se usa visualViewport para saber cuánto ocupa el teclado.
if (window.visualViewport) {
  const ajustar = () => {
    const vv = window.visualViewport;
    const teclado = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--teclado', `${teclado}px`);
  };
  window.visualViewport.addEventListener('resize', ajustar);
  window.visualViewport.addEventListener('scroll', ajustar);
}

/**
 * Prepara un <dialog class="hoja">. Devuelve { abrir, cerrar }.
 * @param {HTMLDialogElement} dialogo
 */
export function crearHoja(dialogo) {
  const asa = dialogo.querySelector('.hoja__asa');

  // Tocar el fondo oscuro (fuera del panel) cierra
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });

  dialogo.querySelectorAll('[data-hoja="cerrar"]').forEach((boton) => {
    boton.addEventListener('click', () => dialogo.close());
  });

  // Arrastrar el asa hacia abajo para cerrar
  if (asa) {
    let inicioY = null;
    asa.addEventListener('pointerdown', (evento) => {
      inicioY = evento.clientY;
      asa.setPointerCapture(evento.pointerId);
    });
    asa.addEventListener('pointermove', (evento) => {
      if (inicioY === null) return;
      const desplazamiento = Math.max(0, evento.clientY - inicioY);
      dialogo.style.transform = `translateY(${desplazamiento}px)`;
    });
    const soltar = (evento) => {
      if (inicioY === null) return;
      const desplazamiento = evento.clientY - inicioY;
      inicioY = null;
      dialogo.style.transform = '';
      if (desplazamiento > UMBRAL_CIERRE) dialogo.close();
    };
    asa.addEventListener('pointerup', soltar);
    asa.addEventListener('pointercancel', soltar);
  }

  return {
    abrir() {
      if (!dialogo.open) dialogo.showModal();
    },
    cerrar() {
      dialogo.close();
    },
    get abierta() {
      return dialogo.open;
    },
  };
}

// -----------------------------------------------------------------------------
// Confirmación (en vez del confirm() del navegador, que en el móvil queda feo)
// -----------------------------------------------------------------------------

/**
 * Pide confirmación en un panel pequeño. Devuelve una promesa con true/false.
 * Usa el <dialog id="hoja-confirmar"> del HTML.
 * @param {{ titulo: string, texto: string, aceptar: string, peligro?: boolean }} opciones
 */
export function confirmar({ titulo, texto, aceptar, peligro = false }) {
  const dialogo = document.querySelector('#hoja-confirmar');
  dialogo.querySelector('[data-confirmar="titulo"]').textContent = titulo;
  dialogo.querySelector('[data-confirmar="texto"]').textContent = texto;
  const botonAceptar = dialogo.querySelector('[data-confirmar="aceptar"]');
  botonAceptar.textContent = aceptar;
  botonAceptar.classList.toggle('btn--peligro-relleno', peligro);

  if (!dialogo.dataset.preparado) {
    crearHoja(dialogo);
    botonAceptar.addEventListener('click', () => dialogo.close('si'));
    dialogo.dataset.preparado = 'si';
  }

  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolver) => {
    dialogo.addEventListener('close', () => resolver(dialogo.returnValue === 'si'), { once: true });
  });
}
