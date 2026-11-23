import React from 'react';
import { brand } from '../../config/brand';
import { ENLACES_NAV } from './LandingNav';
import { irASeccion } from './scroll/scrollSuave';
import './LandingFooter.css';

/** 9 · Footer mínimo: logo, enlaces de la nav, aviso académico y año. */
export function LandingFooter() {
  const irA = (evento, id) => {
    evento.preventDefault();
    irASeccion(id);
  };
  return (
    <footer className="landing-footer">
      <div className="landing-footer__marco">
        <img src={brand.logos.principalA.logotipo.blanco} alt={brand.nombre} className="landing-footer__logo" />
        <nav aria-label="Pie de página">
          <ul className="landing-footer__enlaces">
            {ENLACES_NAV.map((e) => (
              <li key={e.id}>
                <a href={`#${e.id}`} onClick={(ev) => irA(ev, e.id)}>
                  {e.texto}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="landing-footer__aviso">
          Proyecto académico · Instituto Tecnológico de Morelia · {new Date().getFullYear()}
        </p>
      </div>
    </footer>
  );
}

export default LandingFooter;
