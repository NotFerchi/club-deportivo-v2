import { useCallback, useSyncExternalStore } from 'react';

export const CONSULTA_REDUCIDO = '(prefers-reduced-motion: reduce)';
export const CONSULTA_MOVIL = '(max-width: 768px)';

const soportaMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/** true mientras `query` coincide; se actualiza si cambia (p. ej. al girar el teléfono). */
export function useMediaQuery(query) {
  const suscribir = useCallback(
    (aviso) => {
      if (!soportaMedia()) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener('change', aviso);
      return () => mql.removeEventListener('change', aviso);
    },
    [query],
  );
  return useSyncExternalStore(
    suscribir,
    () => (soportaMedia() ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/**
 * Qué versión de la landing se puede mostrar.
 *   reducido - prefers-reduced-motion (o un navegador sin matchMedia): texto plano, sin 3D ni pin
 *   movil    - ≤ 768 px: versión ligera, sin canvas 3D ni Micro Slats a pantalla completa
 *   completo - ni reducido ni móvil: la experiencia con scroll suave, 3D y escenas fijadas
 */
export function usePreferenciasLanding() {
  const prefiereReducido = useMediaQuery(CONSULTA_REDUCIDO);
  const movil = useMediaQuery(CONSULTA_MOVIL);
  const reducido = prefiereReducido || !soportaMedia();
  return { reducido, movil, completo: !reducido && !movil };
}
