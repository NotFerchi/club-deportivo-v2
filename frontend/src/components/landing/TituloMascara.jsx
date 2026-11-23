import React, { useRef } from 'react';
import { useEnVista } from './hooks/useEnVista';
import './TituloMascara.css';

/**
 * Titular que aparece renglón por renglón con máscara (estilo AYOCIN): cada línea sube desde
 * abajo de su contenedor con overflow oculto, con un pequeño retraso entre líneas.
 * Con movimiento reducido las líneas aparecen sin desplazamiento.
 *
 *   <TituloMascara as="h2" lineas={['Todo tu club,', 'en la mano']} className="…" />
 */
export function TituloMascara({ lineas, as: Etiqueta = 'h2', className = '', id }) {
  const ref = useRef(null);
  const visible = useEnVista(ref, { margen: '0px 0px -15% 0px', unaVez: true });
  return (
    <Etiqueta ref={ref} id={id} className={`titulo-mascara${visible ? ' titulo-mascara--visible' : ''} ${className}`.trim()}>
      {lineas.map((linea, i) => (
        <span key={linea} className="titulo-mascara__linea">
          <span className="titulo-mascara__texto" style={{ '--i': i }}>
            {linea}
          </span>
        </span>
      ))}
    </Etiqueta>
  );
}

export default TituloMascara;
