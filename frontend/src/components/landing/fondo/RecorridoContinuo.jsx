import React, { Suspense, lazy, useEffect, useRef } from 'react';
import objetoBalon from '../../../assets/img/landing/objeto-balon.webp';
import objetoGallito from '../../../assets/img/landing/objeto-gallito.webp';
import objetoRaqueta from '../../../assets/img/landing/objeto-raqueta.webp';
import objetoTenis from '../../../assets/img/landing/objeto-tenis.webp';
import { cargarMotorScroll } from '../scroll/scrollSuave';
import { calcularRecorrido, TONOS } from './tonoRecorrido';
import './RecorridoContinuo.css';

// ogl solo en la versión completa (el mismo chunk que el piso de olas de Cifras)
const MosaicoOlas = lazy(() => import('./MosaicoOlas'));

const OBJETOS = { balon: objetoBalon, gallito: objetoGallito, raqueta: objetoRaqueta, tenis: objetoTenis };

const porcentaje = (x) => `${(x * 100).toFixed(2)}%`;

/**
 * Pantalla 2 en adelante: un solo fondo continuo. Un lienzo pegado a la ventana (detrás de todas
 * las secciones, que son transparentes) con el degradado claro, el mosaico de olas muy tenue y,
 * donde una sección va en navy, el paso gradual a navy y de regreso (tonoRecorrido.js). También
 * interpola el color del texto (--recorrido-color-*) para que nunca quede ilegible.
 *
 * Sube sobre el hero como cortina (la única transición marcada).
 *
 * Props:
 *   completo - escritorio: ScrollTrigger (con Lenis) y mosaico WebGL; si no, scroll nativo y
 *              solo el degradado
 *   children - las secciones (<section id>) y los objetos conectores
 */
export function RecorridoContinuo({ completo, children }) {
  const raizRef = useRef(null);

  useEffect(() => {
    const raiz = raizRef.current;
    if (!raiz) return undefined;
    const secciones = [...raiz.querySelectorAll(':scope > section')];
    const tonos = secciones.map((s) => TONOS[s.id] ?? 0);

    const pintar = () => {
      const vh = window.innerHeight;
      const caja = raiz.getBoundingClientRect();
      const { fondo, texto, hielo, visibles } = calcularRecorrido({
        tonos,
        bordes: secciones.map((s) => s.getBoundingClientRect().top),
        vh,
        avance: -caja.top / Math.max(1, caja.height - vh),
      });
      raiz.style.setProperty('--recorrido-fondo', porcentaje(fondo));
      raiz.style.setProperty('--recorrido-texto', porcentaje(texto));
      raiz.style.setProperty('--recorrido-hielo', porcentaje(hielo));
      secciones.forEach((s, i) => s.style.setProperty('--recorrido-visible', visibles[i].toFixed(3)));
    };
    pintar();

    if (completo) {
      // Escritorio: el cambio va 1:1 con el scroll (Lenis ya lo suaviza)
      let disparador = null;
      let cancelado = false;
      cargarMotorScroll().then(({ ScrollTrigger }) => {
        if (cancelado) return;
        disparador = ScrollTrigger.create({ trigger: raiz, start: 'top bottom', end: 'bottom top', onUpdate: pintar, onRefresh: pintar });
      });
      return () => {
        cancelado = true;
        disparador?.kill();
      };
    }

    // Celular / movimiento reducido: sin GSAP, un cuadro por evento de scroll
    let pendiente = 0;
    const alMover = () => {
      if (!pendiente)
        pendiente = requestAnimationFrame(() => {
          pendiente = 0;
          pintar();
        });
    };
    window.addEventListener('scroll', alMover, { passive: true });
    window.addEventListener('resize', alMover);
    return () => {
      cancelAnimationFrame(pendiente);
      window.removeEventListener('scroll', alMover);
      window.removeEventListener('resize', alMover);
    };
  }, [completo]);

  return (
    <div ref={raizRef} className="recorrido">
      <div className="recorrido__lienzo" aria-hidden="true">
        {completo && (
          <Suspense fallback={null}>
            <MosaicoOlas opacidad={0.07} celda={16} className="recorrido__mosaico" />
          </Suspense>
        )}
      </div>
      {children}
    </div>
  );
}

/**
 * Objeto 3D pequeño (render WebP) entre dos secciones, asomando por un lado: hila el recorrido.
 * Con scroll-driven animations sube un poco más lento que el scroll (paralaje).
 */
export function ObjetoConector({ objeto, lado }) {
  return (
    <div className={`recorrido__conector recorrido__conector--${lado} recorrido__conector--${objeto}`} aria-hidden="true">
      <img src={OBJETOS[objeto]} alt="" loading="lazy" decoding="async" />
    </div>
  );
}
