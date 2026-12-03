// ui.js — Utilidades de interfaz compartidas: tema, iconos, avisos y saludo.

const CLAVE_TEMA = 'agenda-demo.tema';
const NS_SVG = 'http://www.w3.org/2000/svg';

// -----------------------------------------------------------------------------
// Tema: 'auto' (el del sistema), 'light' o 'dark'
// -----------------------------------------------------------------------------

export function temaGuardado() {
  try {
    return localStorage.getItem(CLAVE_TEMA) ?? 'auto';
  } catch {
    return 'auto';
  }
}

/** Aplica y guarda el tema. En 'auto' manda prefers-color-scheme (ver variables.css). */
export function aplicarTema(tema) {
  if (tema === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = tema;

  // Color de la barra del navegador en el móvil, a juego con el fondo
  const oscuro = tema === 'dark' || (tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#14171C' : '#F3EEE3');

  try {
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Sin localStorage el tema dura hasta recargar
  }
}

/**
 * Conecta un control segmentado de tema (botones con data-tema).
 * @param {HTMLElement} grupo
 */
export function iniciarSelectorTema(grupo) {
  const marcar = (tema) => {
    grupo.querySelectorAll('[data-tema]').forEach((boton) => {
      boton.setAttribute('aria-pressed', String(boton.dataset.tema === tema));
    });
  };

  grupo.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-tema]');
    if (!boton) return;
    aplicarTema(boton.dataset.tema);
    marcar(boton.dataset.tema);
  });

  // Si el sistema cambia de claro a oscuro, la barra del navegador se adapta
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (temaGuardado() === 'auto') aplicarTema('auto');
  });

  const actual = temaGuardado();
  aplicarTema(actual);
  marcar(actual);
}

// -----------------------------------------------------------------------------
// Creación de nodos
// -----------------------------------------------------------------------------

/** Crea un elemento con clase y texto opcionales. */
export function crear(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

/** Icono del sprite de Lucide, oculto para lectores de pantalla. */
export function icono(nombre) {
  const svg = document.createElementNS(NS_SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS_SVG, 'use');
  use.setAttribute('href', `assets/icons.svg#${nombre}`);
  svg.append(use);
  return svg;
}

// -----------------------------------------------------------------------------
// Avisos (toasts)
// -----------------------------------------------------------------------------

/**
 * Muestra un aviso breve abajo, con un botón de acción opcional ("Deshacer").
 * Si hay un diálogo abierto, el aviso va dentro (el resto de la página está bloqueada).
 */
export function aviso(mensaje, { accion, alPulsar, error = false } = {}) {
  const modal = [...document.querySelectorAll('dialog[open]')].pop();
  const region = (modal ?? document.body).querySelector(':scope > .avisos');
  if (!region) return;

  const nodo = crear('div', `aviso${error ? ' aviso--error' : ''}`);
  nodo.append(crear('span', '', mensaje));

  if (accion) {
    const boton = crear('button', 'aviso__accion', accion);
    boton.type = 'button';
    boton.addEventListener('click', () => {
      alPulsar();
      nodo.remove();
    });
    nodo.append(boton);
  }

  // Un solo aviso a la vez: el nuevo sustituye al anterior (si no, se apilan y tapan la pantalla)
  region.replaceChildren(nodo);
  setTimeout(() => nodo.remove(), 6000);
}

// -----------------------------------------------------------------------------
// Saludo según la hora
// -----------------------------------------------------------------------------

/** 'Buenos días', 'Buenas tardes' o 'Buenas noches' (con el nombre si lo hay). */
export function saludo(nombre = '') {
  const hora = Number(new Intl.DateTimeFormat('es-ES', {
    hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Madrid',
  }).format(new Date()));

  let texto = 'Buenas noches';
  if (hora >= 6 && hora < 13) texto = 'Buenos días';
  else if (hora >= 13 && hora < 21) texto = 'Buenas tardes';

  return nombre ? `${texto}, ${nombre}` : texto;
}

// -----------------------------------------------------------------------------
// Foco
// -----------------------------------------------------------------------------

/**
 * Vuelve a pintar partes de la página y devuelve el foco al mismo control
 * (los marcados con data-foco, dentro de la misma zona data-zona).
 * Así, marcar una tarea con el teclado no te saca de donde estabas.
 */
export function conservarFoco(repintar) {
  const activo = document.activeElement;
  const clave = activo?.dataset?.foco;
  const zona = activo?.closest('[data-zona]')?.dataset.zona;

  repintar();

  if (!clave || !zona) return;
  document.querySelector(`[data-zona="${zona}"] [data-foco="${CSS.escape(clave)}"]`)?.focus();
}
