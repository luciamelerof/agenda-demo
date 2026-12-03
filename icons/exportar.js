// exportar.js — Convierte los iconos SVG en los PNG que necesita la app.
// Funciona sin nada instalado: dibuja cada SVG en un <canvas> y lo descarga.
// Ábrelo desde una dirección web (GitHub Pages o Live Server), no como archivo,
// porque el navegador no deja leer archivos locales con fetch.

const FONDO = '#F3EEE3'; // --bg de la agenda (iOS no admite transparencia)

const PNGS = [
  { nombre: 'icon-192.png', svg: 'icon.svg', tamano: 192 },
  { nombre: 'icon-512.png', svg: 'icon.svg', tamano: 512 },
  { nombre: 'icon-maskable-512.png', svg: 'icon-maskable.svg', tamano: 512, fondo: true },
  { nombre: 'apple-touch-icon.png', svg: 'icon-maskable.svg', tamano: 180, fondo: true },
  { nombre: 'favicon-32.png', svg: 'favicon.svg', tamano: 32 },
];

const lista = document.querySelector('[data-lista]');
const estado = document.querySelector('[data-estado]');

/** Carga un SVG como imagen. Quita el modo oscuro para exportar siempre la versión clara. */
async function cargarSVG(ruta) {
  const respuesta = await fetch(ruta, { cache: 'no-cache' });
  if (!respuesta.ok) throw new Error(`No se encuentra ${ruta}`);
  const texto = (await respuesta.text()).replace(/prefers-color-scheme:\s*dark/g, 'not all');
  const imagen = new Image();
  imagen.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(texto)}`;
  await imagen.decode();
  return imagen;
}

async function dibujar({ svg, tamano, fondo }, lienzo) {
  const imagen = await cargarSVG(svg);
  lienzo.width = tamano;
  lienzo.height = tamano;
  const ctx = lienzo.getContext('2d');
  ctx.clearRect(0, 0, tamano, tamano);
  if (fondo) {
    ctx.fillStyle = FONDO;
    ctx.fillRect(0, 0, tamano, tamano);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagen, 0, 0, tamano, tamano);
}

function descargar(lienzo, nombre) {
  return new Promise((resolver) => {
    lienzo.toBlob((blob) => {
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(blob);
      enlace.download = nombre;
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
      resolver();
    }, 'image/png');
  });
}

const filas = PNGS.map((png) => {
  const li = document.createElement('li');
  const lienzo = document.createElement('canvas');
  lienzo.setAttribute('aria-hidden', 'true');
  const texto = document.createElement('span');
  texto.textContent = `${png.nombre} · ${png.tamano} × ${png.tamano} px`;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = 'Descargar';
  boton.setAttribute('aria-label', `Descargar ${png.nombre}`);
  boton.addEventListener('click', async () => {
    await dibujar(png, lienzo);
    await descargar(lienzo, png.nombre);
    estado.textContent = `Descargado: ${png.nombre}`;
  });
  li.append(lienzo, texto, boton);
  lista.append(li);
  return { png, lienzo };
});

// Vista previa al abrir
Promise.all(filas.map(({ png, lienzo }) => dibujar(png, lienzo))).catch((error) => {
  estado.textContent = `${error.message}. Abre esta página desde una dirección web, no como archivo.`;
});

document.querySelector('[data-todos]').addEventListener('click', async () => {
  for (const { png, lienzo } of filas) {
    await dibujar(png, lienzo);
    await descargar(lienzo, png.nombre);
    await new Promise((r) => setTimeout(r, 300)); // algunos navegadores bloquean descargas seguidas
  }
  estado.textContent = 'Listo: se han descargado los 5 PNG.';
});
