// almacenamiento.js — Guardar y cargar las entradas en localStorage,
// y leer/escribir la copia de seguridad.
//
// Pensado para poder sincronizar más adelante (fase 9):
//   · cada entrada lleva `actualizada` (fecha y hora del último cambio);
//   · al borrar, la entrada no desaparece: se marca `borrada: true`
//     (así el borrado también llega a los otros dispositivos).

import { esFechaReal, esHoraValida } from './fechas.js';

const CLAVE = 'agenda-demo.datos';
const VERSION = 1;

const TIPOS_VALIDOS = ['tarea', 'nota', 'entrega', 'examen'];

let problemaAlCargar = null;

/**
 * Lee las entradas guardadas. Si no hay nada, devuelve [].
 * Si los datos están dañados (o alguna entrada no se puede leer), NO se pierden:
 * antes de seguir se guarda una copia exacta en "agenda-demo.copia-danada-<fecha>"
 * y se avisa a la persona (ver problemaDeCarga()).
 */
export function cargarEntradas() {
  let texto = null;
  try {
    texto = localStorage.getItem(CLAVE);
    if (!texto) return [];
    const originales = JSON.parse(texto).entradas;
    const validas = validarEntradas(originales);
    if (!Array.isArray(originales) || validas.length < originales.length) guardarCopiaDanada(texto);
    return validas;
  } catch (error) {
    console.warn('No se pudieron leer las entradas guardadas:', error);
    if (texto) guardarCopiaDanada(texto);
    return [];
  }
}

function guardarCopiaDanada(texto) {
  const clave = `agenda-demo.copia-danada-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try {
    localStorage.setItem(clave, texto);
    problemaAlCargar = 'Algunos datos guardados estaban dañados. Hemos guardado una copia aparte y la agenda sigue con el resto.';
  } catch {
    problemaAlCargar = 'Algunos datos guardados estaban dañados y no se han podido recuperar.';
  }
}

/** Mensaje para la persona si al arrancar hubo datos dañados (o null). */
export function problemaDeCarga() {
  return problemaAlCargar;
}

/**
 * Pide al navegador que no borre los datos de la agenda cuando le falte
 * espacio (sobre todo en el móvil). Si no lo permite, no pasa nada.
 */
export async function pedirAlmacenamientoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // No todos los navegadores lo permiten
  }
}

/** Guarda todas las entradas. Lanza un error si el navegador no deja guardar. */
export function guardarEntradas(entradas) {
  localStorage.setItem(CLAVE, JSON.stringify({ version: VERSION, entradas }));
}

/** Avisa cuando otra pestaña cambia los datos. */
export function alCambiarEnOtraPestana(funcion) {
  window.addEventListener('storage', (evento) => {
    if (evento.key === CLAVE) funcion(cargarEntradas());
  });
}

/** Contenido de la copia de seguridad (se usa en la fase 6). */
export function crearCopia(entradas) {
  return { version: VERSION, app: 'agenda-demo', exportada: new Date().toISOString(), entradas };
}

/** Lee una copia de seguridad y devuelve sus entradas válidas, o lanza un error legible. */
export async function leerCopia(archivo) {
  let datos;
  try {
    datos = JSON.parse(await archivo.text());
  } catch {
    throw new Error('Ese archivo no es una copia de seguridad de la agenda.');
  }
  if (!datos || !Array.isArray(datos.entradas)) {
    throw new Error('Ese archivo no es una copia de seguridad de la agenda.');
  }
  const validas = validarEntradas(datos.entradas);
  // Una copia con entradas pero ninguna válida está dañada: no se usa (borraría lo que tienes)
  if (datos.entradas.length > 0 && validas.length === 0) {
    throw new Error('Esa copia está dañada: no tiene ninguna entrada que se pueda leer.');
  }
  return validas;
}

// Instante ISO con zona (Z o ±HH:MM). Sin zona, Date.parse usaría la hora del
// dispositivo y el mismo texto daría instantes distintos en cada móvil.
const RE_INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;
// Lo más antiguo posible: una entrada sin fecha de cambio válida nunca gana una mezcla
const NUNCA = '1970-01-01T00:00:00.000Z';

/** Instante válido normalizado ('…T…Z', siempre el mismo formato para comparar), o null. */
function instanteNormalizado(valor) {
  if (typeof valor !== 'string' || !RE_INSTANTE.test(valor) || !esFechaReal(valor.slice(0, 10))) return null;
  const ms = Date.parse(valor);
  // Aquí sí toISOString: es un instante (no un día) y se guarda siempre en UTC
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * Se queda con las entradas que se pueden mostrar y REPARA el resto de campos.
 * Solo se descarta una entrada si le falta id, tipo, título o una fecha real.
 * Si hay ids repetidos, se queda la cambiada más recientemente.
 * (Se usa con los datos locales, las copias y la sincronización.)
 */
export function validarEntradas(lista) {
  if (!Array.isArray(lista)) return [];
  const ahora = new Date().toISOString();

  const limpias = lista
    .filter((e) =>
      e &&
      typeof e.id === 'string' && e.id.length > 0 &&
      TIPOS_VALIDOS.includes(e.tipo) &&
      typeof e.titulo === 'string' &&
      esFechaReal(e.fecha))
    .map((e) => {
      const actualizada = instanteNormalizado(e.actualizada);
      return {
        id: e.id,
        tipo: e.tipo,
        titulo: e.titulo.slice(0, 200),
        fecha: e.fecha,
        hora: esHoraValida(e.hora) ? e.hora : null,
        limite: esFechaReal(e.limite) ? e.limite : null,
        texto: typeof e.texto === 'string' ? e.texto : '',
        // Día en que se marcó como hecha (o null). Es lo que colorea el calendario
        completadaEn: esFechaReal(e.completadaEn) ? e.completadaEn : null,
        borrada: e.borrada === true,
        ejemplo: e.ejemplo === true, // entradas de ejemplo de la bienvenida
        // Entradas importadas de otro calendario: de dónde vienen y su id original
        origen: typeof e.origen === 'string' ? e.origen : null,
        uidExterno: typeof e.uidExterno === 'string' ? e.uidExterno : null,
        creada: instanteNormalizado(e.creada) ?? actualizada ?? ahora,
        actualizada: actualizada ?? NUNCA,
      };
    });

  // Ids repetidos: gana la más reciente (el Map conserva el orden de la primera aparición)
  const porId = new Map();
  for (const e of limpias) {
    const previa = porId.get(e.id);
    if (!previa || e.actualizada > previa.actualizada) porId.set(e.id, e);
  }
  return [...porId.values()];
}
