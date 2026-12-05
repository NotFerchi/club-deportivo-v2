import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chip, ChipRow } from '../ui';
import { esRenderPorSoftware } from './hooks/renderPorSoftware';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll } from './scroll/scrollSuave';
import { TelefonoEnMano } from './TelefonoEnMano';
import { TituloScramble } from './TituloScramble';
import { leerTramo, TRAMOS } from './tramosTelefono';
import { PALABRAS_CILINDRO, TEXTO_BANDA, VISTA_INICIO, VISTAS_SOCIO } from './vistasSocio';
import './TelefonoCilindro.css';

// three.js ya viene en el chunk del hero; la escena del teléfono se pide al acercarse
const EscenaTelefono = lazy(() => import('./three/EscenaTelefono'));

const CAPTURAS = VISTAS_SOCIO.map((v) => v.captura);
const DURACION_SALIDA_MS = 650;
/** Cambio automático del carrusel (celular). */
const INTERVALO_CARRUSEL_MS = 3500;

const TOTAL = VISTAS_SOCIO.length;
const dosCifras = (n) => String(n).padStart(2, '0');
/** "01 / 05 · RESERVAS" (las mayúsculas las pone el CSS). */
const etiquetaPaso = (i) => `${dosCifras(i + 1)} / ${dosCifras(TOTAL)} · ${VISTAS_SOCIO[i].paso.etiqueta}`;

/** Título partido alrededor de su palabra clave, que va en el degradado del área (estable: el scramble lo usa de dependencia). */
const SEGMENTOS = VISTAS_SOCIO.map(({ paso }) => {
  const i = paso.titulo.indexOf(paso.clave);
  return [
    { texto: paso.titulo.slice(0, i) },
    { texto: paso.clave, className: 'cilindro__clave' },
    { texto: paso.titulo.slice(i + paso.clave.length) },
  ].filter((s) => s.texto);
});

/**
 * Un paso del acto 2: etiqueta con el punto del área, título (con scramble si `animar`), línea de
 * apoyo e indicador de 5 segmentos con el actual en el color del área. `decorativo`: oculto a
 * lectores de pantalla (en escritorio lo anuncia el aria-live de la escena).
 */
function PasoActo2({ indice, animar = false, decorativo = false, className = '' }) {
  const { area, paso } = VISTAS_SOCIO[indice];
  return (
    <div className={`cilindro__paso area--${area} ${className}`.trim()} aria-hidden={decorativo || undefined}>
      <p className="cilindro__etiqueta">
        <span className="cilindro__punto" aria-hidden="true" />
        {etiquetaPaso(indice)}
      </p>
      <TituloScramble className="cilindro__titulo" segmentos={SEGMENTOS[indice]} activo={animar} />
      <p className="cilindro__apoyo">{paso.apoyo}</p>
      <ol className="cilindro__progreso" aria-hidden="true">
        {VISTAS_SOCIO.map((v, j) => (
          <li key={v.area} className={`cilindro__segmento${j === indice ? ' cilindro__segmento--actual' : ''}`} />
        ))}
      </ol>
    </div>
  );
}

/** Texto para lectores de pantalla del momento actual de la escena. */
function anunciar({ palabra, bloqueVisible, vista }) {
  const v = VISTAS_SOCIO[vista];
  if (bloqueVisible >= 0) return `${etiquetaPaso(bloqueVisible)}. ${v.paso.titulo} ${v.paso.apoyo} ${v.captura.alt}.`;
  const n = Math.min(PALABRAS_CILINDRO.length - 1, Math.round(palabra));
  return `${PALABRAS_CILINDRO[n].palabra}. ${v.captura.alt}.`;
}

/**
 * Escritorio: escena fijada (TRAMOS de 100vh). Acto 1: las palabras suben en un rodillo detrás
 * del teléfono y cada una, al quedar centrada, cambia su pantalla. Acto 2: el teléfono gira y se
 * acerca, acompañado de un paso por beneficio que alterna izquierda y derecha, con un resplandor
 * del color del área detrás del teléfono.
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
            actual.bloque === nuevo.bloque &&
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
        {/* Resplandor del área detrás del teléfono (que va del lado contrario al paso) */}
        {VISTAS_SOCIO.map((v, i) => (
          <span
            key={v.area}
            aria-hidden="true"
            className={`cilindro__resplandor area--${v.area} cilindro__resplandor--${i % 2 === 0 ? 'derecha' : 'izquierda'}${
              momento.bloque === i ? ' cilindro__resplandor--activo' : ''
            }`}
          />
        ))}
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
          <PasoActo2
            key={v.area}
            indice={i}
            decorativo
            animar={momento.bloqueVisible === i}
            className={`cilindro__paso--flotante cilindro__paso--${i % 2 === 0 ? 'izquierda' : 'derecha'}${
              momento.bloqueVisible === i ? ' cilindro__paso--activo' : ''
            }`}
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
 * chips para elegir la vista y los pasos apilados.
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
            <PasoActo2 indice={i} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 3 · Athlety en el celular del socio (#app). Acto 1: ATHLETY → RESERVA → ENTRENA → COMPITE →
 * ENTRA suben una a una en un rodillo detrás del teléfono 3D, que muestra la vista real de cada
 * una. Acto 2: el teléfono solo, con un paso por beneficio (etiqueta, título y apoyo).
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
