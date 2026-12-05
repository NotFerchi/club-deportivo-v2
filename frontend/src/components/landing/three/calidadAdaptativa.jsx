import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/** Por debajo de estos FPS (promedio de 60 cuadros) se baja el dpr un paso, hasta 1. */
const FPS_MINIMOS = 50;
/** dpr máximo de los canvas 3D de la landing (el resto lo pone la calidad adaptativa). */
export const DPR_MAXIMO = 1.5;

/** Calidad adaptativa: baja la resolución del canvas si la GPU no sostiene los FPS. */
export function CalidadAdaptativa() {
  const setDpr = useThree((estado) => estado.setDpr);
  const medicion = useRef({ cuadros: 0, tiempo: 0 });
  useFrame((estado, delta) => {
    const m = medicion.current;
    m.cuadros += 1;
    m.tiempo += delta;
    if (m.cuadros < 60) return;
    const fps = m.cuadros / m.tiempo;
    m.cuadros = 0;
    m.tiempo = 0;
    const actual = estado.viewport.dpr;
    if (fps < FPS_MINIMOS && actual > 1) setDpr(Math.max(1, actual - 0.25));
  });
  return null;
}
