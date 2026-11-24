import React, { useRef } from 'react';
import objetoBalon from '../../assets/img/landing/objeto-balon.webp';
import objetoGallito from '../../assets/img/landing/objeto-gallito.webp';
import objetoRaqueta from '../../assets/img/landing/objeto-raqueta.webp';
import objetoTenis from '../../assets/img/landing/objeto-tenis.webp';
import { useEnVista } from './hooks/useEnVista';
import { TituloMascara } from './TituloMascara';
import { TituloVapor } from './vapor/TituloVapor';
import './PortalVapor.css';

/** Ciclo del vapor: tres verbos y se queda en la frase (el "\n" la parte en dos renglones). */
export const PALABRAS_PORTAL = ['Reserva.', 'Entrena.', 'Compite.', 'Todo tu club,\nen un solo lugar.'];
export const FRASE_PORTAL = 'Todo tu club, en un solo lugar.';

/** La frase de dos renglones necesita más puntos que una palabra para leerse firme en salones con luz. */
const PARTICULAS = { escritorio: 26000, celular: 6000 };

/**
 * Objetos del hero asomando por los bordes (renders WebP de los mismos modelos, fondo
 * transparente): dan continuidad con la pantalla 1 sin otro canvas WebGL.
 */
const OBJETOS = [
  { src: objetoTenis, clase: 'tenis' },
  { src: objetoRaqueta, clase: 'raqueta' },
  { src: objetoGallito, clase: 'gallito' },
  { src: objetoBalon, clase: 'balon' },
];

/**
 * 2 · "Todo tu club" (#experiencia): fondo claro (se presenta en salones con mucha luz) que sube
 * como cortina sobre el hero. Título con efecto vapor: partículas celestes que se asientan en
 * navy, ciclando Reserva → Entrena → Compite y quedándose en la frase.
 *   completo / celular - vapor (26 000 / 6 000 partículas), arranca al entrar en vista
 *   reducido           - la frase fija, sin partículas
 */
export function PortalVapor({ reducido, ligero }) {
  const vaporRef = useRef(null);
  const montarVapor = useEnVista(vaporRef, { margen: '0px 0px -35% 0px', unaVez: true });
  const conVapor = !reducido && montarVapor;

  return (
    <section id="experiencia" tabIndex={-1} aria-labelledby="portal-titulo" className="landing-seccion landing-cortina portal">
      {OBJETOS.map((o) => (
        <img key={o.clase} src={o.src} alt="" aria-hidden="true" className={`portal__objeto portal__objeto--${o.clase}`} />
      ))}

      <div className="portal__marco">
        <div ref={vaporRef} className="portal__titulo">
          {conVapor ? (
            <TituloVapor
              id="portal-titulo"
              as="h2"
              palabras={PALABRAS_PORTAL}
              accesible={FRASE_PORTAL}
              ligero={ligero}
              logotipo={false}
              color="--sky-500"
              colorAsentado="--navy-900"
              ajustePorPalabra
              peso={700}
              maxParticulas={ligero ? PARTICULAS.celular : PARTICULAS.escritorio}
              className="titulo-vapor--seccion"
            />
          ) : (
            // Movimiento reducido: la frase fija. Antes de montar el vapor, solo para lectores.
            <h2 id="portal-titulo" className={reducido ? 'portal__frase' : 'landing-sr'}>
              {FRASE_PORTAL}
            </h2>
          )}
        </div>

        <TituloMascara
          as="p"
          lineas={['Aparta canchas, inscríbete a clases y torneos,', 'entra con tu QR y revisa tu cuenta desde el celular.']}
          className="portal__bajada"
        />
      </div>
    </section>
  );
}

export default PortalVapor;
