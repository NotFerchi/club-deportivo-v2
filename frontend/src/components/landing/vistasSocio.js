import capturaReservas from '../../assets/img/landing/socio-reservas.webp';
import capturaClases from '../../assets/img/landing/socio-clases.webp';
import capturaTorneos from '../../assets/img/landing/socio-torneos.webp';
import capturaQr from '../../assets/img/landing/socio-qr.webp';
import capturaCuenta from '../../assets/img/landing/socio-cuenta.webp';

/**
 * Vistas reales del socio que recorre la pantalla 3 (un tramo de scroll por vista).
 * Capturas con datos de demostración (ver docs/landing/creditos.md). `area` elige el color
 * de la etiqueta.
 */
export const VISTAS_SOCIO = [
  {
    area: 'reservas',
    etiqueta: 'Reservar',
    texto: 'Elige deporte y horario, y tu cancha queda apartada.',
    captura: { src: capturaReservas, alt: 'Pantalla Reservas del socio: Pádel elegido y su reserva de hoy en Pádel 2 a las 18:00' },
  },
  {
    area: 'clases',
    etiqueta: 'Clases',
    texto: 'Inscríbete, revisa horarios y evalúa a tus instructores.',
    captura: { src: capturaClases, alt: 'Pantalla Clases del socio: catálogo del martes con Yoga a las 7:00 y su cupo' },
  },
  {
    area: 'torneos',
    etiqueta: 'Torneos',
    texto: 'Inscríbete, sigue el bracket y lleva a tus invitados.',
    captura: { src: capturaTorneos, alt: 'Pantalla Torneos del socio: Torneo Relámpago de Tenis, 28 de noviembre' },
  },
  {
    area: 'accesos',
    etiqueta: 'QR de acceso',
    texto: 'Entra al club mostrando tu código en recepción.',
    captura: { src: capturaQr, alt: 'Código QR de acceso del socio número S-0142' },
  },
  {
    area: 'ludoteca',
    etiqueta: 'Estado de cuenta',
    texto: 'Tus pagos, sanciones y la ludoteca, al día.',
    captura: { src: capturaCuenta, alt: 'Inicio del socio: al corriente, una reserva hoy, un torneo activo y ludoteca' },
  },
];

/** Texto que gira en la hélice (y en la banda de celular). */
export const TEXTO_HELICE = 'RESERVA · ENTRENA · COMPITE · ENTRA · ';
