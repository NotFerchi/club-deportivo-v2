import React, { Suspense, lazy, useEffect, useRef } from 'react';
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

const formato = new Intl.NumberFormat('es-MX');

/**
 * Speeding text: cada dígito gira rápido y se detiene de izquierda a derecha, con desaceleración.
 *   duracion - ms hasta que se detiene el último dígito
 *   primero  - fracción de `duracion` en la que se detiene el primero
 *   vueltas  - vueltas completas (0–9) del primer dígito; cada uno da `vueltasExtra` más
 */
const GIRO = { duracion: 1500, primero: 0.45, vueltas: 3, vueltasExtra: 2 };
/**
 * Desenfoque horizontal (px de stdDeviation en x) según la velocidad del dígito, en dígitos por
 * ms: filtros SVG con blur solo en x (filter: blur() de CSS desenfoca en las dos direcciones).
 */
const DESENFOQUE = [
  { id: 'cifras-veloz-3', x: 16, desde: 0.08 },
  { id: 'cifras-veloz-2', x: 8, desde: 0.03 },
  { id: 'cifras-veloz-1', x: 3, desde: 0.008 },
];

const esDigito = (c) => c >= '0' && c <= '9';

/**
 * Número cuyos dígitos giran con desenfoque horizontal y se fijan de izquierda a derecha. Arranca
 * cuando el propio número entra en vista.
 */
function CifraVeloz({ valor, sufijo, reducido }) {
  const raizRef = useRef(null);
  const activo = useEnVista(raizRef, { margen: '0px 0px -15% 0px', unaVez: true });
  const texto = `${formato.format(valor)}${sufijo}`;

  useEffect(() => {
    if (!activo || reducido) return undefined;
    const digitos = [...raizRef.current.querySelectorAll('[data-digito]')];
    const n = digitos.length;
    const inicio = performance.now();
    let raf = 0;
    const cuadro = (ahora) => {
      const t = ahora - inicio;
      let girando = false;
      digitos.forEach((span, k) => {
        const final = Number(span.dataset.digito);
        const fin = GIRO.duracion * (GIRO.primero + ((1 - GIRO.primero) * k) / Math.max(1, n - 1));
        const u = Math.min(1, t / fin);
        const recorrido = (GIRO.vueltas + GIRO.vueltasExtra * k) * 10;
        // Ease-out cúbico: rápido al principio, se detiene justo en el dígito final
        const restante = recorrido * (1 - u) ** 3;
        span.textContent = String((final + Math.round(restante)) % 10);
        const velocidad = u < 1 ? (3 * recorrido * (1 - u) ** 2) / fin : 0;
        const nivel = DESENFOQUE.find((d) => velocidad >= d.desde);
        span.style.filter = nivel ? `url(#${nivel.id})` : '';
        span.style.transform = nivel ? `translateX(${(-nivel.x / 400).toFixed(3)}em)` : '';
        if (u < 1) girando = true;
      });
      if (girando) raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, [activo, reducido]);

  // Antes de entrar en vista, los dígitos en 0 (con movimiento reducido, el valor final)
  return (
    <span ref={raizRef} className="cifras__numero">
      {[...texto].map((c, i) =>
        esDigito(c) ? (
          <span key={i} className="cifras__digito" data-digito={c}>
            {reducido ? c : '0'}
          </span>
        ) : (
          <span key={i}>{c}</span>
        ),
      )}
    </span>
  );
}

/** 5 · Cifras (#plataforma): números gigantes que cuentan con speeding text, sobre el fondo claro. */
export function Cifras({ completo, reducido }) {
  const ref = useRef(null);
  const enVista = useEnVista(ref);

  return (
    <section ref={ref} id="plataforma" tabIndex={-1} aria-labelledby="cifras-titulo" className="landing-seccion cifras">
      {/* Filtros de desenfoque horizontal para los dígitos que aún giran */}
      <svg className="cifras__filtros" aria-hidden="true" focusable="false">
        <defs>
          {DESENFOQUE.map((d) => (
            <filter key={d.id} id={d.id} x="-50%" y="0" width="200%" height="100%">
              <feGaussianBlur stdDeviation={`${d.x} 0`} />
            </filter>
          ))}
        </defs>
      </svg>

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
                  <CifraVeloz valor={c.valor} sufijo={c.sufijo} reducido={reducido} />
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
