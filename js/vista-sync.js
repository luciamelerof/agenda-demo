// vista-sync.js — Bloque "Sincronizar dispositivos" de Ajustes.

import * as S from './sync.js';
import { aviso } from './ui.js';
import { confirmar } from './hoja.js';

const tiempoRelativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

function haceCuanto(iso) {
  const minutos = Math.round((new Date(iso) - Date.now()) / 60_000);
  if (Math.abs(minutos) < 1) return 'ahora mismo';
  if (Math.abs(minutos) < 60) return tiempoRelativo.format(minutos, 'minute');
  const horas = Math.round(minutos / 60);
  if (Math.abs(horas) < 24) return tiempoRelativo.format(horas, 'hour');
  return tiempoRelativo.format(Math.round(horas / 24), 'day');
}

export function iniciarVistaSync(zona) {
  const seccion = zona.closest('[data-sync-seccion]');
  const apagada = zona.querySelector('[data-sync="apagada"]');
  const encendida = zona.querySelector('[data-sync="encendida"]');
  const codigo = zona.querySelector('[data-sync="codigo"]');
  const botonMostrar = zona.querySelector('[data-sync="mostrar"]');
  const estado = zona.querySelector('[data-sync="estado"]');
  const formUnirse = zona.querySelector('[data-sync="form-unirse"]');
  let visible = false;

  function pintar() {
    const i = S.info();
    // Sin servidor configurado (o navegador sin cifrado), la sección no se muestra
    seccion.hidden = !i.disponible;
    apagada.hidden = i.activa;
    encendida.hidden = !i.activa;
    if (!i.activa) return;

    codigo.textContent = visible ? S.codigoLegible(i.codigo) : '••••-••••-••••-••••-••••';
    botonMostrar.textContent = visible ? 'Ocultar' : 'Mostrar';
    botonMostrar.setAttribute('aria-pressed', String(visible));
    if (i.sincronizando) estado.textContent = 'Sincronizando…';
    else if (i.ultima) estado.textContent = `Sincronizado ${haceCuanto(i.ultima)}.`;
    else estado.textContent = 'Aún no se ha sincronizado.';
  }

  async function conResultado(promesa, textoOk) {
    const resultado = await promesa;
    if (resultado.ok) aviso(textoOk);
    else if (resultado.mensaje) aviso(resultado.mensaje, { error: true });
    pintar();
  }

  zona.addEventListener('click', async (evento) => {
    const accion = evento.target.closest('[data-sync]')?.dataset.sync;
    if (accion === 'activar') {
      visible = true; // la primera vez se enseña el código para apuntarlo
      conResultado(S.activarNueva(), 'Sincronización activada. Apunta tu código.');
    }
    if (accion === 'mostrar') {
      visible = !visible;
      pintar();
    }
    if (accion === 'copiar') {
      try {
        await navigator.clipboard.writeText(S.codigoLegible(S.info().codigo));
        aviso('Código copiado.');
      } catch {
        visible = true;
        pintar();
        aviso('No se ha podido copiar: cópialo a mano.', { error: true });
      }
    }
    if (accion === 'ahora') conResultado(S.sincronizar(), 'Sincronizado.');
    if (accion === 'desactivar') {
      const ok = await confirmar({
        titulo: '¿Dejar de sincronizar aquí?',
        texto: 'Tus datos se quedan en este dispositivo y en los demás, pero este dejará de recibir cambios. Podrás volver a unirte con el código.',
        aceptar: 'Dejar de sincronizar',
      });
      if (ok) {
        S.desactivar();
        visible = false;
        aviso('Este dispositivo ya no se sincroniza.');
      }
    }
  });

  formUnirse.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const campo = formUnirse.elements.codigo;
    conResultado(S.unirse(campo.value), 'Listo: este dispositivo ya está sincronizado.').then(() => {
      if (S.info().activa) campo.value = '';
    });
  });

  S.alCambiar(pintar);
  pintar();
  setInterval(pintar, 60_000); // para que "hace X minutos" se actualice
}
