// detalle-entrada.js — Panel con una entrada y sus acciones:
// marcar como hecha, editar, mover a otro día y borrar.
// "Mover a…" sustituye al arrastrar y soltar (que no funciona bien en el móvil).

import * as E from './entradas.js';
import * as F from './fechas.js';
import { crearHoja } from './hoja.js';
import { crear, icono } from './ui.js';
import { markdownAHTML } from './markdown.js';
import { enlaceGoogleCalendar } from './ics.js';

export function crearDetalleEntrada(dialogo, dialogoMover, { alEditar, alBorrar }) {
  const hoja = crearHoja(dialogo);
  const hojaMover = crearHoja(dialogoMover);
  const contenido = dialogo.querySelector('[data-detalle="contenido"]');
  const botonHecha = dialogo.querySelector('[data-detalle="hecha"]');
  const enlaceGoogle = dialogo.querySelector('[data-detalle="google"]');
  const formMover = dialogoMover.querySelector('form');
  const atajosMover = dialogoMover.querySelector('[data-mover="atajos"]');
  let idActual = null;

  function pintar() {
    const entrada = idActual && E.buscarPorId(idActual);
    if (!entrada) {
      hoja.cerrar();
      return;
    }
    const tipo = E.TIPOS[entrada.tipo];
    const hoy = F.hoyISO();
    const urg = E.urgencia(entrada, hoy);

    const cabecera = crear('p', `detalle-entrada__tipo tipo--${entrada.tipo}`);
    cabecera.append(icono(tipo.icono), crear('span', '', tipo.nombre));

    const titulo = crear('h2', 'detalle-entrada__titulo', entrada.titulo);
    titulo.id = 'detalle-titulo';

    const datos = [F.formatoLargo(entrada.fecha)];
    if (entrada.hora) datos.push(entrada.hora);
    if (entrada.limite) datos.push(`fecha límite: ${F.formatoLargo(entrada.limite)}`);
    if (urg) datos.push(E.textoUrgencia(urg));
    if (E.estaHecha(entrada)) datos.push(`hecha el ${F.formatoLargo(entrada.completadaEn)}`);
    const meta = crear('p', 'detalle-entrada__meta', datos.join(' · '));

    const nodos = [cabecera, titulo, meta];
    if (entrada.texto) {
      const nota = crear('div', 'detalle-entrada__nota prosa');
      nota.innerHTML = markdownAHTML(entrada.texto); // seguro: se escapa todo
      nodos.push(nota);
    }
    contenido.replaceChildren(...nodos);

    // El botón de hecha solo existe para tareas y entregas
    botonHecha.hidden = !E.esCompletable(entrada);
    botonHecha.querySelector('span').textContent = E.estaHecha(entrada) ? 'Marcar como pendiente' : 'Marcar como hecha';
    enlaceGoogle.href = enlaceGoogleCalendar(entrada);
  }

  function abrir(id) {
    idActual = id;
    pintar();
    hoja.abrir();
  }

  dialogo.addEventListener('close', () => {
    idActual = null;
  });

  botonHecha.addEventListener('click', () => E.alternarHecha(idActual));
  dialogo.querySelector('[data-detalle="editar"]').addEventListener('click', () => {
    const id = idActual;
    hoja.cerrar();
    alEditar(id);
  });
  dialogo.querySelector('[data-detalle="borrar"]').addEventListener('click', () => {
    const id = idActual;
    hoja.cerrar();
    alBorrar(id);
  });

  // --- Mover a… ---
  dialogo.querySelector('[data-detalle="mover"]').addEventListener('click', () => {
    const entrada = E.buscarPorId(idActual);
    formMover.elements.fecha.value = entrada.fecha;
    pintarAtajosMover();
    hojaMover.abrir();
  });

  /** Botones rápidos: Mañana, el lunes que viene, dentro de una semana. */
  function pintarAtajosMover() {
    const hoy = F.hoyISO();
    const lunes = F.sumarDias(F.inicioSemana(hoy), 7);
    const opciones = [
      ['Hoy', hoy],
      ['Mañana', F.sumarDias(hoy, 1)],
      ['El lunes', lunes],
      ['En una semana', F.sumarDias(hoy, 7)],
    ];
    atajosMover.replaceChildren(...opciones.map(([texto, iso]) => {
      const boton = crear('button', 'btn', texto);
      boton.type = 'button';
      boton.addEventListener('click', () => moverA(iso));
      return boton;
    }));
  }

  function moverA(iso) {
    if (iso) E.mover(idActual, iso);
    hojaMover.cerrar();
  }

  formMover.addEventListener('submit', (evento) => {
    evento.preventDefault();
    moverA(formMover.elements.fecha.value);
  });

  return {
    abrir,
    refrescar: () => {
      if (hoja.abierta) pintar();
    },
  };
}
