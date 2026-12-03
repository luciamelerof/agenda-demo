// instalar.js — "Instalar en el móvil": registra el service worker (para que
// funcione sin conexión) y explica cómo instalar la agenda según el aparato.
//   · Android / Chrome / Edge: botón "Instalar" que abre el aviso del navegador.
//   · iPhone / iPad: Safari no tiene ese aviso; se explica con dos pasos.
//   · Si ya está instalada: se dice y no se muestra nada más.

import { aviso } from './ui.js';

let avisoInstalacion = null; // evento que guarda el navegador para instalar más tarde

const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad moderno
const estaInstalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // Scope explícito: solo /agenda-demo/, nunca la raíz del dominio (ahí vive otra web)
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => {
    console.warn('No se pudo activar el modo sin conexión:', error);
  });
}

/**
 * @param {HTMLElement} zona  bloque de Ajustes con [data-instalar="..."]
 */
export function iniciarInstalar(zona) {
  const boton = zona.querySelector('[data-instalar="boton"]');
  const texto = zona.querySelector('[data-instalar="texto"]');
  const pasosIOS = zona.querySelector('[data-instalar="ios"]');

  function pintar() {
    boton.hidden = true;
    pasosIOS.hidden = true;
    if (estaInstalada()) {
      texto.textContent = 'Ya la tienes instalada. Funciona también sin conexión.';
    } else if (avisoInstalacion) {
      texto.textContent = 'Instálala para abrirla como una app más, con su icono, y usarla sin conexión.';
      boton.hidden = false;
    } else if (esIOS()) {
      texto.textContent = 'En iPhone y iPad se instala desde Safari:';
      pasosIOS.hidden = false;
    } else {
      texto.textContent = 'Abre esta página en Chrome o Edge y busca «Instalar» en el menú del navegador. En iPhone, usa Safari.';
    }
  }

  // El navegador avisa de que se puede instalar: guardamos el aviso para el botón
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    avisoInstalacion = evento;
    pintar();
  });

  window.addEventListener('appinstalled', () => {
    avisoInstalacion = null;
    aviso('¡Instalada! Ya la tienes entre tus apps.');
    pintar();
  });

  boton.addEventListener('click', async () => {
    if (!avisoInstalacion) return;
    avisoInstalacion.prompt();
    await avisoInstalacion.userChoice;
    avisoInstalacion = null;
    pintar();
  });

  pintar();
}
