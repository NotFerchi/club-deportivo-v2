import React, { useEffect, useRef, useState } from 'react';
import capturaRecepcion from '../../assets/img/landing/rol-recepcion.webp';
import capturaInstructor from '../../assets/img/landing/rol-instructor.webp';
import capturaCoordinador from '../../assets/img/landing/rol-coordinador.webp';
import capturaAdmin from '../../assets/img/landing/rol-admin.webp';
import { cargarMotorScroll } from './scroll/scrollSuave';
import { TituloMascara } from './TituloMascara';
import './ModulosPorRol.css';

/** Dominio que se muestra en la barra de la ventana de cada captura (solo texto decorativo). */
export const DOMINIO_VENTANA = 'athlety.app';

/**
 * Una tarjeta por rol: etiqueta en el color de su área, título y descripción, y la captura real de
 * su vista (datos de demostración, 1440×900) completa dentro de una ventana de navegador.
 */
export const ROLES = [
  {
    rol: 'Recepción',
    ruta: 'recepcion',
    area: 'accesos',
    titulo: 'Quién entra, quién sale y quién está.',
    descripcion: 'Entradas y salidas con QR, visitas y pases de un día, y la ludoteca con su aforo en tiempo real.',
    captura: { src: capturaRecepcion, alt: 'Tablero de Recepción: personas dentro, visitas activas, ludoteca y reservas del día' },
  },
  {
    rol: 'Instructor',
    ruta: 'instructor',
    area: 'clases',
    titulo: 'Su agenda del día, en un toque.',
    descripcion: 'El cupo de cada clase, el pase de lista y las métricas de sus clases.',
    captura: { src: capturaInstructor, alt: 'Agenda del día del instructor con clases de Yoga, Fitness y Natación y su cupo' },
  },
  {
    rol: 'Coordinador',
    ruta: 'coordinador',
    area: 'torneos',
    titulo: 'La oferta deportiva, organizada.',
    descripcion: 'Disciplinas, clases, instructores y torneos con bracket, más la evaluación de los socios.',
    captura: { src: capturaCoordinador, alt: 'Panel de Coordinación: socios recientes, visitas activas y reservas del día' },
  },
  {
    rol: 'Administración',
    ruta: 'admin',
    area: 'reservas',
    titulo: 'La vista completa del club.',
    descripcion: 'Carga de socios por Excel, sanciones, reportes y espacios, para decidir con datos.',
    captura: { src: capturaAdmin, alt: 'Tablero ejecutivo de Administración: socios, reservas de hoy y sanciones activas' },
  },
];

/**
 * Tarjeta que quedó `atras` lugares atrás: se encoge (0.92 la primera, luego 0.07 por nivel), se
 * asoma arriba (40 px la primera, luego 12 px más por nivel) y se oscurece.
 */
const PILA = { escalaPrimera: 0.92, escalaPorNivel: 0.07, asomo: 40, asomoPorNivel: 12, sombra: 0.5 };

const dosCifras = (n) => String(n).padStart(2, '0');
const TOTAL = dosCifras(ROLES.length);

function TarjetaRol({ rol, indice }) {
  // Alterna el lado: texto a la izquierda en las pares, a la derecha en las impares
  const lado = indice % 2 === 0 ? 'texto-izquierda' : 'texto-derecha';
  return (
    <article
      className={`modulos__tarjeta modulos__tarjeta--${rol.area} modulos__tarjeta--${lado}`}
      aria-labelledby={`modulos-rol-${indice}`}
    >
      <span className="modulos__contador" aria-hidden="true">{`${dosCifras(indice + 1)} / ${TOTAL}`}</span>
      <div className="modulos__texto">
        <p className="modulos__etiqueta" id={`modulos-rol-${indice}`}>
          {`${dosCifras(indice + 1)}. ${rol.rol}`}
        </p>
        <h3 className="modulos__titulo">{rol.titulo}</h3>
        <p className="modulos__descripcion">{rol.descripcion}</p>
      </div>
      <figure className="modulos__ventana">
        <div className="modulos__barra-ventana" aria-hidden="true">
          <span className="modulos__puntos">
            <span />
            <span />
            <span />
          </span>
          <span className="modulos__url">{`${DOMINIO_VENTANA}/${rol.ruta}`}</span>
        </div>
        <img className="modulos__captura" src={rol.captura.src} alt={rol.captura.alt} loading="lazy" decoding="async" />
      </figure>
      {/* Se oscurece al quedar detrás de la siguiente (lo anima el scroll stack) */}
      <div className="modulos__sombra" aria-hidden="true" />
    </article>
  );
}

/**
 * 3 · Para el personal (#modulos): scroll stack. En escritorio la sección queda fijada y cada
 * tarjeta nueva sube y tapa a la anterior, que se encoge, se oscurece y se asoma arriba (GSAP con
 * scrub). Celular / movimiento reducido: tarjetas apiladas normales, sin pin.
 */
export function ModulosPorRol({ completo }) {
  const contenedorRef = useRef(null);
  const barraRef = useRef(null);
  const [actual, setActual] = useState(0);

  useEffect(() => {
    if (!completo) return undefined;
    const contenedor = contenedorRef.current;
    let linea = null;
    let cancelado = false;
    cargarMotorScroll().then(({ gsap }) => {
      if (cancelado || !contenedor) return;
      const tarjetas = gsap.utils.toArray('.modulos__tarjeta', contenedor);
      const sombras = tarjetas.map((t) => t.querySelector('.modulos__sombra'));
      const n = tarjetas.length;
      gsap.set(tarjetas.slice(1), { yPercent: 115 });
      linea = gsap.timeline({
        defaults: { ease: 'none', duration: 1 },
        scrollTrigger: {
          trigger: contenedor,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          onUpdate: ({ progress }) => {
            setActual(Math.min(n - 1, Math.round(progress * (n - 1))));
            if (barraRef.current) barraRef.current.style.transform = `scaleX(${(1 + progress * (n - 1)) / n})`;
          },
        },
      });
      // Tramo i: entra la tarjeta i y todas las anteriores bajan un nivel en la pila
      for (let i = 1; i < n; i++) {
        linea.to(tarjetas[i], { yPercent: 0 }, i - 1);
        for (let j = 0; j < i; j++) {
          const atras = i - j;
          linea.to(
            tarjetas[j],
            {
              scale: PILA.escalaPrimera - PILA.escalaPorNivel * (atras - 1),
              y: -(PILA.asomo + PILA.asomoPorNivel * (atras - 1)),
            },
            i - 1,
          );
          linea.to(sombras[j], { opacity: Math.min(1, PILA.sombra * atras) }, i - 1);
        }
      }
    });
    return () => {
      cancelado = true;
      linea?.scrollTrigger?.kill();
      linea?.kill();
    };
  }, [completo]);

  const encabezado = (
    <div className="modulos__encabezado">
      <span className="modulos__kicker">Para el personal</span>
      <TituloMascara id="modulos-titulo" lineas={['Cada rol,', 'su propio tablero.']} className="modulos__titular" />
    </div>
  );

  return (
    <section id="modulos" tabIndex={-1} aria-labelledby="modulos-titulo" className="landing-seccion modulos">
      {completo ? (
        <div ref={contenedorRef} className="modulos__pila" style={{ '--tarjetas': ROLES.length }}>
          <div className="modulos__escena">
            {encabezado}
            <div className="modulos__mazo">
              {ROLES.map((r, i) => (
                <TarjetaRol key={r.rol} rol={r} indice={i} />
              ))}
            </div>
            <div className="modulos__progreso" aria-hidden="true">
              <span className="modulos__barra">
                <span ref={barraRef} className="modulos__relleno" />
              </span>
              <span className="modulos__paso">{`${dosCifras(actual + 1)} / ${TOTAL}`}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="modulos__apiladas">
          {encabezado}
          {ROLES.map((r, i) => (
            <TarjetaRol key={r.rol} rol={r} indice={i} />
          ))}
        </div>
      )}
    </section>
  );
}

export default ModulosPorRol;
