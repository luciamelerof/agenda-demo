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
  problemaAlCargar = guardarCopiaAparte(texto)
    ? 'Algunos datos guardados estaban dañados. Hemos guardado una copia aparte y la agenda sigue con el resto.'
    : 'Algunos datos guardados estaban dañados y no se han podido recuperar.';
}

const PREFIJO_COPIA = 'agenda-demo.copia-danada-';
// Tipos de copia de los que solo se conserva la última (para no llenar el almacenamiento).
// Las copias de datos locales dañados (sin tipo) NUNCA se podan: pueden ser la única
// copia de los datos de la persona.
const TIPOS_SOLO_ULTIMA = ['sync'];

/** Claves de las copias aparte de ese tipo (tipo obligatorio), en cualquier orden. */
function clavesDeCopia(tipo) {
  const prefijo = `${PREFIJO_COPIA}${tipo}-`;
  const claves = [];
  for (let i = 0; i < localStorage.length; i++) {
    const clave = localStorage.key(i);
    if (clave?.startsWith(prefijo)) claves.push(clave);
  }
  return claves;
}

/**
 * Guarda `texto` tal cual en "agenda-demo.copia-danada-[tipo-]<instante>".
 * Devuelve true si se guardó; false si no cabe (nunca lanza un error).
 * Para los tipos de TIPOS_SOLO_ULTIMA, SOLO si la nueva se ha guardado,
 * se borran las anteriores de ese tipo (si no cabe, la anterior se conserva).
 */
export function guardarCopiaAparte(texto, tipo = '') {
  const instante = new Date().toISOString().replace(/[:.]/g, '-');
  const base = `${PREFIJO_COPIA}${tipo ? `${tipo}-` : ''}${instante}`;
  let clave = base;
  try {
    // Dos copias en el mismo milisegundo no se pisan: …Z, …Z-001, …Z-002
    for (let n = 1; localStorage.getItem(clave) !== null; n++) clave = `${base}-${String(n).padStart(3, '0')}`;
    localStorage.setItem(clave, texto);
  } catch {
    return false;
  }
  if (TIPOS_SOLO_ULTIMA.includes(tipo)) {
    // Se recogen primero: borrar mientras se recorre localStorage.key(i) saltaría claves
    for (const c of clavesDeCopia(tipo).filter((c) => c !== clave)) {
      try {
        localStorage.removeItem(c);
      } catch {
        // Si no se puede borrar, se queda: la nueva ya está guardada
      }
    }
  }
  return true;
}

/** Texto de la copia aparte más reciente de ese tipo (p. ej. 'sync'), o null. */
export function ultimaCopiaAparte(tipo) {
  // El instante va en formato ISO: el orden alfabético es el orden en el tiempo
  const ultima = clavesDeCopia(tipo).sort().pop();
  return ultima ? localStorage.getItem(ultima) : null;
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
  return separarEntradas(lista).validas;
}

/** Se puede mostrar: tiene id, tipo, título y una fecha real. */
const esMostrable = (e) =>
  e &&
  typeof e.id === 'string' && e.id.length > 0 &&
  TIPOS_VALIDOS.includes(e.tipo) &&
  typeof e.titulo === 'string' &&
  esFechaReal(e.fecha);

/**
 * Como validarEntradas, pero devuelve también las entradas ORIGINALES
 * (sin tocar) que se han descartado: las que no se pueden mostrar y las
 * versiones antiguas de ids repetidos. Si `lista` no es un array: todo vacío.
 */
export function separarEntradas(lista) {
  if (!Array.isArray(lista)) return { validas: [], descartadas: [] };
  const ahora = new Date().toISOString();
  const descartadas = lista.filter((e) => !esMostrable(e));

  const limpias = lista
    .filter(esMostrable)
    .map((e) => {
      const actualizada = instanteNormalizado(e.actualizada);
      const limpia = {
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
      return { original: e, limpia };
    });

  // Ids repetidos: gana la más reciente (el Map conserva el orden de la primera aparición)
  const porId = new Map();
  for (const par of limpias) {
    const previo = porId.get(par.limpia.id);
    if (!previo) {
      porId.set(par.limpia.id, par);
    } else if (par.limpia.actualizada > previo.limpia.actualizada) {
      porId.set(par.limpia.id, par);
      descartadas.push(previo.original);
    } else {
      descartadas.push(par.original);
    }
  }
  return { validas: [...porId.values()].map((par) => par.limpia), descartadas };
}
