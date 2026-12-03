// main.js — Punto de entrada: crea los módulos y los conecta entre sí.

import * as E from './entradas.js';
import * as F from './fechas.js';
import * as A from './ajustes.js';
import { iniciarAjustes, pintarRecordatorioCopia } from './vista-ajustes.js';
import { mostrarBienvenidaSiHaceFalta } from './bienvenida.js';
import { cargarFestivos, decorarFestivo, pintarFestivo, describirFestivo } from './festivos.js';
import * as GH from './github-actividad.js';
import { iniciarAnadidoRapido } from './anadido-rapido.js';
import { crearPaleta } from './paleta.js';
import { registrarServiceWorker, iniciarInstalar } from './instalar.js';
import { iniciarAutomatica } from './sync.js';
import { iniciarVistaSync } from './vista-sync.js';
import { iniciarVistaWidget } from './vista-widget.js';
import { alCambiar as alCambiarSync, alAvisar as alAvisarSync } from './sync.js';
import { iniciarNavegacion } from './navegacion.js';
import { problemaDeCarga, pedirAlmacenamientoPersistente } from './almacenamiento.js';
import { iniciarSelectorTema, saludo, crear, aviso, conservarFoco } from './ui.js';
import {
  pintarResumenDia, pintarEstadisticas, decorarDiaHeat, describirHeat, pintarLeyenda,
} from './vista-resumen.js';
import { crearVistaHoy } from './vista-hoy.js';
import { crearCalendario } from './calendario.js';
import { crearFormulario } from './formulario.js';
import { crearDetalleEntrada } from './detalle-entrada.js';
import {
  pintarEntradasDia, pintarAtrasadas, pintarMarcas, describirDia, pintarProximos, activarDeslizarParaCompletar,
} from './vista-entradas.js';

iniciarSelectorTema(document.querySelector('[data-selector-tema]'));

// -----------------------------------------------------------------------------
// Vistas
// -----------------------------------------------------------------------------

function pintarCabeceraHoy() {
  document.querySelector('[data-saludo]').textContent = saludo(A.leer('nombre'));
  document.querySelector('[data-fecha-hoy]').textContent = F.formatoLargo(F.hoyISO());
}
pintarCabeceraHoy();

/** Todo lo de un día: festivo, entradas y (si está activada) actividad de GitHub. */
function pintarTodoElDia(iso, contenedor) {
  pintarFestivo(iso, contenedor);
  pintarEntradasDia(iso, contenedor);
  GH.pintarDia(iso, contenedor);
  return contenedor.childElementCount > 0;
}

let anadidoRapido = null; // se crea más abajo; muestra "Añadir a: <día>"

const vistaHoy = crearVistaHoy(document.querySelector('[data-vista="hoy"]'), {
  diaInicial: F.leerDiaElegido(),
  alSeleccionar: (iso) => {
    F.guardarDiaElegido(iso);
    anadidoRapido?.actualizarDestino();
  },
  pintarDia: pintarTodoElDia,
  pintarAtrasadas,
  decorarDiaTira: (iso, boton) => {
    decorarFestivo(iso, boton);
    pintarMarcas(iso, boton.querySelector('.tira__marcas'));
  },
});

const zonaDetalleDia = document.querySelector('[data-dia-detalle]');
function pintarDetalleDia(iso) {
  const titulo = F.formatoLargo(iso).replace(/ de \d{4}$/, '');
  const contenido = crear('div', 'agenda__contenido');
  if (!pintarTodoElDia(iso, contenido)) contenido.append(crear('p', 'agenda__vacio', 'Nada previsto.'));
  zonaDetalleDia.replaceChildren(
    crear('h2', 'detalle__titulo', titulo.charAt(0).toUpperCase() + titulo.slice(1)),
    contenido,
  );
}

const calendario = crearCalendario(document.querySelector('[data-calendario]'), {
  alSeleccionar: pintarDetalleDia,
  pintarCelda: (iso, contenedor) => {
    pintarMarcas(iso, contenedor);
    GH.marcarDia(iso, contenedor);
  },
  decorarDia: (iso, boton) => {
    decorarFestivo(iso, boton);
    decorarDiaHeat(iso, boton);
  },
  describirDia: (iso) => describirFestivo(iso) + describirDia(iso) + describirHeat(iso) + GH.describirDia(iso),
});
pintarLeyenda(document.querySelector('[data-leyenda]'));
pintarDetalleDia(calendario.seleccionado);

const zonaProximos = document.querySelector('[data-proximos]');

// Progreso: en "Hoy", en "Calendario" y, en escritorio, en la columna derecha
const zonasProgreso = {
  resumenHoy: document.querySelector('[data-resumen-hoy]'),
  estadisticas: document.querySelector('[data-estadisticas]'),
  resumenLateral: document.querySelector('[data-resumen-lateral]'),
  proximosLateral: document.querySelector('[data-proximos-lateral]'),
  estadisticasLateral: document.querySelector('[data-estadisticas-lateral]'),
};

function pintarProgresoYProximos() {
  pintarProximos(zonaProximos);
  pintarResumenDia(zonasProgreso.resumenHoy);
  pintarEstadisticas(zonasProgreso.estadisticas);
  pintarResumenDia(zonasProgreso.resumenLateral);
  pintarProximos(zonasProgreso.proximosLateral, { limite: 4 });
  pintarEstadisticas(zonasProgreso.estadisticasLateral);
}
pintarProgresoYProximos();

let seccionActual = 'hoy';
iniciarNavegacion({
  alCambiar: (seccion) => {
    seccionActual = seccion;
  },
});

// -----------------------------------------------------------------------------
// Paneles: crear/editar y detalle de una entrada
// -----------------------------------------------------------------------------

const formulario = crearFormulario(document.querySelector('#hoja-formulario'));

const detalle = crearDetalleEntrada(
  document.querySelector('#hoja-detalle'),
  document.querySelector('#hoja-mover'),
  {
    alEditar: (id) => formulario.abrir({ id }),
    alBorrar: borrarConDeshacer,
  },
);

function borrarConDeshacer(id) {
  const entrada = E.borrar(id);
  if (!entrada) return;
  aviso(`«${entrada.titulo}» borrada.`, { accion: 'Deshacer', alPulsar: () => E.restaurar(id) });
}

/** Día propuesto al crear: el que estás mirando en Hoy o en el Calendario. */
function fechaParaNueva() {
  if (seccionActual === 'calendario') return calendario.seleccionado;
  if (seccionActual === 'hoy') return vistaHoy.seleccionado;
  return F.hoyISO();
}

// -----------------------------------------------------------------------------
// Cuando cambian las entradas, se repinta todo lo que las muestra
// -----------------------------------------------------------------------------

const vistaAjustes = iniciarAjustes(document.querySelector('[data-vista="ajustes"]'), {
  alCambiarExternos: () => repintarTodo(),
});
const zonaRecordatorio = document.querySelector('[data-recordatorio]');
pintarRecordatorioCopia(zonaRecordatorio);

// Al cambiar un ajuste (nombre, última copia...) se actualiza lo que depende de él
A.suscribir(() => {
  pintarCabeceraHoy();
  vistaAjustes.pintar();
  pintarRecordatorioCopia(zonaRecordatorio);
});

function repintarTodo() {
  conservarFoco(() => {
    vistaAjustes.pintar();
    pintarRecordatorioCopia(zonaRecordatorio);
    vistaHoy.render();
    calendario.render();
    pintarDetalleDia(calendario.seleccionado);
    pintarProgresoYProximos();
    detalle.refrescar();
  });
}

E.suscribir(({ error } = {}) => {
  if (error) aviso(error, { error: true });
  repintarTodo();
});

// -----------------------------------------------------------------------------
// Acciones (delegadas: las tarjetas se recrean al repintar)
// -----------------------------------------------------------------------------

document.addEventListener('click', (evento) => {
  const control = evento.target.closest('[data-accion]');
  if (!control) return;
  const id = control.closest('[data-id]')?.dataset.id;

  if (control.dataset.accion === 'nueva') formulario.abrir({ fecha: fechaParaNueva() });
  if (control.dataset.accion === 'detalle') detalle.abrir(id);
});

document.addEventListener('change', (evento) => {
  if (evento.target.dataset.accion !== 'alternar') return;
  E.alternarHecha(evento.target.closest('[data-id]').dataset.id);
});

// Deslizar una tarjeta a la derecha = marcar como hecha
const alCompletarDeslizando = (id) => {
  const entrada = E.buscarPorId(id);
  E.alternarHecha(id);
  aviso(E.estaHecha(E.buscarPorId(id)) ? `Hecha: ${entrada.titulo}` : `Pendiente: ${entrada.titulo}`, {
    accion: 'Deshacer',
    alPulsar: () => E.alternarHecha(id),
  });
};
document.querySelectorAll('[data-vista]').forEach((vista) => activarDeslizarParaCompletar(vista, alCompletarDeslizando));

// -----------------------------------------------------------------------------
// Cambio de día a medianoche
// -----------------------------------------------------------------------------

let diaActual = F.hoyISO();
function comprobarCambioDeDia() {
  if (F.hoyISO() === diaActual) return;
  diaActual = F.hoyISO();
  pintarCabeceraHoy();
  repintarTodo();
  anadidoRapido?.actualizarDestino(); // "hoy"/"mañana" cambian a medianoche
}
setInterval(comprobarCambioDeDia, 60_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) comprobarCambioDeDia();
});


// -----------------------------------------------------------------------------
// Añadir escribiendo normal: campo fijo en "Hoy" y Ctrl+K en escritorio
// -----------------------------------------------------------------------------

anadidoRapido = iniciarAnadidoRapido(document.querySelector('[data-rapido]'), () => vistaHoy.seleccionado);

const paleta = crearPaleta(document.querySelector('#paleta'), {
  fechaPorDefecto: fechaParaNueva,
  alElegir: (entrada) => detalle.abrir(entrada.id),
});
document.querySelectorAll('[data-accion="paleta"]').forEach((b) => b.addEventListener('click', paleta.abrir));

// -----------------------------------------------------------------------------
// Datos externos: festivos (de este año y el siguiente) y actividad de GitHub
// -----------------------------------------------------------------------------

const anioActual = Number(F.hoyISO().slice(0, 4));
cargarFestivos([anioActual, anioActual + 1]).then(() => {
  vistaAjustes.rellenarComunidades();
  repintarTodo();
});
if (GH.activa()) GH.cargarActividad().then(repintarTodo);

// -----------------------------------------------------------------------------
// Primera visita
// -----------------------------------------------------------------------------

mostrarBienvenidaSiHaceFalta(document.querySelector('#bienvenida'));

// Si había datos dañados al arrancar, se avisa (se guardó una copia aparte)
const problema = problemaDeCarga();
if (problema) aviso(problema, { error: true });

// Cuando ya hay algo apuntado, se pide al navegador que no borre los datos
let persistenciaPedida = false;
function pedirPersistenciaSiHaceFalta() {
  if (persistenciaPedida || E.todas().length === 0) return;
  persistenciaPedida = true;
  pedirAlmacenamientoPersistente();
}
pedirPersistenciaSiHaceFalta();
E.suscribir(pedirPersistenciaSiHaceFalta);

// -----------------------------------------------------------------------------
// App instalable y sin conexión
// -----------------------------------------------------------------------------

registrarServiceWorker();
iniciarInstalar(document.querySelector('[data-instalar-zona]'));

window.addEventListener('offline', () => aviso('Sin conexión. Puedes seguir usando la agenda con normalidad.'));
window.addEventListener('online', () => aviso('Conexión recuperada.'));

// Acceso directo "Nueva entrada" del icono de la app (mantener pulsado)
if (new URLSearchParams(location.search).get('accion') === 'nueva') {
  history.replaceState(null, '', location.pathname + location.hash);
  formulario.abrir({ fecha: F.hoyISO() });
}

// -----------------------------------------------------------------------------
// Sincronización entre dispositivos (si está configurada en config.js)
// -----------------------------------------------------------------------------

iniciarVistaSync(document.querySelector('[data-sync-zona]'));
// Avisos de la sincronización (p. ej. entradas dañadas guardadas aparte)
alAvisarSync((mensaje) => aviso(mensaje, { error: true }));
iniciarAutomatica();

// Configurador del widget de escritorio (se actualiza si cambia la sincronización)
const vistaWidget = iniciarVistaWidget(document.querySelector('[data-widget-form]'));
alCambiarSync(() => vistaWidget.actualizar());
