import { describe, expect, it } from 'vitest';
import { calcularRecorrido } from '../fondo/tonoRecorrido';

const VH = 1000;
// claro → claro → navy → claro; `bordeNavy`: borde superior de la sección navy en la ventana
const recorrido = (bordeNavy) =>
  calcularRecorrido({ tonos: [0, 0, 1, 0], bordes: [-3000, -1000, bordeNavy, bordeNavy + 2000], vh: VH, avance: 0.5 });

describe('tono del lienzo continuo', () => {
  it('no cambia hasta que la sección navy llega al 75 % de la ventana', () => {
    const r = recorrido(800);
    expect(r.fondo).toBe(0);
    expect(r.texto).toBe(0);
    expect(r.visibles).toEqual([1, 1, 0, 0]);
  });

  it('pasa de claro a navy gradualmente en 50vh, sin saltos', () => {
    const valores = [750, 650, 500, 350, 250].map((borde) => recorrido(borde).fondo);
    expect(valores).toEqual([0, 0.2, 0.5, 0.8, 1]);
  });

  it('a media transición nada queda en texto medio-gris visible: sale el contenido claro y aún no entra el navy', () => {
    const r = recorrido(500);
    expect(r.visibles[1]).toBe(0);
    expect(r.visibles[2]).toBe(0);
  });

  it('el texto cambia a blanco ya con el fondo oscuro y el contenido navy aparece al final', () => {
    const r = recorrido(250);
    expect(r.texto).toBe(1);
    expect(r.visibles[2]).toBe(1);
    expect(r.visibles[1]).toBe(0);
  });

  it('de regreso a claro también es gradual (simétrico)', () => {
    // la sección clara siguiente entra a la mitad de su zona
    const r = calcularRecorrido({ tonos: [0, 1, 0], bordes: [-5000, -2000, 500], vh: VH, avance: 0.9 });
    expect(r.fondo).toBe(0.5);
  });

  it('el hielo del degradado claro sube poco a poco a lo largo del recorrido', () => {
    const inicio = calcularRecorrido({ tonos: [0], bordes: [0], vh: VH, avance: 0 }).hielo;
    const fin = calcularRecorrido({ tonos: [0], bordes: [0], vh: VH, avance: 1 }).hielo;
    expect(fin).toBeGreaterThan(inicio);
  });
});
