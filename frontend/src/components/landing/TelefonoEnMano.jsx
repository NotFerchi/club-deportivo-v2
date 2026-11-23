import React from 'react';
import './TelefonoEnMano.css';

/**
 * Teléfono sostenido en la mano (ilustración SVG propia: palma y dedos detrás del teléfono,
 * pulgar al frente; navy con brillo de vidrio). La pantalla muestra capturas reales.
 *
 * Cambio de pantalla: la captura que sale se va con un barrido diagonal (clip-path) y la
 * nueva entra con un leve zoom (1.06 → 1) y desenfoque que se aclara.
 *
 * Props:
 *   capturas - [{ src, alt }]
 *   indice   - captura visible
 *   anterior - captura que está saliendo (o null)
 */
export function TelefonoEnMano({ capturas, indice, anterior = null }) {
  return (
    <div className="tem">
      {/* Palma y dedos (detrás del teléfono) */}
      <svg className="tem__mano" viewBox="0 0 340 640" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="tem-piel-atras" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="tem__tono-claro" />
            <stop offset="1" className="tem__tono-oscuro" />
          </linearGradient>
          {/* La palma se desvanece hacia abajo (sin corte al final del dibujo) */}
          <linearGradient id="tem-palma" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="tem__tono-claro" />
            <stop offset="0.55" className="tem__tono-oscuro" />
            <stop offset="1" className="tem__tono-oscuro tem__tono-transparente" />
          </linearGradient>
        </defs>
        {/* Palma y muñeca, saliendo por abajo a la derecha */}
        <path
          className="tem__palma"
          fill="url(#tem-palma)"
          d="M150 640 C160 560 178 500 214 470 C246 444 292 432 318 452 C336 466 340 500 340 540 L340 640 Z"
        />
        {/* Cuatro dedos que abrazan el borde derecho del teléfono */}
        {[300, 350, 398, 444].map((y, i) => (
          <rect
            key={y}
            className="tem__piel tem__dedo"
            fill="url(#tem-piel-atras)"
            x={262}
            y={y}
            width={60 - i * 3}
            height={40}
            rx={20}
            transform={`rotate(-8 ${292} ${y + 20})`}
          />
        ))}
      </svg>

      <div className="tem__telefono">
        <div className="tem__pantalla">
          {capturas.map((c, i) => {
            const estado = i === indice ? ' tem__captura--activa' : i === anterior ? ' tem__captura--saliendo' : '';
            return (
              <img
                key={c.src}
                src={c.src}
                alt={i === indice ? c.alt : ''}
                aria-hidden={i === indice ? undefined : 'true'}
                className={`tem__captura${estado}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            );
          })}
        </div>
        <span className="tem__isla" aria-hidden="true" />
        <span className="tem__reflejo" aria-hidden="true" />
      </div>

      {/* Pulgar (al frente, sobre el borde izquierdo) */}
      <svg className="tem__mano tem__mano--frente" viewBox="0 0 340 640" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="tem-piel-frente" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" className="tem__tono-oscuro" />
            <stop offset="1" className="tem__tono-claro" />
          </linearGradient>
        </defs>
        {/* El pulgar solo apoya la punta sobre el marco: no tapa la pantalla */}
        <rect
          className="tem__piel"
          fill="url(#tem-piel-frente)"
          x={-20}
          y={455}
          width={100}
          height={46}
          rx={23}
          transform="rotate(-40 30 478)"
        />
        <path className="tem__brillo" d="M2 470 C18 452 36 438 56 428" />
      </svg>
    </div>
  );
}

export default TelefonoEnMano;
