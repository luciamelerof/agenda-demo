// festivos.js — Festivos nacionales y, si se elige, los de una comunidad.
// Lee data/festivos/AAAA.json (uno por año). Para añadir un año nuevo basta
// con crear su archivo con la misma forma: { nacional: {...}, andalucia: {...} }.

import * as A from './ajustes.js';
import { crear } from './ui.js';

let porAnio = {}; // { 2026: { nacional: {...}, andalucia: {...}, comunidades: {...} } }

/** Carga los años indicados. Si falta alguno, simplemente no hay festivos ese año. */
export async function cargarFestivos(anios) {
  await Promise.all(anios.map(async (anio) => {
    try {
      const respuesta = await fetch(`data/festivos/${anio}.json`, { cache: 'no-cache' });
      if (respuesta.ok) porAnio[anio] = await respuesta.json();
    } catch {
      // Sin conexión y sin copia guardada: sin festivos
    }
  }));
}

/** Comunidades disponibles: { andalucia: 'Andalucía', ... } */
export function comunidades() {
  const primero = Object.values(porAnio)[0];
  return primero?.comunidades ?? {};
}

/** Nombre del festivo de ese día, o null. */
export function festivo(iso) {
  const datos = porAnio[Number(iso.slice(0, 4))];
  if (!datos) return null;
  const comunidad = A.leer('comunidad');
  return datos.nacional?.[iso] ?? (comunidad ? datos[comunidad]?.[iso] : null) ?? null;
}

/** Clase para el fondo del día en el mes y en la tira. */
export function decorarFestivo(iso, boton) {
  if (festivo(iso)) boton.classList.add('es-festivo');
}

/** Nombre del festivo dentro del día (agenda y detalle). */
export function pintarFestivo(iso, contenedor) {
  const nombre = festivo(iso);
  if (nombre) contenedor.append(crear('p', 'festivo-nombre', `Festivo: ${nombre}`));
}

export function describirFestivo(iso) {
  const nombre = festivo(iso);
  return nombre ? `, festivo: ${nombre}` : '';
}
