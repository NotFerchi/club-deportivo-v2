import React, { useEffect, useRef } from 'react';
import { brand } from '../../../config/brand';
import { leerToken } from '../leerToken';
import { crearMotorVapor } from './motorVapor';
import './TituloVapor.css';

/** Proporción (ancho / alto) del viewBox de assets/brand/athlety-wordmark-blanco.svg */
export const PROPORCION_WORDMARK = 3142.1 / 875.1;

/**
 * Título con efecto vapor: cicla `palabras` y termina en el logotipo "athlety". Cuando las
 * partículas se asientan, el logotipo sólido aparece encima con un fade y el canvas se apaga.
 * El <h1> real queda para lectores de pantalla (el canvas es decorativo). Si el navegador no
 * da contexto 2D, el <h1> se vuelve visible.
 *
 * Props:
 *   id         - id del <h1> (para aria-labelledby de la sección)
 *   palabras   - palabras antes del logotipo
 *   accesible  - texto del <h1> para lectores de pantalla
 *   ligero     - menos partículas (celular)
 *   as         - etiqueta del texto accesible (default h1; p. ej. "p" si ya hay un h1)
 */
export function TituloVapor({ id, palabras, accesible, ligero = false, as: Etiqueta = 'h1' }) {
  const raizRef = useRef(null);
  const lienzoRef = useRef(null);
  const finalRef = useRef(null);

  useEffect(() => {
    const raiz = raizRef.current;
    const lienzo = lienzoRef.current;
    const final = finalRef.current;
    if (!raiz || !lienzo || !final) return undefined;

    const motor = crearMotorVapor(lienzo, {
      palabras,
      imagenFinal: { src: brand.logos.wordmark.blanco, proporcion: PROPORCION_WORDMARK },
      color: leerToken('--sky-300', '#7dd3fc'),
      maxParticulas: ligero ? 4000 : 12000,
      alTerminar: (rect) => {
        if (!rect) return;
        final.style.setProperty('--final-x', `${rect.x}px`);
        final.style.setProperty('--final-y', `${rect.y}px`);
        final.style.setProperty('--final-ancho', `${rect.ancho}px`);
        final.style.setProperty('--final-alto', `${rect.alto}px`);
        raiz.classList.add('titulo-vapor--final');
      },
    });
    if (!motor) {
      raiz.classList.add('titulo-vapor--sin-canvas');
      return undefined;
    }
    return () => {
      motor.destruir();
      raiz.classList.remove('titulo-vapor--final');
    };
  }, [palabras, ligero]);

  return (
    <div ref={raizRef} className="titulo-vapor">
      <Etiqueta id={id} className="titulo-vapor__texto">{accesible}</Etiqueta>
      <canvas ref={lienzoRef} className="titulo-vapor__lienzo" aria-hidden="true" />
      <span ref={finalRef} className="titulo-vapor__final" aria-hidden="true" />
    </div>
  );
}

export default TituloVapor;
