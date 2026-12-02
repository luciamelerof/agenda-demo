// almacenamiento.js — Guardar y cargar las entradas en localStorage,
// y leer/escribir la copia de seguridad.
//
// Pensado para poder sincronizar más adelante (fase 9):
//   · cada entrada lleva `actualizada` (fecha y hora del último cambio);
//   · al borrar, la entrada no desaparece: se marca `borrada: true`
//     (así el borrado también llega a los otros dispositivos).

const CLAVE = 'agenda-demo.datos';
const VERSION = 1;

const TIPOS_VALIDOS = ['tarea', 'nota', 'entrega', 'examen'];
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^\d{2}:\d{2}$/;

/** Lee las entradas guardadas. Si no hay nada o está dañado, devuelve []. */
export function cargarEntradas() {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (!texto) return [];
    return validarEntradas(JSON.parse(texto).entradas);
  } catch (error) {
    console.warn('No se pudieron leer las entradas guardadas:', error);
    return [];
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
  return validarEntradas(datos.entradas);
}

/** Se queda solo con las entradas bien formadas y limpia sus campos. */
function validarEntradas(lista) {
  if (!Array.isArray(lista)) return [];
  const ahora = new Date().toISOString();

  return lista
    .filter((e) =>
      e &&
      typeof e.id === 'string' &&
      TIPOS_VALIDOS.includes(e.tipo) &&
      typeof e.titulo === 'string' &&
      RE_FECHA.test(e.fecha))
    .map((e) => ({
      id: e.id,
      tipo: e.tipo,
      titulo: e.titulo.slice(0, 200),
      fecha: e.fecha,
      hora: RE_HORA.test(e.hora) ? e.hora : null,
      limite: RE_FECHA.test(e.limite) ? e.limite : null,
      texto: typeof e.texto === 'string' ? e.texto : '',
      // Día en que se marcó como hecha (o null). Es lo que colorea el calendario
      completadaEn: RE_FECHA.test(e.completadaEn) ? e.completadaEn : null,
      borrada: e.borrada === true,
      ejemplo: e.ejemplo === true, // entradas de ejemplo de la bienvenida
      // Entradas importadas de otro calendario: de dónde vienen y su id original
      origen: typeof e.origen === 'string' ? e.origen : null,
      uidExterno: typeof e.uidExterno === 'string' ? e.uidExterno : null,
      creada: typeof e.creada === 'string' ? e.creada : ahora,
      actualizada: typeof e.actualizada === 'string' ? e.actualizada : ahora,
    }));
}
