import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Chip, ChipRow } from '../ui';
import { esRenderPorSoftware } from './hooks/renderPorSoftware';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll } from './scroll/scrollSuave';
import { TelefonoEnMano } from './TelefonoEnMano';
import { TEXTO_HELICE, VISTAS_SOCIO } from './vistasSocio';
import './TelefonoHelice.css';

// three.js ya viene en el chunk del hero; la escena del teléfono se pide al acercarse
const EscenaTelefono = lazy(() => import('./three/EscenaTelefono'));

const CAPTURAS = VISTAS_SOCIO.map((v) => v.captura);
const DURACION_SALIDA_MS = 650;
/** Cambio automático del carrusel (celular). */
const INTERVALO_CARRUSEL_MS = 3500;

/**
 * Escritorio: escena fijada durante un tramo de scroll por vista. El avance gira y sube la hélice
 * de texto y elige la captura del teléfono; las etiquetas de vidrio marcan la vista actual.
 */
function TelefonoFijado() {
  const pistaRef = useRef(null);
  const progresoRef = useRef(0);
  const [indice, setIndice] = useState(0);
  const cerca = useEnVista(pistaRef, { margen: '60% 0px', unaVez: true });
  const enVista = useEnVista(pistaRef);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const pista = pistaRef.current;
    let disparador = null;
    let cancelado = false;
    cargarMotorScroll().then(({ ScrollTrigger }) => {
      if (cancelado || !pista) return;
      disparador = ScrollTrigger.create({
        trigger: pista,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          progresoRef.current = progress;
          setIndice(Math.min(VISTAS_SOCIO.length - 1, Math.floor(progress * VISTAS_SOCIO.length)));
        },
      });
    });
    return () => {
      cancelado = true;
      disparador?.kill();
    };
  }, []);

  const vista = VISTAS_SOCIO[indice];

  return (
    <div ref={pistaRef} className="helice__pista" style={{ '--tramos': VISTAS_SOCIO.length }}>
      <div className={`helice__escena${listo ? ' helice__escena--lista' : ''}`}>
        {cerca && (
          <Suspense fallback={null}>
            <EscenaTelefono
              className="helice__lienzo"
              progresoRef={progresoRef}
              indice={indice}
              capturas={CAPTURAS}
              activo={enVista}
              alListo={() => setListo(true)}
            />
          </Suspense>
        )}

        <ol className="helice__etiquetas" aria-hidden="true">
          {VISTAS_SOCIO.map((v, i) => (
            <li key={v.etiqueta} className={`helice__etiqueta${i === indice ? ' helice__etiqueta--activa' : ''}`}>
              <Badge variant="glass" className="helice__badge">
                <span className={`helice__punto helice__punto--${v.area}`} />
                {v.etiqueta}
              </Badge>
              <span className="helice__etiqueta-texto">{v.texto}</span>
            </li>
          ))}
        </ol>

        <p className="landing-sr" aria-live="polite">
          {`Vista ${indice + 1} de ${VISTAS_SOCIO.length}: ${vista.etiqueta}. ${vista.texto} ${vista.captura.alt}.`}
        </p>
      </div>
    </div>
  );
}

/**
 * Celular, movimiento reducido o WebGL por software: el teléfono como imagen con las capturas en
 * carrusel (automático salvo con movimiento reducido), chips para elegir la vista y el texto
 * como banda que se desplaza (quieta con movimiento reducido).
 */
function TelefonoCarrusel({ reducido }) {
  const raizRef = useRef(null);
  const enVista = useEnVista(raizRef);
  const [indice, setIndice] = useState(0);
  const [anterior, setAnterior] = useState(null);
  const [manual, setManual] = useState(false);
  const indiceRef = useRef(0);
  const salida = useRef(0);

  // La captura que sale se queda DURACION_SALIDA_MS para su transición (TelefonoEnMano)
  const cambiar = useCallback((nuevo) => {
    const actual = indiceRef.current;
    if (nuevo === actual) return;
    indiceRef.current = nuevo;
    setAnterior(actual);
    setIndice(nuevo);
    clearTimeout(salida.current);
    salida.current = setTimeout(() => setAnterior(null), DURACION_SALIDA_MS);
  }, []);

  // Avance automático mientras se ve, hasta que el usuario elige una vista
  useEffect(() => {
    if (reducido || manual || !enVista) return undefined;
    const id = setInterval(() => cambiar((indiceRef.current + 1) % VISTAS_SOCIO.length), INTERVALO_CARRUSEL_MS);
    return () => clearInterval(id);
  }, [reducido, manual, enVista, cambiar]);

  useEffect(() => () => clearTimeout(salida.current), []);

  return (
    <div ref={raizRef} className="helice__carrusel">
      <div className={`helice__banda${reducido ? ' helice__banda--quieta' : ''}`} aria-hidden="true">
        <div className="helice__banda-pista">
          <span>{TEXTO_HELICE.repeat(3)}</span>
          <span>{TEXTO_HELICE.repeat(3)}</span>
        </div>
      </div>

      <div className="helice__telefono-imagen">
        <TelefonoEnMano capturas={CAPTURAS} indice={indice} anterior={anterior} />
      </div>

      <ChipRow ariaLabel="Vistas del socio" className="helice__chips">
        {VISTAS_SOCIO.map((v, i) => (
          <Chip
            key={v.etiqueta}
            selected={i === indice}
            onClick={() => {
              setManual(true);
              cambiar(i);
            }}
          >
            {v.etiqueta}
          </Chip>
        ))}
      </ChipRow>
      <p className="helice__texto">{VISTAS_SOCIO[indice].texto}</p>
    </div>
  );
}

/**
 * 3 · Athlety en el celular del socio (#app): teléfono 3D al centro con el texto
 * "RESERVA · ENTRENA · COMPITE · ENTRA ·" enrollado en una hélice que gira y sube con el scroll.
 * La pantalla muestra las vistas reales del socio, una por tramo. Fondo claro, en continuidad
 * con la pantalla 2.
 */
export function TelefonoHelice({ completo, reducido }) {
  // Con WebGL por software (SwiftShader, llvmpipe) la escena no alcanza los FPS: carrusel
  const escena3D = useMemo(() => completo && !esRenderPorSoftware(), [completo]);
  return (
    <section id="app" tabIndex={-1} aria-labelledby="helice-titulo" className="landing-seccion landing-cortina helice">
      <h2 id="helice-titulo" className="landing-sr">
        Athlety en el celular de cada socio: reserva, entrena, compite y entra a tu club.
      </h2>
      {escena3D ? <TelefonoFijado /> : <TelefonoCarrusel reducido={reducido} />}
    </section>
  );
}

export default TelefonoHelice;
