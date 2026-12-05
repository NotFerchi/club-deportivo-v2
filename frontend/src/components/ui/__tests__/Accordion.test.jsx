import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Accordion } from '../Accordion';

const items = [
  { pregunta: '¿Qué es Athlety?', respuesta: 'Una plataforma para clubes.' },
  { pregunta: '¿Funciona en celular?', respuesta: 'Sí.' },
];

describe('Accordion', () => {
  it('muestra las preguntas cerradas y abre una con clic', async () => {
    const { container } = render(<Accordion items={items} />);
    const detalles = container.querySelectorAll('details');
    expect(detalles).toHaveLength(2);
    expect(detalles[0]).not.toHaveAttribute('open');

    await userEvent.click(screen.getByText('¿Qué es Athlety?'));
    expect(detalles[0]).toHaveAttribute('open');
    expect(detalles[1]).not.toHaveAttribute('open');
  });

  it('aplica la variante oscura', () => {
    const { container } = render(<Accordion items={items} variant="oscuro" />);
    expect(container.firstChild).toHaveClass('ui-accordion', 'ui-accordion--oscuro');
  });
});
