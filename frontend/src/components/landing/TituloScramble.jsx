import React, { useEffect, useRef } from 'react';

const SIGNOS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+/<>';
const POR_LETRA = 18; // ms: cada letra se fija después de la anterior
const ANTES = 240; // ms que una letra cambia al azar antes de fijarse

/**
 * Título cuyas letras se "arman": al activarse, cada letra cambia al azar y se fija en su lugar,
 * de izquierda a derecha y a través de todos sus segmentos (cada segmento es un <span>, así una
 * palabra puede llevar su propio estilo). Inactivo, muestra el texto completo. Mientras se arma,
 * quien lo usa debe ocultarlo a lectores de pantalla y anunciar el texto aparte.
 *
 * Props:
 *   segmentos - [{ texto, className? }]
 *   activo    - true: se arma (una vez por activación)
 *   className - clase del párrafo
 */
export function TituloScramble({ segmentos, activo, className }) {
  const raizRef = useRef(null);

  useEffect(() => {
    if (!activo) return undefined;
    const spans = [...raizRef.current.children];
    const inicio = performance.now();
    let raf = 0;
    const cuadro = (ahora) => {
      const t = ahora - inicio;
      let listo = true;
      let indice = 0;
      spans.forEach((span, s) => {
        const final = segmentos[s].texto;
        let texto = '';
        for (const letra of final) {
          const fija = POR_LETRA * indice + ANTES;
          indice += 1;
          if (t >= fija || letra === ' ') texto += letra;
          else {
            listo = false;
            texto += t >= fija - ANTES ? SIGNOS[Math.floor(Math.random() * SIGNOS.length)] : ' ';
          }
        }
        span.textContent = texto;
      });
      if (!listo) raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => {
      cancelAnimationFrame(raf);
      // Si se va a medio armar, se desvanece con el texto completo
      spans.forEach((span, s) => {
        span.textContent = segmentos[s].texto;
      });
    };
  }, [activo, segmentos]);

  return (
    <p ref={raizRef} className={className}>
      {segmentos.map((s, i) => (
        <span key={i} className={s.className}>
          {s.texto}
        </span>
      ))}
    </p>
  );
}
