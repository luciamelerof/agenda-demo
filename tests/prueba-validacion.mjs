// tests/prueba-validacion.mjs — Prueba de la validación de datos y de las fechas.
//
// Qué prueba:
//   · esFechaReal / esHoraValida (js/fechas.js)
//   · validarEntradas (js/almacenamiento.js): REPARA antes que DESCARTAR
//       - solo se descarta si falta id, tipo, título o una fecha real
//       - limite/completadaEn/hora no válidos → null; actualizada no válida → 1970
//       - actualizada/creada en otro formato ISO → se normalizan a '…Z'
//       - ids repetidos → se queda la más reciente
//   · cargarEntradas con datos creados por la propia app → idénticos, sin copia dañada
//   · cargarEntradas con una fecha imposible → se descarta, copia dañada y aviso
//   · leerEventosICS (js/ics.js): fechas u horas imposibles se saltan y se cuentan
//   · hoyISO cerca de medianoche y en los cambios de hora de Madrid
// Todo se repite con varias zonas horarias del dispositivo (TZ): el resultado
// tiene que ser el mismo en todas.
//
// Cómo se ejecuta (desde la raíz del proyecto, Node 20 o superior, sin dependencias):
//   node tests/prueba-validacion.mjs
// No usa la red: localStorage y window son dobles en memoria.
// Sale con código 1 si falla algún caso.

import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ZONAS = ['Europe/Madrid', 'America/Los_Angeles', 'Pacific/Kiritimati', 'UTC'];
const este = fileURLToPath(import.meta.url);

// --- Proceso principal: lanza la prueba una vez por zona horaria --------------
if (!process.env.PRUEBA_TZ) {
  let fallan = 0;
  for (const zona of ZONAS) {
    const r = spawnSync(process.execPath, [este], { env: { ...process.env, TZ: zona, PRUEBA_TZ: zona }, encoding: 'utf8' });
    console.log(`\n=== Zona del dispositivo: ${zona} ===\n${r.stdout}${r.stderr}`);
    if (r.status !== 0) fallan++;
  }
  console.log(fallan ? `${fallan} zona(s) con fallos.` : 'Todos los casos pasan en todas las zonas.');
  process.exit(fallan ? 1 : 0);
}

// --- Proceso hijo: los casos -------------------------------------------------
// Prueba de que la zona se aplica de verdad (si no, las pasadas serían iguales)
console.log(`(zona aplicada: ${Intl.DateTimeFormat().resolvedOptions().timeZone}, desfase ${new Date('2026-12-03T12:00:00Z').getTimezoneOffset()} min)`);
const raiz = path.resolve(path.dirname(este), '..');
const mod = (f) => import(pathToFileURL(path.join(raiz, 'js', f)).href);

const almacen = new Map();
globalThis.localStorage = {
  getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
  setItem: (k, v) => almacen.set(k, String(v)),
  removeItem: (k) => almacen.delete(k),
};
globalThis.window = { addEventListener() {} };
const warnOriginal = console.warn;
console.warn = () => {}; // cargarEntradas avisa por consola al encontrar datos dañados

const F = await mod('fechas.js');
const A = await mod('almacenamiento.js');
const E = await mod('entradas.js');
const { entradasDeEjemplo } = await mod('ejemplos.js');
const { leerEventosICS } = await mod('ics.js');

let fallos = 0;
function caso(nombre, fallo) {
  if (fallo) fallos++;
  console.log(`${fallo ? '❌' : '✅'} ${nombre}${fallo ? ` → ${fallo}` : ''}`);
}
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copiasDanadas = () => [...almacen.keys()].filter((k) => k.startsWith('agenda-demo.copia-danada-'));

// 1. esFechaReal / esHoraValida ------------------------------------------------
{
  const reales = ['2026-12-03', '2026-03-29', '2026-10-25', '2028-02-29', '2026-12-31', '2027-01-01'];
  const falsas = ['2026-02-31', '2026-13-45', '2026-02-29', '2026-00-10', '2026-04-31', '2026-1-05', '26-12-03', '', null, 20261203, '2026-12-03T00:00'];
  const malReales = reales.filter((f) => !F.esFechaReal(f));
  const malFalsas = falsas.filter((f) => F.esFechaReal(f));
  caso('esFechaReal acepta fechas reales (incluidos 29/02/2028 y días de cambio de hora)', malReales.length && `rechaza ${malReales}`);
  caso('esFechaReal rechaza 2026-02-31, 2026-13-45, formatos raros y no-textos', malFalsas.length && `acepta ${malFalsas}`);

  const horasBuenas = ['00:00', '09:05', '23:59', '12:30'];
  const horasMalas = ['25:99', '24:00', '23:60', '9:05', '', null, '12:30:00'];
  caso('esHoraValida acepta 00:00-23:59', horasBuenas.filter((h) => !F.esHoraValida(h)).join(',') || null);
  caso('esHoraValida rechaza 25:99, 24:00, 23:60, 9:05…', horasMalas.filter((h) => F.esHoraValida(h)).join(',') || null);
}

// 2. Datos locales válidos actuales → idénticos y sin copia dañada --------------
{
  // Se crean con las funciones de la app, igual que en el móvil de cada persona
  E.borrarTodo();
  E.crearVarias(entradasDeEjemplo(F.hoyISO()));
  const t = E.crear({ tipo: 'tarea', titulo: 'Tarea con límite y hora', fecha: '2026-12-03', hora: '09:30', limite: '2026-12-10', texto: 'Notas **en negrita**' });
  E.crear({ tipo: 'entrega', titulo: 'Entrega', fecha: '2026-12-15', hora: null });
  E.crear({ tipo: 'examen', titulo: 'Examen <b>con HTML</b>', fecha: '2027-01-20', hora: '23:59' });
  const n = E.crear({ tipo: 'nota', titulo: 'Nota a borrar', fecha: '2026-03-29' });
  E.alternarHecha(t.id);
  E.mover(t.id, '2026-10-25');
  E.borrar(n.id);
  E.importarExternas([{ uid: 'moodle-1', titulo: 'Cuestionario', fecha: '2026-12-04', hora: '00:00', descripcion: '', tipo: 'examen' }], 'calendario');

  const guardado = JSON.parse(localStorage.getItem('agenda-demo.datos'));
  const antes = copiasDanadas().length;
  const cargadas = A.cargarEntradas();
  caso(`Datos creados por la app (${guardado.entradas.length} entradas) se cargan idénticos`,
    !igual(cargadas, guardado.entradas) && 'no son idénticos');
  caso('…y sin copia dañada ni aviso', (copiasDanadas().length !== antes || A.problemaDeCarga()) && 'se creó copia dañada');
}

// 3. validarEntradas: reparar antes que descartar ------------------------------
const base = (id, extra = {}) => ({
  id, tipo: 'tarea', titulo: `T ${id}`, fecha: '2026-12-03', hora: '10:00', limite: '2026-12-10', texto: '',
  completadaEn: null, borrada: false, ejemplo: false, origen: null, uidExterno: null,
  creada: '2026-12-01T10:00:00.000Z', actualizada: '2026-12-01T10:00:00.000Z', ...extra,
});
{
  const [r] = A.validarEntradas([base('a', { actualizada: 'zzz', creada: 'zzz' })]);
  caso('actualizada "zzz" → 1970-01-01T00:00:00.000Z', r?.actualizada !== '1970-01-01T00:00:00.000Z' && r?.actualizada);
  caso('creada "zzz" y actualizada mala → creada = ahora (instante válido)',
    !(r && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r.creada) && r.creada > '2020') && r?.creada);

  const [s] = A.validarEntradas([base('b', { actualizada: '2026-12-02T09:00:00-03:00', creada: 'mal' })]);
  caso('actualizada "2026-12-02T09:00:00-03:00" → "2026-12-02T12:00:00.000Z"', s?.actualizada !== '2026-12-02T12:00:00.000Z' && s?.actualizada);
  caso('creada mala → se usa la actualizada ya validada', s?.creada !== '2026-12-02T12:00:00.000Z' && s?.creada);

  const [u] = A.validarEntradas([base('c', { actualizada: '2026-12-02T10:00:00' })]);
  caso('actualizada sin zona horaria (ambigua) → 1970', u?.actualizada !== '1970-01-01T00:00:00.000Z' && u?.actualizada);
  const [v] = A.validarEntradas([base('d', { actualizada: '2026-02-31T10:00:00Z' })]);
  caso('actualizada con día imposible (31/02) → 1970', v?.actualizada !== '1970-01-01T00:00:00.000Z' && v?.actualizada);

  const [w] = A.validarEntradas([base('e', { limite: '2026-13-45', hora: '25:99', completadaEn: '2026-02-30' })]);
  caso('limite 2026-13-45 → null y la entrada se conserva', !(w && w.limite === null) && JSON.stringify(w));
  caso('hora 25:99 → null', w?.hora !== null && w?.hora);
  caso('completadaEn 2026-02-30 → null', w?.completadaEn !== null && w?.completadaEn);

  const descartes = A.validarEntradas([
    base('f', { fecha: '2026-02-31' }), base('', {}), base('g', { tipo: 'virus' }), base('h', { titulo: 7 }), null, 'x',
  ]);
  caso('Se descarta solo lo que no se puede mostrar (fecha imposible, id vacío, tipo, título)', descartes.length !== 0 && JSON.stringify(descartes));

  const texto = 'x'.repeat(50_000);
  const [x] = A.validarEntradas([base('i', { texto })]);
  caso('texto largo NO se recorta (límite pendiente de decidir)', x?.texto.length !== 50_000 && x?.texto.length);

  const dup = A.validarEntradas([
    base('uno', { titulo: 'vieja', actualizada: '2026-12-01T10:00:00.000Z' }),
    base('dos'),
    base('uno', { titulo: 'nueva', actualizada: '2026-12-02T10:00:00+01:00' }),
    base('uno', { titulo: 'mala', actualizada: 'zzz' }),
  ]);
  caso('Ids repetidos → queda la más reciente, en la posición de la primera',
    !(dup.length === 2 && dup[0].id === 'uno' && dup[0].titulo === 'nueva' && dup[1].id === 'dos') && JSON.stringify(dup.map((e) => [e.id, e.titulo])));
}

// 4. cargarEntradas con una fecha imposible → descartada, copia dañada y aviso --
{
  const buena = base('ok');
  const mala = base('mal', { fecha: '2026-02-31' });
  const reparable = base('rep', { limite: '2026-13-45' });
  const texto = JSON.stringify({ version: 1, entradas: [buena, mala, reparable] });
  localStorage.setItem('agenda-demo.datos', texto);
  const antes = copiasDanadas();
  const cargadas = A.cargarEntradas();
  const nuevas = copiasDanadas().filter((k) => !antes.includes(k));
  caso('fecha 2026-02-31 en datos locales → se descarta, el resto se carga',
    cargadas.map((e) => e.id).join(',') !== 'ok,rep' && cargadas.map((e) => e.id).join(','));
  caso('…con copia dañada exacta y aviso', !(nuevas.length === 1 && almacen.get(nuevas[0]) === texto && A.problemaDeCarga()) && `copias nuevas: ${nuevas.length}`);
}

// 5. .ics con fechas u horas imposibles ---------------------------------------------
{
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT', 'UID:1', 'SUMMARY:Buena', 'DTSTART;VALUE=DATE:20261204', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:2', 'SUMMARY:Mes 13', 'DTSTART;VALUE=DATE:20261345', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:3', 'SUMMARY:Mes 13 en UTC', 'DTSTART:20261345T100000Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:4', 'SUMMARY:Hora 25', 'DTSTART:20261204T259900', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:5', 'SUMMARY:31 de febrero', 'DTSTART:20260231T100000', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:6', 'SUMMARY:UTC justo antes de medianoche', 'DTSTART:20261203T230001Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:7', 'SUMMARY:Cambio de hora de marzo', 'DTSTART:20260328T230000Z', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:8', 'SUMMARY:Cambio de hora de octubre', 'DTSTART:20261024T220000Z', 'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const { eventos, saltados } = leerEventosICS(ics);
  const porUid = Object.fromEntries(eventos.map((e) => [e.uid, `${e.fecha} ${e.hora}`]));
  caso('.ics: 2026-13-45 (también en UTC), 25:99 y 31/02 se saltan y se cuentan (4)',
    !(saltados === 4 && eventos.length === 4 && !('2' in porUid) && !('3' in porUid)) && `saltados=${saltados}, leídos=${Object.keys(porUid)}`);
  caso('.ics: 2026-12-03 23:00:01Z → 2026-12-04 00:00 en Madrid', porUid['6'] !== '2026-12-04 00:00' && porUid['6']);
  caso('.ics: 2026-03-28 23:00Z → 2026-03-29 00:00 (invierno, +1)', porUid['7'] !== '2026-03-29 00:00' && porUid['7']);
  caso('.ics: 2026-10-24 22:00Z → 2026-10-25 00:00 (verano, +2)', porUid['8'] !== '2026-10-25 00:00' && porUid['8']);
}

// 6. hoyISO cerca de medianoche y en los cambios de hora de Madrid ------------------
{
  const DateReal = Date;
  const conAhora = (iso, funcion) => {
    const fijo = DateReal.parse(iso);
    globalThis.Date = class extends DateReal {
      constructor(...a) { if (a.length) super(...a); else super(fijo); }
      static now() { return fijo; }
    };
    try { return funcion(); } finally { globalThis.Date = DateReal; }
  };
  const momentos = [
    ['2026-12-03T22:59:59Z', '2026-12-03', '3 dic 23:59:59 en Madrid (invierno)'],
    ['2026-12-03T23:00:01Z', '2026-12-04', '4 dic 00:00:01 en Madrid (invierno)'],
    ['2026-03-28T22:59:59Z', '2026-03-28', '28 mar 23:59:59, víspera del cambio a verano'],
    ['2026-03-28T23:00:01Z', '2026-03-29', '29 mar 00:00:01, día del cambio a verano'],
    ['2026-03-29T21:59:59Z', '2026-03-29', '29 mar 23:59:59, ya en verano (+2)'],
    ['2026-03-29T22:00:01Z', '2026-03-30', '30 mar 00:00:01 (verano)'],
    ['2026-10-24T21:59:59Z', '2026-10-24', '24 oct 23:59:59, víspera del cambio a invierno'],
    ['2026-10-24T22:00:01Z', '2026-10-25', '25 oct 00:00:01, día del cambio a invierno'],
    ['2026-10-25T22:59:59Z', '2026-10-25', '25 oct 23:59:59, ya en invierno (+1)'],
    ['2026-10-25T23:00:01Z', '2026-10-26', '26 oct 00:00:01 (invierno)'],
  ];
  const mal = momentos
    .map(([instante, esperado, nombre]) => [nombre, esperado, conAhora(instante, () => F.hoyISO())])
    .filter(([, esperado, obtenido]) => esperado !== obtenido);
  caso(`hoyISO correcto en ${momentos.length} momentos alrededor de medianoche y de los cambios de hora`,
    mal.length && mal.map(([n, e, o]) => `${n}: esperaba ${e}, dio ${o}`).join('; '));
}

console.warn = warnOriginal;
console.log(fallos ? `${fallos} caso(s) fallan.` : 'Todos los casos pasan.');
process.exitCode = fallos ? 1 : 0;
