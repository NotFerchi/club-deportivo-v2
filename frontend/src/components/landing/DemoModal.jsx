import React from 'react';
import { brand } from '../../config/brand';
import { Alert, Button, Modal, Stack, Text } from '../ui';

/**
 * "Agenda una demo": modal informativo con el contacto de brand.js.
 * Mientras `contacto.esDemo` sea true se avisa que los datos son de ejemplo.
 */
export function DemoModal({ isOpen, onClose }) {
  const { contacto } = brand;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Agenda una demo"
      subtitle={`Te mostramos cómo ${brand.nombre} resuelve reservas, accesos, socios y torneos con los datos de tu club.`}
      closeOnOverlayClick
      footer={<Button onClick={onClose}>Entendido</Button>}
    >
      <Stack gap={16}>
        {contacto.esDemo && (
          <Alert variant="warning">
            Datos de demostración: este contacto es de ejemplo y todavía no recibe solicitudes.
          </Alert>
        )}
        <Stack gap={4}>
          <Text variant="overline" muted>Escríbenos</Text>
          <Text variant="small">{contacto.correo}</Text>
          <Text variant="small">Tel. {contacto.telefono}</Text>
        </Stack>
        <Stack gap={4}>
          <Text variant="overline" muted>Horario de atención</Text>
          {contacto.horario.map((h) => (
            <Text key={h.dias} variant="small"><strong>{h.dias}:</strong> {h.horas}</Text>
          ))}
        </Stack>
      </Stack>
    </Modal>
  );
}

export default DemoModal;
