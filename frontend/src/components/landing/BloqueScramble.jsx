import React, { useEffect, useRef } from 'react';

const SIGNOS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789#%&*+/<>';
/** ms: cada letra se fija después de la anterior; cada renglón arranca un poco después. */
const POR_LETRA = 22;
const POR_RENGLON = 140;
const ANTES = 260; // ms que una letra cambia al azar antes de fijarse

/**
 * Bloque de texto de 2–3 renglones cuyas letras se "arman": al activarse, cada letra cambia al
 * azar y se fija en su lugar, de izquierda a derecha. Al desactivarse se desvanece (CSS de quien
 * lo usa, con `claseActiva`). Es decorativo: el texto para lectores va aparte.
 *
 * Props:
 *   lineas      - renglones
 *   activo      - true: se arma; false: se oculta
 *   className   - clases del contenedor
 *   claseActiva - clase que se suma mientras está activo
 */
export function BloqueScramble({ lineas, activo, className, claseActiva }) {
  const raizRef = useRef(null);

  useEffect(() => {
    if (!activo) return undefined;
    const renglones = [...raizRef.current.children];
    const inicio = performance.now();
    let raf = 0;
    const cuadro = (ahora) => {
      const t = ahora - inicio;
      let listo = true;
      renglones.forEach((renglon, r) => {
        const final = lineas[r];
        let texto = '';
        for (let i = 0; i < final.length; i++) {
          const fija = POR_RENGLON * r + POR_LETRA * i + ANTES;
          if (t >= fija || final[i] === ' ') texto += final[i];
          else {
            listo = false;
            texto += t >= fija - ANTES ? SIGNOS[Math.floor(Math.random() * SIGNOS.length)] : ' ';
          }
        }
        renglon.textContent = texto;
      });
      if (!listo) raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => {
      cancelAnimationFrame(raf);
      // Si se va a medio armar, se desvanece con el texto completo
      renglones.forEach((renglon, r) => {
        renglon.textContent = lineas[r];
      });
    };
  }, [activo, lineas]);

  return (
    <p ref={raizRef} className={activo ? `${className} ${claseActiva}` : className} aria-hidden="true">
      {lineas.map((linea) => (
        <span key={linea}>{linea}</span>
      ))}
    </p>
  );
}
