/**
 * Tono del lienzo continuo (pantalla 2 en adelante) según el scroll. Función pura: recibe dónde
 * está cada sección y devuelve cuánto navy lleva el fondo, el texto y qué tanto se ve cada sección.
 */

/** Tono de cada sección por id: 1 = navy (por contraste), 0 = claro. Sin id conocido: claro. */
export const TONOS = {
  experiencia: 0,
  app: 0,
  modulos: 1,
  'como-funciona': 0,
  plataforma: 1,
  'para-clubes': 1,
  preguntas: 0,
  contacto: 1,
};

/**
 * Zona de cambio de tono entre una sección y la siguiente: empieza cuando el borde superior de la
 * siguiente está al 75 % del alto de la ventana y termina al 25 % (50vh de scroll).
 */
export const ZONA = { inicio: 0.75, fin: 0.25 };

/** El texto cambia de navy a blanco en este tramo del fondo (rápido, para no quedar en gris). */
const TEXTO = { desde: 0.4, hasta: 0.6 };
/** Hielo del degradado claro: sube poco a poco a lo largo de todo el recorrido. */
const HIELO = { inicio: 0.2, fin: 0.45 };

const limitar = (x) => Math.min(1, Math.max(0, x));

/**
 * @param {object}   datos
 * @param {number[]} datos.tonos  - tono de cada sección, en orden
 * @param {number[]} datos.bordes - borde superior de cada sección respecto a la ventana (px)
 * @param {number}   datos.vh     - alto de la ventana (px)
 * @param {number}   datos.avance - 0 → 1 a lo largo de todo el recorrido
 * @returns {{ fondo: number, texto: number, hielo: number, visibles: number[] }}
 *   fondo    - 0 claro → 1 navy
 *   texto    - 0 navy → 1 blanco
 *   hielo    - cuánto hielo lleva el degradado claro (0 → 1)
 *   visibles - opacidad del contenido de cada sección: en un cambio de tono, el de la que sale se
 *              apaga en la primera mitad y el de la que entra aparece cuando el fondo ya cambió
 */
export function calcularRecorrido({ tonos, bordes, vh, avance }) {
  const cambio = bordes.map((borde) => limitar((ZONA.inicio * vh - borde) / ((ZONA.inicio - ZONA.fin) * vh)));
  let fondo = tonos[0] ?? 0;
  for (let i = 1; i < tonos.length; i++) fondo += (tonos[i] - tonos[i - 1]) * cambio[i];
  const visibles = tonos.map((tono, i) => {
    const entra = i > 0 && tonos[i - 1] !== tono ? limitar((cambio[i] - 0.5) / 0.5) : 1;
    const sale = i < tonos.length - 1 && tonos[i + 1] !== tono ? 1 - limitar(cambio[i + 1] / 0.5) : 1;
    return Math.min(entra, sale);
  });
  return {
    fondo,
    texto: limitar((fondo - TEXTO.desde) / (TEXTO.hasta - TEXTO.desde)),
    hielo: HIELO.inicio + (HIELO.fin - HIELO.inicio) * limitar(avance),
    visibles,
  };
}
