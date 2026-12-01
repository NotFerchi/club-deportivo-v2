import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import imagenEscritorio from '../../assets/img/landing/hero-museo-escritorio.webp';
import imagenMovil from '../../assets/img/landing/hero-museo-movil.webp';
import { brand } from '../../config/brand';
import { Button } from '../ui';
import { esRenderPorSoftware } from './hooks/renderPorSoftware';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll, irASeccion } from './scroll/scrollSuave';
import './HeroMuseo.css';

// Se carga aparte: la primera pintura del hero no espera a three.js. El fondo (degradado,
// foco y olas de mosaico) se dibuja dentro de la escena para que el postproceso conserve el color.
const EscenaMuseo = lazy(() => import('./three/EscenaMuseo'));

/** Distancia del tooltip al cursor y margen mínimo con el borde del viewport (px). */
const SEPARACION_TOOLTIP = 18;
const MARGEN_TOOLTIP = 8;

/** Avance del scroll en el que el hero ya quedó cubierto por la pantalla 2. */
const UMBRAL_CUBIERTO = 0.995;

/**
 * 1 · Portal del socio ("Museo flotante"): logo de Athlety en vidrio al centro y objetos deportivos
 * flotando alrededor (cada uno representa un módulo; tooltip al pasar el cursor).
 * El hero queda fijo (sticky) y la pantalla 2 sube por encima como cortina; mientras tanto
 * los objetos se dispersan y el logo se aleja.
 *   completo - escena 3D cromada con olas de mosaico y postproceso (si la GPU no es por software)
 *   ligero / reducido / render por software - imagen estática de la misma composición
 */
export function HeroMuseo({ reducido, completo, onIniciarSesion }) {
  const seccionRef = useRef(null);
  const tooltipRef = useRef(null);
  const progresoRef = useRef(0);
  const enVista = useEnVista(seccionRef);
  // Con WebGL por software (SwiftShader, llvmpipe) la escena no alcanza los FPS: imagen estática
  const escena3D = useMemo(() => completo && !esRenderPorSoftware(), [completo]);
  const [cargar3D, setCargar3D] = useState(false);
  const [listo3D, setListo3D] = useState(false);
  const [cubierto, setCubierto] = useState(false);
  const [etiqueta, setEtiqueta] = useState('');

  // El 3D se pide cuando el navegador queda libre después de la primera pintura.
  useEffect(() => {
    if (!escena3D) return undefined;
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setCargar3D(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setCargar3D(true), 600);
    return () => clearTimeout(id);
  }, [escena3D]);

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

  // Tooltip: sigue al cursor sin re-renderizar (transform directo). Si no cabe a la derecha o
  // abajo del cursor, se voltea al otro lado: siempre queda dentro del viewport.
  const alMoverCursor = (e) => {
    const tooltip = tooltipRef.current;
    const seccion = seccionRef.current;
    if (!tooltip || !seccion) return;
    const rect = seccion.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ancho = tooltip.offsetWidth;
    const alto = tooltip.offsetHeight;
    const limiteX = Math.min(rect.width, window.innerWidth) - MARGEN_TOOLTIP;
    const limiteY = Math.min(rect.height, window.innerHeight) - MARGEN_TOOLTIP;
    let tx = x + SEPARACION_TOOLTIP;
    let ty = y + SEPARACION_TOOLTIP;
    if (tx + ancho > limiteX) tx = x - SEPARACION_TOOLTIP - ancho;
    if (ty + alto > limiteY) ty = y - SEPARACION_TOOLTIP - alto;
    tx = Math.max(MARGEN_TOOLTIP, Math.min(tx, limiteX - ancho));
    ty = Math.max(MARGEN_TOOLTIP, Math.min(ty, limiteY - alto));
    tooltip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  };
  const alEntrar = useCallback((texto) => setEtiqueta(texto), []);
  const alSalir = useCallback((texto) => setEtiqueta((actual) => (actual === texto ? '' : actual)), []);

  const modo = reducido ? 'reducido' : completo ? 'completo' : 'ligero';
  const animado = escena3D && enVista && !cubierto;

  return (
    <section
      ref={seccionRef}
      id="inicio"
      tabIndex={-1}
      aria-labelledby="hero-titulo"
      className={`landing-seccion hero-museo hero-museo--${modo}${cubierto ? ' hero-museo--cubierto' : ''}${etiqueta ? ' hero-museo--apuntando' : ''}`}
      onPointerMove={escena3D ? alMoverCursor : undefined}
    >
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

      {escena3D && cargar3D && (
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

      {/* Portal del socio: poco texto. La venta a dueños de club vive más abajo (#para-clubes). */}
      <div className="hero-museo__texto">
        <img src={brand.logos.wordmark.blanco} alt="" aria-hidden="true" className="hero-museo__logotipo" />
        <h1 id="hero-titulo" className="hero-museo__titulo">
          <span className="landing-sr">Athlety: </span>Tu club, a un toque.
        </h1>
        <div className="hero-museo__acciones">
          <Button variant="sky" onClick={onIniciarSesion}>Entrar a mi club</Button>
          <a
            href="#para-clubes"
            className="hero-museo__duenos"
            onClick={(e) => {
              e.preventDefault();
              irASeccion('para-clubes');
            }}
          >
            ¿Eres dueño de un club?
          </a>
        </div>
      </div>

      {escena3D && (
        <div ref={tooltipRef} className="hero-museo__tooltip" aria-hidden="true">
          {etiqueta}
        </div>
      )}

      <button type="button" className="hero-museo__desliza" onClick={() => irASeccion('experiencia')}>
        Desliza para descubrir Athlety
        <ChevronDown className="hero-museo__chevron" size={16} aria-hidden="true" />
      </button>
    </section>
  );
}

export default HeroMuseo;
