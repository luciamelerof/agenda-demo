# Agenda (demo)

Agenda sencilla pensada para el móvil: tareas, notas, exámenes y entregas, con un calendario que se colorea según las tareas que completas cada día. Gratis, sin cuentas y funciona sin conexión.

**Web:** https://luciamelerof.github.io/agenda-demo/ · **Guía de uso (PDF):** [guia/guia-agenda-demo.pdf](guia/guia-agenda-demo.pdf)

![La agenda en el móvil: Hoy, Calendario y Próximos (modo oscuro)](docs/capturas.png)

Versión de demostración basada en mi agenda personal (https://luciamelerof.github.io). HTML, CSS y JS vanilla, sin frameworks ni paso de build.

## Qué hace

- **Hoy**: saludo, progreso del día, tira semanal que se desliza, campo para añadir escribiendo («médico jueves 9:00») y agenda de 7 días.
- **Calendario**: mes con heatmap de tareas hechas, racha y progreso de la semana.
- **Próximos**: exámenes, entregas y tareas con fecha límite, con su cuenta atrás.
- **Entradas**: tareas, notas, exámenes y entregas. Se completan con la casilla o deslizando, y se mueven con «Mover a…».
- **Ajustes**: nombre, tema, instalar, festivos por comunidad, Google Calendar, importar un calendario, copias de seguridad y actividad de GitHub (opcional).
- **Sincronización (opcional)**: la misma agenda en el móvil y el ordenador con un código, sin cuenta. Los datos viajan cifrados.
- **Widget para el escritorio de Windows** (con [Lively Wallpaper](https://github.com/rocksdanister/lively)): la agenda fija en un lado del escritorio. Se configura en **Ajustes → Widget para el escritorio**.
- **App instalable** que funciona sin conexión.

## Cómo instalarla

La agenda se instala desde el navegador, sin pasar por ninguna tienda de apps. Una vez instalada, se abre con su propio icono y funciona sin conexión.

### Android (móvil o tablet)
1. Abre **Chrome** y entra en **luciamelerof.github.io/agenda-demo**
2. Toca **Ajustes** (abajo a la derecha) → **Instalar** → **Instalar**.
3. Si no aparece el botón: toca **⋮** (arriba a la derecha) → **Añadir a pantalla de inicio** → **Instalar**.

### iPhone o iPad
1. Abre **Safari** (tiene que ser Safari) y entra en **luciamelerof.github.io/agenda-demo**
2. Toca **Compartir** (el cuadrado con una flecha hacia arriba).
3. Baja y toca **Añadir a pantalla de inicio** → **Añadir**.

### Ordenador con Windows, Mac o Linux
- **Chrome:** entra en la web y pulsa el icono de instalar de la barra de direcciones (un monitor con una flecha). También en **⋮ → Transmitir, guardar y compartir → Instalar página como aplicación**.
- **Edge:** **⋯ → Aplicaciones → Instalar este sitio como una aplicación**.
- **Safari en Mac (macOS 14 o posterior):** **Archivo → Añadir al Dock**.
- **Firefox:** no permite instalar webs como apps; guárdala en marcadores (`Ctrl+D` o `⌘D`).

Para tenerla siempre a mano en Windows: clic derecho en su icono de la barra de tareas → **Anclar a la barra de tareas**.

### Importante
Lo que apuntes se guarda **en ese dispositivo**. Haz de vez en cuando **Ajustes → Guardar copia**, o activa la **sincronización** para tener la misma agenda en el móvil y en el ordenador. En una ventana de incógnito se borra todo al cerrarla.

La guía en PDF explica la instalación paso a paso, el widget y la seguridad.

## Privacidad

- Sin cuentas, sin publicidad, sin estadísticas de uso y sin cookies.
- Las tareas se guardan en el navegador de cada dispositivo (localStorage).
- Solo sale algo del dispositivo si tú lo activas:
  - **Sincronización**: se cifra en tu dispositivo con tu código (AES-256) antes de enviarse a un Cloudflare Worker, que guarda un bloque ilegible.
  - **Actividad de GitHub**: se pide a la API pública de GitHub con el usuario que escribas.
  - **Añadir a Google Calendar**: abre la web de Google con esa tarea.
- Política de seguridad de contenido (CSP) estricta: solo código de la propia web.

## Estructura

```
index.html · widget.html · manifest.webmanifest · sw.js
css/      variables · base · layout (móvil primero) · components · widget
js/       un módulo por responsabilidad; main.js (agenda) y widget.js (widget) los conectan
data/festivos/AAAA.json   festivos nacionales y por comunidad
assets/   fuentes recortadas al español e iconos Lucide
icons/    icono, favicon, imagen para compartir y exportar.html (genera los PNG)
guia/     guía de uso (HTML imprimible y PDF)
servidor/ código del Cloudflare Worker de la sincronización (no se publica en la web)
docs/     capturas para este README
```

Tecnologías: HTML, CSS y JavaScript sin frameworks ni paso de build; service worker para usarla sin conexión; Cloudflare Workers + D1 para la sincronización.

## Desarrollo

Abre la carpeta en VS Code y usa **Live Server**. Para probar en el móvil, abre `http://IP-DEL-PC:5500` en la misma wifi.

## Mantenimiento

| Cuándo | Qué hacer |
|---|---|
| Cada otoño | Crear `data/festivos/AAAA.json` del año siguiente (mismo formato) y añadirlo a `sw.js`. |
| Al añadir o quitar archivos | Actualizar `ARCHIVOS_BASE` en `sw.js` y subir `VERSION`. |

## Créditos y licencia

Fuentes: Fraunces, Instrument Sans e IBM Plex Mono (SIL OFL). Iconos: Lucide (ISC).

Código bajo licencia [MIT](LICENSE) © 2026 Lucía Melero Fernández.
