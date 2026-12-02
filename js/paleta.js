// paleta.js — Ctrl+K (⌘K en Mac) en escritorio: añadir escribiendo normal
// o buscar entre lo que ya tienes. ↑ ↓ para moverse, Enter para elegir.
// Accesibilidad: patrón "combobox" (el foco se queda en el campo y
// aria-activedescendant marca la opción activa).

import * as E from './entradas.js';
import * as F from './fechas.js';
import { interpretar } from './lenguaje-natural.js';
import { pintarPropuesta, textoFecha } from './anadido-rapido.js';
import { aviso, crear, icono } from './ui.js';

export function crearPaleta(dialogo, { fechaPorDefecto, alElegir }) {
  const campo = dialogo.querySelector('[data-paleta="campo"]');
  const lista = dialogo.querySelector('[data-paleta="lista"]');
  const ayuda = dialogo.querySelector('[data-paleta="ayuda"]');
  let opciones = [];
  let activa = 0;

  function abrir() {
    campo.value = '';
    actualizar();
    dialogo.showModal();
    campo.focus();
  }

  function actualizar() {
    const texto = campo.value.trim();
    const hoy = F.hoyISO();
    opciones = [];
    lista.replaceChildren();
    ayuda.hidden = texto !== '';
    if (!texto) {
      marcar(-1);
      return;
    }

    const propuesta = interpretar(texto, hoy, fechaPorDefecto());
    if (propuesta.titulo) {
      const nodo = opcion('paleta-crear');
      const contenido = crear('span', 'propuesta');
      pintarPropuesta(contenido, propuesta);
      nodo.append(crear('span', 'opcion__accion', 'Añadir'), contenido);
      agregar(nodo, () => {
        const entrada = E.crear({ ...propuesta, texto: '', limite: null, completadaEn: null });
        dialogo.close();
        aviso(`Apuntado: ${entrada.titulo} · ${textoFecha(entrada.fecha, entrada.hora)}`);
      });
    }

    const resultados = E.buscar(texto, hoy);
    if (resultados.length) {
      const grupo = crear('li', 'paleta__grupo', 'Ya tienes');
      grupo.setAttribute('role', 'presentation');
      lista.append(grupo);
    }
    resultados.forEach((entrada, i) => {
      const nodo = opcion(`paleta-res-${i}`, `tipo--${entrada.tipo}`);
      nodo.append(
        icono(E.TIPOS[entrada.tipo].icono),
        crear('span', 'opcion__titulo', entrada.titulo),
        crear('span', 'opcion__fecha', textoFecha(entrada.fecha, entrada.hora, hoy)),
      );
      agregar(nodo, () => {
        dialogo.close();
        alElegir(entrada);
      });
    });
    marcar(0);
  }

  function opcion(id, clase = '') {
    const nodo = crear('li', `opcion ${clase}`.trim());
    nodo.id = id;
    nodo.setAttribute('role', 'option');
    return nodo;
  }

  function agregar(nodo, ejecutar) {
    const indice = opciones.length;
    nodo.addEventListener('mousedown', (e) => e.preventDefault()); // el foco sigue en el campo
    nodo.addEventListener('click', () => opciones[indice].ejecutar());
    lista.append(nodo);
    opciones.push({ nodo, ejecutar });
  }

  function marcar(indice) {
    activa = indice;
    opciones.forEach((o, i) => o.nodo.setAttribute('aria-selected', String(i === indice)));
    if (opciones[indice]) campo.setAttribute('aria-activedescendant', opciones[indice].nodo.id);
    else campo.removeAttribute('aria-activedescendant');
  }

  campo.addEventListener('input', actualizar);
  campo.addEventListener('keydown', (evento) => {
    if (!opciones.length) return;
    if (evento.key === 'ArrowDown') marcar((activa + 1) % opciones.length);
    else if (evento.key === 'ArrowUp') marcar((activa - 1 + opciones.length) % opciones.length);
    else if (evento.key === 'Enter') opciones[activa]?.ejecutar();
    else return;
    evento.preventDefault();
  });
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });

  // Ctrl+K / ⌘K desde cualquier sitio (si no hay otro panel abierto)
  document.addEventListener('keydown', (evento) => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      if (!document.querySelector('dialog[open]')) abrir();
    }
  });

  return { abrir };
}
