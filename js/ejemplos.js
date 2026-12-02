// ejemplos.js — Entradas de ejemplo para quien empieza con la agenda.
// Las fechas son relativas a hoy, así el ejemplo siempre "está vivo":
// hay algo hecho (el calendario ya se colorea), algo para hoy y algo próximo.
// Todas llevan `ejemplo: true` para poder borrarlas de golpe.

import { sumarDias } from './fechas.js';

export function entradasDeEjemplo(hoy) {
  const dia = (n) => sumarDias(hoy, n);
  return [
    { tipo: 'tarea', titulo: 'Hacer la colada', fecha: dia(-2), completadaEn: dia(-2) },
    { tipo: 'tarea', titulo: 'Ordenar el escritorio', fecha: dia(-1), completadaEn: dia(-1) },
    { tipo: 'tarea', titulo: 'Comprar pan', fecha: hoy, completadaEn: hoy },
    { tipo: 'tarea', titulo: 'Llamar al dentista', fecha: hoy },
    { tipo: 'tarea', titulo: 'Renovar el abono de transporte', fecha: dia(-1), limite: dia(2) },
    {
      tipo: 'nota',
      titulo: 'Planes para el finde',
      fecha: hoy,
      texto: '- ir al cine\n- **reservar** la cena del sábado',
    },
    { tipo: 'examen', titulo: 'Examen de inglés', fecha: dia(3), hora: '10:00' },
    { tipo: 'entrega', titulo: 'Entregar el trabajo de historia', fecha: dia(6) },
  ].map((e) => ({ hora: null, limite: null, texto: '', completadaEn: null, ...e, ejemplo: true }));
}
