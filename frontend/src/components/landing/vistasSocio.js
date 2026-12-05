import capturaReservas from '../../assets/img/landing/socio-reservas.webp';
import capturaClases from '../../assets/img/landing/socio-clases.webp';
import capturaTorneos from '../../assets/img/landing/socio-torneos.webp';
import capturaQr from '../../assets/img/landing/socio-qr.webp';
import capturaCuenta from '../../assets/img/landing/socio-cuenta.webp';

/**
 * Vistas reales del socio que muestra el teléfono de la pantalla 3. Capturas con datos de
 * demostración (ver docs/landing/creditos.md). `area`: color de la vista (degradado de su área).
 * `paso`: bloque del acto 2 (etiqueta, título con su palabra `clave` en el degradado del área y
 * línea de apoyo).
 */
export const VISTAS_SOCIO = [
  {
    area: 'reservas',
    paso: {
      etiqueta: 'Reservas',
      titulo: 'Aparta tu cancha en dos toques.',
      clave: 'cancha',
      apoyo: 'Elige deporte y horario sin llamar al club.',
    },
    etiqueta: 'Reservar',
    captura: { src: capturaReservas, alt: 'Pantalla Reservas del socio: Pádel elegido y su reserva de hoy en Pádel 2 a las 18:00' },
  },
  {
    area: 'clases',
    paso: {
      etiqueta: 'Clases',
      titulo: 'Inscríbete a tu clase favorita.',
      clave: 'clase',
      apoyo: 'Revisa horarios y cupo, y evalúa a tus instructores.',
    },
    etiqueta: 'Clases',
    captura: { src: capturaClases, alt: 'Pantalla Clases del socio: catálogo del martes con Yoga a las 7:00 y su cupo' },
  },
  {
    area: 'torneos',
    paso: {
      etiqueta: 'Torneos',
      titulo: 'Compite y sigue cada ronda.',
      clave: 'Compite',
      apoyo: 'Inscríbete, revisa el bracket y lleva a tus invitados.',
    },
    etiqueta: 'Torneos',
    captura: { src: capturaTorneos, alt: 'Pantalla Torneos del socio: Torneo Relámpago de Tenis, 28 de noviembre' },
  },
  {
    area: 'accesos',
    paso: {
      etiqueta: 'Acceso',
      titulo: 'Entra al club con tu QR.',
      clave: 'QR',
      apoyo: 'Muéstralo en recepción y listo.',
    },
    etiqueta: 'QR de acceso',
    captura: { src: capturaQr, alt: 'Código QR de acceso del socio número S-0142' },
  },
  {
    area: 'ludoteca',
    paso: {
      etiqueta: 'Tu cuenta',
      titulo: 'Tu cuenta, siempre al día.',
      clave: 'cuenta',
      apoyo: 'Pagos, sanciones y ludoteca en un solo lugar.',
    },
    etiqueta: 'Estado de cuenta',
    captura: { src: capturaCuenta, alt: 'Inicio del socio: al corriente, una reserva hoy, un torneo activo y ludoteca' },
  },
];

/** Vista con la que arranca el teléfono (el inicio del socio). */
export const VISTA_INICIO = 4;

/**
 * Acto 1: palabras del cilindro, una a la vez, y la vista que muestra el teléfono con cada una.
 */
export const PALABRAS_CILINDRO = [
  { palabra: 'ATHLETY', vista: VISTA_INICIO },
  { palabra: 'RESERVA', vista: 0 },
  { palabra: 'ENTRENA', vista: 1 },
  { palabra: 'COMPITE', vista: 2 },
  { palabra: 'ENTRA', vista: 3 },
];

/** Las mismas palabras como banda (celular y movimiento reducido). */
export const TEXTO_BANDA = `${PALABRAS_CILINDRO.map((p) => p.palabra).join(' · ')} · `;
