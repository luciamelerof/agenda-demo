// navegacion.js — Cambia entre secciones (Hoy, Calendario, Próximos, Ajustes).
//
// Usa el "hash" de la URL (#hoy, #calendario...): así funcionan los botones
// Atrás/Adelante del móvil y cada sección se puede guardar como acceso directo.

const SECCIONES = ['hoy', 'calendario', 'proximos', 'ajustes'];
const POR_DEFECTO = 'hoy';

/**
 * @param {object} opciones
 * @param {(seccion: string) => void} opciones.alCambiar  se llama al mostrar una sección
 */
export function iniciarNavegacion({ alCambiar = () => {} } = {}) {
  const vistas = document.querySelectorAll('[data-vista]');
  const enlaces = document.querySelectorAll('[data-nav]');
  let primeraVez = true;

  function mostrar() {
    const pedida = location.hash.slice(1);
    const seccion = SECCIONES.includes(pedida) ? pedida : POR_DEFECTO;

    vistas.forEach((vista) => {
      vista.hidden = vista.dataset.vista !== seccion;
    });
    enlaces.forEach((enlace) => {
      if (enlace.dataset.nav === seccion) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    });

    const titulo = document.querySelector(`[data-vista="${seccion}"] h1`);
    document.title = `${titulo?.dataset.tituloPagina ?? titulo?.textContent ?? 'Agenda'} · Agenda`;

    // Al cambiar de sección (no al abrir la página), el foco va al título:
    // así el lector de pantalla anuncia dónde estás
    if (!primeraVez) {
      titulo?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
    primeraVez = false;

    alCambiar(seccion);
  }

  window.addEventListener('hashchange', mostrar);
  mostrar();

  return {
    ir: (seccion) => {
      location.hash = seccion;
    },
  };
}
