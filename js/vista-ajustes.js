// vista-ajustes.js — Sección "Ajustes": nombre, copias de seguridad,
// ejemplos y borrar todo. También el aviso de "haz una copia".

import * as A from './ajustes.js';
import * as E from './entradas.js';
import * as F from './fechas.js';
import { crearCopia, leerCopia } from './almacenamiento.js';
import { confirmar } from './hoja.js';
import { aviso, crear } from './ui.js';
import { comunidades } from './festivos.js';
import { descargarICS, leerEventosICS, tipoEventoImportado } from './ics.js';
import { cargarActividad, usuarioValido } from './github-actividad.js';

const DIAS_PARA_RECORDAR = 30;

// -----------------------------------------------------------------------------
// Copia de seguridad
// -----------------------------------------------------------------------------

function archivoCopia() {
  const json = JSON.stringify(crearCopia(E.paraCopia()), null, 2);
  return new File([json], `agenda-copia-${F.hoyISO()}.json`, { type: 'application/json' });
}

/** Descarga la copia en el dispositivo. */
export function guardarCopia() {
  const archivo = archivoCopia();
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  A.cambiar({ ultimaCopia: new Date().toISOString(), recordarCopiaDesde: null });
  aviso('Copia guardada en tus descargas.');
}

/** Abre el menú de compartir del móvil (WhatsApp, correo...) con la copia. */
async function enviarCopia() {
  const archivo = archivoCopia();
  try {
    await navigator.share({ files: [archivo], title: 'Copia de mi agenda' });
    A.cambiar({ ultimaCopia: new Date().toISOString(), recordarCopiaDesde: null });
  } catch (error) {
    if (error.name !== 'AbortError') aviso('No se ha podido compartir. Prueba con «Guardar copia».', { error: true });
  }
}

const puedeCompartirArchivos = () => {
  try {
    return Boolean(navigator.canShare?.({ files: [new File(['x'], 'x.json', { type: 'application/json' })] }));
  } catch {
    return false;
  }
};

async function restaurarCopia(archivo) {
  let nuevas;
  try {
    nuevas = await leerCopia(archivo);
  } catch (error) {
    aviso(error.message, { error: true });
    return;
  }
  const actuales = E.todas().length;
  const visiblesNuevas = nuevas.filter((e) => !e.borrada).length;
  if (actuales > 0) {
    const ok = await confirmar({
      titulo: '¿Restaurar la copia?',
      texto: `Ahora tienes ${actuales} ${actuales === 1 ? 'entrada' : 'entradas'}. Se sustituirán por las ${visiblesNuevas} de la copia.`,
      aceptar: 'Restaurar',
      peligro: true,
    });
    if (!ok) return;
  }
  E.reemplazarTodas(nuevas);
  A.cambiar({ bienvenidaVista: true });
  aviso(`Copia restaurada: ${visiblesNuevas} ${visiblesNuevas === 1 ? 'entrada' : 'entradas'}.`);
}

// -----------------------------------------------------------------------------
// Sección Ajustes
// -----------------------------------------------------------------------------

/**
 * @param {HTMLElement} raiz  sección Ajustes
 * @param {{ alCambiarExternos: () => void }} opciones  avisa al cambiar festivos o GitHub
 */
export function iniciarAjustes(raiz, { alCambiarExternos = () => {} } = {}) {
  const campoNombre = raiz.querySelector('[name="nombre"]');
  const textoUltimaCopia = raiz.querySelector('[data-ajustes="ultima-copia"]');
  const inputArchivo = raiz.querySelector('[data-ajustes="archivo"]');
  const botonEnviar = raiz.querySelector('[data-ajustes="enviar"]');
  const filaEjemplos = raiz.querySelector('[data-ajustes="fila-ejemplos"]');

  botonEnviar.hidden = !puedeCompartirArchivos();

  // --- Festivos: nacionales + la comunidad elegida ---
  const selectorComunidad = raiz.querySelector('[name="comunidad"]');
  function rellenarComunidades() {
    const opciones = Object.entries(comunidades());
    selectorComunidad.replaceChildren(
      new Option('Solo los nacionales', ''),
      ...opciones.map(([clave, nombre]) => new Option(nombre, clave)),
    );
    selectorComunidad.value = A.leer('comunidad') ?? '';
  }
  selectorComunidad.addEventListener('change', () => {
    A.cambiar({ comunidad: selectorComunidad.value || null });
    alCambiarExternos();
  });

  // --- Importar un calendario (.ics) ---
  const inputCalendario = raiz.querySelector('[data-ajustes="archivo-ics"]');
  inputCalendario.addEventListener('change', async () => {
    const archivo = inputCalendario.files[0];
    inputCalendario.value = '';
    if (!archivo) return;
    const { eventos, saltados } = leerEventosICS(await archivo.text());
    // Citas con fecha imposible (2026-13-45) o sin título: no se importan, pero se avisa
    const textoSaltados = saltados
      ? ` ${saltados === 1 ? '1 cita no se ha importado' : `${saltados} citas no se han importado`} (fecha no válida o sin título).`
      : '';
    if (eventos.length === 0) {
      aviso(`No hemos encontrado citas que se puedan importar en ese archivo.${textoSaltados}`, { error: true });
      return;
    }
    const { nuevas, actualizadas } = E.importarExternas(eventos.map((ev) => ({
      ...ev,
      tipo: tipoEventoImportado(ev),
      // Algunos calendarios (Moodle) mandan HTML: se queda solo el texto
      descripcion: ev.descripcion.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000),
    })), 'calendario');
    aviso((nuevas || actualizadas
      ? `Importado: ${nuevas} ${nuevas === 1 ? 'nueva' : 'nuevas'}, ${actualizadas} ${actualizadas === 1 ? 'actualizada' : 'actualizadas'}.`
      : 'Ya tenías todo eso en la agenda.') + textoSaltados);
  });

  // --- Actividad de GitHub (opcional) ---
  const formGithub = raiz.querySelector('[data-ajustes="form-github"]');
  const estadoGithub = raiz.querySelector('[data-ajustes="estado-github"]');
  formGithub.elements.github.value = A.leer('github') ?? '';
  formGithub.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const usuario = formGithub.elements.github.value.trim().replace(/^@/, '');
    if (usuario && !usuarioValido(usuario)) {
      estadoGithub.textContent = 'Ese nombre de usuario no es válido.';
      return;
    }
    A.cambiar({ github: usuario || null });
    estadoGithub.textContent = usuario ? 'Consultando GitHub…' : 'Actividad de GitHub desactivada.';
    const resultado = await cargarActividad({ forzar: true });
    estadoGithub.textContent = resultado.ok
      ? (usuario ? `Listo: se muestran las subidas de ${usuario}.` : 'Actividad de GitHub desactivada.')
      : resultado.mensaje;
    alCambiarExternos();
  });

  // Nombre: se guarda al salir del campo o al pulsar Enter
  campoNombre.value = A.leer('nombre');
  campoNombre.addEventListener('change', () => {
    A.cambiar({ nombre: campoNombre.value.trim() });
    aviso('Nombre guardado.');
  });

  raiz.addEventListener('click', async (evento) => {
    const accion = evento.target.closest('[data-ajustes]')?.dataset.ajustes;
    if (accion === 'guardar') guardarCopia();
    if (accion === 'enviar') enviarCopia();
    if (accion === 'restaurar') inputArchivo.click();
    if (accion === 'importar-ics') inputCalendario.click();
    if (accion === 'descargar-ics') {
      const hoy = F.hoyISO();
      const pendientes = E.todas().filter((e) => e.fecha >= hoy && (e.tipo === 'examen' || e.tipo === 'entrega' || e.hora));
      if (pendientes.length === 0) aviso('No hay exámenes, entregas ni citas con hora próximas.');
      else {
        descargarICS(pendientes, `mi-agenda-${hoy}.ics`);
        aviso(`Archivo con ${pendientes.length} ${pendientes.length === 1 ? 'cita' : 'citas'} descargado.`);
      }
    }
    if (accion === 'borrar-ejemplos') {
      E.borrarEjemplos();
      aviso('Ejemplos borrados.');
    }
    if (accion === 'borrar-todo') {
      const ok = await confirmar({
        titulo: '¿Borrar todo?',
        texto: 'Se borrarán todas tus tareas, notas, exámenes y entregas de este dispositivo. Si no tienes una copia, no se podrán recuperar.',
        aceptar: 'Borrar todo',
        peligro: true,
      });
      if (ok) {
        E.borrarTodo();
        aviso('Se ha borrado todo.');
      }
    }
  });

  inputArchivo.addEventListener('change', () => {
    const archivo = inputArchivo.files[0];
    inputArchivo.value = '';
    if (archivo) restaurarCopia(archivo);
  });

  function pintar() {
    const ultima = A.leer('ultimaCopia');
    if (!ultima) textoUltimaCopia.textContent = 'Todavía no has guardado ninguna copia.';
    else if (ultima.slice(0, 10) === F.hoyISO()) textoUltimaCopia.textContent = 'Última copia: hoy.';
    else textoUltimaCopia.textContent = `Última copia: ${F.formatoLargo(ultima.slice(0, 10))}.`;
    filaEjemplos.hidden = !E.hayEjemplos();
    if (document.activeElement !== campoNombre) campoNombre.value = A.leer('nombre');
  }

  pintar();
  return { pintar, rellenarComunidades };
}

// -----------------------------------------------------------------------------
// Aviso de copia (arriba en "Hoy")
// -----------------------------------------------------------------------------

/** ¿Toca recordar que se haga una copia? */
function tocaRecordar() {
  const hoy = F.hoyISO();
  const propias = E.todas().filter((e) => !e.ejemplo);
  if (propias.length === 0) return false;

  const pospuesto = A.leer('recordarCopiaDesde');
  if (pospuesto && hoy < pospuesto) return false;

  const ultima = A.leer('ultimaCopia');
  const desde = ultima ? ultima.slice(0, 10) : A.leer('primeraVisita') ?? hoy;
  return F.diasEntre(desde, hoy) >= DIAS_PARA_RECORDAR;
}

export function pintarRecordatorioCopia(contenedor) {
  if (!tocaRecordar()) {
    contenedor.replaceChildren();
    contenedor.hidden = true;
    return;
  }
  contenedor.hidden = false;

  const guardar = crear('button', 'btn btn--primario', 'Guardar copia');
  guardar.type = 'button';
  guardar.addEventListener('click', guardarCopia);

  const luego = crear('button', 'btn btn--fantasma', 'Más tarde');
  luego.type = 'button';
  luego.addEventListener('click', () => {
    A.cambiar({ recordarCopiaDesde: F.sumarDias(F.hoyISO(), 7) });
  });

  const botones = crear('div', 'recordatorio__botones');
  botones.append(guardar, luego);
  contenedor.replaceChildren(
    crear('p', 'recordatorio__texto', 'Hace tiempo que no guardas una copia. Tus datos solo están en este dispositivo: si se borra el navegador, se pierden.'),
    botones,
  );
}
