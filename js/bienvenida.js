// bienvenida.js — Tres pantallas la primera vez que se abre la agenda.
// Sale una sola vez: se da por vista nada más abrirse, aunque se cierre la
// pestaña a medias. "Saltar" lleva a Ajustes para poner el nombre allí.

import * as A from './ajustes.js';
import * as E from './entradas.js';
import { hoyISO } from './fechas.js';
import { entradasDeEjemplo } from './ejemplos.js';

/** Abre la bienvenida si es la primera visita. */
export function mostrarBienvenidaSiHaceFalta(dialogo) {
  if (!A.leer('primeraVisita')) A.cambiar({ primeraVisita: hoyISO() });
  // Si ya hay entradas (p. ej. de una copia restaurada), no hace falta
  if (A.leer('bienvenidaVista') || E.todas().length > 0) return;

  const pasos = [...dialogo.querySelectorAll('[data-paso]')];
  const indicador = dialogo.querySelector('[data-bienvenida="indicador"]');
  const campoNombre = dialogo.querySelector('[name="nombre"]');
  let actual = 0;

  function ir(indice) {
    actual = indice;
    pasos.forEach((paso, i) => {
      paso.hidden = i !== indice;
    });
    indicador.textContent = `${indice + 1} de ${pasos.length}`;
    // El foco va al título del paso, para que el lector de pantalla lo lea
    pasos[indice].querySelector('h2')?.focus();
  }

  function terminar({ conEjemplos = false } = {}) {
    const nombre = campoNombre.value.trim();
    if (nombre) A.cambiar({ nombre });
    if (conEjemplos) E.crearVarias(entradasDeEjemplo(hoyISO()));
    dialogo.close();
  }

  // Saltar: se cierra y lleva al campo del nombre en Ajustes
  function irAlNombre() {
    const enfocar = () => {
      const campo = document.querySelector('#ajuste-nombre');
      campo?.scrollIntoView({ block: 'center' });
      campo?.focus({ preventScroll: true });
    };
    if (location.hash === '#ajustes') return enfocar();
    // Tras cambiar de sección (que pone el foco en el título), el foco va al campo
    window.addEventListener('hashchange', () => setTimeout(enfocar), { once: true });
    location.hash = 'ajustes';
  }

  function saltar() {
    terminar();
    irAlNombre();
  }

  dialogo.addEventListener('click', (evento) => {
    const accion = evento.target.closest('[data-bienvenida]')?.dataset.bienvenida;
    if (accion === 'siguiente') ir(Math.min(actual + 1, pasos.length - 1));
    if (accion === 'saltar') saltar();
    if (accion === 'vacia') terminar();
    if (accion === 'ejemplos') terminar({ conEjemplos: true });
  });

  dialogo.querySelector('form').addEventListener('submit', (evento) => {
    evento.preventDefault(); // Enter en el campo del nombre = Siguiente
    ir(Math.min(actual + 1, pasos.length - 1));
  });

  // Esc o el botón Atrás del móvil también cuentan como "Saltar"
  dialogo.addEventListener('cancel', () => {
    terminar();
    irAlNombre();
  });

  // Se marca como vista ya: aunque se recargue o se cierre, no vuelve a salir
  A.cambiar({ bienvenidaVista: true });
  dialogo.showModal();
  ir(0);
}
