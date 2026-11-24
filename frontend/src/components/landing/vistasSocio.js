import capturaReservas from '../../assets/img/landing/socio-reservas.webp';
import capturaClases from '../../assets/img/landing/socio-clases.webp';
import capturaTorneos from '../../assets/img/landing/socio-torneos.webp';
import capturaQr from '../../assets/img/landing/socio-qr.webp';
import capturaCuenta from '../../assets/img/landing/socio-cuenta.webp';

/**
 * Vistas reales del socio que muestra el teléfono de la pantalla 3. Capturas con datos de
 * demostración (ver docs/landing/creditos.md). `bloque`: renglones del texto que acompaña a la
 * vista en el acto 2 (se arman letra por letra).
 */
export const VISTAS_SOCIO = [
  {
    area: 'reservas',
    bloque: ['Aparta tu cancha', 'en dos toques,', 'sin llamar al club'],
    etiqueta: 'Reservar',
    texto: 'Elige deporte y horario, y tu cancha queda apartada.',
    captura: { src: capturaReservas, alt: 'Pantalla Reservas del socio: Pádel elegido y su reserva de hoy en Pádel 2 a las 18:00' },
  },
  {
    area: 'clases',
    bloque: ['Inscríbete a clases', 'y evalúa a tus', 'instructores'],
    etiqueta: 'Clases',
    texto: 'Inscríbete, revisa horarios y evalúa a tus instructores.',
    captura: { src: capturaClases, alt: 'Pantalla Clases del socio: catálogo del martes con Yoga a las 7:00 y su cupo' },
  },
  {
    area: 'torneos',
    bloque: ['Compite en torneos', 'y sigue el bracket', 'de cada ronda'],
    etiqueta: 'Torneos',
    texto: 'Inscríbete, sigue el bracket y lleva a tus invitados.',
    captura: { src: capturaTorneos, alt: 'Pantalla Torneos del socio: Torneo Relámpago de Tenis, 28 de noviembre' },
  },
  {
    area: 'accesos',
    bloque: ['Entra al club', 'con tu código QR'],
    etiqueta: 'QR de acceso',
    texto: 'Entra al club mostrando tu código en recepción.',
    captura: { src: capturaQr, alt: 'Código QR de acceso del socio número S-0142' },
  },
  {
    area: 'ludoteca',
    bloque: ['Tu cuenta al día:', 'pagos, sanciones', 'y ludoteca'],
    etiqueta: 'Estado de cuenta',
    texto: 'Tus pagos, sanciones y la ludoteca, al día.',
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
