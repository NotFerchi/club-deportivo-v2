import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import capturaRecepcion from '../../assets/img/landing/rol-recepcion.webp';
import capturaInstructor from '../../assets/img/landing/rol-instructor.webp';
import capturaCoordinador from '../../assets/img/landing/rol-coordinador.webp';
import capturaAdmin from '../../assets/img/landing/rol-admin.webp';
import { cargarMotorScroll } from './scroll/scrollSuave';
import { TituloMascara } from './TituloMascara';
import './ModulosPorRol.css';

/** Una tarjeta por rol: captura real de su vista (datos de demostración) y 3 beneficios. */
export const ROLES = [
  {
    rol: 'Recepción',
    resumen: 'Controla quién entra, quién sale y quién está en el club ahora mismo.',
    beneficios: ['Entradas y salidas con QR', 'Visitas y pases de un día', 'Ludoteca con aforo en tiempo real'],
    captura: { src: capturaRecepcion, alt: 'Tablero de Recepción: personas dentro, visitas activas, ludoteca y reservas del día' },
  },
  {
    rol: 'Instructor',
    resumen: 'Su agenda del día con cupos y pase de lista en un toque.',
    beneficios: ['Agenda del día y pase de lista', 'Cupo de cada clase', 'Métricas de sus clases'],
    captura: { src: capturaInstructor, alt: 'Agenda del día del instructor con clases de Yoga, Fitness y Natación y su cupo' },
  },
  {
    rol: 'Coordinación',
    resumen: 'Organiza la oferta deportiva y mide cómo la viven los socios.',
    beneficios: ['Disciplinas, clases e instructores', 'Torneos con bracket', 'Evaluación de instructores'],
    captura: { src: capturaCoordinador, alt: 'Panel de Coordinación: socios recientes, visitas activas y reservas del día' },
  },
  {
    rol: 'Administración',
    resumen: 'La vista completa del club para decidir con datos.',
    beneficios: ['Carga de socios por Excel', 'Sanciones y reportes', 'Configuración de espacios'],
    captura: { src: capturaAdmin, alt: 'Tablero ejecutivo de Administración: socios, reservas de hoy y sanciones activas' },
  },
];

function TarjetaRol({ rol }) {
  return (
    <article className="modulos__tarjeta">
      <div className="modulos__texto">
        <h3 className="modulos__rol">{rol.rol}</h3>
        <p className="modulos__resumen">{rol.resumen}</p>
        <ul className="modulos__beneficios">
          {rol.beneficios.map((b) => (
            <li key={b}>
              <Check size={16} aria-hidden="true" />
              {b}
            </li>
          ))}
        </ul>
      </div>
      <div className="modulos__captura">
        <img src={rol.captura.src} alt={rol.captura.alt} loading="lazy" decoding="async" />
      </div>
    </article>
  );
}

/**
 * 3 · Para el personal (#modulos): una tarjeta de vidrio por rol.
 * Escritorio: escena fijada; el scroll vertical desliza las tarjetas en horizontal.
 * Celular / movimiento reducido: tarjetas apiladas.
 */
export function ModulosPorRol({ completo }) {
  const contenedorRef = useRef(null);
  const pistaRef = useRef(null);

  useEffect(() => {
    if (!completo) return undefined;
    const contenedor = contenedorRef.current;
    const pista = pistaRef.current;
    let disparador = null;
    let cancelado = false;
    cargarMotorScroll().then(({ ScrollTrigger }) => {
      if (cancelado || !contenedor || !pista) return;
      disparador = ScrollTrigger.create({
        trigger: contenedor,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          const recorrido = Math.max(0, pista.scrollWidth - pista.parentElement.clientWidth);
          pista.style.transform = `translate3d(${(-progress * recorrido).toFixed(1)}px, 0, 0)`;
        },
      });
    });
    return () => {
      cancelado = true;
      disparador?.kill();
      if (pista) pista.style.transform = '';
    };
  }, [completo]);

  const encabezado = (
    <div className="modulos__encabezado">
      <span className="modulos__kicker">Para el personal</span>
      <TituloMascara id="modulos-titulo" lineas={['Cada rol,', 'su propio tablero.']} className="modulos__titular" />
    </div>
  );

  return (
    <section id="modulos" tabIndex={-1} aria-labelledby="modulos-titulo" className="landing-seccion landing-cortina modulos">
      {completo ? (
        <div ref={contenedorRef} className="modulos__horizontal" style={{ '--tarjetas': ROLES.length }}>
          <div className="modulos__escena">
            {encabezado}
            <div className="modulos__ventana">
              <div ref={pistaRef} className="modulos__pista">
                {ROLES.map((r) => (
                  <TarjetaRol key={r.rol} rol={r} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="modulos__apiladas">
          {encabezado}
          {ROLES.map((r) => (
            <TarjetaRol key={r.rol} rol={r} />
          ))}
        </div>
      )}
    </section>
  );
}

export default ModulosPorRol;
