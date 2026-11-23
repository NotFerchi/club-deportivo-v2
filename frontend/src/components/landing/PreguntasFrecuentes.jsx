import React from 'react';
import { Accordion } from '../ui';
import { TituloMascara } from './TituloMascara';
import './PreguntasFrecuentes.css';

export const PREGUNTAS = [
  {
    pregunta: '¿Qué es Athlety?',
    respuesta:
      'Una plataforma para administrar un club deportivo o centro de canchas: reservas, control de accesos con QR, socios, clases e instructores, torneos, ludoteca y sanciones en un solo lugar.',
  },
  {
    pregunta: '¿Para quién es?',
    respuesta:
      'Para el club y su gente: los socios reservan y se inscriben desde el celular; recepción, instructores, coordinación y administración tienen cada uno su propio tablero.',
  },
  {
    pregunta: '¿Cómo se registran los socios?',
    respuesta:
      'El alta se hace en el club. Administración puede cargar el padrón completo con un archivo de Excel, que se valida antes de guardarse, y después dar de alta socios uno por uno.',
  },
  {
    pregunta: '¿Funciona en el celular?',
    respuesta:
      'Sí. La vista del socio está pensada para el celular, incluido su QR de acceso; los tableros del personal funcionan en computadora y tableta.',
  },
  {
    pregunta: '¿Cómo pido una demo?',
    respuesta:
      'Usa el botón "Agenda una demo" de esta página: ahí están los datos de contacto. Te mostramos Athlety con la información de tu club.',
  },
];

/** 7 · Preguntas frecuentes: acordeón accesible del kit (<details>/<summary>). */
export function PreguntasFrecuentes() {
  return (
    <section id="preguntas" tabIndex={-1} aria-labelledby="faq-titulo" className="landing-seccion landing-cortina faq">
      <div className="faq__marco">
        <div className="faq__encabezado">
          <span className="faq__kicker">Preguntas frecuentes</span>
          <TituloMascara id="faq-titulo" lineas={['Lo que suelen', 'preguntarnos.']} className="faq__titular" />
        </div>
        <Accordion items={PREGUNTAS} />
      </div>
    </section>
  );
}

export default PreguntasFrecuentes;
