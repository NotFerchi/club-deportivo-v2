import React, { useEffect, useRef } from 'react';
import { leerToken } from '../leerToken';
import { crearMotorVapor } from './motorVapor';
import './TituloVapor.css';

/**
 * Título con efecto vapor: cicla `palabras` y se queda en la última.
 * El <h1> real queda para lectores de pantalla (el canvas es decorativo). Si el navegador no
 * da contexto 2D, el <h1> se vuelve visible.
 *
 * Props:
 *   id         - id del <h1> (para aria-labelledby de la sección)
 *   palabras   - palabras en orden; la última se queda fija
 *   accesible  - texto del <h1> para lectores de pantalla
 *   ligero     - menos partículas (celular)
 */
export function TituloVapor({ id, palabras, accesible, ligero = false }) {
  const lienzoRef = useRef(null);

  useEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo) return undefined;
    const motor = crearMotorVapor(lienzo, {
      palabras,
      color: leerToken('--sky-300', '#7dd3fc'),
      maxParticulas: ligero ? 1600 : 4800,
    });
    if (!motor) {
      lienzo.parentElement?.classList.add('titulo-vapor--sin-canvas');
      return undefined;
    }
    return () => motor.destruir();
  }, [palabras, ligero]);

  return (
    <div className="titulo-vapor">
      <h1 id={id} className="titulo-vapor__texto">{accesible}</h1>
      <canvas ref={lienzoRef} className="titulo-vapor__lienzo" aria-hidden="true" />
    </div>
  );
}

export default TituloVapor;
