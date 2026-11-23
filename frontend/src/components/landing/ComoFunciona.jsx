import React, { useRef } from 'react';
import { useEnVista } from './hooks/useEnVista';
import { TituloMascara } from './TituloMascara';
import './ComoFunciona.css';

export const PASOS_ARRANQUE = [
  {
    numero: '01',
    titulo: 'Carga a tus socios con Excel',
    texto: 'Sube tu padrón en un archivo y Athlety valida los datos antes de darlos de alta.',
  },
  {
    numero: '02',
    titulo: 'Configura canchas, clases y torneos',
    texto: 'Define espacios, horarios, disciplinas, instructores y categorías una sola vez.',
  },
  {
    numero: '03',
    titulo: 'Opera el día a día desde recepción',
    texto: 'Accesos con QR, visitas, reservas y ludoteca con el club en tiempo real.',
  },
];

function Paso({ paso, indice }) {
  const ref = useRef(null);
  const visible = useEnVista(ref, { margen: '0px 0px -12% 0px', unaVez: true });
  return (
    <li ref={ref} className={`como__paso${visible ? ' como__paso--visible' : ''}`} style={{ '--i': indice }}>
      <span className="como__numero" aria-hidden="true">{paso.numero}</span>
      <div className="como__contenido">
        <h3 className="como__titulo">{paso.titulo}</h3>
        <p className="como__texto">{paso.texto}</p>
      </div>
    </li>
  );
}

/** 4 · Cómo funciona: tres pasos grandes estilo editorial (fondo claro, números enormes peso 500). */
export function ComoFunciona() {
  return (
    <section id="como-funciona" tabIndex={-1} aria-labelledby="como-titulo" className="landing-seccion landing-cortina como">
      <div className="como__marco">
        <span className="como__kicker">Cómo funciona</span>
        <TituloMascara id="como-titulo" lineas={['Tu club en marcha', 'en tres pasos.']} className="como__titular" />
        <ol className="como__pasos">
          {PASOS_ARRANQUE.map((p, i) => (
            <Paso key={p.numero} paso={p} indice={i} />
          ))}
        </ol>
      </div>
    </section>
  );
}

export default ComoFunciona;
