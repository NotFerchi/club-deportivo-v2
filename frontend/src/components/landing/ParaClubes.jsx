import React from 'react';
import { brand } from '../../config/brand';
import { Button } from '../ui';
import { TituloMascara } from './TituloMascara';
import './ParaClubes.css';

/** Clubes ficticios (sin marcas reales): iniciales sobre el color de su área. */
const CLUBES = [
  { iniciales: 'CN', nombre: 'Club Náutico del Lago (ficticio)', area: 'reservas' },
  { iniciales: 'PP', nombre: 'Pádel Punto Norte (ficticio)', area: 'torneos' },
  { iniciales: 'AA', nombre: 'Academia Acuática Delfín (ficticio)', area: 'clases' },
  { iniciales: 'F7', nombre: 'Fútbol 7 La Loma (ficticio)', area: 'accesos' },
  { iniciales: 'CT', nombre: 'Club de Tenis Arboleda (ficticio)', area: 'ludoteca' },
  { iniciales: 'CD', nombre: 'Centro Deportivo Oriente (ficticio)', area: 'reservas' },
];

const TIPOS = ['Clubes deportivos', 'Canchas de pádel y fútbol', 'Escuelas de natación', 'Centros deportivos'];

/**
 * 6 · Para clubes y canchas (#para-clubes): visión multiclub. El símbolo de Athlety al centro
 * con clubes ficticios orbitando (CSS 3D; sin órbita con movimiento reducido).
 * Aquí vive "Agenda una demo" para dueños de club (el hero es el portal del socio).
 */
export function ParaClubes({ onAgendarDemo }) {
  return (
    <section id="para-clubes" tabIndex={-1} aria-labelledby="clubes-titulo" className="landing-seccion landing-cortina clubes">
      <div className="clubes__marco">
        <div className="clubes__texto">
          <span className="clubes__kicker">Visión</span>
          <TituloMascara id="clubes-titulo" lineas={['Una plataforma,', 'muchos clubes.']} className="clubes__titular" />
          <p className="clubes__lead">
            Athlety nace en un club, pero está pensada para crecer: la misma base puede servir a clubes
            deportivos, canchas de pádel y fútbol, escuelas de natación y centros deportivos.
          </p>
          <ul className="clubes__tipos">
            {TIPOS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="clubes__nota">Visión de la plataforma: hoy Athlety opera un club a la vez.</p>
          <div className="clubes__accion">
            <Button variant="sky" onClick={onAgendarDemo}>Agenda una demo</Button>
          </div>
        </div>

        <div className="clubes__orbita" aria-hidden="true">
          <img className="clubes__centro" src={brand.logos.principalA.simbolo.blanco} alt="" />
          <div className="clubes__anillo">
            {CLUBES.map((c, i) => (
              <span key={c.iniciales} className="clubes__satelite" style={{ '--i': i, '--n': CLUBES.length }}>
                <span className={`clubes__insignia clubes__insignia--${c.area}`} title={c.nombre}>
                  {c.iniciales}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ParaClubes;
