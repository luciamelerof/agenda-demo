// calendario.js — Vista de mes: rejilla, navegación y selección de día.
// (Adaptado de la agenda personal: aquí solo hay vista de mes; la semana
// vive en la tira de la vista "Hoy".)
//
// Teclado (patrón "roving tabindex": solo el día seleccionado recibe Tab):
//   ← →  día anterior / siguiente      ↑ ↓  semana anterior / siguiente
//   Inicio / Fin  lunes / domingo       RePág / AvPág  mes anterior / siguiente
// Dedo: deslizar a izquierda o derecha cambia de mes.

import * as F from './fechas.js';
import { crear } from './ui.js';

// Iniciales de los días como en los calendarios españoles (X = miércoles)
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
import { alDeslizar } from './gestos.js';

/**
 * @param {HTMLElement} raiz  contiene [data-mes="titulo"], [data-mes="rejilla"] y los botones
 * @param {object} ganchos  para que otros módulos añadan contenido sin tocar este
 * @param {(iso: string) => void} ganchos.alSeleccionar
 * @param {(iso: string, contenedor: HTMLElement) => void} ganchos.pintarCelda   marcas de entradas
 * @param {(iso: string, boton: HTMLElement) => void} ganchos.decorarDia         heatmap, festivo...
 * @param {(iso: string) => string} ganchos.describirDia                          texto para lectores de pantalla
 */
export function crearCalendario(raiz, {
  alSeleccionar = () => {},
  pintarCelda = () => {},
  decorarDia = () => {},
  describirDia = () => '',
} = {}) {
  const el = {
    titulo: raiz.querySelector('[data-mes="titulo"]'),
    rejilla: raiz.querySelector('[data-mes="rejilla"]'),
    anterior: raiz.querySelector('[data-mes="anterior"]'),
    siguiente: raiz.querySelector('[data-mes="siguiente"]'),
    hoy: raiz.querySelector('[data-mes="hoy"]'),
  };

  const estado = {
    seleccionado: F.hoyISO(),
    mesPintado: '',
  };

  function render({ enfocar = false } = {}) {
    const hoy = F.hoyISO();
    const { anio, mes } = F.partes(estado.seleccionado);
    const claveMes = estado.seleccionado.slice(0, 7);

    // El título es aria-live: solo se cambia si cambia el mes
    if (claveMes !== estado.mesPintado) {
      el.titulo.replaceChildren(`${F.nombreMes(anio, mes)} `, crear('span', 'mes__anio', String(anio)));
    }
    el.hoy.hidden = hoy.startsWith(claveMes); // "Hoy" solo hace falta fuera del mes actual

    const grid = crear('div', 'mes');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-labelledby', el.titulo.id);
    if (claveMes !== estado.mesPintado) grid.classList.add('mes--animar');

    // Cabecera L M X J V S D
    const cabecera = crear('div', 'mes__fila');
    cabecera.setAttribute('role', 'row');
    F.DIAS_CORTOS.forEach((_, i) => {
      const celda = crear('div', 'mes__cabecera');
      celda.setAttribute('role', 'columnheader');
      celda.innerHTML = `<span aria-hidden="true">${LETRAS[i]}</span><span class="visually-hidden">${F.DIAS_LARGOS[i]}</span>`;
      cabecera.append(celda);
    });
    grid.append(cabecera);

    for (const semana of F.semanasDelMes(anio, mes)) {
      const fila = crear('div', 'mes__fila');
      fila.setAttribute('role', 'row');
      for (const iso of semana) fila.append(celda(iso, hoy, F.partes(iso).mes !== mes));
      grid.append(fila);
    }

    el.rejilla.replaceChildren(grid);
    estado.mesPintado = claveMes;
    if (enfocar) el.rejilla.querySelector('[tabindex="0"]')?.focus();
  }

  function celda(iso, hoy, fueraDeMes) {
    const contenedor = crear('div');
    contenedor.setAttribute('role', 'gridcell');
    contenedor.setAttribute('aria-selected', String(iso === estado.seleccionado));

    const boton = crear('button', 'dia-mes');
    boton.type = 'button';
    boton.dataset.fecha = iso;
    boton.tabIndex = iso === estado.seleccionado ? 0 : -1;
    if (fueraDeMes) boton.classList.add('dia-mes--fuera');
    if (F.diaSemana(iso) >= 5) boton.classList.add('dia-mes--finde');

    let etiqueta = F.formatoLargo(iso);
    if (iso === hoy) {
      etiqueta += ', hoy';
      boton.classList.add('dia-mes--hoy');
      boton.setAttribute('aria-current', 'date');
    }

    const numero = crear('span', 'dia-mes__num', String(F.partes(iso).dia));
    numero.setAttribute('aria-hidden', 'true');
    const marcas = crear('span', 'dia-mes__marcas');
    marcas.setAttribute('aria-hidden', 'true');
    pintarCelda(iso, marcas);
    boton.append(numero, marcas);
    decorarDia(iso, boton);

    boton.setAttribute('aria-label', etiqueta + describirDia(iso));
    contenedor.append(boton);
    return contenedor;
  }

  function seleccionar(iso, opciones) {
    estado.seleccionado = iso;
    render(opciones);
    alSeleccionar(iso);
  }

  const api = {
    anterior: () => seleccionar(F.sumarMeses(estado.seleccionado, -1)),
    siguiente: () => seleccionar(F.sumarMeses(estado.seleccionado, 1)),
    irAHoy: () => seleccionar(F.hoyISO()),
    seleccionar: (iso) => seleccionar(iso),
    get seleccionado() {
      return estado.seleccionado;
    },
    render,
  };

  // --- Eventos ---
  el.anterior.addEventListener('click', api.anterior);
  el.siguiente.addEventListener('click', api.siguiente);
  el.hoy.addEventListener('click', api.irAHoy);

  el.rejilla.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-fecha]');
    if (boton) seleccionar(boton.dataset.fecha, { enfocar: true });
  });

  el.rejilla.addEventListener('keydown', (evento) => {
    const boton = evento.target.closest('[data-fecha]');
    if (!boton) return;
    const iso = boton.dataset.fecha;
    const destinos = {
      ArrowLeft: () => F.sumarDias(iso, -1),
      ArrowRight: () => F.sumarDias(iso, 1),
      ArrowUp: () => F.sumarDias(iso, -7),
      ArrowDown: () => F.sumarDias(iso, 7),
      Home: () => F.inicioSemana(iso),
      End: () => F.sumarDias(F.inicioSemana(iso), 6),
      PageUp: () => F.sumarMeses(iso, -1),
      PageDown: () => F.sumarMeses(iso, 1),
    };
    if (!destinos[evento.key]) return;
    evento.preventDefault();
    seleccionar(destinos[evento.key](), { enfocar: true });
  });

  alDeslizar(el.rejilla, { izquierda: api.siguiente, derecha: api.anterior });

  render();
  return api;
}
