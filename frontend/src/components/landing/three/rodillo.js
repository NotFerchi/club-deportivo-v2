/**
 * Medidas del rodillo de palabras (pantalla 3, acto 1): cilindro de eje horizontal con una palabra
 * por renglón. Función pura (sin three.js) para poder probarla.
 */

/** La palabra más larga ocupa esta fracción del ancho visible (tamaño fluido, sin recortar). */
export const ANCHO_PALABRA = 0.96;
/** Tope de alto de letra en pantallas muy anchas (fracción del alto visible). */
export const ALTO_MAXIMO = 0.55;
/** Radio del rodillo en altos de letra: menos radio, más se doblan los renglones vecinos. */
export const RADIO_EN_LETRAS = 1.6;
/** Espacio libre entre renglones, en altos de letra, además del margen del lienzo de cada palabra. */
export const MARGEN_RENGLON = 0.15;

/**
 * @param {object} datos
 * @param {number} datos.anchoVisible  - ancho visible en el plano del frente del rodillo
 * @param {number} datos.altoVisible   - alto visible en ese plano
 * @param {number} datos.anchoPorGlifo - ancho del texto de la palabra más larga / alto de letra
 *                                       (ya con el estrechamiento horizontal)
 * @param {number} datos.altoPorGlifo  - alto del lienzo de una palabra / alto de letra (≥ 1)
 * @returns {{ altoGlifo: number, radio: number, separacion: number }}
 *   altoGlifo  - alto de las mayúsculas (el mismo para todas las palabras)
 *   radio      - radio del rodillo
 *   separacion - ángulo entre renglones (rad): el arco cubre el lienzo completo de una palabra
 *                más MARGEN_RENGLON, así que dos renglones nunca se tocan
 */
export function medirRodillo({ anchoVisible, altoVisible, anchoPorGlifo, altoPorGlifo }) {
  const altoGlifo = Math.min((ANCHO_PALABRA * anchoVisible) / anchoPorGlifo, ALTO_MAXIMO * altoVisible);
  const radio = altoGlifo * RADIO_EN_LETRAS;
  const separacion = (altoGlifo * (altoPorGlifo + MARGEN_RENGLON)) / radio;
  return { altoGlifo, radio, separacion };
}
