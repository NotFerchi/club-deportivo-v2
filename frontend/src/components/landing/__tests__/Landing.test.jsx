import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Home from '../../../pages/Home';
import { brand } from '../../../config/brand';

// prefers-reduced-motion simulado: la landing debe renderizar la versión estática (sin 3D,
// sin vapor, sin pin) y sin errores en jsdom.
function simularMovimientoReducido() {
  window.matchMedia = vi.fn((consulta) => ({
    matches: consulta.includes('prefers-reduced-motion'),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Landing Athlety', () => {
  const matchMediaOriginal = window.matchMedia;

  beforeEach(() => {
    simularMovimientoReducido();
  });

  afterEach(() => {
    window.matchMedia = matchMediaOriginal;
    document.documentElement.className = '';
  });

  it('renderiza sin errores con movimiento reducido y sin canvas', () => {
    const { container } = renderLanding();
    expect(screen.getByRole('heading', { level: 1, name: /La plataforma para clubes y canchas/ })).toBeInTheDocument();
    expect(container.querySelector('canvas')).toBeNull();
    for (const id of ['inicio', 'experiencia', 'modulos', 'como-funciona', 'plataforma', 'para-clubes', 'preguntas', 'contacto']) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it('cada enlace de la navegación apunta a una sección que existe', () => {
    const { container } = renderLanding();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const enlaces = within(nav).getAllByRole('link').filter((a) => a.getAttribute('href') !== '#inicio');
    expect(enlaces).toHaveLength(4);
    for (const enlace of enlaces) {
      expect(container.querySelector(enlace.getAttribute('href'))).not.toBeNull();
    }
  });

  it('"Iniciar sesión" lleva al login actual', async () => {
    renderLanding();
    await userEvent.click(screen.getAllByRole('button', { name: 'Iniciar sesión' })[0]);
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });

  it('"Agenda una demo" abre el modal y marca el contacto como demostración', async () => {
    renderLanding();
    await userEvent.click(screen.getAllByRole('button', { name: 'Agenda una demo' })[0]);
    const dialogo = screen.getByRole('dialog', { name: 'Agenda una demo' });
    expect(brand.contacto.esDemo).toBe(true);
    expect(within(dialogo).getByText(/Datos de demostración/)).toBeInTheDocument();
    expect(within(dialogo).getByText(brand.contacto.correo)).toBeInTheDocument();
  });
});
