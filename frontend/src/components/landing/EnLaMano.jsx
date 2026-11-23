import React, { useEffect, useRef, useState } from 'react';
import { Baby, BellRing, CalendarCheck, GraduationCap, QrCode, ShieldCheck, Trophy, UserCheck, Users } from 'lucide-react';
import capturaReservas from '../../assets/img/landing/socio-reservas.webp';
import capturaClases from '../../assets/img/landing/socio-clases.webp';
import capturaTorneos from '../../assets/img/landing/socio-torneos.webp';
import capturaQr from '../../assets/img/landing/socio-qr.webp';
import capturaCuenta from '../../assets/img/landing/socio-cuenta.webp';
import { useEnVista } from './hooks/useEnVista';
import { cargarMotorScroll, irAPosicion } from './scroll/scrollSuave';
import { TelefonoEnMano } from './TelefonoEnMano';
import { TituloMascara } from './TituloMascara';
import './EnLaMano.css';

/**
 * Pasos de la experiencia del socio. Capturas reales de las vistas del socio (datos de
 * demostración, tomadas con la API interceptada). `area` elige el degradado de la etiqueta.
 */
export const PASOS = [
  {
    area: 'reservas',
    etiqueta: 'Reservas',
    titulo: 'Aparta tu cancha en segundos',
    texto: 'Elige deporte, horario y listo. Sin llamadas ni libretas.',
    captura: { src: capturaReservas, alt: 'Pantalla Reservas del socio: Pádel elegido y su reserva de hoy en Pádel 2 a las 18:00' },
    notificaciones: [
      { icono: CalendarCheck, titulo: 'Reserva confirmada', texto: 'Pádel 2 · hoy 18:00' },
      { icono: BellRing, titulo: 'Recordatorio', texto: 'Tu reserva empieza en 1 h' },
    ],
  },
  {
    area: 'clases',
    etiqueta: 'Clases',
    titulo: 'Tus clases, siempre a la mano',
    texto: 'Inscríbete, revisa horarios y evalúa a tus instructores.',
    captura: { src: capturaClases, alt: 'Pantalla Clases del socio: catálogo del martes con Yoga a las 7:00 y su cupo' },
    notificaciones: [
      { icono: GraduationCap, titulo: 'Tu clase de Natación', texto: 'Empieza en 15 min' },
      { icono: UserCheck, titulo: 'Evalúa tu clase', texto: 'Instructora Laura Méndez' },
    ],
  },
  {
    area: 'torneos',
    etiqueta: 'Torneos',
    titulo: 'Compite con tu club',
    texto: 'Inscríbete, sigue el bracket y lleva a tus invitados.',
    captura: { src: capturaTorneos, alt: 'Pantalla Torneos del socio: Torneo Relámpago de Tenis, 28 de noviembre' },
    notificaciones: [
      { icono: Trophy, titulo: 'Inscripción abierta', texto: 'Torneo Relámpago de Tenis' },
      { icono: Users, titulo: 'Tu invitado', texto: 'Ya tiene pase de visita' },
    ],
  },
  {
    area: 'accesos',
    etiqueta: 'Accesos',
    titulo: 'Entra con tu QR',
    texto: 'Recepción registra entradas, salidas y visitas al instante.',
    captura: { src: capturaQr, alt: 'Código QR de acceso del socio número S-0142' },
    notificaciones: [
      { icono: QrCode, titulo: 'Entrada registrada', texto: '7:42 a. m.' },
      { icono: Users, titulo: 'Visita registrada', texto: 'Pase de un día' },
    ],
  },
  {
    area: 'ludoteca',
    etiqueta: 'Tu cuenta',
    titulo: 'Todo tu club en un lugar',
    texto: 'Estado de cuenta, sanciones y ludoteca desde tu celular.',
    captura: { src: capturaCuenta, alt: 'Inicio del socio: al corriente, una reserva hoy, un torneo activo y ludoteca' },
    notificaciones: [
      { icono: ShieldCheck, titulo: 'Sanción liberada', texto: 'Ya puedes reservar' },
      { icono: Baby, titulo: 'Ludoteca', texto: 'Emilia lleva 35 min' },
    ],
  },
];

const CAPTURAS = PASOS.map((p) => p.captura);
const DURACION_SALIDA_MS = 650;

function BloqueTexto({ paso, saliendo = false }) {
  const palabras = paso.titulo.split(' ');
  return (
    <div className={`en-la-mano__bloque${saliendo ? ' en-la-mano__bloque--saliendo' : ''}`} aria-hidden={saliendo || undefined}>
      <span className={`en-la-mano__etiqueta en-la-mano__etiqueta--${paso.area}`}>{paso.etiqueta}</span>
      <h3 className="en-la-mano__titulo">
        {palabras.map((palabra, i) => (
          <span key={`${palabra}-${i}`} className="en-la-mano__palabra">
            <span style={{ '--i': i }}>{palabra}</span>{' '}
          </span>
        ))}
      </h3>
      <p className="en-la-mano__texto">{paso.texto}</p>
    </div>
  );
}

function Notificaciones({ paso }) {
  return (
    <div className="en-la-mano__notificaciones" aria-hidden="true">
      {paso.notificaciones.map(({ icono: Icono, titulo, texto }, i) => (
        <div key={titulo} className={`en-la-mano__notificacion en-la-mano__notificacion--${i === 0 ? 'cerca' : 'lejos'}`}>
          <span className={`en-la-mano__icono en-la-mano__etiqueta--${paso.area}`}>
            <Icono size={18} />
          </span>
          <span>
            <strong>{titulo}</strong>
            <span>{texto}</span>
          </span>
          <span className="en-la-mano__hora">ahora</span>
        </div>
      ))}
    </div>
  );
}

/** Celular / movimiento reducido: los pasos apilados, captura arriba y texto abajo. */
function PasoApilado({ paso }) {
  const ref = useRef(null);
  const visible = useEnVista(ref, { margen: '0px 0px -10% 0px', unaVez: true });
  return (
    <article ref={ref} className={`en-la-mano__apilado${visible ? ' en-la-mano__apilado--visible' : ''}`}>
      <div className="en-la-mano__apilado-telefono">
        <TelefonoEnMano capturas={[paso.captura]} indice={0} />
      </div>
      <BloqueTexto paso={paso} />
    </article>
  );
}

/**
 * 2 · "En la mano": escena fijada de 5 pasos (escritorio). Cada paso cambia juntos la captura,
 * el texto, la etiqueta (color por área) y dos notificaciones de vidrio alrededor del teléfono.
 * Se entra con la cortina: esta sección sube por encima del hero.
 */
export function EnLaMano({ completo }) {
  const pasosRef = useRef(null);
  const escenaRef = useRef(null);
  const [indice, setIndice] = useState(0);
  const [anterior, setAnterior] = useState(null);
  const indiceRef = useRef(0);

  // Paso actual según el avance del scroll dentro de la escena fijada
  useEffect(() => {
    if (!completo) return undefined;
    const contenedor = pasosRef.current;
    let disparador = null;
    let cancelado = false;
    let temporizador = 0;
    cargarMotorScroll().then(({ ScrollTrigger }) => {
      if (cancelado || !contenedor) return;
      disparador = ScrollTrigger.create({
        trigger: contenedor,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          const nuevo = Math.min(PASOS.length - 1, Math.floor(progress * PASOS.length));
          if (nuevo === indiceRef.current) return;
          setAnterior(indiceRef.current);
          indiceRef.current = nuevo;
          setIndice(nuevo);
          clearTimeout(temporizador);
          temporizador = setTimeout(() => setAnterior(null), DURACION_SALIDA_MS);
        },
      });
    });
    return () => {
      cancelado = true;
      clearTimeout(temporizador);
      disparador?.kill();
    };
  }, [completo]);

  // El teléfono se inclina siguiendo al cursor (máx. ±8°)
  const alMoverCursor = (e) => {
    const escena = escenaRef.current;
    if (!escena) return;
    const rect = escena.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    escena.style.setProperty('--inclinar-y', `${(x * 16).toFixed(2)}deg`);
    escena.style.setProperty('--inclinar-x', `${(-y * 12).toFixed(2)}deg`);
  };

  // Indicador: saltar al centro del tramo de scroll de cada paso
  const irAPaso = (i) => {
    const contenedor = pasosRef.current;
    if (!contenedor) return;
    const inicio = contenedor.getBoundingClientRect().top + window.scrollY;
    const recorrido = contenedor.offsetHeight - window.innerHeight;
    irAPosicion(inicio + ((i + 0.5) / PASOS.length) * recorrido);
  };

  const paso = PASOS[indice];

  return (
    <section id="experiencia" tabIndex={-1} aria-labelledby="experiencia-titulo" className="landing-seccion landing-cortina en-la-mano">
      <div className="en-la-mano__intro">
        <TituloMascara
          id="experiencia-titulo"
          lineas={['Todo tu club,', 'en la mano', 'de cada socio.']}
          className="en-la-mano__titular"
        />
        <p className="en-la-mano__bajada">Reservas, clases, torneos y accesos desde el celular. Así se ve un día con Athlety.</p>
      </div>

      {completo ? (
        <div ref={pasosRef} className="en-la-mano__pasos" style={{ '--pasos': PASOS.length }}>
          <div ref={escenaRef} className="en-la-mano__escena" onPointerMove={alMoverCursor}>
            <nav className="en-la-mano__progreso" aria-label="Pasos de la experiencia">
              {PASOS.map((p, i) => (
                <button
                  key={p.etiqueta}
                  type="button"
                  className={`en-la-mano__punto${i === indice ? ' en-la-mano__punto--activo' : ''}`}
                  aria-current={i === indice ? 'step' : undefined}
                  aria-label={`${i + 1}. ${p.etiqueta}`}
                  onClick={() => irAPaso(i)}
                />
              ))}
            </nav>

            <div className="en-la-mano__columna-texto" aria-live="polite">
              {anterior !== null && <BloqueTexto key={`sale-${anterior}`} paso={PASOS[anterior]} saliendo />}
              <BloqueTexto key={`paso-${indice}`} paso={paso} />
            </div>

            <div className="en-la-mano__columna-telefono">
              <div className="en-la-mano__brillo" aria-hidden="true" />
              <Notificaciones key={`notif-${indice}`} paso={paso} />
              <div className="en-la-mano__telefono">
                <TelefonoEnMano capturas={CAPTURAS} indice={indice} anterior={anterior} />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="en-la-mano__lista">
          {PASOS.map((p) => (
            <PasoApilado key={p.etiqueta} paso={p} />
          ))}
        </div>
      )}
    </section>
  );
}

export default EnLaMano;
