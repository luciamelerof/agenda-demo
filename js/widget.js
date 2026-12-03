// widget.js — Vista compacta para el escritorio (Lively Wallpaper).
//
// Se configura con el propio enlace, porque Lively usa su navegador interno
// y no comparte nada con Chrome:
//   widget.html?lado=izquierda&ancho=420&tema=auto&fondo=1e2a38#sync=CODIGO
//     lado   izquierda | derecha
//     ancho  380-480 (px)
//     tema   auto | claro | oscuro
//     fondo  color en hexadecimal (sin #) para el resto de la pantalla
//            (si no se pone, el fondo va a juego con el tema: claro u oscuro)
//     #sync  código de sincronización (tras #: nunca se envía a ningún servidor)
//
// Reutiliza los mismos módulos que la agenda: no hay lógica ni estilos duplicados.

import * as E from './entradas.js';
import * as F from './fechas.js';
import { crearCalendario } from './calendario.js';
import { pintarEntradasDia, pintarMarcas, describirDia, pintarProximos } from './vista-entradas.js';
import { pintarResumenDia, pintarEstadisticas, decorarDiaHeat, describirHeat } from './vista-resumen.js';
import { cargarFestivos, decorarFestivo, pintarFestivo, describirFestivo } from './festivos.js';
import { iniciarAnadidoRapido } from './anadido-rapido.js';
import { iniciarAutomatica, sincronizar, usarCodigoDelEnlace, info as infoSync, alCambiar as alCambiarSync, alAvisar as alAvisarSync } from './sync.js';
import { crear, conservarFoco, aviso, icono } from './ui.js';
import { problemaDeCarga, pedirAlmacenamientoPersistente } from './almacenamiento.js';

// -----------------------------------------------------------------------------
// Configuración desde el enlace
// -----------------------------------------------------------------------------

const parametros = new URLSearchParams(location.search);
const raiz = document.documentElement;

const lado = parametros.get('lado') === 'derecha' ? 'derecha' : 'izquierda';
raiz.dataset.lado = lado;

const ancho = Math.min(480, Math.max(380, Number(parametros.get('ancho')) || 420));
raiz.style.setProperty('--widget-ancho', `${ancho}px`);

// Tema: el del enlace, salvo que se haya cambiado con el botón del propio widget.
// Lo elegido con el botón se recuerda mientras el enlace no cambie de tema.
const CLAVE_TEMA = 'agenda-demo.widgetTema';
const temaEnlace = parametros.get('tema') ?? 'auto';
const tema = { claro: 'light', oscuro: 'dark' }[temaEnlace];
if (tema) raiz.dataset.theme = tema;
try {
  const guardado = JSON.parse(localStorage.getItem(CLAVE_TEMA) ?? 'null');
  if (guardado?.enlace === temaEnlace && ['light', 'dark'].includes(guardado.tema)) raiz.dataset.theme = guardado.tema;
} catch {
  // Sin localStorage, se usa el tema del enlace
}

const fondo = parametros.get('fondo');
if (/^[0-9a-f]{6}$/i.test(fondo ?? '')) raiz.style.setProperty('--widget-fondo', `#${fondo}`);

const codigoSync = new URLSearchParams(location.hash.slice(1)).get('sync');

// Botón sol/luna: cambia entre claro y oscuro al momento (el fondo del escritorio
// cambia a juego, salvo que el enlace lleve un color de fondo fijo)
const botonTema = document.querySelector('[data-w="tema"]');
const temaActual = () => raiz.dataset.theme
  ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function pintarBotonTema() {
  const oscuro = temaActual() === 'dark';
  botonTema.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  botonTema.querySelector('use').setAttribute('href', `assets/icons.svg#${oscuro ? 'sun' : 'moon'}`);
}

botonTema.addEventListener('click', () => {
  const nuevo = temaActual() === 'dark' ? 'light' : 'dark';
  raiz.dataset.theme = nuevo;
  try {
    localStorage.setItem(CLAVE_TEMA, JSON.stringify({ enlace: temaEnlace, tema: nuevo }));
  } catch {
    // Si no se puede guardar, dura hasta recargar
  }
  pintarBotonTema();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', pintarBotonTema);
pintarBotonTema();

// -----------------------------------------------------------------------------
// Pintado
// -----------------------------------------------------------------------------

const el = {
  dia: document.querySelector('[data-w="dia"]'),
  tituloDia: document.querySelector('[data-w="titulo-dia"]'),
  resumen: document.querySelector('[data-w="resumen"]'),
  proximos: document.querySelector('[data-w="proximos"]'),
  racha: document.querySelector('[data-w="racha"]'),
  estadoSync: document.querySelector('[data-w="sync"]'),
};

// Día elegido en el mes: es el que usa "Añadir". Se recuerda si se recarga.
let diaElegido = F.leerDiaElegido();
let anadidoRapido = null; // se crea más abajo

function pintarDia() {
  const hoy = F.hoyISO();
  el.tituloDia.textContent = diaElegido === hoy
    ? 'Hoy'
    : F.formatoLargo(diaElegido).replace(/ de \d{4}$/, '');
  // El resumen ("Hoy has completado…") solo tiene sentido para hoy
  el.resumen.hidden = diaElegido !== hoy;
  const contenido = crear('div');
  pintarFestivo(diaElegido, contenido);
  if (!pintarEntradasDia(diaElegido, contenido)) contenido.append(crear('p', 'agenda__vacio', 'Nada previsto.'));
  // Cada entrada lleva su botón de borrar (con «Deshacer» durante unos segundos)
  contenido.querySelectorAll('.entrada[data-id]').forEach((tarjeta) => {
    const titulo = tarjeta.querySelector('.entrada__titulo')?.textContent ?? '';
    const boton = crear('button', 'btn btn--fantasma btn--icono entrada__borrar');
    boton.type = 'button';
    boton.dataset.accion = 'borrar';
    boton.dataset.foco = `borrar:${tarjeta.dataset.id}`;
    boton.setAttribute('aria-label', `Borrar: ${titulo}`);
    boton.title = 'Borrar';
    boton.append(icono('trash-2'));
    tarjeta.append(boton);
  });
  el.dia.replaceChildren(contenido);
}

const calendario = crearCalendario(document.querySelector('[data-calendario]'), {
  alSeleccionar: (iso) => {
    diaElegido = iso;
    F.guardarDiaElegido(iso);
    pintarDia();
    anadidoRapido?.actualizarDestino();
    marcarRecortes();
  },
  pintarCelda: pintarMarcas,
  decorarDia: (iso, boton) => {
    decorarFestivo(iso, boton);
    decorarDiaHeat(iso, boton);
  },
  describirDia: (iso) => describirFestivo(iso) + describirDia(iso) + describirHeat(iso),
});

// Si al recargar había otro día elegido, se vuelve a él
if (diaElegido !== F.hoyISO()) calendario.seleccionar(diaElegido);

function pintarEstadoSync() {
  const i = infoSync();
  if (!i.activa) el.estadoSync.textContent = 'Solo en este equipo';
  else if (i.sincronizando) el.estadoSync.textContent = 'Sincronizando…';
  else if (!i.ultima) el.estadoSync.textContent = 'Sin conexión con la nube';
  else el.estadoSync.textContent = 'Sincronizado';
}

function pintarTodo() {
  conservarFoco(() => {
    calendario.render();
    pintarDia();
    pintarResumenDia(el.resumen);
    pintarProximos(el.proximos, { limite: 3 });
    pintarEstadisticas(el.racha);
  });
  pintarEstadoSync();
  marcarRecortes();
}

// Todo cabe en la pantalla sin desplazarse (Lively no pasa la rueda del ratón).
// Si una lista no cabe entera, se corta y aparece "Ver todo en la agenda".
function marcarRecortes() {
  document.querySelectorAll('.widget__recorte').forEach((zona) => {
    const recortada = zona.scrollHeight > zona.clientHeight + 1;
    zona.classList.toggle('es-recortada', recortada);
    zona.parentElement.querySelector('.widget__mas').hidden = !recortada;
  });
}
window.addEventListener('resize', marcarRecortes);

E.suscribir(({ error } = {}) => {
  if (error) aviso(error, { error: true });
  pintarTodo();
});
if (problemaDeCarga()) aviso(problemaDeCarga(), { error: true });
pedirAlmacenamientoPersistente();
alCambiarSync(pintarEstadoSync);
// Avisos de la sincronización (p. ej. entradas dañadas guardadas aparte)
alAvisarSync((mensaje) => aviso(mensaje, { error: true }));
pintarTodo();

// -----------------------------------------------------------------------------
// Interacción: marcar tareas y añadir rápido
// -----------------------------------------------------------------------------

document.addEventListener('change', (evento) => {
  if (evento.target.dataset.accion !== 'alternar') return;
  E.alternarHecha(evento.target.closest('[data-id]').dataset.id);
});

// En el widget no hay paneles: tocar una entrada abre la agenda completa
document.addEventListener('click', (evento) => {
  const borrar = evento.target.closest('[data-accion="borrar"]');
  if (borrar) {
    const tarjeta = borrar.closest('[data-id]');
    const entrada = E.borrar(tarjeta.dataset.id);
    if (entrada) {
      // El foco pasa al campo de añadir (el botón acaba de desaparecer)
      document.querySelector('#campo-rapido')?.focus({ preventScroll: true });
      aviso(`«${entrada.titulo}» borrada.`, { accion: 'Deshacer', alPulsar: () => E.restaurar(entrada.id) });
    }
    return;
  }
  if (evento.target.closest('[data-accion="detalle"]')) window.open('./', '_blank', 'noopener');
});

// La tarea se guarda en el día elegido (antes, por error, siempre en hoy)
anadidoRapido = iniciarAnadidoRapido(document.querySelector('[data-rapido]'), () => diaElegido);

// -----------------------------------------------------------------------------
// Datos externos y reloj
// -----------------------------------------------------------------------------

const anio = Number(F.hoyISO().slice(0, 4));
cargarFestivos([anio, anio + 1]).then(pintarTodo);

(async () => {
  if (codigoSync) await usarCodigoDelEnlace(codigoSync);
  // En Lively el widget tiene su propio almacenamiento: lo que cambias en el
  // navegador o en el móvil le llega por la nube. Se mira cada 30 s (si no hay
  // cambios, es solo una consulta pequeña) y al pasar el ratón por encima.
  iniciarAutomatica({ cadaMs: 30_000 });
  let ultimaAlPasar = 0;
  document.querySelector('.widget').addEventListener('pointerenter', () => {
    if (Date.now() - ultimaAlPasar < 5000) return;
    ultimaAlPasar = Date.now();
    sincronizar();
  });
  pintarEstadoSync();
})();

// Cambio de día: se comprueba cada minuto (es barato: no repinta si no cambia)
let diaActual = F.hoyISO();
setInterval(() => {
  if (F.hoyISO() === diaActual) return;
  diaActual = F.hoyISO();
  calendario.irAHoy(); // vuelve a hoy (y lo guarda) al empezar un día nuevo
  pintarTodo();
}, 60_000);
