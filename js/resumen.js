// resumen.js — Cálculos del progreso: tareas hechas por día (heatmap),
// progreso del día y de la semana, y rachas. No toca el DOM.
// "Tareas" aquí incluye también las entregas (las dos se pueden completar).

import * as E from './entradas.js';
import * as F from './fechas.js';

/** Tareas hechas ese día (las que se marcaron ese día, sean del día que sean). */
export function hechasEn(iso) {
  return E.completadasEn(iso).length;
}

/** Nivel del heatmap (0-4). Escala pensada para tareas del día a día. */
export function nivelHeat(total) {
  if (total === 0) return 0;
  if (total === 1) return 1;
  if (total <= 3) return 2;
  if (total <= 5) return 3;
  return 4;
}

/**
 * Progreso de un rango de días [desde, hasta]:
 *   hechas    = marcadas como hechas en esos días
 *   total     = hechas + las que tocaban esos días y siguen pendientes
 */
function progresoEntre(desde, hasta) {
  const dentro = (iso) => iso >= desde && iso <= hasta;
  const todas = E.todas().filter(E.esCompletable);
  const hechas = todas.filter((e) => e.completadaEn && dentro(e.completadaEn)).length;
  const pendientes = todas.filter((e) => !E.estaHecha(e) && dentro(e.fecha)).length;
  return { hechas, total: hechas + pendientes };
}

export function progresoDia(iso) {
  return progresoEntre(iso, iso);
}

export function progresoSemana(iso) {
  const lunes = F.inicioSemana(iso);
  return progresoEntre(lunes, F.sumarDias(lunes, 6));
}

/**
 * Racha de días seguidos con al menos una tarea hecha.
 * La actual sigue viva si la última fue hoy o ayer (hoy aún hay tiempo).
 */
export function rachas(hoy) {
  const dias = [...new Set(E.todas().map((e) => e.completadaEn).filter(Boolean))].sort();

  let maxima = 0;
  let seguidos = 0;
  let anterior = null;
  for (const dia of dias) {
    seguidos = anterior && F.diasEntre(anterior, dia) === 1 ? seguidos + 1 : 1;
    maxima = Math.max(maxima, seguidos);
    anterior = dia;
  }

  const conjunto = new Set(dias);
  let actual = 0;
  let dia = conjunto.has(hoy) ? hoy : F.sumarDias(hoy, -1);
  while (conjunto.has(dia)) {
    actual++;
    dia = F.sumarDias(dia, -1);
  }

  return { actual, maxima, hoyHecha: conjunto.has(hoy) };
}

/** Un mensaje amable según cómo va el día. Nunca culpabiliza. */
export function mensajeAnimo(hoy) {
  const { hechas, total } = progresoDia(hoy);
  const { actual, hoyHecha } = rachas(hoy);

  if (total > 0 && hechas === total) return 'Has terminado todo lo de hoy. ¡Bien hecho!';
  if (hoyHecha && actual > 1) return `Llevas ${actual} días seguidos completando tareas.`;
  if (hoyHecha) return 'Primera tarea del día hecha. Así se empieza.';
  if (actual > 0) return `Llevas ${actual} ${actual === 1 ? 'día' : 'días'} seguidos. Hoy también cuenta.`;
  if (total > 0) return 'Paso a paso: marca una tarea cuando la termines.';
  return 'Un día tranquilo. Añade algo con el botón +.';
}
