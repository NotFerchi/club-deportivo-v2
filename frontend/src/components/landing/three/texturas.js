/**
 * Texturas procedurales para los objetos del hero (CanvasTexture, sin imágenes descargadas):
 * ruido, normal maps generados desde un mapa de alturas y patrones (fibra de carbono, felpa…).
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/* ── Ruido de valor (determinista) ────────────────────────────── */
function hash(x, y, semilla) {
  const s = Math.sin(x * 127.1 + y * 311.7 + semilla * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function ruido(x, y, semilla = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, semilla);
  const b = hash(xi + 1, yi, semilla);
  const c = hash(xi, yi + 1, semilla);
  const d = hash(xi + 1, yi + 1, semilla);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, octavas = 4, semilla = 0) {
  let valor = 0;
  let amplitud = 0.5;
  let frecuencia = 1;
  for (let i = 0; i < octavas; i++) {
    valor += amplitud * ruido(x * frecuencia, y * frecuencia, semilla + i);
    frecuencia *= 2;
    amplitud *= 0.5;
  }
  return valor;
}

/* ── Utilidades de canvas ─────────────────────────────────────── */
function lienzo(tam) {
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  return c;
}

function repetible(textura, repetirU = 1, repetirV = 1) {
  textura.wrapS = RepeatWrapping;
  textura.wrapT = RepeatWrapping;
  textura.repeat.set(repetirU, repetirV);
  textura.anisotropy = 4;
  return textura;
}

/**
 * Normal map a partir de una función de altura h(x, y) ∈ [0, 1] (píxeles, con envoltura).
 * `fuerza` escala el relieve. Datos lineales (no color): no lleva colorSpace sRGB.
 */
export function normalDesdeAltura(tam, altura, fuerza = 2, repetirU = 1, repetirV = 1) {
  const alturas = new Float32Array(tam * tam);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) alturas[y * tam + x] = altura(x, y);
  const en = (x, y) => alturas[((y + tam) % tam) * tam + ((x + tam) % tam)];

  const c = lienzo(tam);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(tam, tam);
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const dx = (en(x + 1, y) - en(x - 1, y)) * fuerza;
      const dy = (en(x, y + 1) - en(x, y - 1)) * fuerza;
      const largo = Math.hypot(dx, dy, 1);
      const i = (y * tam + x) * 4;
      img.data[i] = ((-dx / largo) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / largo) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / largo) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return repetible(new CanvasTexture(c), repetirU, repetirV);
}

/** Mapa en escala de grises (p. ej. roughnessMap o variación de color) desde g(x, y) ∈ [0, 1]. */
export function grisDesde(tam, gris, repetirU = 1, repetirV = 1, color = false) {
  const c = lienzo(tam);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(tam, tam);
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const g = Math.max(0, Math.min(1, gris(x, y))) * 255;
      const i = (y * tam + x) * 4;
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const textura = repetible(new CanvasTexture(c), repetirU, repetirV);
  if (color) textura.colorSpace = SRGBColorSpace;
  return textura;
}

/* ── Patrones ─────────────────────────────────────────────────── */

/** Felpa: fibras finas + ondulación suave. */
export const alturaFelpa = (x, y) => fbm(x * 0.06, y * 0.06, 3, 1) * 0.55 + hash(x, y, 9) * 0.45;

/** Cuero con poro fino. */
export const alturaPoro = (x, y) => {
  const poro = hash(Math.floor(x / 3), Math.floor(y / 3), 4) > 0.82 ? 0 : 1;
  return fbm(x * 0.09, y * 0.09, 3, 2) * 0.5 + poro * 0.5;
};

/** Fibra de carbono (sarga 2×2): mechones alternos horizontales y verticales. */
const TAM_MECHON = 8;
export const alturaCarbono = (x, y) => {
  const cx = Math.floor(x / TAM_MECHON);
  const cy = Math.floor(y / TAM_MECHON);
  const horizontal = (cx + cy) % 4 < 2;
  const t = horizontal ? (y % TAM_MECHON) / TAM_MECHON : (x % TAM_MECHON) / TAM_MECHON;
  return Math.sin(t * Math.PI) * 0.85 + hash(x, y, 3) * 0.15;
};
export const grisCarbono = (x, y) => 0.72 + alturaCarbono(x, y) * 0.28;

/** Superficie mate rugosa (pala). */
export const alturaMate = (x, y) => fbm(x * 0.12, y * 0.12, 4, 6) * 0.7 + hash(x, y, 7) * 0.3;
