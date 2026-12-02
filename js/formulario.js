// formulario.js — Panel para crear y editar entradas.

import * as E from './entradas.js';
import { crearHoja } from './hoja.js';
import { markdownAHTML } from './markdown.js';
import { aviso } from './ui.js';

export function crearFormulario(dialogo) {
  const hoja = crearHoja(dialogo);
  const form = dialogo.querySelector('form');
  const titulo = dialogo.querySelector('[data-form="titulo"]');
  const vistaPrevia = dialogo.querySelector('[data-form="vista-previa"]');
  const campoLimite = form.elements.limite;
  let idEditando = null;

  /** Muestra u oculta los campos que solo aplican a un tipo. */
  function ajustarCampos() {
    const tipo = form.elements.tipo.value;
    dialogo.querySelectorAll('[data-solo]').forEach((campo) => {
      campo.hidden = campo.dataset.solo !== tipo;
    });
  }

  /** Vista previa de la nota: se ve el resultado, sin explicar la sintaxis. */
  function actualizarVistaPrevia() {
    const texto = form.elements.texto.value;
    const tieneFormato = /\*\*|\*|`|^\s*-\s|\[.+\]\(/m.test(texto);
    vistaPrevia.hidden = !tieneFormato;
    if (tieneFormato) vistaPrevia.innerHTML = markdownAHTML(texto); // HTML seguro: se escapa todo
  }

  /** @param {{ fecha?: string, id?: string }} opciones */
  function abrir({ fecha, id } = {}) {
    form.reset();
    idEditando = id ?? null;
    const entrada = id ? E.buscarPorId(id) : null;

    if (entrada) {
      titulo.textContent = 'Editar';
      form.elements.tipo.value = entrada.tipo;
      form.elements.titulo.value = entrada.titulo;
      form.elements.fecha.value = entrada.fecha;
      form.elements.hora.value = entrada.hora ?? '';
      campoLimite.value = entrada.limite ?? '';
      form.elements.texto.value = entrada.texto;
    } else {
      titulo.textContent = 'Nueva entrada';
      form.elements.tipo.value = 'tarea';
      form.elements.fecha.value = fecha;
    }

    ajustarCampos();
    actualizarVistaPrevia();
    hoja.abrir();
    // En el móvil no se abre el teclado solo al editar (molesta); al crear, sí
    if (!entrada) form.elements.titulo.focus();
  }

  form.addEventListener('change', (evento) => {
    if (evento.target.name === 'tipo') ajustarCampos();
  });

  form.addEventListener('input', (evento) => {
    if (evento.target.name === 'texto') actualizarVistaPrevia();
    const { fecha, limite } = form.elements;
    campoLimite.setCustomValidity(
      limite.value && fecha.value && limite.value < fecha.value
        ? 'La fecha límite no puede ser anterior al día de la tarea.'
        : '',
    );
  });

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!form.reportValidity()) return;

    const datos = {
      tipo: form.elements.tipo.value,
      titulo: form.elements.titulo.value,
      fecha: form.elements.fecha.value,
      hora: form.elements.hora.value,
      limite: campoLimite.value,
      texto: form.elements.texto.value,
    };

    try {
      if (idEditando) E.actualizar(idEditando, datos);
      else E.crear({ ...datos, completadaEn: null });
      hoja.cerrar();
    } catch (error) {
      console.error(error);
      aviso(`No se ha podido guardar: ${error.message}`, { error: true });
    }
  });

  return { abrir };
}
