// sync.js — Sincronización entre dispositivos con un código, sin cuentas.
//
// Cómo funciona (privacidad desde el diseño):
//   1. Cada agenda tiene un CÓDIGO de 20 caracteres que solo conoce la persona.
//   2. Del código salen dos cosas, en el propio navegador:
//        · un id  = SHA-256(código)  → con él se pide la agenda al servidor
//        · una clave AES-256 (PBKDF2, 200 000 vueltas) → con ella se cifra
//   3. Al servidor solo llegan el id y los datos CIFRADOS: no puede leerlos
//      ni saber de quién son. Si se pierde el código, nadie puede recuperarlos.
//   4. Al sincronizar: se baja lo del servidor, se mezcla con lo local
//      (por cada entrada gana el cambio más reciente, campo `actualizada`)
//      y se sube el resultado.

import * as E from './entradas.js';
import { SERVIDOR_SYNC } from './config.js';
import { validarEntradas } from './almacenamiento.js';

const CLAVE = 'agenda-demo.sync';
const ALFABETO = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // sin 0/O, 1/I/L, U: no se confunden al copiarlo
const LONGITUD = 20;
const ITERACIONES = 200_000;

let estado = cargarEstado(); // { codigo, version, ultima }
let clave = null;            // CryptoKey (se calcula al usar el código)
let idRemoto = null;
let enCurso = null;          // promesa de la sincronización en marcha
const oyentes = new Set();

function cargarEstado() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? 'null') ?? {};
  } catch {
    return {};
  }
}

function guardarEstado(cambios) {
  estado = { ...estado, ...cambios };
  localStorage.setItem(CLAVE, JSON.stringify(estado));
  oyentes.forEach((f) => f(info()));
}

/** Estado para la interfaz. */
export function info() {
  return {
    disponible: Boolean(SERVIDOR_SYNC) && Boolean(crypto.subtle),
    activa: Boolean(estado.codigo),
    codigo: estado.codigo ?? null,
    ultima: estado.ultima ?? null,
    sincronizando: Boolean(enCurso),
  };
}

export function alCambiar(funcion) {
  oyentes.add(funcion);
}

// -----------------------------------------------------------------------------
// Código, id y clave
// -----------------------------------------------------------------------------

function generarCodigo() {
  const azar = crypto.getRandomValues(new Uint8Array(LONGITUD));
  return Array.from(azar, (b) => ALFABETO[b % ALFABETO.length]).join('');
}

/** 'ABCD-EFGH-…' para leerlo y copiarlo mejor. */
export function codigoLegible(codigo) {
  return codigo.match(/.{1,4}/g).join('-');
}

/** Acepta el código con guiones, espacios o minúsculas. Devuelve null si no vale. */
export function normalizarCodigo(texto) {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (limpio.length !== LONGITUD || [...limpio].some((c) => !ALFABETO.includes(c))) return null;
  return limpio;
}

const codificador = new TextEncoder();
const aHex = (bufer) => Array.from(new Uint8Array(bufer), (b) => b.toString(16).padStart(2, '0')).join('');
const deBase64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

async function prepararCodigo(codigo) {
  idRemoto = aHex(await crypto.subtle.digest('SHA-256', codificador.encode(`agenda-demo:id:${codigo}`)));
  const material = await crypto.subtle.importKey('raw', codificador.encode(codigo), 'PBKDF2', false, ['deriveKey']);
  clave = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: codificador.encode('agenda-demo:clave'), iterations: ITERACIONES, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Cifra con AES-GCM. Resultado: base64( iv (12 bytes) + datos cifrados ). */
async function cifrar(objeto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, clave, codificador.encode(JSON.stringify(objeto)),
  ));
  const todo = new Uint8Array(iv.length + cifrado.length);
  todo.set(iv);
  todo.set(cifrado, iv.length);
  // En trozos, para no desbordar la pila con agendas grandes
  let binario = '';
  for (let i = 0; i < todo.length; i += 0x8000) binario += String.fromCharCode(...todo.subarray(i, i + 0x8000));
  return btoa(binario);
}

async function descifrar(texto) {
  const todo = deBase64(texto);
  const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.slice(0, 12) }, clave, todo.slice(12));
  return JSON.parse(new TextDecoder().decode(plano));
}

// -----------------------------------------------------------------------------
// Servidor
// -----------------------------------------------------------------------------

async function bajar() {
  const respuesta = await fetch(`${SERVIDOR_SYNC}/agenda/${idRemoto}`, { cache: 'no-store' });
  if (respuesta.status === 404) return { entradas: [], version: 0 };
  if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}`);
  const cuerpo = await respuesta.json().catch(() => null);
  const { datos, version } = cuerpo ?? {};
  // La versión decide si hay conflicto al subir: si no es un entero ≥ 0, no se sigue
  if (typeof datos !== 'string' || !Number.isInteger(version) || version < 0) {
    throw new Error('Los datos sincronizados están dañados. No se ha cambiado nada.');
  }
  let objeto;
  try {
    objeto = await descifrar(datos);
  } catch {
    throw new Error('No se han podido leer los datos. ¿El código es correcto?');
  }
  // Lo que llega de fuera no es de fiar (aunque venga cifrado con nuestra clave):
  // se valida igual que una copia de seguridad. Si no vale, se lanza un error
  // y sincronizar() no sube nada, así que no se sobrescribe el servidor.
  if (!objeto || !Array.isArray(objeto.entradas)) {
    throw new Error('Los datos sincronizados están dañados. No se ha cambiado nada.');
  }
  const entradas = validarEntradas(objeto.entradas);
  if (objeto.entradas.length > 0 && entradas.length === 0) {
    throw new Error('Los datos sincronizados están dañados: no hay ninguna entrada que se pueda leer. No se ha cambiado nada.');
  }
  const descartadas = objeto.entradas.length - entradas.length;
  if (descartadas > 0) console.warn(`Sincronización: se han descartado ${descartadas} entradas mal formadas.`);
  return { entradas, version };
}

async function subir(entradas, versionBase) {
  const respuesta = await fetch(`${SERVIDOR_SYNC}/agenda/${idRemoto}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ datos: await cifrar({ entradas }), versionBase }),
  });
  if (respuesta.status === 409) return { conflicto: true };
  if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}`);
  return { version: (await respuesta.json()).version };
}

// -----------------------------------------------------------------------------
// Mezcla: por cada entrada gana la versión cambiada más recientemente
// -----------------------------------------------------------------------------

export function mezclar(locales, remotas) {
  const porId = new Map();
  for (const e of [...remotas, ...locales]) {
    const actual = porId.get(e.id);
    if (!actual || e.actualizada > actual.actualizada) porId.set(e.id, e);
  }
  return [...porId.values()];
}

const huella = (lista) => JSON.stringify([...lista].sort((a, b) => a.id.localeCompare(b.id)));

// -----------------------------------------------------------------------------
// Sincronizar
// -----------------------------------------------------------------------------

/**
 * Baja, mezcla y sube. Si otro dispositivo guardó a la vez (409), repite.
 * Nunca se ejecutan dos a la vez.
 */
export function sincronizar() {
  if (!estado.codigo || !info().disponible) return Promise.resolve({ ok: false });
  if (enCurso) return enCurso;

  enCurso = (async () => {
    try {
      if (!clave) await prepararCodigo(estado.codigo);
      for (let intento = 0; intento < 3; intento++) {
        const remoto = await bajar();
        const locales = E.paraCopia();
        const mezcla = mezclar(locales, remoto.entradas);

        // Lo que haya cambiado fuera se guarda aquí (sin volver a disparar la sincronización)
        if (huella(mezcla) !== huella(locales)) E.reemplazarTodas(mezcla, { origen: 'sync' });

        // Y si el servidor no lo tiene todo, se sube
        if (huella(mezcla) === huella(remoto.entradas) && remoto.version > 0) {
          guardarEstado({ version: remoto.version, ultima: new Date().toISOString() });
          return { ok: true };
        }
        const resultado = await subir(mezcla, remoto.version);
        if (!resultado.conflicto) {
          guardarEstado({ version: resultado.version, ultima: new Date().toISOString() });
          return { ok: true };
        }
      }
      return { ok: false, mensaje: 'Hay muchos cambios a la vez. Se volverá a intentar en un momento.' };
    } catch (error) {
      console.warn('Sincronización:', error);
      const mensaje = navigator.onLine ? error.message : 'Sin conexión: se sincronizará al volver.';
      return { ok: false, mensaje };
    } finally {
      enCurso = null;
      oyentes.forEach((f) => f(info()));
    }
  })();
  oyentes.forEach((f) => f(info()));
  return enCurso;
}

/** Activa la sincronización con un código nuevo. Sube lo que hay en este dispositivo. */
export async function activarNueva() {
  const codigo = generarCodigo();
  await prepararCodigo(codigo);
  guardarEstado({ codigo, version: 0, ultima: null });
  return sincronizar();
}

/** Se une a una agenda que ya existe (el código viene de otro dispositivo). */
export async function unirse(codigoEscrito) {
  const codigo = normalizarCodigo(codigoEscrito);
  if (!codigo) return { ok: false, mensaje: 'El código no es válido: son 20 letras y números.' };
  await prepararCodigo(codigo);
  try {
    const remoto = await bajar();
    if (remoto.version === 0) return { ok: false, mensaje: 'No hay ninguna agenda con ese código.' };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  guardarEstado({ codigo, version: 0, ultima: null });
  return sincronizar();
}

/**
 * Usa el código que llega en el enlace del widget (#sync=...). Si ya es el
 * mismo, no hace nada. No comprueba el servidor: la primera sincronización
 * baja los datos y, si el código no existiera, simplemente crearía uno vacío.
 */
export async function usarCodigoDelEnlace(codigoEscrito) {
  const codigo = normalizarCodigo(codigoEscrito ?? '');
  if (!codigo || codigo === estado.codigo) return;
  await prepararCodigo(codigo);
  guardarEstado({ codigo, version: 0, ultima: null });
}

/** Deja de sincronizar en ESTE dispositivo (los datos se quedan aquí y en el servidor). */
export function desactivar() {
  clave = null;
  idRemoto = null;
  localStorage.removeItem(CLAVE);
  estado = {};
  oyentes.forEach((f) => f(info()));
}

// -----------------------------------------------------------------------------
// Sincronización automática
// -----------------------------------------------------------------------------

let temporizador = null;

/** Cuándo se sincroniza sola: al abrir, al cambiar algo (2 s después),
 *  al volver a la app, al recuperar conexión y cada `cadaMs` (5 minutos;
 *  el widget usa menos, porque en Lively nunca "vuelve" a la pestaña). */
export function iniciarAutomatica({ cadaMs = 5 * 60_000 } = {}) {
  if (!info().disponible) return;
  E.suscribir(({ origen } = {}) => {
    if (origen === 'sync' || !estado.codigo) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(sincronizar, 2000);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sincronizar();
  });
  window.addEventListener('online', () => sincronizar());
  setInterval(() => {
    if (!document.hidden) sincronizar();
  }, cadaMs);
  sincronizar();
}
