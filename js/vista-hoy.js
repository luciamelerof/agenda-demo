// vista-hoy.js — Vista "Hoy": tira semanal arriba y, debajo, la agenda de
// los próximos 7 días empezando por el día elegido en la tira.
// Dedo: deslizar la tira cambia de semana.

import * as F from './fechas.js';
import { crear } from './ui.js';

// Iniciales de los días como en los calendarios españoles (X = miércoles)
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
import { alDeslizar } from './gestos.js';

const DIAS_AGENDA = 7;

/**
 * @param {HTMLElement} raiz  sección "Hoy"
 * @param {object} ganchos
 * @param {(iso: string, contenedor: HTMLElement) => boolean} ganchos.pintarDia
 *        rellena un día de la agenda; devuelve true si ha puesto algo
 * @param {(iso: string, boton: HTMLElement) => void} ganchos.decorarDiaTira  marcas en la tira
 * @param {(contenedor: HTMLElement) => boolean} ganchos.pintarAtrasadas
 *        lo pendiente de días anteriores; se muestra solo si la agenda empieza hoy
 */
export function crearVistaHoy(raiz, {
  pintarDia = () => false,
  decorarDiaTira = () => {},
  pintarAtrasadas = () => false,
  diaInicial = F.hoyISO(),
  alSeleccionar = () => {},
} = {}) {
  const el = {
    mes: raiz.querySelector('[data-tira="mes"]'),
    dias: raiz.querySelector('[data-tira="dias"]'),
    anterior: raiz.querySelector('[data-tira="anterior"]'),
    siguiente: raiz.querySelector('[data-tira="siguiente"]'),
    hoy: raiz.querySelector('[data-tira="hoy"]'),
    agenda: raiz.querySelector('[data-agenda]'),
  };

  let seleccionado = diaInicial;

  function render() {
    const hoy = F.hoyISO();
    const lunes = F.inicioSemana(seleccionado);
    pintarTira(hoy, lunes);
    pintarAgenda(hoy);
  }

  // --- Tira semanal ---
  function pintarTira(hoy, lunes) {
    const domingo = F.sumarDias(lunes, 6);
    const a = F.partes(lunes);
    const b = F.partes(domingo);
    el.mes.textContent = a.mes === b.mes
      ? `${F.nombreMes(a.anio, a.mes)} ${a.anio}`
      : `${F.mesCorto(lunes)} – ${F.mesCorto(domingo)} ${b.anio}`;
    el.hoy.hidden = F.inicioSemana(hoy) === lunes;

    const botones = [];
    for (let i = 0; i < 7; i++) {
      const iso = F.sumarDias(lunes, i);
      const boton = crear('button', 'tira__dia');
      boton.type = 'button';
      boton.dataset.fecha = iso;
      boton.setAttribute('aria-pressed', String(iso === seleccionado));
      if (iso === hoy) {
        boton.classList.add('tira__dia--hoy');
        boton.setAttribute('aria-current', 'date');
      }
      if (i >= 5) boton.classList.add('tira__dia--finde');

      boton.append(
        crear('span', 'tira__letra', LETRAS[i]),
        crear('span', 'tira__num', String(F.partes(iso).dia)),
        crear('span', 'tira__marcas'),
      );
      [...boton.children].forEach((hijo) => hijo.setAttribute('aria-hidden', 'true'));
      boton.setAttribute('aria-label', F.formatoLargo(iso) + (iso === hoy ? ', hoy' : ''));
      decorarDiaTira(iso, boton);
      botones.push(boton);
    }
    el.dias.replaceChildren(...botones);
  }

  // --- Agenda: un bloque por día ---
  function pintarAgenda(hoy) {
    const bloques = [];

    // Lo que se quedó sin hacer en días anteriores, arriba del todo
    if (seleccionado === hoy) {
      const bloque = crear('section', 'agenda__dia agenda__dia--atrasadas');
      const contenido = crear('div', 'agenda__contenido');
      if (pintarAtrasadas(contenido)) {
        const titulo = crear('h2', 'agenda__titulo');
        titulo.append(crear('span', 'agenda__relativo', 'Sin hacer'), crear('span', 'agenda__fecha', 'de días anteriores'));
        bloque.append(titulo, contenido);
        bloques.push(bloque);
      }
    }

    for (let i = 0; i < DIAS_AGENDA; i++) {
      const iso = F.sumarDias(seleccionado, i);
      const bloque = crear('section', 'agenda__dia');
      bloque.dataset.dia = iso;
      if (iso === hoy) bloque.classList.add('agenda__dia--hoy');

      const titulo = crear('h2', 'agenda__titulo');
      titulo.append(crear('span', 'agenda__relativo', nombreRelativo(iso, hoy)));
      titulo.append(crear('span', 'agenda__fecha', fechaCorta(iso, hoy)));
      bloque.setAttribute('aria-label', F.formatoLargo(iso));

      const contenido = crear('div', 'agenda__contenido');
      if (!pintarDia(iso, contenido)) {
        contenido.append(crear('p', 'agenda__vacio', 'Nada previsto.'));
      }
      bloque.append(titulo, contenido);
      bloques.push(bloque);
    }
    el.agenda.replaceChildren(...bloques);
  }

  function seleccionar(iso) {
    seleccionado = iso;
    render();
    alSeleccionar(iso);
  }

  const api = {
    seleccionar,
    anterior: () => seleccionar(F.sumarDias(seleccionado, -7)),
    siguiente: () => seleccionar(F.sumarDias(seleccionado, 7)),
    irAHoy: () => seleccionar(F.hoyISO()),
    get seleccionado() {
      return seleccionado;
    },
    render,
  };

  el.dias.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-fecha]');
    if (boton) seleccionar(boton.dataset.fecha);
  });
  el.anterior.addEventListener('click', api.anterior);
  el.siguiente.addEventListener('click', api.siguiente);
  el.hoy.addEventListener('click', api.irAHoy);
  alDeslizar(el.dias, { izquierda: api.siguiente, derecha: api.anterior });

  render();
  return api;
}

/** 'Hoy', 'Mañana', 'Ayer' o el día de la semana ('Viernes'). */
function nombreRelativo(iso, hoy) {
  const dias = F.diasEntre(hoy, iso);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  if (dias === -1) return 'Ayer';
  const nombre = F.DIAS_LARGOS[F.diaSemana(iso)];
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

/** '2 dic' (o 'miércoles 2 dic' si arriba pone Hoy/Mañana/Ayer). */
function fechaCorta(iso, hoy) {
  const corto = `${F.partes(iso).dia} ${F.mesCorto(iso)}`;
  return Math.abs(F.diasEntre(hoy, iso)) <= 1 ? `${F.DIAS_LARGOS[F.diaSemana(iso)]} ${corto}` : corto;
}
