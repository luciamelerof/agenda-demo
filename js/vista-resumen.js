// vista-resumen.js — Cómo se pinta el progreso: barra del día, heatmap del
// calendario, racha y resumen de la semana.

import * as R from './resumen.js';
import * as F from './fechas.js';
import { crear } from './ui.js';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// -----------------------------------------------------------------------------
// Barra de progreso: una casilla por tarea (como tachar en una lista de papel)
// -----------------------------------------------------------------------------

function barra(hechas, total, etiqueta) {
  const nodo = crear('div', 'progreso');
  nodo.setAttribute('role', 'progressbar');
  nodo.setAttribute('aria-label', etiqueta);
  nodo.setAttribute('aria-valuemin', '0');
  nodo.setAttribute('aria-valuemax', String(total));
  nodo.setAttribute('aria-valuenow', String(hechas));
  nodo.setAttribute('aria-valuetext', `${hechas} de ${plural(total, 'tarea hecha', 'tareas hechas')}`);

  if (total <= 12) {
    // Pocas tareas: casillas separadas
    for (let i = 0; i < total; i++) {
      nodo.append(crear('span', `progreso__casilla${i < hechas ? ' progreso__casilla--hecha' : ''}`));
    }
  } else {
    // Muchas: una barra continua
    nodo.classList.add('progreso--continuo');
    const relleno = crear('span', 'progreso__relleno');
    relleno.style.width = `${(hechas / total) * 100}%`;
    nodo.append(relleno);
  }
  return nodo;
}

// -----------------------------------------------------------------------------
// Resumen del día (arriba en "Hoy" y en la columna de escritorio)
// -----------------------------------------------------------------------------

export function pintarResumenDia(contenedor) {
  const hoy = F.hoyISO();
  const { hechas, total } = R.progresoDia(hoy);

  const cabecera = crear('p', 'resumen-dia__cifras');
  if (total === 0) {
    cabecera.append(crear('span', '', 'Hoy no tienes tareas'));
  } else {
    cabecera.append(
      crear('span', '', 'Hoy has completado '),
      crear('strong', 'cifra-mono', String(hechas)),
      crear('span', '', ` de ${plural(total, 'tarea', 'tareas')}`),
    );
  }

  const nodos = [cabecera];
  if (total > 0) nodos.push(barra(hechas, total, 'Progreso de hoy'));
  nodos.push(crear('p', 'resumen-dia__animo', R.mensajeAnimo(hoy)));
  contenedor.replaceChildren(...nodos);
}

// -----------------------------------------------------------------------------
// Racha y semana (Calendario y columna de escritorio)
// -----------------------------------------------------------------------------

export function pintarEstadisticas(contenedor) {
  const hoy = F.hoyISO();
  const { actual, maxima } = R.rachas(hoy);
  const semana = R.progresoSemana(hoy);

  const dl = crear('dl', 'cifras');
  const fila = (etiqueta, valor, unidad) => {
    const div = crear('div', 'cifras__fila');
    const dd = crear('dd');
    dd.append(crear('span', 'cifra cifra-mono', String(valor).padStart(2, '0')), crear('span', 'cifras__unidad', unidad));
    div.append(crear('dt', '', etiqueta), dd);
    dl.append(div);
  };
  fila('Racha actual', actual, actual === 1 ? 'día' : 'días');
  fila('Mejor racha', maxima, maxima === 1 ? 'día' : 'días');
  fila('Esta semana', semana.hechas, semana.hechas === 1 ? 'hecha' : 'hechas');

  const nodos = [dl];
  if (semana.total > 0) nodos.push(barra(semana.hechas, semana.total, 'Progreso de esta semana'));
  contenedor.replaceChildren(...nodos);
}

// -----------------------------------------------------------------------------
// Heatmap del calendario
// -----------------------------------------------------------------------------

/** Tiñe el día según las tareas hechas y pone el número en la esquina. */
export function decorarDiaHeat(iso, boton) {
  const total = R.hechasEn(iso);
  if (total === 0 || boton.classList.contains('dia-mes--fuera')) return;
  boton.dataset.heat = String(R.nivelHeat(total));
  const contador = crear('span', 'contador cifra-mono', String(total));
  contador.setAttribute('aria-hidden', 'true');
  boton.append(contador);
}

export function describirHeat(iso) {
  const total = R.hechasEn(iso);
  return total ? `, ${plural(total, 'tarea hecha', 'tareas hechas')}` : '';
}

/** Leyenda bajo el mes: menos ▢▢▢▢▢ más. */
export function pintarLeyenda(contenedor) {
  const leyenda = crear('div', 'leyenda-heat');
  leyenda.setAttribute('aria-hidden', 'true'); // es decorativa: cada día ya dice cuántas hizo
  leyenda.append(crear('span', '', 'menos'));
  for (let nivel = 0; nivel <= 4; nivel++) {
    const caja = crear('span', 'leyenda-heat__caja');
    caja.style.background = nivel === 0 ? 'var(--surface)' : `var(--heat-${nivel})`;
    leyenda.append(caja);
  }
  leyenda.append(crear('span', '', 'más tareas hechas'));
  contenedor.replaceChildren(leyenda);
}
