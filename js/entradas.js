// entradas.js — Datos de las entradas: crear, editar, completar, mover,
// borrar (con deshacer), consultar y calcular su urgencia.
// No toca el DOM: cuando algo cambia, avisa a quien se haya suscrito.

import { cargarEntradas, guardarEntradas, alCambiarEnOtraPestana } from './almacenamiento.js';
import { diasEntre, hoyISO } from './fechas.js';

export const TIPOS = {
  tarea: { nombre: 'Tarea', icono: 'square-check', completable: true },
  nota: { nombre: 'Nota', icono: 'notebook-pen', completable: false },
  entrega: { nombre: 'Entrega', icono: 'package', completable: true },
  examen: { nombre: 'Examen', icono: 'graduation-cap', completable: false },
};

// Dentro de un mismo día, lo más importante arriba
const ORDEN_TIPO = { examen: 0, entrega: 1, tarea: 2, nota: 3 };

export const DIAS_REGLA = 14; // días que abarca la regla de "Próximos"

// Todas, incluidas las borradas (que se guardan marcadas para poder sincronizar)
let entradas = cargarEntradas();
const suscriptores = new Set();

export function suscribir(funcion) {
  suscriptores.add(funcion);
}

function avisar(cambio = {}) {
  suscriptores.forEach((f) => f(cambio));
}

/** @param {object} cambio  datos extra para los suscriptores (p. ej. { origen: 'sync' }) */
function guardarYAvisar(cambio = {}) {
  try {
    guardarEntradas(entradas);
  } catch (error) {
    console.error(error);
    avisar({ error: 'No se han podido guardar los cambios en este dispositivo.' });
    return;
  }
  avisar(cambio);
}

alCambiarEnOtraPestana((nuevas) => {
  entradas = nuevas;
  avisar();
});

// -----------------------------------------------------------------------------
// Consultas (nunca devuelven las borradas)
// -----------------------------------------------------------------------------

const visibles = () => entradas.filter((e) => !e.borrada);

export function todas() {
  return visibles();
}

export function buscarPorId(id) {
  return entradas.find((e) => e.id === id && !e.borrada);
}

export function esCompletable(entrada) {
  return TIPOS[entrada.tipo].completable;
}

export function estaHecha(entrada) {
  return entrada.completadaEn !== null;
}

/** Entradas de un día: primero las que tienen hora (en orden), luego por tipo. */
export function delDia(iso) {
  return visibles().filter((e) => e.fecha === iso).sort(comparar);
}

function comparar(a, b) {
  if (a.hora && b.hora && a.hora !== b.hora) return a.hora < b.hora ? -1 : 1;
  if (a.hora && !b.hora) return -1;
  if (!a.hora && b.hora) return 1;
  return ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo];
}

/**
 * Tareas y entregas sin hacer de días anteriores (por su fecha límite o,
 * si no tienen, por su día). Se muestran arriba en "Hoy" para no olvidarlas.
 */
export function atrasadas(hoy) {
  return visibles()
    .filter((e) => esCompletable(e) && !estaHecha(e) && (e.limite ?? e.fecha) < hoy)
    .sort((a, b) => (a.limite ?? a.fecha).localeCompare(b.limite ?? b.fecha));
}

/** Quita tildes y mayúsculas para comparar textos. */
const sinTildes = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Busca en títulos y notas (todas las palabras deben aparecer).
 * Primero lo que está por venir, del más cercano al más lejano; luego lo pasado.
 */
export function buscar(consulta, hoy, limite = 8) {
  const palabras = sinTildes(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  return visibles()
    .filter((e) => {
      const texto = sinTildes(`${e.titulo} ${e.texto}`);
      return palabras.every((p) => texto.includes(p));
    })
    .sort((a, b) => {
      const futuroA = a.fecha >= hoy;
      const futuroB = b.fecha >= hoy;
      if (futuroA !== futuroB) return futuroA ? -1 : 1;
      return futuroA ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha);
    })
    .slice(0, limite);
}

/** Tareas y entregas marcadas como hechas ese día (para el heatmap). */
export function completadasEn(iso) {
  return visibles().filter((e) => e.completadaEn === iso);
}

/** Lo que hay que tener en el radar en los próximos `horizonte` días (y lo vencido). */
export function proximas(hoy, horizonte = 30) {
  return visibles()
    .map((entrada) => ({ entrada, urgencia: urgencia(entrada, hoy) }))
    .filter(({ urgencia: u }) => u && u.nivel !== 'pasado' && u.dias <= horizonte)
    .sort((a, b) => a.urgencia.dias - b.urgencia.dias || comparar(a.entrada, b.entrada));
}

// -----------------------------------------------------------------------------
// Urgencia
// -----------------------------------------------------------------------------

/** Día que marca el plazo: el del examen o la entrega, o el límite de una tarea. */
export function fechaObjetivo(entrada) {
  if (entrada.tipo === 'examen' || entrada.tipo === 'entrega') return entrada.fecha;
  if (entrada.tipo === 'tarea') return entrada.limite;
  return null;
}

/**
 * lejos (> 7 días) · cerca (3-7) · inminente (1-2) · hoy · vencida · pasado.
 * null si no tiene plazo o ya está hecha.
 */
export function urgencia(entrada, hoy) {
  const objetivo = fechaObjetivo(entrada);
  if (!objetivo || estaHecha(entrada)) return null;

  const dias = diasEntre(hoy, objetivo);
  let nivel;
  if (dias < 0) nivel = esCompletable(entrada) ? 'vencida' : 'pasado';
  else if (dias === 0) nivel = 'hoy';
  else if (dias <= 2) nivel = 'inminente';
  else if (dias <= 7) nivel = 'cerca';
  else nivel = 'lejos';
  return { nivel, dias };
}

export function textoUrgencia({ nivel, dias }) {
  const plural = (n) => (n === 1 ? 'día' : 'días');
  if (nivel === 'hoy') return 'es hoy';
  if (nivel === 'vencida') return `vencida hace ${-dias} ${plural(-dias)}`;
  if (nivel === 'pasado') return `fue hace ${-dias} ${plural(-dias)}`;
  return `${dias === 1 ? 'falta' : 'faltan'} ${dias} ${plural(dias)}`;
}

export function textoCortoUrgencia({ nivel, dias }) {
  if (nivel === 'hoy') return 'HOY';
  if (nivel === 'vencida') return 'vencida';
  return `${dias} d`;
}

// -----------------------------------------------------------------------------
// Cambios
// -----------------------------------------------------------------------------

const ahora = () => new Date().toISOString();

/**
 * Id único. crypto.randomUUID() solo existe en contextos seguros (https o
 * localhost); si no está, se genera uno equivalente con getRandomValues.
 */
function generarId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function crear(datos) {
  const momento = ahora();
  const entrada = normalizar({ ...datos, id: generarId(), creada: momento, actualizada: momento });
  entradas.push(entrada);
  guardarYAvisar();
  return entrada;
}

export function actualizar(id, cambios) {
  const indice = entradas.findIndex((e) => e.id === id);
  if (indice === -1) return;
  entradas[indice] = normalizar({ ...entradas[indice], ...cambios, actualizada: ahora() });
  guardarYAvisar();
}

/** Marca o desmarca como hecha. Guarda el DÍA en que se marcó (para el heatmap). */
export function alternarHecha(id) {
  const entrada = buscarPorId(id);
  if (!entrada || !esCompletable(entrada)) return;
  actualizar(id, { completadaEn: estaHecha(entrada) ? null : hoyISO() });
}

export function mover(id, fecha) {
  actualizar(id, { fecha });
}

/** Borra (marca como borrada) y devuelve la entrada para poder deshacer. */
export function borrar(id) {
  const entrada = buscarPorId(id);
  if (!entrada) return null;
  actualizar(id, { borrada: true });
  return entrada;
}

export function restaurar(id) {
  const indice = entradas.findIndex((e) => e.id === id);
  if (indice === -1) return;
  entradas[indice] = { ...entradas[indice], borrada: false, actualizada: ahora() };
  guardarYAvisar();
}

/** Crea varias entradas de golpe (guardando una sola vez). */
export function crearVarias(lista) {
  const momento = ahora();
  for (const datos of lista) {
    entradas.push(normalizar({ ...datos, id: generarId(), creada: momento, actualizada: momento }));
  }
  guardarYAvisar();
}

export function hayEjemplos() {
  return visibles().some((e) => e.ejemplo);
}

/** Borra (marca como borradas) las entradas de ejemplo. */
export function borrarEjemplos() {
  const momento = ahora();
  entradas = entradas.map((e) => (e.ejemplo && !e.borrada ? { ...e, borrada: true, actualizada: momento } : e));
  guardarYAvisar();
}

/** Borra todas las entradas (marcadas como borradas, para que se sincronice). */
export function borrarTodo() {
  const momento = ahora();
  entradas = entradas.map((e) => (e.borrada ? e : { ...e, borrada: true, actualizada: momento }));
  guardarYAvisar();
}

/**
 * Importa eventos de otro calendario. Si un evento ya se importó (mismo uid),
 * se actualizan su título, día y hora, pero se respetan tus notas y si está hecha.
 * @returns {{ nuevas: number, actualizadas: number }}
 */
export function importarExternas(eventos, origen) {
  let nuevas = 0;
  let actualizadas = 0;
  const momento = ahora();
  for (const ev of eventos) {
    const indice = entradas.findIndex((e) => e.origen === origen && e.uidExterno === ev.uid);
    if (indice !== -1) {
      const e = entradas[indice];
      if (e.titulo !== ev.titulo || e.fecha !== ev.fecha || e.hora !== ev.hora || e.borrada) {
        entradas[indice] = { ...e, titulo: ev.titulo, fecha: ev.fecha, hora: ev.hora, borrada: false, actualizada: momento };
        actualizadas++;
      }
    } else {
      entradas.push(normalizar({
        tipo: ev.tipo,
        titulo: ev.titulo.slice(0, 200),
        fecha: ev.fecha,
        hora: ev.hora,
        texto: ev.descripcion,
        completadaEn: null,
        origen,
        uidExterno: ev.uid,
        id: generarId(),
        creada: momento,
        actualizada: momento,
      }));
      nuevas++;
    }
  }
  if (nuevas || actualizadas) guardarYAvisar();
  return { nuevas, actualizadas };
}

/** Todas las entradas tal cual se guardan (para la copia de seguridad). */
export function paraCopia() {
  return [...entradas];
}

/**
 * Sustituye todo: al restaurar una copia o al recibir la sincronización.
 * @param {{ origen?: string }} opciones  origen 'sync' evita volver a sincronizar en bucle
 */
export function reemplazarTodas(nuevas, { origen } = {}) {
  entradas = [...nuevas];
  guardarYAvisar({ origen });
}

/** Limpia los campos según el tipo, para no guardar datos que no aplican. */
function normalizar(e) {
  const completable = TIPOS[e.tipo].completable;
  return {
    id: e.id,
    tipo: e.tipo,
    titulo: e.titulo.trim(),
    fecha: e.fecha,
    hora: e.hora || null,
    limite: e.tipo === 'tarea' ? e.limite || null : null,
    texto: e.texto ?? '',
    completadaEn: completable ? e.completadaEn ?? null : null,
    borrada: e.borrada === true,
    ejemplo: e.ejemplo === true,
    origen: e.origen ?? null,
    uidExterno: e.uidExterno ?? null,
    creada: e.creada,
    actualizada: e.actualizada,
  };
}
