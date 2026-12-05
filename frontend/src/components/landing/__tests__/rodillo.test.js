import { describe, expect, it } from 'vitest';
import { ANCHO_PALABRA, medirRodillo } from '../three/rodillo';
import { leerTramo } from '../tramosTelefono';
import { PALABRAS_CILINDRO } from '../vistasSocio';

// Proporciones de las palabras con Plus Jakarta 800 estrechada (aprox.): la más larga y su lienzo
const PALABRA = { anchoPorGlifo: 4.6, altoPorGlifo: 1.21 };

describe('rodillo de palabras', () => {
  for (const [ancho, alto] of [
    [1440, 900],
    [1920, 1080],
    [1280, 1024],
    [2560, 1080],
  ]) {
    it(`en ${ancho}×${alto} la palabra más larga cabe a lo ancho y los renglones no se tocan`, () => {
      const altoVisible = 7.2;
      const anchoVisible = (altoVisible * ancho) / alto;
      const { altoGlifo, radio, separacion } = medirRodillo({ anchoVisible, altoVisible, ...PALABRA });
      // Sin recortar letras: el texto ocupa a lo más el 96 % del ancho
      expect(altoGlifo * PALABRA.anchoPorGlifo).toBeLessThanOrEqual(ANCHO_PALABRA * anchoVisible + 1e-9);
      // El arco entre renglones es mayor que el lienzo completo de una palabra (letra + márgenes)
      expect(separacion * radio).toBeGreaterThan(altoGlifo * PALABRA.altoPorGlifo);
    });
  }

  it('es fluido: en una ventana más ancha la letra crece, igual para todas las palabras', () => {
    const angosta = medirRodillo({ anchoVisible: 7.2 * 1.25, altoVisible: 7.2, ...PALABRA }).altoGlifo;
    const ancha = medirRodillo({ anchoVisible: 7.2 * 1.6, altoVisible: 7.2, ...PALABRA }).altoGlifo;
    expect(ancha).toBeGreaterThan(angosta);
  });

  it('el teléfono muestra la vista de la palabra que queda centrada', () => {
    let anterior = -1;
    for (let p = 0; p < 0.5; p += 0.002) {
      const { palabra, vista } = leerTramo(p);
      const centrada = Math.min(PALABRAS_CILINDRO.length - 1, Math.round(palabra));
      expect(vista).toBe(PALABRAS_CILINDRO[centrada].vista);
      expect(palabra).toBeGreaterThanOrEqual(anterior); // el rodillo solo sube
      anterior = palabra;
    }
  });
});
