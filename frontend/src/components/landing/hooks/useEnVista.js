import { useEffect, useState } from 'react';

/**
 * true mientras el elemento de `ref` cruza el viewport (ampliado con `margen`).
 *
 *   const cerca = useEnVista(ref, { margen: '50% 0px', unaVez: true }); // montar el 3D antes de llegar
 *   const visible = useEnVista(ref);                                     // pausar la animación fuera de vista
 *
 * Sin IntersectionObserver (jsdom) devuelve false: no se monta nada pesado.
 */
export function useEnVista(ref, { margen = '0px', unaVez = false } = {}) {
  const [enVista, setEnVista] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (unaVez) {
          if (entrada.isIntersecting) {
            setEnVista(true);
            observador.disconnect();
          }
          return;
        }
        setEnVista(entrada.isIntersecting);
      },
      { rootMargin: margen },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [ref, margen, unaVez]);

  return enVista;
}
