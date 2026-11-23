import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useEnVista } from './hooks/useEnVista';
import { TituloMascara } from './TituloMascara';
import './Cifras.css';

const MosaicoOlas = lazy(() => import('./fondo/MosaicoOlas'));

// DEMO: cifras ilustrativas, no son datos reales de ningún club. Reemplazar con datos reales
// (o quitar la sección) antes de publicar.
export const CIFRAS = [
  { valor: 12480, sufijo: '', etiqueta: 'reservas gestionadas' }, // DEMO
  { valor: 3200, sufijo: '', etiqueta: 'minutos ahorrados en recepción al mes' }, // DEMO
  { valor: 1850, sufijo: '', etiqueta: 'socios registrados' }, // DEMO
];

const DURACION_MS = 1600;
const formato = new Intl.NumberFormat('es-MX');

/** Cuenta de 0 al valor cuando `activo` se vuelve true (con movimiento reducido, directo al final). */
function Contador({ valor, sufijo, activo, reducido }) {
  const [actual, setActual] = useState(0);
  useEffect(() => {
    if (!activo) return undefined;
    let raf = 0;
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = reducido ? 1 : Math.min(1, (ahora - inicio) / DURACION_MS);
      setActual(Math.round(valor * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [activo, valor, reducido]);
  return (
    <span className="cifras__numero">
      {formato.format(actual)}
      {sufijo}
    </span>
  );
}

/** 5 · Cifras (#plataforma): números grandes sobre un piso de olas de mosaico. */
export function Cifras({ completo, reducido }) {
  const ref = useRef(null);
  const visible = useEnVista(ref, { margen: '0px 0px -20% 0px', unaVez: true });
  const enVista = useEnVista(ref);

  return (
    <section ref={ref} id="plataforma" tabIndex={-1} aria-labelledby="cifras-titulo" className="landing-seccion landing-cortina cifras">
      <div className="cifras__marco">
        <span className="cifras__kicker">La plataforma</span>
        <TituloMascara id="cifras-titulo" lineas={['Menos libretas,', 'más club.']} className="cifras__titular" />
        <dl className="cifras__lista">
          {CIFRAS.map((c) => (
            <div key={c.etiqueta} className="cifras__item">
              <dt className="cifras__etiqueta">{c.etiqueta}</dt>
              <dd>
                {/* Para lectores de pantalla, el valor final sin animación */}
                <span className="landing-sr">{`${formato.format(c.valor)}${c.sufijo}`}</span>
                <span aria-hidden="true">
                  <Contador valor={c.valor} sufijo={c.sufijo} activo={visible || reducido} reducido={reducido} />
                </span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="cifras__nota">Cifras ilustrativas de demostración.</p>
      </div>

      {/* Piso ondulado: olas de mosaico abajo, con máscara que se desvanece hacia arriba */}
      <div className="cifras__piso" aria-hidden="true">
        {completo && (
          <Suspense fallback={null}>
            <MosaicoOlas opacidad={0.55} celda={7} activo={enVista} />
          </Suspense>
        )}
      </div>
    </section>
  );
}

export default Cifras;
