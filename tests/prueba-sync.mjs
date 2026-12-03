// tests/prueba-sync.mjs — Prueba de la sincronización con un servidor simulado.
//
// Qué prueba: que js/sync.js valida lo que baja del servidor antes de mezclarlo
// (bug 1 de la auditoría). Ejecuta sincronizar() de verdad, con un fetch falso
// que hace de servidor (cifra igual que sync.js) y apunta cada subida (PUT):
//   · entradas válidas → se mezclan y se suben como siempre
//   · entradas sin id o con tipo desconocido → se descartan, el resto se mezcla
//   · entradas que no son un array / objeto null → error legible, sin subir nada
//   · todas inválidas → error legible, sin subir nada
//   · título de 500 caracteres → se recorta a 200
//   · título con HTML → se guarda como texto literal
//   · datos que no se descifran → "¿El código es correcto?", sin subir nada
//   · version del servidor que no es un entero ≥ 0 → error legible, sin subir nada
//   · mezcla: actualizada no válida pierde; otro formato ISO se normaliza y compara bien
//   · entradas descartadas → copia exacta "agenda-demo.copia-danada-sync-…" y aviso;
//     una sola copia aunque haya reintentos por 409; sin copia nueva si las
//     descartadas son las mismas (también tras recargar); con el almacenamiento
//     lleno la sincronización termina y se avisa sin prometer una copia
//
// Cómo se ejecuta (desde la raíz del proyecto, Node 20 o superior, sin dependencias):
//   node tests/prueba-sync.mjs
// No usa la red: localStorage, window, navigator y fetch son dobles en memoria.
// Sale con código 1 si falla algún caso.

import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mod = (f) => import(pathToFileURL(path.join(raiz, 'js', f)).href);

// --- Dobles del navegador -----------------------------------------------------
const almacen = new Map();
let almacenLleno = false; // simula QuotaExceededError al guardar copias aparte
globalThis.localStorage = {
  getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
  setItem: (k, v) => {
    if (almacenLleno && k.startsWith('agenda-demo.copia-danada-')) throw new Error('QuotaExceededError');
    almacen.set(k, String(v));
  },
  removeItem: (k) => almacen.delete(k),
  get length() { return almacen.size; },
  key: (i) => [...almacen.keys()][i] ?? null,
};
const copiasSync = () => [...almacen.keys()].filter((k) => k.startsWith('agenda-demo.copia-danada-sync-'));
globalThis.window = { addEventListener() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const avisos = [];
const warnOriginal = console.warn;
console.warn = (...a) => avisos.push(a.map(String).join(' '));

// --- Servidor simulado ----------------------------------------------------------
const { SERVIDOR_SYNC } = await mod('config.js');
let respuestaGET = null; // { datos, version }
let puts = [];
let gets = 0;
let conflictosPendientes = 0; // cuántas subidas responden 409 (otro dispositivo guardó a la vez)
globalThis.fetch = async (url, opciones = {}) => {
  if (!String(url).startsWith(`${SERVIDOR_SYNC}/`)) throw new Error(`URL inesperada: ${url}`);
  if (opciones.method === 'PUT') {
    puts.push(JSON.parse(opciones.body));
    if (conflictosPendientes > 0) {
      conflictosPendientes--;
      return { ok: false, status: 409, json: async () => ({}) };
    }
    return { ok: true, status: 200, json: async () => ({ version: respuestaGET.version + 1 }) };
  }
  gets++;
  return { ok: true, status: 200, json: async () => respuestaGET };
};

// Cifra igual que sync.js (misma derivación) para fabricar respuestas del servidor
const CODIGO = 'ABCDEFGHJKMNPQRSTVWX';
const cod = new TextEncoder();
const material = await crypto.subtle.importKey('raw', cod.encode(CODIGO), 'PBKDF2', false, ['deriveKey']);
const clave = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt: cod.encode('agenda-demo:clave'), iterations: 200_000, hash: 'SHA-256' },
  material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function cifrar(objeto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, cod.encode(JSON.stringify(objeto))));
  return Buffer.concat([iv, c]).toString('base64');
}

// --- Módulos reales -------------------------------------------------------------
const S = await mod('sync.js');
const E = await mod('entradas.js');
const avisosUI = []; // lo que la página y el widget mostrarían con aviso()
S.alAvisar((m) => avisosUI.push(m));

const entrada = (id, extra = {}) => ({
  id, tipo: 'tarea', titulo: `Tarea ${id}`, fecha: '2026-12-03', hora: null, limite: null, texto: '',
  completadaEn: null, borrada: false, ejemplo: false, origen: null, uidExterno: null,
  creada: '2026-12-01T10:00:00.000Z', actualizada: '2026-12-01T10:00:00.000Z', ...extra,
});
const LOCAL = entrada('local-1');
let fallos = 0;

function informar(nombre, fallo) {
  if (fallo) fallos++;
  console.log(`${fallo ? '❌' : '✅'} ${nombre}${fallo ? ` → ${fallo}` : ''}`);
}

async function escenario(nombre, objetoRemoto, comprobar,
  { locales = [LOCAL], version = 5, conflictos = 0, sync = S } = {}) {
  E.reemplazarTodas(locales, { origen: 'sync' });
  await sync.usarCodigoDelEnlace(CODIGO);
  respuestaGET = { datos: await cifrar(objetoRemoto), version };
  puts = [];
  gets = 0;
  conflictosPendientes = conflictos;
  avisos.length = 0;
  avisosUI.length = 0;
  const copiasAntes = copiasSync();
  let fallo;
  try {
    const resultado = await sync.sincronizar();
    const copiasNuevas = copiasSync().filter((k) => !copiasAntes.includes(k));
    fallo = comprobar({ resultado, puts, gets, locales: E.paraCopia(), avisos, avisosUI, copiasNuevas });
  } catch (error) {
    fallo = `excepción: ${error.stack}`;
  }
  informar(nombre, fallo);
}

await escenario('Remoto con entradas válidas', { entradas: [entrada('r-1'), entrada('r-2')] },
  ({ resultado, puts, locales }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    const ids = locales.map((e) => e.id).sort().join(',');
    if (ids !== 'local-1,r-1,r-2') return `mezcla incorrecta: ${ids}`;
    if (puts.length !== 1) return 'esperaba 1 subida (la entrada local)';
  });

await escenario('Entrada sin id y entrada con tipo desconocido se descartan',
  { entradas: [entrada('r-1'), { ...entrada('x'), id: undefined }, entrada('r-3', { tipo: 'virus' })] },
  ({ resultado, locales, avisos }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    const ids = locales.map((e) => e.id).sort().join(',');
    if (ids !== 'local-1,r-1') return `mezcla incorrecta: ${ids}`;
    if (!avisos.some((a) => a.includes('descartado 2'))) return 'falta el console.warn con 2 descartadas';
  });

await escenario('entradas: "hola" (no es un array) → error, sin subir', { entradas: 'hola' },
  ({ resultado, puts, locales }) => {
    if (resultado.ok) return 'debería fallar';
    if (!/dañados/.test(resultado.mensaje)) return `mensaje: ${resultado.mensaje}`;
    if (puts.length) return 'se llamó a subir()';
    if (locales.length !== 1 || locales[0].id !== 'local-1') return 'cambió lo local';
  });

await escenario('Objeto remoto null → error, sin subir', null,
  ({ resultado, puts }) => {
    if (resultado.ok || !/dañados/.test(resultado.mensaje) || puts.length) return JSON.stringify(resultado);
  });

await escenario('Todas inválidas → error legible, sin subir',
  { entradas: [{ id: 1 }, 'texto', null, { ...entrada('z'), fecha: 'ayer' }] },
  ({ resultado, puts, locales }) => {
    if (resultado.ok) return 'debería fallar';
    if (!/ninguna entrada/.test(resultado.mensaje)) return `mensaje: ${resultado.mensaje}`;
    if (puts.length) return 'se llamó a subir()';
    if (locales.length !== 1) return 'cambió lo local';
  });

await escenario('Remoto vacío ({ entradas: [] }) sigue funcionando', { entradas: [] },
  ({ resultado, puts }) => { if (!resultado.ok || puts.length !== 1) return JSON.stringify(resultado); });

await escenario('Título de 500 caracteres se recorta a 200', { entradas: [entrada('r-largo', { titulo: 'a'.repeat(500) })] },
  ({ locales }) => {
    const e = locales.find((x) => x.id === 'r-largo');
    if (!e) return 'no llegó';
    if (e.titulo.length !== 200) return `longitud ${e.titulo.length}`;
  });

const XSS = '<img src=x onerror=alert(1)>';
await escenario('Título con HTML se guarda como texto literal', { entradas: [entrada('r-xss', { titulo: XSS })] },
  ({ locales }) => {
    const e = locales.find((x) => x.id === 'r-xss');
    if (!e || e.titulo !== XSS) return 'no llegó intacto';
  });

// version del servidor que no es un entero ≥ 0 → error controlado, 0 subidas
for (const version of ['abc', -1, 1.5, null]) {
  await escenario(`version ${JSON.stringify(version)} del servidor → error, sin subir`, { entradas: [entrada('r-1')] },
    ({ resultado, puts, locales }) => {
      if (resultado.ok) return 'debería fallar';
      if (!/dañados/.test(resultado.mensaje)) return `mensaje: ${resultado.mensaje}`;
      if (puts.length) return 'se llamó a subir()';
      if (locales.length !== 1) return 'cambió lo local';
    }, { version });
}

// Mezcla: una actualizada no válida pierde siempre; otro formato ISO se compara bien
const LOCAL_V = entrada('comun', { titulo: 'local', actualizada: '2026-12-02T11:00:00.000Z' });
await escenario('actualizada "zzz" en el remoto → 1970, gana la versión local válida',
  { entradas: [entrada('comun', { titulo: 'remota', actualizada: 'zzz' })] },
  ({ resultado, locales }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    const e = locales.find((x) => x.id === 'comun');
    if (e?.titulo !== 'local') return `ganó: ${e?.titulo}`;
  }, { locales: [LOCAL_V] });

// 09:00-03:00 = 12:00Z, más reciente que 11:00Z. Comparando el texto sin normalizar
// ('…T09' < '…T11') ganaría la local por error.
await escenario('actualizada "2026-12-02T09:00:00-03:00" en el remoto → se normaliza y gana (es más reciente)',
  { entradas: [entrada('comun', { titulo: 'remota', actualizada: '2026-12-02T09:00:00-03:00' })] },
  ({ resultado, locales }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    const e = locales.find((x) => x.id === 'comun');
    if (e?.titulo !== 'remota') return `ganó: ${e?.titulo}`;
    if (e.actualizada !== '2026-12-02T12:00:00.000Z') return `sin normalizar: ${e.actualizada}`;
  }, { locales: [LOCAL_V] });

// --- Copia aparte de las entradas descartadas -------------------------------------
const AVISO_COPIA = 'Algunas entradas sincronizadas estaban dañadas. Hemos guardado una copia aparte y la agenda sigue con el resto.';
const AVISO_SIN_COPIA = 'Algunas entradas sincronizadas estaban dañadas y no se ha podido guardar una copia. La agenda sigue con el resto.';

const remotoA = { entradas: [entrada('va-1'), entrada('mala-a', { tipo: 'virus' }), entrada('va-2')] };
await escenario('1 inválida y 2 válidas → 1 copia exacta con las 3, aviso, se mezclan las 2 y se sube', remotoA,
  ({ resultado, puts, locales, avisos, avisosUI, copiasNuevas }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length !== 1) return `copias nuevas: ${copiasNuevas.length}`;
    if (almacen.get(copiasNuevas[0]) !== JSON.stringify(remotoA)) return 'la copia no es exacta';
    if (avisosUI.length !== 1 || avisosUI[0] !== AVISO_COPIA) return `avisos: ${JSON.stringify(avisosUI)}`;
    if (!avisos.some((a) => a.includes('descartado 1'))) return 'falta el console.warn';
    const ids = locales.map((e) => e.id).sort().join(',');
    if (ids !== 'local-1,va-1,va-2') return `mezcla: ${ids}`;
    if (puts.length !== 1 || puts[0].versionBase !== 5) return `subidas: ${puts.length}`;
  });

const remotoB = { entradas: [entrada('vb-1'), entrada('mala-b', { fecha: '2026-02-31' })] };
await escenario('2 reintentos por 409 → 3 bajadas y 3 subidas, pero 1 sola copia y 1 aviso', remotoB,
  ({ resultado, puts, gets, avisosUI, copiasNuevas }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (gets !== 3 || puts.length !== 3) return `bajadas ${gets}, subidas ${puts.length}`;
    if (copiasNuevas.length !== 1) return `copias nuevas: ${copiasNuevas.length}`;
    if (avisosUI.length !== 1) return `avisos: ${avisosUI.length}`;
  }, { conflictos: 2 });

await escenario('Remoto sin descartadas → ni copia ni aviso', { entradas: [entrada('vc-1'), entrada('vc-2')] },
  ({ resultado, avisosUI, copiasNuevas }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length || avisosUI.length) return `copias ${copiasNuevas.length}, avisos ${avisosUI.length}`;
  });

// Otro dispositivo edita una entrada válida, pero vuelve a subir la misma entrada mala
const remotoB2 = { entradas: [entrada('vb-1', { titulo: 'editada en otro dispositivo' }), entrada('otra-valida'), remotoB.entradas[1]] };
await escenario('Mismas descartadas con una entrada válida distinta → sin copia nueva ni aviso (console.warn sí)', remotoB2,
  ({ resultado, avisos, avisosUI, copiasNuevas, locales }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length || avisosUI.length) return `copias ${copiasNuevas.length}, avisos ${avisosUI.length}`;
    if (!avisos.some((a) => a.includes('descartado 1'))) return 'falta el console.warn';
    if (locales.find((e) => e.id === 'vb-1')?.titulo !== 'editada en otro dispositivo') return 'no se mezcló la edición';
  });

// Tras recargar la página (módulo nuevo, sin memoria): se compara con la copia guardada
const S2 = await import(`${pathToFileURL(path.join(raiz, 'js', 'sync.js')).href}?recarga`);
S2.alAvisar((m) => avisosUI.push(m));
await escenario('…y tras recargar la página: se compara con la última copia guardada, sin copia nueva', remotoB2,
  ({ resultado, avisosUI, copiasNuevas }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length || avisosUI.length) return `copias ${copiasNuevas.length}, avisos ${avisosUI.length}`;
  }, { sync: S2 });

// Poda: de las copias de sincronización solo queda la última; las de datos locales, nunca se tocan
const COPIA_LOCAL = 'agenda-demo.copia-danada-2026-12-01T10-00-00-000Z';
almacen.set(COPIA_LOCAL, '{"version":1,"entradas":["copia local de la persona"]}');
const remotoP1 = { entradas: [entrada('vp-1'), entrada('mala-p1', { tipo: 'x' })] };
const remotoP2 = { entradas: [entrada('vp-1'), entrada('mala-p2', { tipo: 'y' })] };
await escenario('Poda (1/2): primera sincronización con descartadas', remotoP1, () => null, { sync: S2 });
await escenario('Poda (2/2): descartadas distintas → queda 1 sola copia -sync-, la más reciente', remotoP2,
  ({ resultado, copiasNuevas, avisosUI }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    const todas = copiasSync();
    if (todas.length !== 1) return `copias -sync- en total: ${todas.length}`;
    if (todas[0] !== copiasNuevas[0] || almacen.get(todas[0]) !== JSON.stringify(remotoP2)) return 'no es la más reciente';
    if (avisosUI.length !== 1) return `avisos: ${avisosUI.length}`;
  }, { sync: S2 });
informar('…y la copia de datos locales dañados no se poda', almacen.get(COPIA_LOCAL) === undefined && 'se borró la copia local');

almacenLleno = true;
const remotoE ={ entradas: [entrada('ve-1'), entrada('', { titulo: 'sin id' })] };
await escenario('localStorage lleno al guardar la copia → la sincronización termina y se avisa (sin prometer copia)', remotoE,
  ({ resultado, puts, avisosUI, copiasNuevas, locales }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length) return 'se guardó una copia';
    // Si la nueva no cabe, la anterior NO se borra
    const quedan = copiasSync();
    if (quedan.length !== 1 || almacen.get(quedan[0]) !== JSON.stringify(remotoP2)) return 'se borró la copia anterior';
    if (almacen.get(COPIA_LOCAL) === undefined) return 'se borró la copia local';
    if (avisosUI.length !== 1 || avisosUI[0] !== AVISO_SIN_COPIA) return `avisos: ${JSON.stringify(avisosUI)}`;
    if (puts.length !== 1 || !locales.some((e) => e.id === 've-1')) return 'no se mezcló o no se subió';
  }, { sync: S2 });
await escenario('…y en la siguiente sincronización no se repite el aviso', remotoE,
  ({ resultado, avisosUI }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (avisosUI.length) return `avisos repetidos: ${avisosUI.length}`;
  }, { sync: S2 });
almacenLleno = false;

// Tope de 1 MB: la copia no se guarda (ni se recorta), se avisa y la anterior se conserva
const anteriorAlTope = copiasSync();
const remotoG = { entradas: [entrada('vg-1', { texto: 'x'.repeat(1024 * 1024) }), entrada('mala-g', { tipo: 'z' })] };
await escenario('Copia de más de 1 MB → no se guarda, se avisa sin prometer copia y la anterior se conserva', remotoG,
  ({ resultado, avisosUI, copiasNuevas }) => {
    if (!resultado.ok) return `no ok: ${resultado.mensaje}`;
    if (copiasNuevas.length) return 'se guardó la copia';
    if (avisosUI.length !== 1 || avisosUI[0] !== AVISO_SIN_COPIA) return `avisos: ${JSON.stringify(avisosUI)}`;
    const quedan = copiasSync();
    if (quedan.length !== 1 || quedan[0] !== anteriorAlTope[0]) return 'se borró la copia anterior';
  });

// Código incorrecto: sigue saliendo el mensaje de siempre
E.reemplazarTodas([LOCAL], { origen: 'sync' });
respuestaGET = { datos: Buffer.from('basura-que-no-se-descifra-0123456789').toString('base64'), version: 5 };
puts = [];
const r = await S.sincronizar();
informar('Datos que no se descifran → "¿El código es correcto?", sin subir',
  !r.ok && /código es correcto/.test(r.mensaje) && !puts.length ? null : JSON.stringify(r));

console.warn = warnOriginal;
console.log(fallos ? `\n${fallos} caso(s) fallan.` : '\nTodos los casos pasan.');
process.exitCode = fallos ? 1 : 0;
