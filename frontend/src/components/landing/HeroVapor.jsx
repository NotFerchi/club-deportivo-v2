import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { brand } from '../../config/brand';
import { Badge, Button } from '../ui';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll, irASeccion } from './scroll/scrollSuave';
import { TituloVapor } from './vapor/TituloVapor';
import './HeroVapor.css';

// Se carga aparte: la primera pintura del hero no espera a three.js.
const AtletaVidrio = lazy(() => import('./three/AtletaVidrio'));

const PALABRAS = ['Reserva', 'Registra', 'Controla', 'Compite'];
const TITULO_ACCESIBLE = 'Athlety: reserva, registra, controla y compite';
const SUBTITULO = 'La plataforma para clubes y canchas: reservas, accesos, socios y torneos en un solo lugar.';

/** Avance del scroll a partir del cual el texto ya se fue y deja de recibir clics. */
const UMBRAL_AVANZADO = 0.2;
/** Poco antes de que el atleta entre (0.2) empieza a dibujarse en cada cuadro; antes, bajo demanda. */
const UMBRAL_3D_ANIMADO = 0.12;

/**
 * 1 · Hero "Vapor". Protagonista: el título. Fondo navy limpio con un resplandor celeste.
 *   completo - escena fija (sticky) de 200 vh. Al bajar, el título sube y se desvanece, y la
 *              gráfica del atleta entra grande al centro como objeto 3D de vidrio.
 *   ligero   - celular: 100 vh, vapor con menos partículas, sin 3D.
 *   reducido - logotipo estático, sin canvas.
 */
export function HeroVapor({ reducido, completo, onAgendarDemo }) {
  const seccionRef = useRef(null);
  const escenaRef = useRef(null);
  const progresoRef = useRef(0);
  const enVista = useEnVista(escenaRef);
  const [cargar3D, setCargar3D] = useState(false);
  const [bajando, setBajando] = useState(false);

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

  // Avance del scroll del hero → --hero-p (CSS) y progresoRef (3D).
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
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          progresoRef.current = progress;
          seccion.style.setProperty('--hero-p', progress.toFixed(4));
          seccion.classList.toggle('hero--avanzado', progress > UMBRAL_AVANZADO);
          setBajando(progress > UMBRAL_3D_ANIMADO);
        },
      });
    });
    return () => {
      cancelado = true;
      disparador?.kill();
      progresoRef.current = 0;
      seccion?.style.removeProperty('--hero-p');
      seccion?.classList.remove('hero--avanzado');
    };
  }, [completo]);

  const modo = completo ? 'completo' : 'ligero';

  return (
    <section
      ref={seccionRef}
      id="inicio"
      tabIndex={-1}
      aria-labelledby="hero-titulo"
      className={`landing-seccion hero hero--${modo}`}
    >
      <div ref={escenaRef} className="hero__escena">
        <div className="hero__fondo" aria-hidden="true" />

        {completo && cargar3D && (
          <Suspense fallback={null}>
            <AtletaVidrio className="hero__atleta-3d" progresoRef={progresoRef} activo={enVista && bajando} />
          </Suspense>
        )}

        <div className="hero__contenido">
          <Badge variant="ice">Para clubes deportivos y canchas</Badge>
          {reducido ? (
            <>
              <h1 id="hero-titulo" className="hero__titulo">
                <span className="landing-sr">{brand.nombre}</span>
                <span className="hero__wordmark" aria-hidden="true" />
              </h1>
              <p className="hero__verbos">Reserva · Registra · Controla · Compite</p>
            </>
          ) : (
            <TituloVapor id="hero-titulo" palabras={PALABRAS} accesible={TITULO_ACCESIBLE} ligero={!completo} />
          )}
          <p className="hero__subtitulo">{SUBTITULO}</p>
          <div className="hero__acciones">
            <Button variant="soft" onClick={onAgendarDemo}>Agenda una demo</Button>
            <Button variant="glass" onClick={() => irASeccion('experiencia')}>Ver cómo funciona</Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroVapor;
