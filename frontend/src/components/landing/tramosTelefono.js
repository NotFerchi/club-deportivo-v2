import { PALABRAS_CILINDRO, VISTAS_SOCIO } from './vistasSocio';

/**
 * Reparto del scroll de la pantalla 3 (escena fijada), en tramos de 100vh:
 *   acto 1 - las palabras suben en el rodillo una a la vez y al final "ENTRA" sale por arriba
 *   acto 2 - sin texto gigante: el teléfono gira, se acerca y lo acompañan los bloques
 */
export const TRAMOS = { acto1: 5, acto2: 5 };
const FIN_ACTO1 = TRAMOS.acto1 / (TRAMOS.acto1 + TRAMOS.acto2);

/** Del acto 1, lo que tarda en llegar la última palabra al centro (el resto es su salida). */
const GIRO = 0.85;
/** Renglones que rueda el rodillo después de la última palabra: sale por arriba y se apaga. */
export const SALIDA = 2;
/** Del acto 2, la entrada del teléfono (giro y zoom) antes del primer bloque. */
const ENTRADA_ACTO2 = 0.1;
/** Parte de cada bloque en la que se ve: aparece un poco después y se va antes del siguiente. */
const BLOQUE_VISIBLE = [0.08, 0.82];

const limitar = (x) => Math.min(1, Math.max(0, x));

/** Avance con mesetas: se frena cerca de cada entero (cada palabra se queda al centro un momento). */
function conMesetas(x) {
  return x - (Math.sin(2 * Math.PI * x) / (2 * Math.PI)) * 0.75;
}

/**
 * Estado de la escena para un avance `p` (0 → 1) de la pista.
 *   palabra       - posición del rodillo: n = la palabra n al centro (fraccionaria; pasa de la
 *                   última mientras ésta sale por arriba)
 *   acto2         - 0 → 1 dentro del acto 2 (0 durante el acto 1)
 *   bloque        - bloque del acto 2 que toca (−1 antes del primero)
 *   bloqueVisible - bloque que se ve ahora (−1 entre bloques y en el acto 1)
 *   vista         - captura que muestra el teléfono (índice de VISTAS_SOCIO)
 */
export function leerTramo(p) {
  const ultima = PALABRAS_CILINDRO.length - 1;
  if (p < FIN_ACTO1) {
    const a = limitar(p / FIN_ACTO1);
    const palabra = conMesetas(limitar(a / GIRO) * ultima) + limitar((a - GIRO) / (1 - GIRO)) * SALIDA;
    return {
      palabra,
      acto2: 0,
      bloque: -1,
      bloqueVisible: -1,
      vista: PALABRAS_CILINDRO[Math.min(ultima, Math.round(palabra))].vista,
    };
  }
  const acto2 = limitar((p - FIN_ACTO1) / (1 - FIN_ACTO1));
  const enBloques = (acto2 - ENTRADA_ACTO2) / (1 - ENTRADA_ACTO2);
  const total = VISTAS_SOCIO.length;
  const bloque = enBloques < 0 ? -1 : Math.min(total - 1, Math.floor(enBloques * total));
  const dentro = enBloques * total - bloque;
  const visible = bloque >= 0 && (dentro >= BLOQUE_VISIBLE[0] && (dentro <= BLOQUE_VISIBLE[1] || bloque === total - 1));
  return {
    palabra: ultima + SALIDA,
    acto2,
    bloque,
    bloqueVisible: visible ? bloque : -1,
    vista: bloque >= 0 ? bloque : PALABRAS_CILINDRO[ultima].vista,
  };
}
