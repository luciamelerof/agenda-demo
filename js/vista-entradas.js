// vista-entradas.js — Cómo se pintan las entradas: tarjetas en la agenda y en
// el detalle del día, marcas en la tira y en el mes, y la lista de "Próximos".
// Las tarjetas se pueden deslizar a la derecha para marcarlas como hechas.

import * as E from './entradas.js';
import * as F from './fechas.js';
import { crear, icono } from './ui.js';

const MAX_MARCAS = 4;

function clases(entrada, urg) {
  const lista = [`tipo--${entrada.tipo}`];
  if (urg) lista.push(`urg--${urg.nivel}`);
  if (E.estaHecha(entrada)) lista.push('es-hecha');
  return lista.join(' ');
}

// -----------------------------------------------------------------------------
// Tarjeta de entrada
// -----------------------------------------------------------------------------

export function tarjetaEntrada(entrada) {
  const hoy = F.hoyISO();
  const urg = E.urgencia(entrada, hoy);
  const tipo = E.TIPOS[entrada.tipo];

  const tarjeta = crear('article', `entrada ${clases(entrada, urg)}`);
  tarjeta.dataset.id = entrada.id;
  if (E.esCompletable(entrada)) tarjeta.dataset.deslizable = '';

  // Casilla grande (44 px) para tareas y entregas; icono para el resto
  if (E.esCompletable(entrada)) {
    const etiqueta = crear('label', 'entrada__check');
    const casilla = crear('input');
    casilla.type = 'checkbox';
    casilla.checked = E.estaHecha(entrada);
    casilla.dataset.accion = 'alternar';
    casilla.dataset.foco = `check:${entrada.id}`;
    casilla.setAttribute('aria-label', `Hecha: ${entrada.titulo}`);
    etiqueta.append(casilla);
    tarjeta.append(etiqueta);
  } else {
    const marca = crear('span', 'entrada__icono');
    marca.append(icono(tipo.icono));
    tarjeta.append(marca);
  }

  // El cuerpo es un botón: abre el panel con los detalles y las acciones
  const cuerpo = crear('button', 'entrada__cuerpo');
  cuerpo.type = 'button';
  cuerpo.dataset.accion = 'detalle';
  cuerpo.dataset.foco = `detalle:${entrada.id}`;
  cuerpo.append(crear('span', 'entrada__titulo', entrada.titulo));

  const meta = [tipo.nombre];
  if (entrada.hora) meta.push(entrada.hora);
  if (urg && urg.nivel !== 'pasado') meta.push(E.textoUrgencia(urg));
  if (entrada.texto) meta.push('con notas');
  cuerpo.append(crear('span', 'entrada__meta', meta.join(' · ')));
  tarjeta.append(cuerpo);

  if (urg && ['hoy', 'inminente', 'vencida'].includes(urg.nivel)) {
    const insignia = crear('span', 'insignia cifra-mono', E.textoCortoUrgencia(urg));
    insignia.setAttribute('aria-hidden', 'true'); // ya se lee en la línea de datos
    tarjeta.append(insignia);
  }

  return tarjeta;
}

/** Rellena un día (agenda o detalle). Devuelve true si había algo. */
export function pintarEntradasDia(iso, contenedor) {
  return pintarLista(E.delDia(iso), contenedor);
}

/** Tareas y entregas atrasadas (arriba en "Hoy"). */
export function pintarAtrasadas(contenedor) {
  return pintarLista(E.atrasadas(F.hoyISO()), contenedor);
}

function pintarLista(lista, contenedor) {
  if (lista.length === 0) return false;
  const ul = crear('ul', 'lista-entradas');
  ul.setAttribute('role', 'list');
  for (const entrada of lista) {
    const li = crear('li');
    li.append(tarjetaEntrada(entrada));
    ul.append(li);
  }
  contenedor.append(ul);
  return true;
}

// -----------------------------------------------------------------------------
// Marcas pequeñas (tira semanal y mes)
// -----------------------------------------------------------------------------

export function pintarMarcas(iso, contenedor) {
  const lista = E.delDia(iso);
  for (const entrada of lista.slice(0, MAX_MARCAS)) {
    contenedor.append(crear('span', `marca ${clases(entrada, E.urgencia(entrada, F.hoyISO()))}`));
  }
}

export function describirDia(iso) {
  const n = E.delDia(iso).length;
  return n ? `, ${n} ${n === 1 ? 'entrada' : 'entradas'}` : '';
}

// -----------------------------------------------------------------------------
// Próximos
// -----------------------------------------------------------------------------

/** @param {{ limite?: number }} opciones  limite: cuántos mostrar como mucho */
export function pintarProximos(contenedor, { limite = Infinity } = {}) {
  const hoy = F.hoyISO();
  const lista = E.proximas(hoy).slice(0, limite);

  if (lista.length === 0) {
    contenedor.replaceChildren(crear('p', 'vacio', 'Nada pendiente por ahora.'));
    return;
  }

  const ul = crear('ul', 'proximos');
  ul.setAttribute('role', 'list');
  for (const { entrada, urgencia: urg } of lista) {
    const li = crear('li', `proximo ${clases(entrada, urg)}`);
    li.dataset.id = entrada.id;

    const boton = crear('button', 'proximo__boton');
    boton.type = 'button';
    boton.dataset.accion = 'detalle';
    boton.dataset.foco = `proximo:${entrada.id}`;

    const fila = crear('span', 'proximo__fila');
    const nombre = crear('span', 'proximo__titulo');
    nombre.append(icono(E.TIPOS[entrada.tipo].icono), crear('span', '', entrada.titulo));
    const dias = crear('span', 'proximo__dias cifra-mono', E.textoCortoUrgencia(urg));
    dias.setAttribute('aria-hidden', 'true');
    fila.append(nombre, dias);

    const fecha = E.fechaObjetivo(entrada);
    const detalle = crear('span', 'proximo__fecha',
      `${F.DIAS_CORTOS[F.diaSemana(fecha)]} ${F.partes(fecha).dia} ${F.mesCorto(fecha)}${entrada.hora ? ` · ${entrada.hora}` : ''}`);

    const regla = crear('span', 'regla');
    regla.setAttribute('aria-hidden', 'true');
    const progreso = Math.min(1, Math.max(0, (E.DIAS_REGLA - urg.dias) / E.DIAS_REGLA));
    regla.style.setProperty('--progreso', `${progreso * 100}%`);
    regla.append(crear('span', 'regla__relleno'));

    boton.append(fila, detalle, regla,
      crear('span', 'visually-hidden', `, ${E.TIPOS[entrada.tipo].nombre.toLowerCase()}, ${E.textoUrgencia(urg)}`));
    li.append(boton);
    ul.append(li);
  }
  contenedor.replaceChildren(ul);
}

// -----------------------------------------------------------------------------
// Deslizar una tarjeta a la derecha para marcarla como hecha
// -----------------------------------------------------------------------------

const UMBRAL = 90; // px

/**
 * Se activa una vez sobre un contenedor; funciona con todas las tarjetas
 * que haya dentro, aunque se vuelvan a pintar.
 * Equivalente accesible: la casilla de cada tarjeta.
 */
export function activarDeslizarParaCompletar(zona, alCompletar) {
  let actual = null; // { tarjeta, x, y, moviendo }

  zona.addEventListener('pointerdown', (evento) => {
    if (evento.pointerType === 'mouse') return;
    const tarjeta = evento.target.closest('.entrada[data-deslizable]');
    if (!tarjeta) return;
    actual = { tarjeta, x: evento.clientX, y: evento.clientY, moviendo: false };
  });

  zona.addEventListener('pointermove', (evento) => {
    if (!actual) return;
    const dx = evento.clientX - actual.x;
    const dy = evento.clientY - actual.y;
    if (!actual.moviendo) {
      // Si el dedo va más en vertical, es scroll: no se toca la tarjeta
      if (Math.abs(dy) > Math.abs(dx)) {
        actual = null;
        return;
      }
      if (dx > 10) actual.moviendo = true;
    }
    if (actual.moviendo) {
      const desplazamiento = Math.max(0, Math.min(dx, UMBRAL * 1.4));
      actual.tarjeta.style.transform = `translateX(${desplazamiento}px)`;
      actual.tarjeta.classList.toggle('entrada--lista', desplazamiento >= UMBRAL);
    }
  });

  const soltar = (evento) => {
    if (!actual) return;
    const { tarjeta, x, moviendo } = actual;
    actual = null;
    tarjeta.style.transform = '';
    tarjeta.classList.remove('entrada--lista');
    if (moviendo && evento.type === 'pointerup' && evento.clientX - x >= UMBRAL) {
      alCompletar(tarjeta.dataset.id);
      // Evita que el "clic" del final abra el detalle
      tarjeta.addEventListener('click', (e) => e.stopPropagation(), { capture: true, once: true });
    }
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
}
