// worker.js — Servidor de sincronización (Cloudflare Worker + base de datos D1).
//
// Es deliberadamente "tonto": guarda y devuelve un texto cifrado por cada
// agenda. No sabe qué hay dentro ni quién es nadie (no hay cuentas).
//
//   GET  /agenda/<id>   → { datos, version }  (404 si aún no existe)
//   PUT  /agenda/<id>   ← { datos, versionBase }
//        Solo guarda si versionBase coincide con la versión actual; si otro
//        dispositivo guardó antes, responde 409 con la versión actual para
//        que el navegador mezcle los cambios y lo intente de nuevo.
//
// <id> es la huella SHA-256 (64 caracteres hex) del código de sincronización.
// Necesita un "binding" de D1 llamado DB (ver servidor/esquema.sql).

// Webs que pueden usar este servidor (CORS)
const ORIGENES_PERMITIDOS = [
  'https://luciamelerof.github.io',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

const TAMANO_MAXIMO = 1_000_000; // 1 MB: de sobra para miles de entradas

export default {
  async fetch(request, env) {
    const origen = request.headers.get('Origin') ?? '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGENES_PERMITIDOS.includes(origen) ? origen : ORIGENES_PERMITIDOS[0],
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const responder = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), {
      status: estado,
      headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });

    // Pregunta previa del navegador (CORS)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const coincidencia = new URL(request.url).pathname.match(/^\/agenda\/([a-f0-9]{64})$/);
    if (!coincidencia) return responder({ error: 'Ruta no válida' }, 404);
    const id = coincidencia[1];

    try {
      if (request.method === 'GET') {
        const fila = await env.DB.prepare('SELECT datos, version FROM agendas WHERE id = ?1').bind(id).first();
        return fila ? responder(fila) : responder({ error: 'No existe' }, 404);
      }

      if (request.method === 'PUT') {
        const texto = await request.text();
        if (texto.length > TAMANO_MAXIMO) return responder({ error: 'Demasiado grande' }, 413);

        let cuerpo;
        try {
          cuerpo = JSON.parse(texto);
        } catch {
          return responder({ error: 'JSON no válido' }, 400);
        }
        if (typeof cuerpo.datos !== 'string' || !Number.isInteger(cuerpo.versionBase) || cuerpo.versionBase < 0) {
          return responder({ error: 'Faltan datos' }, 400);
        }

        // Crea la fila (versión 1) o la actualiza SOLO si nadie ha guardado entretanto
        const resultado = await env.DB.prepare(
          `INSERT INTO agendas (id, datos, version, actualizada) VALUES (?1, ?2, 1, ?3)
           ON CONFLICT(id) DO UPDATE SET
             datos = excluded.datos,
             version = agendas.version + 1,
             actualizada = excluded.actualizada
           WHERE agendas.version = ?4`,
        ).bind(id, cuerpo.datos, Date.now(), cuerpo.versionBase).run();

        const fila = await env.DB.prepare('SELECT version FROM agendas WHERE id = ?1').bind(id).first();
        if (resultado.meta.changes === 0) return responder({ error: 'Conflicto', version: fila.version }, 409);
        return responder({ version: fila.version });
      }

      return responder({ error: 'Método no permitido' }, 405);
    } catch (error) {
      return responder({ error: 'Error del servidor' }, 500);
    }
  },
};
