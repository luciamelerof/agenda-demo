// sw.js — Service worker: la agenda funciona sin conexión.
//
// Vive en la subcarpeta /agenda-demo/, así que solo controla esa carpeta
// (no se mezcla con luciamelerof.github.io ni con otras webs).
//
// Estrategia "primero la red": con conexión siempre llega la versión más
// reciente (y se guarda una copia); sin conexión, o si tarda demasiado,
// se usa la copia. Así nunca se ve una versión vieja estando online.
//
// Al añadir o quitar archivos, actualiza ARCHIVOS_BASE y sube VERSION.

const VERSION = 'agenda-demo-v21';
const ESPERA_RED_MS = 4000;

const ARCHIVOS_BASE = [
  './',
  'index.html',
  'widget.html',
  'manifest.webmanifest',
  'css/variables.css',
  'css/base.css',
  'css/layout.css',
  'css/components.css',
  'css/widget.css',
  'js/main.js',
  'js/ajustes.js',
  'js/almacenamiento.js',
  'js/anadido-rapido.js',
  'js/bienvenida.js',
  'js/calendario.js',
  'js/config.js',
  'js/detalle-entrada.js',
  'js/ejemplos.js',
  'js/entradas.js',
  'js/fechas.js',
  'js/festivos.js',
  'js/formulario.js',
  'js/gestos.js',
  'js/github-actividad.js',
  'js/hoja.js',
  'js/ics.js',
  'js/instalar.js',
  'js/lenguaje-natural.js',
  'js/markdown.js',
  'js/navegacion.js',
  'js/paleta.js',
  'js/resumen.js',
  'js/sync.js',
  'js/tema-inicial.js',
  'js/ui.js',
  'js/vista-ajustes.js',
  'js/vista-entradas.js',
  'js/vista-hoy.js',
  'js/vista-resumen.js',
  'js/vista-sync.js',
  'js/vista-widget.js',
  'js/widget.js',
  'assets/icons.svg',
  'assets/fonts/fraunces.woff2',
  'assets/fonts/instrument-sans.woff2',
  'assets/fonts/ibm-plex-mono-500.woff2',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/icon-maskable.svg',
  'icons/icon-mono.svg',
  'icons/apple-touch-icon.png',
  'data/festivos/2026.json',
  'data/festivos/2027.json',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS_BASE))
      .then(() => self.skipWaiting()),
  );
});

// Se borran las cachés de versiones anteriores (solo las de esta app)
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nombres) => Promise.all(
        nombres.filter((n) => n.startsWith('agenda-demo-') && n !== VERSION).map((n) => caches.delete(n)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  // Solo GET de esta misma web. GitHub, Google... no se tocan.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  evento.respondWith(primeroLaRed(request));
});

async function primeroLaRed(request) {
  const cache = await caches.open(VERSION);
  try {
    // 'no-cache': pide siempre la versión nueva al servidor (si no cambió, llega
    // un 304 rapidísimo). Así no se mezclan archivos viejos y nuevos tras publicar.
    const pedido = request.mode === 'navigate' ? fetch(request) : fetch(request, { cache: 'no-cache' });
    const respuesta = await conLimite(pedido, ESPERA_RED_MS);
    if (respuesta.ok) cache.put(clave(request), respuesta.clone());
    return respuesta;
  } catch {
    const copia = await cache.match(clave(request));
    if (copia) return copia;
    if (request.mode === 'navigate') {
      const inicio = await cache.match(new URL('./', self.registration.scope).href);
      if (inicio) return inicio;
    }
    return new Response('Sin conexión', { status: 503, statusText: 'Sin conexión' });
  }
}

/** Sin los parámetros (?accion=nueva) para reutilizar la misma copia. */
function clave(request) {
  const url = new URL(request.url);
  url.search = '';
  return url.href;
}

function conLimite(promesa, ms) {
  return new Promise((resolver, rechazar) => {
    const temporizador = setTimeout(() => rechazar(new Error('Tiempo agotado')), ms);
    promesa.then(
      (valor) => { clearTimeout(temporizador); resolver(valor); },
      (error) => { clearTimeout(temporizador); rechazar(error); },
    );
  });
}
