// anadido-rapido.js — Campo fijo en "Hoy" para apuntar algo escribiendo
// normal: "médico jueves 9:00", "examen inglés 15/12", "comprar pan".
// Mientras escribes, debajo se ve lo que se va a crear.

import * as E from './entradas.js';
import * as F from './fechas.js';
import { interpretar } from './lenguaje-natural.js';
import { aviso, crear, icono } from './ui.js';

/** 'hoy', 'mañana', 'vie 4 dic' (+ ' · 10:00'). */
export function textoFecha(iso, hora, hoy = F.hoyISO()) {
  const dias = F.diasEntre(hoy, iso);
  let texto;
  if (dias === 0) texto = 'hoy';
  else if (dias === 1) texto = 'mañana';
  else texto = `${F.DIAS_CORTOS[F.diaSemana(iso)]} ${F.partes(iso).dia} ${F.mesCorto(iso)}`;
  return hora ? `${texto} · ${hora}` : texto;
}

/** Muestra en `destino` lo que se ha entendido. */
export function pintarPropuesta(destino, propuesta) {
  const tipo = E.TIPOS[propuesta.tipo];
  const chip = crear('span', `propuesta__tipo tipo--${propuesta.tipo}`);
  chip.append(icono(tipo.icono), crear('span', '', tipo.nombre));
  destino.replaceChildren(
    chip,
    crear('span', 'propuesta__titulo', propuesta.titulo),
    crear('span', 'propuesta__fecha', textoFecha(propuesta.fecha, propuesta.hora)),
  );
}

/**
 * @param {HTMLFormElement} form   formulario con un <input name="frase">
 * @param {() => string} fechaPorDefecto  día si la frase no dice ninguno
 */
export function iniciarAnadidoRapido(form, fechaPorDefecto) {
  const campo = form.elements.frase;
  const propuesta = form.querySelector('[data-rapido="propuesta"]');
  const destino = form.querySelector('[data-rapido="destino"]');

  /** "Añadir a: hoy", "Añadir a: jueves 10 dic" (el día que se usará si la frase no dice otro). */
  function actualizarDestino() {
    if (!destino) return;
    const iso = fechaPorDefecto();
    const dias = F.diasEntre(F.hoyISO(), iso);
    const nombre = dias === 0 ? 'hoy'
      : dias === 1 ? 'mañana'
        : `${F.DIAS_LARGOS[F.diaSemana(iso)]} ${F.partes(iso).dia} ${F.mesCorto(iso)}${F.partes(iso).anio !== F.partes(F.hoyISO()).anio ? ` ${F.partes(iso).anio}` : ''}`;
    destino.textContent = `Añadir a: ${nombre}`;
  }

  const entender = () => interpretar(campo.value, F.hoyISO(), fechaPorDefecto());

  campo.addEventListener('input', () => {
    const resultado = entender();
    propuesta.hidden = !resultado.titulo;
    if (resultado.titulo) pintarPropuesta(propuesta, resultado);
  });

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const resultado = entender();
    if (!resultado.titulo) return;
    const entrada = E.crear({ ...resultado, texto: '', limite: null, completadaEn: null });
    aviso(`Apuntado: ${entrada.titulo} · ${textoFecha(entrada.fecha, entrada.hora)}`, {
      accion: 'Deshacer',
      alPulsar: () => E.borrar(entrada.id),
    });
    campo.value = '';
    propuesta.hidden = true;
  });

  actualizarDestino();
  return { actualizarDestino };
}
