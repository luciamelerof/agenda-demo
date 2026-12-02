# Agenda (demo)

Agenda sencilla pensada para el móvil: tareas, notas, exámenes y entregas, con un calendario que se colorea según las tareas que completas cada día. Los datos se guardan solo en tu dispositivo.

Web: https://luciamelerof.github.io/agenda-demo/

Versión de demostración basada en mi agenda personal (https://luciamelerof.github.io). HTML, CSS y JS vanilla, sin frameworks ni paso de build.

## Qué hace

- **Hoy**: saludo, progreso del día, tira semanal que se desliza, campo para añadir escribiendo («médico jueves 9:00») y agenda de 7 días.
- **Calendario**: mes con heatmap de tareas hechas, racha y progreso de la semana.
- **Próximos**: exámenes, entregas y tareas con fecha límite, con su cuenta atrás.
- **Entradas**: tareas, notas, exámenes y entregas. Se completan con la casilla o deslizando, y se mueven con «Mover a…».
- **Ajustes**: nombre, tema, instalar, festivos por comunidad, Google Calendar, importar un calendario, copias de seguridad y actividad de GitHub (opcional).
- **App instalable** que funciona sin conexión.

## Estructura

```
index.html · manifest.webmanifest · sw.js
css/   variables · base · layout (móvil primero) · components
js/    un módulo por responsabilidad; main.js los conecta
data/festivos/AAAA.json   festivos nacionales y por comunidad
assets/  fuentes recortadas al español, iconos Lucide, iconos de la app
```

## Desarrollo

Abre la carpeta en VS Code y usa **Live Server**. Para probar en el móvil, abre `http://IP-DEL-PC:5500` en la misma wifi.

## Mantenimiento

| Cuándo | Qué hacer |
|---|---|
| Cada otoño | Crear `data/festivos/AAAA.json` del año siguiente (mismo formato) y añadirlo a `sw.js`. |
| Al añadir o quitar archivos | Actualizar `ARCHIVOS_BASE` en `sw.js` y subir `VERSION`. |

## Créditos

Fuentes: Fraunces, Instrument Sans e IBM Plex Mono (SIL OFL). Iconos: Lucide (ISC).
