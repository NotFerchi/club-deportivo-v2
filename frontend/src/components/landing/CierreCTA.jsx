import React, { useRef } from 'react';
import { brand } from '../../config/brand';
import { Button } from '../ui';
import { useEnVista } from './hooks/useEnVista';
import { TituloMascara } from './TituloMascara';
import { TituloVapor } from './vapor/TituloVapor';
import './CierreCTA.css';

const PALABRAS_CIERRE = ['Reserva', 'Registra', 'Controla', 'Compite'];

/**
 * 8 · Cierre y contacto (#contacto): degradado navy → celeste, llamado a la acción y la
 * palabra "athlety" que se condensa de partículas (motor de vapor) al entrar en vista.
 * Con movimiento reducido se muestra el logotipo estático.
 */
export function CierreCTA({ reducido, ligero, onAgendarDemo, onIniciarSesion }) {
  const vaporRef = useRef(null);
  const montarVapor = useEnVista(vaporRef, { margen: '0px 0px -10% 0px', unaVez: true });

  return (
    <section id="contacto" tabIndex={-1} aria-labelledby="cierre-titulo" className="landing-seccion landing-cortina cierre">
      <div className="cierre__marco">
        <TituloMascara id="cierre-titulo" lineas={['Lleva tu club', 'al siguiente nivel.']} className="cierre__titular" />
        <p className="cierre__lead">Te mostramos {brand.nombre} con los datos de tu club.</p>
        <div className="cierre__acciones">
          <Button variant="sky" onClick={onAgendarDemo}>Agenda una demo</Button>
          <Button variant="glass" onClick={onIniciarSesion}>Iniciar sesión</Button>
        </div>

        <div ref={vaporRef} className="cierre__vapor">
          {reducido ? (
            <span className="cierre__wordmark" role="img" aria-label={brand.nombre} />
          ) : (
            montarVapor && (
              <TituloVapor
                id="cierre-marca"
                as="p"
                palabras={PALABRAS_CIERRE}
                accesible={brand.nombre}
                ligero={ligero}
              />
            )
          )}
        </div>
      </div>
    </section>
  );
}

export default CierreCTA;
