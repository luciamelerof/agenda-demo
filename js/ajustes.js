// ajustes.js — Preferencias de la persona (nombre, bienvenida, copias...).
// Se guardan aparte de las entradas, en su propia clave de localStorage.

const CLAVE = 'agenda-demo.ajustes';

const POR_DEFECTO = {
  nombre: '',
  bienvenidaVista: false,
  primeraVisita: null,   // 'AAAA-MM-DD'
  ultimaCopia: null,     // fecha y hora ISO de la última copia de seguridad
  recordarCopiaDesde: null, // 'AAAA-MM-DD': "Más tarde" pospone el aviso hasta ese día
  comunidad: null,       // clave de la comunidad para los festivos ('andalucia'...) o null
  github: null,          // usuario de GitHub (opcional) para ver su actividad
};

let ajustes = cargar();
const suscriptores = new Set();

function cargar() {
  try {
    return { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(CLAVE) ?? '{}') };
  } catch {
    return { ...POR_DEFECTO };
  }
}

export function leer(clave) {
  return ajustes[clave];
}

/** Cambia uno o varios ajustes, los guarda y avisa. */
export function cambiar(cambios) {
  ajustes = { ...ajustes, ...cambios };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(ajustes));
  } catch {
    // Sin localStorage los ajustes duran hasta recargar
  }
  suscriptores.forEach((f) => f(ajustes));
}

export function suscribir(funcion) {
  suscriptores.add(funcion);
}
