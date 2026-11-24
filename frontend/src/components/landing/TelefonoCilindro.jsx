import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, ChipRow } from '../ui';
import { BloqueScramble } from './BloqueScramble';
import { esRenderPorSoftware } from './hooks/renderPorSoftware';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll } from './scroll/scrollSuave';
import { TelefonoEnMano } from './TelefonoEnMano';
import { leerTramo, TRAMOS } from './tramosTelefono';
import { PALABRAS_CILINDRO, TEXTO_BANDA, VISTA_INICIO, VISTAS_SOCIO } from './vistasSocio';
import './TelefonoCilindro.css';

// three.js ya viene en el chunk del hero; la escena del teléfono se pide al acercarse
const EscenaTelefono = lazy(() => import('./three/EscenaTelefono'));

const CAPTURAS = VISTAS_SOCIO.map((v) => v.captura);
const DURACION_SALIDA_MS = 650;
/** Cambio automático del carrusel (celular). */
const INTERVALO_CARRUSEL_MS = 3500;

/** Texto para lectores de pantalla del momento actual de la escena. */
function anunciar({ palabra, bloqueVisible, vista }) {
  const v = VISTAS_SOCIO[vista];
  if (bloqueVisible >= 0) return `${v.bloque.join(' ')}. ${v.captura.alt}.`;
  const n = Math.min(PALABRAS_CILINDRO.length - 1, Math.round(palabra));
  return `${PALABRAS_CILINDRO[n].palabra}. ${v.captura.alt}.`;
}

/**
 * Escritorio: escena fijada (TRAMOS de 100vh). Acto 1: las palabras suben en un rodillo detrás
 * del teléfono y cada una, al quedar centrada, cambia su pantalla. Acto 2: el teléfono gira y se acerca, acompañado de
 * un bloque de texto por beneficio que alterna izquierda y derecha.
 */
function TelefonoFijado() {
  const pistaRef = useRef(null);
  const progresoRef = useRef(0);
  // Solo lo discreto pasa por React; lo continuo lo lee la escena de progresoRef
  const [momento, setMomento] = useState(() => leerTramo(0));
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
          const nuevo = leerTramo(progress);
          setMomento((actual) =>
            actual.vista === nuevo.vista &&
            actual.bloqueVisible === nuevo.bloqueVisible &&
            Math.round(actual.palabra) === Math.round(nuevo.palabra)
              ? actual
              : nuevo,
          );
        },
      });
    });
    return () => {
      cancelado = true;
      disparador?.kill();
    };
  }, []);

  return (
    <div ref={pistaRef} className="cilindro__pista" style={{ '--tramos': TRAMOS.acto1 + TRAMOS.acto2 }}>
      <div className={`cilindro__escena${listo ? ' cilindro__escena--lista' : ''}`}>
        {cerca && (
          <Suspense fallback={null}>
            <EscenaTelefono
              className="cilindro__lienzo"
              progresoRef={progresoRef}
              indice={momento.vista}
              capturas={CAPTURAS}
              activo={enVista}
              alListo={() => setListo(true)}
            />
          </Suspense>
        )}

        {VISTAS_SOCIO.map((v, i) => (
          <BloqueScramble
            key={v.area}
            lineas={v.bloque}
            activo={momento.bloqueVisible === i}
            className={`cilindro__bloque cilindro__bloque--${i % 2 === 0 ? 'izquierda' : 'derecha'}`}
            claseActiva="cilindro__bloque--activo"
          />
        ))}

        <p className="landing-sr" aria-live="polite">
          {anunciar(momento)}
        </p>
      </div>
    </div>
  );
}

/**
 * Celular, movimiento reducido o WebGL por software: las palabras como banda que se desplaza
 * detrás del teléfono (imagen con las capturas en carrusel; quieta con movimiento reducido),
 * chips para elegir la vista y los bloques apilados.
 */
function TelefonoCarrusel({ reducido }) {
  const raizRef = useRef(null);
  const enVista = useEnVista(raizRef);
  const [indice, setIndice] = useState(VISTA_INICIO);
  const [anterior, setAnterior] = useState(null);
  const [manual, setManual] = useState(false);
  const indiceRef = useRef(VISTA_INICIO);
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
    <div ref={raizRef} className="cilindro__carrusel">
      <div className="cilindro__telefono-con-banda">
        <div className={`cilindro__banda${reducido ? ' cilindro__banda--quieta' : ''}`} aria-hidden="true">
          <div className="cilindro__banda-pista">
            <span>{TEXTO_BANDA.repeat(3)}</span>
            <span>{TEXTO_BANDA.repeat(3)}</span>
          </div>
        </div>
        <div className="cilindro__telefono-imagen">
          <TelefonoEnMano capturas={CAPTURAS} indice={indice} anterior={anterior} />
        </div>
      </div>

      <ChipRow ariaLabel="Vistas del socio" className="cilindro__chips">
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

      <ul className="cilindro__apilados">
        {VISTAS_SOCIO.map((v, i) => (
          <li key={v.area} className={`cilindro__apilado${i === indice ? ' cilindro__apilado--activo' : ''}`}>
            {v.bloque.map((linea) => (
              <span key={linea}>{linea}</span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 3 · Athlety en el celular del socio (#app). Acto 1: ATHLETY → RESERVA → ENTRENA → COMPITE →
 * ENTRA suben una a una en un rodillo detrás del teléfono 3D, que muestra la vista real de cada
 * una. Acto 2: el teléfono solo, con un bloque de texto por beneficio.
 */
export function TelefonoCilindro({ completo, reducido }) {
  // Con WebGL por software (SwiftShader, llvmpipe) la escena no alcanza los FPS: carrusel
  const escena3D = useMemo(() => completo && !esRenderPorSoftware(), [completo]);
  return (
    <section id="app" tabIndex={-1} aria-labelledby="cilindro-titulo" className="landing-seccion cilindro">
      <h2 id="cilindro-titulo" className="landing-sr">
        Athlety en el celular de cada socio: reserva, entrena, compite y entra a tu club.
      </h2>
      {escena3D ? <TelefonoFijado /> : <TelefonoCarrusel reducido={reducido} />}
    </section>
  );
}

export default TelefonoCilindro;
