import React from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../../../components/ui';
import './CabeceraModal.css';

/**
 * Cabecera navy de los modales de operación diaria (diseño Stitch M5).
 * Se usa dentro de <Modal hideHeader title="…"> como primer hijo.
 */
export function CabeceraModal({ icono, titulo, subtitulo, onClose }) {
  return (
    <div className="cabecera-modal">
      <div className="cabecera-modal__top">
        <span className="cabecera-modal__icon" aria-hidden="true">{icono}</span>
        <IconButton label="Cerrar" variant="glass" onClick={onClose}><X size={18} /></IconButton>
      </div>
      <h2 className="cabecera-modal__title">{titulo}</h2>
      {subtitulo && <p className="cabecera-modal__subtitle">{subtitulo}</p>}
    </div>
  );
}

export default CabeceraModal;
