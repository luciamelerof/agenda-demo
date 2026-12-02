// github-actividad.js — Opcional, para quien programa: muestra en el
// calendario los días en que subiste código a GitHub ("pushes").
//
// Usa la API pública de GitHub SIN token: no hace falta cuenta ni permisos,
// pero tiene límites (60 consultas por hora por conexión y solo los últimos
// 90 días de actividad pública). Por eso se guarda el resultado 1 hora.
// GitHub ya no incluye en esta API cuántos commits lleva cada subida,
// así que se cuentan las subidas, no los commits.

import * as A from './ajustes.js';
import { crear } from './ui.js';

const CLAVE_CACHE = 'agenda-demo.github';
const UNA_HORA = 60 * 60 * 1000;
const PAGINAS = 3; // 3 × 100 eventos

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

let dias = {}; // 'AAAA-MM-DD' → { subidas: n, repos: ['agenda', ...] }

/** Valida un nombre de usuario de GitHub (letras, números y guiones). */
export function usuarioValido(usuario) {
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(usuario);
}

/**
 * Descarga (o lee de la copia de 1 hora) la actividad del usuario configurado.
 * Devuelve { ok, mensaje }.
 */
export async function cargarActividad({ forzar = false } = {}) {
  const usuario = A.leer('github');
  dias = {};
  if (!usuario) return { ok: true };

  try {
    const cache = JSON.parse(localStorage.getItem(CLAVE_CACHE) ?? 'null');
    if (!forzar && cache?.usuario === usuario && Date.now() - cache.momento < UNA_HORA) {
      dias = cache.dias;
      return { ok: true };
    }
  } catch {
    // Copia dañada: se descarga de nuevo
  }

  try {
    const eventos = [];
    for (let pagina = 1; pagina <= PAGINAS; pagina++) {
      const respuesta = await fetch(
        `https://api.github.com/users/${encodeURIComponent(usuario)}/events/public?per_page=100&page=${pagina}`,
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (respuesta.status === 404) return { ok: false, mensaje: `No existe el usuario «${usuario}» en GitHub.` };
      if (respuesta.status === 403 || respuesta.status === 429) {
        return { ok: false, mensaje: 'GitHub no deja hacer más consultas ahora. Inténtalo dentro de un rato.' };
      }
      if (!respuesta.ok) throw new Error(respuesta.status);
      const lote = await respuesta.json();
      eventos.push(...lote);
      if (lote.length < 100) break;
    }

    for (const evento of eventos) {
      if (evento.type !== 'PushEvent') continue;
      const dia = fmtDia.format(new Date(evento.created_at));
      const repo = evento.repo.name.split('/')[1] ?? evento.repo.name;
      dias[dia] ??= { subidas: 0, repos: [] };
      dias[dia].subidas++;
      if (!dias[dia].repos.includes(repo)) dias[dia].repos.push(repo);
    }

    localStorage.setItem(CLAVE_CACHE, JSON.stringify({ usuario, momento: Date.now(), dias }));
    return { ok: true };
  } catch (error) {
    console.warn('Actividad de GitHub:', error);
    return { ok: false, mensaje: 'No se ha podido consultar GitHub. Revisa la conexión.' };
  }
}

export function activa() {
  return Boolean(A.leer('github'));
}

/** Marca pequeña en el día del mes (un cuadradito de tinta). */
export function marcarDia(iso, contenedor) {
  if (dias[iso]) contenedor.append(crear('span', 'marca marca--github'));
}

export function describirDia(iso) {
  const d = dias[iso];
  return d ? `, ${d.subidas} ${d.subidas === 1 ? 'subida' : 'subidas'} a GitHub` : '';
}

/** Línea en el detalle del día: "GitHub: 3 subidas a agenda, PHP". */
export function pintarDia(iso, contenedor) {
  const d = dias[iso];
  if (!d) return;
  contenedor.append(crear('p', 'github-dia',
    `GitHub: ${d.subidas} ${d.subidas === 1 ? 'subida' : 'subidas'} a ${d.repos.join(', ')}`));
}
