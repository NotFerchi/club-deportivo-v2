import React, { useEffect, useState } from 'react';
import { brand } from '../../config/brand';
import { Button } from '../ui';
import { irASeccion } from './scroll/scrollSuave';
import './LandingNav.css';

export const ENLACES_NAV = [
  { id: 'plataforma', texto: 'Plataforma' },
  { id: 'modulos', texto: 'Módulos' },
  { id: 'para-clubes', texto: 'Para clubes' },
  { id: 'contacto', texto: 'Contacto' },
];

/** A partir de cuántos px de scroll la píldora se compacta (solo símbolo, menos aire). */
const UMBRAL_COMPACTA = 48;

/**
 * Navegación de la landing: píldora de vidrio centrada arriba.
 * Los enlaces bajan a su sección con irASeccion (Lenis si está activo) y le pasan el foco.
 */
export function LandingNav({ onIniciarSesion }) {
  const [compacta, setCompacta] = useState(false);

  useEffect(() => {
    const alHacerScroll = () => setCompacta(window.scrollY > UMBRAL_COMPACTA);
    alHacerScroll();
    window.addEventListener('scroll', alHacerScroll, { passive: true });
    return () => window.removeEventListener('scroll', alHacerScroll);
  }, []);

  const irA = (evento, id) => {
    evento.preventDefault();
    irASeccion(id);
  };

  return (
    <header className={`landing-nav${compacta ? ' landing-nav--compacta' : ''}`}>
      <nav className="landing-nav__pildora" aria-label="Principal">
        <a href="#inicio" className="landing-nav__logo" onClick={(e) => irA(e, 'inicio')}>
          <img src={brand.logos.principalA.logotipo.blanco} alt={brand.nombre} className="landing-nav__logotipo" />
          <img src={brand.logos.principalA.simbolo.blanco} alt="" aria-hidden="true" className="landing-nav__simbolo" />
        </a>
        <ul className="landing-nav__enlaces">
          {ENLACES_NAV.map((enlace) => (
            <li key={enlace.id}>
              <a href={`#${enlace.id}`} className="landing-nav__enlace" onClick={(e) => irA(e, enlace.id)}>
                {enlace.texto}
              </a>
            </li>
          ))}
        </ul>
        <Button variant="soft" onClick={onIniciarSesion}>Iniciar sesión</Button>
      </nav>
    </header>
  );
}

export default LandingNav;
