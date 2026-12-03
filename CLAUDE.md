# CLAUDE.md — agenda-demo

## Tu papel
Actúa como desarrollador senior y mentor. Trabajo con una estudiante de 2º DAW (sabe Java, PHP, BD, HTML/CSS y está aprendiendo JavaScript; le interesan el backend y la ciberseguridad).
- Guíame paso a paso: dime qué vamos a hacer, por qué y en qué orden.
- Explica cada cambio de forma breve y clara: qué hace, por qué se hace así y qué concepto de JS, web o seguridad hay detrás. Sin rollos: de 2 a 5 líneas por cambio.
- Sugiere mejoras cuando las veas, pero no las apliques sin permiso.
- Sé honesto: si algo que te pido es mala idea, dímelo y propón una alternativa mejor.
- Responde siempre en español.

## El proyecto
Agenda web para personas no informáticas, pensada sobre todo para el móvil.
- URL: https://luciamelerof.github.io/agenda-demo/ (GitHub Pages, repo agenda-demo).
- Stack: HTML, CSS y JavaScript vanilla con módulos ES. Sin frameworks, sin build y sin backend por ahora (fase 4: Supabase, ver docs/ROADMAP.md). No añadas dependencias sin preguntarme.
- Datos: localStorage, solo en el dispositivo de cada usuario. Clave agenda-demo:data, esquema { version, tasks: [] }. Todo el acceso a los datos pasa por storage.js.
- Funciones: tareas por día (añadir, editar, completar, borrar con "Deshacer"), heatmap de tareas completadas, Exportar/Importar en JSON, modo widget (?widget=1) para Lively Wallpaper en Windows, PWA (manifest + service worker, funciona sin conexión), guía de uso en PDF (guia/) e iconos SVG (icons/).
- Estética: agenda de papel / planner editorial. No debe parecer "hecha por IA". No cambies el diseño sin preguntarme.

## Reglas técnicas (obligatorias)
- Seguridad: nunca uses innerHTML con datos del usuario (usa textContent o createElement). Respeta la CSP: sin scripts ni estilos inline y sin recursos externos, CDNs ni analíticas. Valida todo lo que escribe el usuario y todo lo que se importa.
- Fechas: fecha local en formato YYYY-MM-DD mediante las utilidades del proyecto. Nunca uses toISOString() para los días (zona horaria de Madrid).
- Estado: una única fuente de verdad (state.selectedDate, storage.js). Después de cada save(), notifica el cambio para que la página y el widget se sincronicen al instante.
- Datos de los usuarios: no rompas los datos que ya tienen guardados. Si cambias el esquema, sube version y añade una migración.
- Rutas: siempre relativas, porque la app vive en /agenda-demo/.
- Accesibilidad: labels, foco visible, uso con teclado, aria-live en los avisos y contraste AA.
- Responsive: mobile-first, zonas táctiles de 44 px o más e inputs con letra de 16 px o más. El widget, legible a 300 px.
- Service worker: cada vez que cambie un archivo estático, sube la versión de la caché en sw.js.

## Cómo trabajamos
Para cada funcionalidad o arreglo:
1. Entender: repite en 1 o 2 líneas lo que he pedido. Si hay dudas, pregúntame antes de empezar.
2. Plan: dame los pasos, los archivos afectados y los riesgos. Espera mi OK.
3. Implementar: cambios mínimos, de uno en uno, con una explicación breve de cada uno.
4. Verificar: prueba lo que has hecho (funcionalidad, recarga, fechas, sincronización con el widget, XSS, consola sin errores, responsive) y dame el resultado como ✅/❌. Si algo falla, corrígelo antes de seguir.
5. Revisión: haz una revisión de código y de seguridad de los cambios antes de darlos por buenos.
6. Cerrar: dame un resumen de lo que hemos hecho y lo que he aprendido, y propón un mensaje de commit. Los commits los hago yo desde Source Control de VS Code: no hagas commit ni push.
7. Siguiente paso: sugiere 1 a 3 mejoras o funcionalidades, con su prioridad, y pregúntame cuál quiero.

Usa las capacidades de ECC (planificación, tests, revisión y escaneo de seguridad) cuando aporten algo, y dime cuál estás usando y por qué.

## Lo que nunca debes hacer sin permiso
- Borrar archivos o reescribir archivos enteros.
- Añadir dependencias, herramientas de build o servicios externos.
- Cambiar el diseño visual, la estructura de datos o la CSP.
- Hacer commit, push o cambiar la configuración de GitHub.

## Estado del proyecto
(Actualiza esta sección al final de cada tarea, con mi permiso.)
- Fase actual: 2 · Usabilidad (sin cambio de esquema; decidido el 2026-12-03). Fase 1 cerrada el 2026-12-03 (auditoría en verde, commit 87386f1). Orden de la fase: U4/U5 (revisar qué falta) → U1 → U2 → U3 → U6 → prueba con un usuario no técnico.
- Hoja de ruta: docs/ROADMAP.md
- Última versión de la caché del SW: agenda-demo-v21 (revisado el 2026-12-03, commit b4d2c52).
- Funcionalidades terminadas: vistas Hoy, Calendario (heatmap, racha), Próximos (cuenta atrás de exámenes y entregas) y Ajustes; entradas de 4 tipos (tarea, nota, entrega, examen) con crear, editar, completar, mover y borrar con Deshacer; notas con Markdown seguro; añadir escribiendo en lenguaje natural y Ctrl+K; festivos por comunidad (2026 y 2027); exportar a .ics y a Google Calendar; importar .ics; copias de seguridad en JSON con validación y copia de datos dañados; actividad de GitHub opcional; sincronización cifrada opcional (AES-GCM + PBKDF2, Cloudflare Worker + D1 en servidor/); widget para Lively (widget.html) con tema claro/oscuro y borrado con Deshacer; PWA instalable y sin conexión; guía en PDF; iconos y exportador de PNG; despliegue con GitHub Actions.
- Diferencias entre este documento y el código: los datos están en js/almacenamiento.js (no storage.js), con la clave `agenda-demo.datos` y el esquema `{ version: 1, entradas: [] }`. El widget es widget.html, no ?widget=1. No existe state.selectedDate: el día elegido se guarda en sessionStorage (fechas.js). Hay un backend opcional (sincronización) y la CSP permite agenda-sync.luciamelerof.workers.dev y api.github.com.
- Tests: tests/prueba-sync.mjs prueba la sincronización con un servidor simulado: validación de lo remoto y que no se sube nada si los datos están dañados; version del servidor no válida; mezcla con actualizada no válida o en otro formato ISO; copia aparte y aviso cuando se descartan entradas remotas (una sola copia aunque haya reintentos por 409, sin copia nueva si las descartadas son las mismas, también tras recargar; poda: solo queda la última copia -sync- y nunca se tocan las copias de datos locales; con el almacenamiento lleno o una copia de más de 1 MB no se guarda, se avisa y se conserva la copia anterior). Se ejecuta con `node tests/prueba-sync.mjs`, sin dependencias. tests/prueba-validacion.mjs prueba validarEntradas (reparar antes que descartar, instantes normalizados, ids repetidos), la carga de datos locales, la importación de .ics y las fechas cerca de medianoche y en los cambios de hora, repetido en 4 zonas horarias. Se ejecuta con `node tests/prueba-validacion.mjs`, sin dependencias.
- Pendientes / ideas: límites de tamaño de texto e id; recortar el título a 200 al reimportar .ics (entradas.js:271); podar las copias de datos locales dañados (las de sync ya se podan); limitar los abusos en el Worker; añadir tests de Markdown; festivos de 2028 (en otoño de 2027). De la auditoría de la fase 1 (bajos): N1 botones de día de 41 px a 320 px; N2 nombre accesible de los días (WCAG 2.5.3); N3 alto del deslizador de Ajustes; N5 name en los inputs (checkbox, file, Ctrl+K); S2 negrita dentro de URLs en Markdown; S3 \u0000 en Markdown; S5 recortar el uid del .ics (junto al título); S9 anti-iframe; medir el contraste en modo oscuro.
- Nota: los riesgos del Worker (S1 límite de peticiones, S6 sal fija y datos antiguos) no se arreglan: la sincronización se sustituye por Supabase en la fase 4.
- Bugs conocidos: (1) La mezcla de la sincronización depende del reloj de cada dispositivo (gana el `actualizada` más reciente): si un reloj va mal, se pueden perder cambios. (2) El despliegue publica toda la raíz salvo servidor/ (también CLAUDE.md, tests/ y los archivos sueltos si se suben a git); hay que excluir tests/ del despliegue.
