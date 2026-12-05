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
 *   logotipo   - true: termina en el logotipo "athlety"; false: se queda en la última palabra
 *   color / colorAsentado - tokens CSS de las partículas en vuelo y ya asentadas
 *   ajustePorPalabra - cada palabra con su propio tamaño (útil si la última es una frase)
 *   peso       - peso de Plus Jakarta Sans (800 por defecto)
 *   maxParticulas - tope de partículas (por defecto 12 000; 4 000 con `ligero`)
 *   className  - modificador de tamaño del canvas (p. ej. titulo-vapor--seccion)
 */
export function TituloVapor({
  id,
  palabras,
  accesible,
  ligero = false,
  as: Etiqueta = 'h1',
  logotipo = true,
  color = '--sky-300',
  colorAsentado = null,
  ajustePorPalabra = false,
  peso = 800,
  maxParticulas = null,
  className = '',
}) {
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
      imagenFinal: logotipo ? { src: brand.logos.wordmark.blanco, proporcion: PROPORCION_WORDMARK } : null,
      color: leerToken(color, '#7dd3fc'),
      colorAsentado: colorAsentado ? leerToken(colorAsentado, '#0f2146') : null,
      ajustePorPalabra,
      peso,
      maxParticulas: maxParticulas ?? (ligero ? 4000 : 12000),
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
  }, [palabras, ligero, logotipo, color, colorAsentado, ajustePorPalabra, peso, maxParticulas]);

  return (
    <div ref={raizRef} className={`titulo-vapor ${className}`.trim()}>
      <Etiqueta id={id} className="titulo-vapor__texto">{accesible}</Etiqueta>
      <canvas ref={lienzoRef} className="titulo-vapor__lienzo" aria-hidden="true" />
      <span ref={finalRef} className="titulo-vapor__final" aria-hidden="true" />
    </div>
  );
}

export default TituloVapor;
