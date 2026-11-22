import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { brand } from '../../config/brand';
import { Badge, Button } from '../ui';
import { useEnVista } from './hooks/useEnVista';
import { leerToken } from './leerToken';
import { cargarMotorScroll, irASeccion } from './scroll/scrollSuave';
import { TituloVapor } from './vapor/TituloVapor';
import './HeroVapor.css';

// Se cargan aparte: la primera pintura del hero no espera a ogl ni a three.js.
const MicroSlats = lazy(() => import('./MicroSlats/MicroSlats'));
const AtletaVidrio = lazy(() => import('./three/AtletaVidrio'));

const PALABRAS = ['Reserva', 'Registra', 'Controla', 'Compite', 'Athlety'];
const TITULO_ACCESIBLE = 'Athlety: reserva, registra, controla y compite';
const SUBTITULO = 'La plataforma para clubes y canchas: reservas, accesos, socios y torneos en un solo lugar.';

/** Avance del scroll a partir del cual el texto ya se fue y deja de recibir clics. */
const UMBRAL_AVANZADO = 0.4;
/** Arriba del todo el atleta 3D es casi transparente: se dibuja bajo demanda, no en cada cuadro. */
const UMBRAL_3D_ANIMADO = 0.005;

/**
 * 1 · Hero "Vapor".
 *   completo - escena fija (sticky) de 200 vh: Micro Slats, título vapor y, al bajar, la gráfica
 *              del atleta gana volumen como objeto 3D de vidrio y gira con el scroll.
 *   ligero   - celular: 100 vh, vapor con menos partículas, atleta como imagen.
 *   reducido - texto plano, sin canvas.
 */
export function HeroVapor({ reducido, completo, onAgendarDemo }) {
  const seccionRef = useRef(null);
  const escenaRef = useRef(null);
  const progresoRef = useRef(0);
  const enVista = useEnVista(escenaRef);
  const [cargar3D, setCargar3D] = useState(false);
  const [listo3D, setListo3D] = useState(false);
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
        <div className="hero__fondo" aria-hidden="true">
          {completo && (
            <Suspense fallback={null}>
              <MicroSlats
                className="hero__slats"
                preset="tide"
                color={leerToken('--sky-500', '#0ea5e9')}
                glintColor={leerToken('--sky-300', '#7dd3fc')}
                backgroundColor="rgba(0, 0, 0, 0)"
                slatWidth={6}
                slatHeight={18}
                gap={4}
                cursorStrength={0.6}
                paused={!enVista}
              />
            </Suspense>
          )}
        </div>

        <div className="hero__atleta" aria-hidden="true">
          <img
            src={brand.logos.atleta.simbolo.blanco}
            alt=""
            className={`hero__atleta-plano${listo3D ? ' hero__atleta-plano--oculto' : ''}`}
          />
          {completo && cargar3D && (
            <Suspense fallback={null}>
              <AtletaVidrio
                className="hero__atleta-3d"
                progresoRef={progresoRef}
                activo={enVista && bajando}
                alListo={() => setListo3D(true)}
              />
            </Suspense>
          )}
        </div>

        <div className="hero__contenido">
          <Badge variant="ice">Para clubes deportivos y canchas</Badge>
          {reducido ? (
            <>
              <h1 id="hero-titulo" className="hero__titulo">{brand.nombre}</h1>
              <p className="hero__verbos">Reserva · Registra · Controla · Compite</p>
            </>
          ) : (
            <TituloVapor id="hero-titulo" palabras={PALABRAS} accesible={TITULO_ACCESIBLE} ligero={!completo} />
          )}
          <p className="hero__subtitulo">{SUBTITULO}</p>
          <div className="hero__acciones">
            <Button variant="soft" onClick={onAgendarDemo}>Agenda una demo</Button>
            <Button variant="secondary" onClick={() => irASeccion('experiencia')}>Ver cómo funciona</Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroVapor;
