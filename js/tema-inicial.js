// tema-inicial.js — Aplica el tema guardado ANTES de pintar la página, para
// evitar un parpadeo. Es un script normal (no módulo) y va en el <head>.
// Está en un archivo aparte porque la política de seguridad no permite scripts
// escritos dentro del HTML.
try {
  const tema = localStorage.getItem('agenda-demo.tema');
  if (tema === 'light' || tema === 'dark') document.documentElement.dataset.theme = tema;
} catch (e) {
  // Sin localStorage se usa el tema del sistema
}
