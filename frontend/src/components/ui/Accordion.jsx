import React from 'react';
import { ChevronDown } from 'lucide-react';
import './Accordion.css';

/**
 * Accordion - lista de preguntas que se abren y cierran (Figma: Accordion).
 *
 *   <Accordion items={[{ pregunta: '¿Qué es?', respuesta: 'Una plataforma…' }]} />
 *
 * Usa <details>/<summary> nativos: se abre con clic, Enter o Espacio y lo anuncian los
 * lectores de pantalla sin JavaScript extra. Cada elemento se abre de forma independiente.
 *
 * Props:
 *   items     - [{ pregunta, respuesta }]; respuesta puede ser texto o nodos
 *   variant   - 'claro' (default, sobre fondo claro) | 'oscuro' (vidrio sobre navy)
 *   className - clase extra; opcional
 */
export function Accordion({ items, variant = 'claro', className }) {
  const classes = ['ui-accordion', `ui-accordion--${variant === 'oscuro' ? 'oscuro' : 'claro'}`, className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes}>
      {items.map((item) => (
        <details key={item.pregunta} className="ui-accordion__item">
          <summary className="ui-accordion__pregunta">
            <span>{item.pregunta}</span>
            <ChevronDown className="ui-accordion__icono" size={20} aria-hidden="true" />
          </summary>
          <div className="ui-accordion__respuesta">{item.respuesta}</div>
        </details>
      ))}
    </div>
  );
}

export default Accordion;
