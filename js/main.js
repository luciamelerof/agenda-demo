// main.js — Punto de entrada: arranca los módulos y los conecta.

import { iniciarNavegacion } from './navegacion.js';
import { iniciarSelectorTema, saludo } from './ui.js';
import { formatoLargo, hoyISO } from './fechas.js';

iniciarSelectorTema(document.querySelector('[data-selector-tema]'));

// Cabecera de "Hoy": saludo según la hora y fecha de hoy
document.querySelector('[data-saludo]').textContent = saludo();
document.querySelector('[data-fecha-hoy]').textContent = formatoLargo(hoyISO());

iniciarNavegacion();

// El botón "+" y "Nueva entrada" abrirán el panel de crear en la fase 4
document.querySelectorAll('[data-accion="nueva"]').forEach((boton) => {
  boton.addEventListener('click', () => {
    console.info('Crear entrada: llega en la fase 4');
  });
});
