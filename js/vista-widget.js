// vista-widget.js — Ajustes → "Widget para el escritorio": prepara el enlace
// que se pega en Lively Wallpaper. Todo se guarda EN el enlace (Lively no
// comparte nada con este navegador).

import { info as infoSync } from './sync.js';
import { aviso } from './ui.js';

export function iniciarVistaWidget(form) {
  const salida = form.querySelector('[data-widget="enlace"]');
  const valorAncho = form.querySelector('[data-widget="valor-ancho"]');
  const casillaSync = form.elements.sync;
  const notaSync = form.querySelector('[data-widget="nota-sync"]');
  const vistaPrevia = form.querySelector('[data-widget="previa"]');

  function enlace() {
    const url = new URL('widget.html', location.href);
    const datos = {
      lado: form.elements.lado.value,
      ancho: form.elements.ancho.value,
      tema: form.elements.tema.value,
    };
    // Sin "fondo", el resto del escritorio va a juego con el tema
    if (form.elements.tipoFondo.value === 'color') datos.fondo = form.elements.fondo.value.replace('#', '');
    url.search = new URLSearchParams(datos);
    const sync = infoSync();
    // El código va tras "#": el navegador nunca lo envía a ningún servidor
    if (casillaSync.checked && sync.activa) url.hash = `sync=${sync.codigo}`;
    return url.href;
  }

  const irASync = form.querySelector('[data-widget="ir-sync"]');
  let syncActivaAntes = null;

  function actualizar() {
    const sync = infoSync();
    // Sin sincronización la casilla no se puede usar: se ve desmarcada (no "marcada en gris")
    casillaSync.disabled = !sync.activa;
    if (sync.activa !== syncActivaAntes) casillaSync.checked = sync.activa; // al activarla, se marca sola
    syncActivaAntes = sync.activa;
    irASync.hidden = sync.activa || !sync.disponible;
    notaSync.textContent = sync.activa
      ? 'El widget verá y guardará lo mismo que esta agenda.'
      : 'Sin sincronización, el widget de Lively tendrá su propia agenda, vacía: no verá lo que apuntes aquí, aunque la vista previa sí lo muestre.';
    valorAncho.textContent = `${form.elements.ancho.value} px`;
    form.querySelector('[data-widget="fila-color"]').hidden = form.elements.tipoFondo.value !== 'color';
    salida.value = enlace();
    vistaPrevia.href = salida.value;
  }

  // Lleva al botón "Activar sincronización" de más arriba
  irASync.addEventListener('click', () => {
    const boton = document.querySelector('[data-sync="activar"]');
    boton?.scrollIntoView({ block: 'center' });
    boton?.focus({ preventScroll: true });
  });

  form.addEventListener('input', actualizar);
  form.addEventListener('change', actualizar);
  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    try {
      await navigator.clipboard.writeText(salida.value);
      aviso('Enlace copiado. Pégalo en Lively.');
    } catch {
      salida.select();
      aviso('Selecciona el enlace y cópialo con Ctrl+C.', { error: true });
    }
  });

  actualizar();
  return { actualizar };
}
