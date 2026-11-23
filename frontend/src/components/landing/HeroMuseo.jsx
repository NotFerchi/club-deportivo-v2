import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import imagenEscritorio from '../../assets/img/landing/hero-museo-escritorio.webp';
import imagenMovil from '../../assets/img/landing/hero-museo-movil.webp';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll, irASeccion } from './scroll/scrollSuave';
import './HeroMuseo.css';

// Se cargan aparte: la primera pintura del hero no espera a three.js ni a WebGL.
const EscenaMuseo = lazy(() => import('./three/EscenaMuseo'));
const MosaicoOlas = lazy(() => import('./fondo/MosaicoOlas'));

/** Avance del scroll en el que el hero ya quedó cubierto por la pantalla 2. */
const UMBRAL_CUBIERTO = 0.995;

/**
 * 1 · Hero "Museo flotante": logo de Athlety en vidrio al centro y objetos deportivos
 * flotando alrededor (cada uno representa un módulo; tooltip al pasar el cursor).
 * El hero queda fijo (sticky) y la pantalla 2 sube por encima como cortina; mientras tanto
 * los objetos se dispersan y el logo se aleja.
 *   completo - escena 3D + olas de mosaico
 *   ligero / reducido - imagen estática de la misma composición
 */
export function HeroMuseo({ reducido, completo }) {
  const seccionRef = useRef(null);
  const tooltipRef = useRef(null);
  const progresoRef = useRef(0);
  const enVista = useEnVista(seccionRef);
  const [cargar3D, setCargar3D] = useState(false);
  const [listo3D, setListo3D] = useState(false);
  const [cubierto, setCubierto] = useState(false);
  const [etiqueta, setEtiqueta] = useState('');

  // El 3D se pide cuando el navegador queda libre después de la primera pintura.
  useEffect(() => {
    if (!completo) return undefined;
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setCargar3D(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setCargar3D(true), 600);
    return () => clearTimeout(id);
  }, [completo]);

  // Avance mientras la pantalla 2 cubre al hero (0 → 1) → --museo-p (CSS) y progresoRef (3D).
  useEffect(() => {
    if (!completo) return undefined;
    const seccion = seccionRef.current;
    let disparador = null;
    let cancelado = false;
    cargarMotorScroll().then(({ ScrollTrigger }) => {
      if (cancelado || !seccion) return;
      disparador = ScrollTrigger.create({
        trigger: seccion,
        start: 'top top',
        end: '+=100%',
        onUpdate: ({ progress }) => {
          progresoRef.current = progress;
          seccion.style.setProperty('--museo-p', progress.toFixed(4));
          setCubierto(progress > UMBRAL_CUBIERTO);
        },
      });
    });
    return () => {
      cancelado = true;
      disparador?.kill();
      progresoRef.current = 0;
      seccion?.style.removeProperty('--museo-p');
    };
  }, [completo]);

  // Tooltip: sigue al cursor sin re-renderizar (transform directo).
  const alMoverCursor = (e) => {
    const tooltip = tooltipRef.current;
    const seccion = seccionRef.current;
    if (!tooltip || !seccion) return;
    const rect = seccion.getBoundingClientRect();
    tooltip.style.transform = `translate3d(${e.clientX - rect.left + 18}px, ${e.clientY - rect.top + 18}px, 0)`;
  };
  const alEntrar = useCallback((texto) => setEtiqueta(texto), []);
  const alSalir = useCallback((texto) => setEtiqueta((actual) => (actual === texto ? '' : actual)), []);

  const modo = reducido ? 'reducido' : completo ? 'completo' : 'ligero';
  const animado = completo && enVista && !cubierto;

  return (
    <section
      ref={seccionRef}
      id="inicio"
      tabIndex={-1}
      aria-labelledby="hero-titulo"
      className={`landing-seccion hero-museo hero-museo--${modo}${cubierto ? ' hero-museo--cubierto' : ''}${etiqueta ? ' hero-museo--apuntando' : ''}`}
      onPointerMove={completo ? alMoverCursor : undefined}
    >
      <h1 id="hero-titulo" className="landing-sr">Athlety, la plataforma para clubes deportivos y canchas</h1>
      <p className="landing-sr">
        Reservas de canchas, clases, torneos, ludoteca, accesos y visitas, y socios en un solo lugar.
      </p>

      {/* Misma composición como imagen: celular / movimiento reducido, y primera pintura en
          escritorio mientras carga three.js (se retira cuando la escena ya dibujó). */}
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={imagenMovil} />
        <img
          src={imagenEscritorio}
          alt=""
          className={`hero-museo__estatico${listo3D ? ' hero-museo__estatico--oculto' : ''}`}
        />
      </picture>

      {completo && (
        <Suspense fallback={null}>
          <MosaicoOlas className="hero-museo__mosaico" opacidad={0.15} activo={animado} />
        </Suspense>
      )}

      {completo && cargar3D && (
        <Suspense fallback={null}>
          <EscenaMuseo
            className="hero-museo__escena"
            progresoRef={progresoRef}
            activo={animado}
            alEntrar={alEntrar}
            alSalir={alSalir}
            alListo={() => setListo3D(true)}
          />
        </Suspense>
      )}

      {completo && (
        <div ref={tooltipRef} className="hero-museo__tooltip" aria-hidden="true">
          {etiqueta}
        </div>
      )}

      <button type="button" className="hero-museo__desliza" onClick={() => irASeccion('experiencia')}>
        <ChevronDown className="hero-museo__chevron" size={22} aria-hidden="true" />
        Desliza para descubrir Athlety
      </button>
    </section>
  );
}

export default HeroMuseo;
