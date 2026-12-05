import { useEffect } from 'react';
import 'lenis/dist/lenis.css';

/** Margen bajo la navegación fija al bajar a una sección. */
// 0: el margen lo da scroll-margin-top de .landing-seccion (Lenis lo respeta)
const DESPLAZAMIENTO_NAV = 0;

let lenisActivo = null;
let motor = null;

/**
 * Carga GSAP + ScrollTrigger + Lenis solo cuando se usan (versión completa de escritorio).
 * Así no pesan en el bundle del resto de la app ni en celular.
 */
export function cargarMotorScroll() {
  if (!motor) {
    motor = Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis')]).then(
      ([{ gsap }, { ScrollTrigger }, { default: Lenis }]) => {
        gsap.registerPlugin(ScrollTrigger);
        return { gsap, ScrollTrigger, Lenis };
      },
    );
  }
  return motor;
}

/**
 * Scroll suave con Lenis, sincronizado con ScrollTrigger por el ticker de GSAP.
 * Solo en la versión completa: con movimiento reducido o en celular se usa el scroll nativo.
 */
export function useScrollSuave(activo) {
  useEffect(() => {
    if (!activo) return undefined;
    let cancelado = false;
    let limpiar = () => {};

    cargarMotorScroll().then(({ gsap, ScrollTrigger, Lenis }) => {
      if (cancelado) return;
      // Sin `anchors`: los enlaces de la nav llaman a irASeccion, que además mueve el foco.
      const lenis = new Lenis({ autoRaf: false });
      lenisActivo = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      const tick = (segundos) => lenis.raf(segundos * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      limpiar = () => {
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
        lenisActivo = null;
      };
    });

    return () => {
      cancelado = true;
      limpiar();
    };
  }, [activo]);
}

/**
 * Mientras la landing está montada, el documento hace scroll en la ventana (css/index.css lo hace
 * en <body>, y ScrollTrigger, Lenis y position: sticky necesitan la ventana). Con `bloqueado`
 * (un modal abierto) se detiene el scroll de fondo.
 */
export function useDocumentoLanding(bloqueado) {
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('landing-activa');
    return () => html.classList.remove('landing-activa');
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('landing-bloqueada', bloqueado);
    if (bloqueado) lenisActivo?.stop();
    else lenisActivo?.start();
    return () => html.classList.remove('landing-bloqueada');
  }, [bloqueado]);
}

/** Lleva el scroll a `y` px del documento (con Lenis si está activo). */
export function irAPosicion(y) {
  if (lenisActivo) {
    lenisActivo.scrollTo(y);
    return;
  }
  const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: y, behavior: reducido ? 'auto' : 'smooth' });
}

/** Baja a la sección `id` (con Lenis si está activo) y le pasa el foco para seguir con teclado. */
export function irASeccion(id) {
  const destino = document.getElementById(id);
  if (!destino) return;
  if (lenisActivo) {
    lenisActivo.scrollTo(destino, { offset: DESPLAZAMIENTO_NAV });
  } else {
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    destino.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
  }
  destino.focus({ preventScroll: true });
}
