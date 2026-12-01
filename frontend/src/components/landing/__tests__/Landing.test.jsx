import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Home from '../../../pages/Home';
import { brand } from '../../../config/brand';
import { VISTAS_SOCIO } from '../vistasSocio';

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
    expect(screen.getByRole('heading', { level: 1, name: /Tu club, a un toque./ })).toBeInTheDocument();
    expect(container.querySelector('canvas')).toBeNull();
    for (const id of ['inicio', 'experiencia', 'app', 'modulos', 'como-funciona', 'plataforma', 'para-clubes', 'preguntas', 'contacto']) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it('cada enlace de la navegación apunta a una sección que existe', () => {
    const { container } = renderLanding();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const enlaces = within(nav).getAllByRole('link').filter((a) => a.getAttribute('href') !== '#inicio');
    expect(enlaces).toHaveLength(3);
    for (const enlace of enlaces) {
      expect(container.querySelector(enlace.getAttribute('href'))).not.toBeNull();
    }
  });

  it('"Entrar a mi club" lleva al login actual', async () => {
    renderLanding();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a mi club' }));
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
  });

  it('el portal del socio no vende: sin "Agenda una demo" en el hero y enlace a dueños', () => {
    const { container } = renderLanding();
    const hero = container.querySelector('#inicio');
    expect(within(hero).queryByRole('button', { name: 'Agenda una demo' })).toBeNull();
    expect(within(hero).getByRole('link', { name: '¿Eres dueño de un club?' })).toHaveAttribute('href', '#para-clubes');
    const clubes = container.querySelector('#para-clubes');
    expect(within(clubes).getByRole('button', { name: 'Agenda una demo' })).toBeInTheDocument();
  });

  it('pantalla 2: con movimiento reducido la frase queda fija y sin canvas de vapor', () => {
    const { container } = renderLanding();
    const portal = container.querySelector('#experiencia');
    expect(within(portal).getByRole('heading', { level: 2, name: 'Todo tu club, en un solo lugar.' })).toBeVisible();
    expect(within(portal).getByText(/entra con tu QR y revisa tu cuenta desde el celular/)).toBeInTheDocument();
    expect(portal.querySelector('canvas')).toBeNull();
  });

  it('pantalla 3: con movimiento reducido es un carrusel con banda y pasos apilados; los chips cambian la vista', async () => {
    const { container } = renderLanding();
    const app = container.querySelector('#app');
    expect(app.querySelector('canvas')).toBeNull();
    expect(app.querySelector('.cilindro__banda--quieta')).toHaveTextContent('ATHLETY · RESERVA · ENTRENA · COMPITE · ENTRA');
    for (const [i, v] of VISTAS_SOCIO.entries()) {
      expect(within(app).getByText(v.paso.apoyo)).toBeInTheDocument();
      expect(within(app).getByText(v.paso.clave)).toHaveClass('cilindro__clave');
      expect(within(app).getByText(new RegExp(`0${i + 1} / 05 · ${v.paso.etiqueta}`))).toBeInTheDocument();
    }
    const chips = within(app).getByRole('group', { name: 'Vistas del socio' });
    // Arranca en el inicio del socio, como ATHLETY en la escena 3D
    expect(within(chips).getByRole('button', { name: /Estado de cuenta/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(chips).getByRole('button', { name: 'QR de acceso' }));
    expect(within(chips).getByRole('button', { name: /QR de acceso/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(app).getByRole('img', { name: /Código QR de acceso del socio/ })).toBeInTheDocument();
  });

  it('para el personal: con movimiento reducido, las 4 tarjetas de rol apiladas y sin pin', () => {
    const { container } = renderLanding();
    const modulos = container.querySelector('#modulos');
    expect(modulos.querySelector('.modulos__pila')).toBeNull();
    const tarjetas = within(modulos).getAllByRole('article');
    expect(tarjetas).toHaveLength(4);
    [
      ['01. Recepción', 'athlety.app/recepcion'],
      ['02. Instructor', 'athlety.app/instructor'],
      ['03. Coordinador', 'athlety.app/coordinador'],
      ['04. Administración', 'athlety.app/admin'],
    ].forEach(([etiqueta, url], i) => {
      expect(within(tarjetas[i]).getByText(etiqueta)).toBeInTheDocument();
      // La captura completa dentro de una ventana de navegador con su URL
      expect(within(tarjetas[i]).getByText(url)).toBeInTheDocument();
      expect(within(tarjetas[i]).getByRole('img')).toHaveAttribute('alt');
    });
  });

  it('cifras: con movimiento reducido muestran el valor final, sin animación, y siguen marcadas como demo', () => {
    const { container } = renderLanding();
    const cifras = container.querySelector('#plataforma');
    const numeros = [...cifras.querySelectorAll('.cifras__numero')].map((n) => n.textContent);
    expect(numeros).toEqual(['12,480', '3,200', '1,850']);
    expect(within(cifras).getByText('Cifras ilustrativas de demostración.')).toBeInTheDocument();
  });

  it('el footer acredita los modelos 3D (CC BY 4.0) con su autor', () => {
    renderLanding();
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText(/Modelos 3D: créditos/)).toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: 'Mikhail Kadilnikov' })).toHaveAttribute('href', 'https://sketchfab.com/MikhailKadilnikov');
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
