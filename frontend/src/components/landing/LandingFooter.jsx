import React from 'react';
import { brand } from '../../config/brand';
import { CREDITOS_MODELOS } from './creditosModelos';
import { ENLACES_NAV } from './LandingNav';
import { irASeccion } from './scroll/scrollSuave';
import './LandingFooter.css';

/** Footer mínimo: logo, enlaces de la nav, aviso académico, año y créditos de los modelos 3D. */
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
        {/* Atribución de los modelos 3D del inicio, con la licencia de cada uno (los enlaces no cargan recursos) */}
        <details className="landing-footer__creditos">
          <summary>Modelos 3D: créditos de sus autores</summary>
          <ul>
            {CREDITOS_MODELOS.map((c) => (
              <li key={c.titulo}>
                «{c.titulo}» de{' '}
                <a href={c.urlAutor} target="_blank" rel="noopener noreferrer">
                  {c.autor}
                </a>
                , bajo{' '}
                <a href={c.licencia.url} target="_blank" rel="noopener noreferrer">
                  {c.licencia.nombre}
                </a>
                ; {c.cambios}.
              </li>
            ))}
          </ul>
        </details>
      </div>
    </footer>
  );
}

export default LandingFooter;
