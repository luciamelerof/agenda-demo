// main.js — Punto de entrada: arranca los módulos y los conecta.

import { iniciarNavegacion } from './navegacion.js';
import { iniciarSelectorTema, saludo, crear } from './ui.js';
import { crearVistaHoy } from './vista-hoy.js';
import { crearCalendario } from './calendario.js';
import * as F from './fechas.js';

iniciarSelectorTema(document.querySelector('[data-selector-tema]'));

// -----------------------------------------------------------------------------
// Vista "Hoy": saludo, tira semanal y agenda de 7 días
// -----------------------------------------------------------------------------

function pintarCabeceraHoy() {
  document.querySelector('[data-saludo]').textContent = saludo();
  document.querySelector('[data-fecha-hoy]').textContent = F.formatoLargo(F.hoyISO());
}
pintarCabeceraHoy();

const vistaHoy = crearVistaHoy(document.querySelector('[data-vista="hoy"]'));

// -----------------------------------------------------------------------------
// Vista "Calendario": mes y, debajo, lo que hay el día elegido
// -----------------------------------------------------------------------------

const detalle = document.querySelector('[data-dia-detalle]');

function pintarDetalle(iso) {
  const titulo = F.formatoLargo(iso).replace(/ de \d{4}$/, ''); // sin el año
  detalle.replaceChildren(
    crear('h2', 'detalle__titulo', titulo.charAt(0).toUpperCase() + titulo.slice(1)),
    crear('p', 'agenda__vacio', 'Nada previsto.'),
  );
}

const calendario = crearCalendario(document.querySelector('[data-calendario]'), {
  alSeleccionar: pintarDetalle,
});
pintarDetalle(calendario.seleccionado);

// -----------------------------------------------------------------------------
// Navegación entre secciones
// -----------------------------------------------------------------------------

iniciarNavegacion();

// Si la app se queda abierta pasada la medianoche, "hoy" se actualiza solo
let diaActual = F.hoyISO();
function comprobarCambioDeDia() {
  if (F.hoyISO() === diaActual) return;
  diaActual = F.hoyISO();
  pintarCabeceraHoy();
  vistaHoy.render();
  calendario.render();
}
setInterval(comprobarCambioDeDia, 60_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) comprobarCambioDeDia();
});

// El botón "+" y "Nueva entrada" abrirán el panel de crear en la fase 4
document.querySelectorAll('[data-accion="nueva"]').forEach((boton) => {
  boton.addEventListener('click', () => {
    console.info('Crear entrada: llega en la fase 4');
  });
});
