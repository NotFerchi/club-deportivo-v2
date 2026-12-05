/**
 * Patrones procedurales de los objetos del hero: funciones puras (sin DOM ni three.js) para que
 * corran igual en el Web Worker y, si no hay Worker, en el hilo principal por tramos.
 *
 * Cada patrón define, en coordenadas UV normalizadas (u, v ∈ [0, 1), v = 0 abajo como en WebGL):
 *   altura(u, v, x, y)     relieve ∈ [0, 1] → normal map
 *   rugosidad(u, v, h)     ∈ [0, 1] → roughnessMap (canal G) y sheenRoughnessMap (canal A)
 *   anisotropia(u, v, h)   (opcional) fuerza ∈ [0, 1] → anisotropyMap (canal B; dirección = la del material)
 *   tono(u, v, h)          (opcional) gris ∈ [0, 1] → map (multiplica el color por vértice del área)
 *   relieve                pendiente del normal map (referida a 1024 px, igual en cualquier resolución)
 * El ruido es periódico: los mapas se repiten (RepeatWrapping) sin costuras.
 */

/* ── Ruido ────────────────────────────────────────────────────── */
function hash(x, y, semilla) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(semilla, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido de valor periódico: `fu` × `fv` celdas por tile. */
function ruido(u, v, fu, fv, semilla) {
  const x = u * fu;
  const y = v * fv;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  // u, v ≥ 0: los índices nunca son negativos
  const x0 = xi % fu;
  const x1 = (xi + 1) % fu;
  const y0 = yi % fv;
  const y1 = (yi + 1) % fv;
  const a = hash(x0, y0, semilla);
  const b = hash(x1, y0, semilla);
  const c = hash(x0, y1, semilla);
  const d = hash(x1, y1, semilla);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** fBm periódico (cada octava duplica la frecuencia y sigue siendo entera). */
function fbm(u, v, f, octavas, semilla) {
  let valor = 0;
  let amplitud = 0.5;
  let total = 0;
  for (let i = 0; i < octavas; i++) {
    valor += amplitud * ruido(u, v, f << i, f << i, semilla + i);
    total += amplitud;
    amplitud *= 0.5;
  }
  return valor / total;
}

/**
 * Celular (Worley) periódico con `n` celdas por tile: deja F1 y F2 (en unidades de celda).
 * Cada punto queda en la mitad central de su celda, así basta revisar las 2×2 celdas más
 * cercanas (en vez de 3×3) con el mismo resultado visual.
 */
let F1 = 0;
let F2 = 0;
function worley(u, v, n, semilla) {
  const x = u * n;
  const y = v * n;
  const xi = Math.floor(x - 0.5);
  const yi = Math.floor(y - 0.5);
  F1 = 9;
  F2 = 9;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const cx = xi + dx;
      const cy = yi + dy;
      const r = hash((cx + n) % n, (cy + n) % n, semilla);
      const ex = cx + 0.25 + r * 0.5 - x;
      const ey = cy + 0.25 + ((r * 65536) % 1) * 0.5 - y; // 2.ª coordenada: bits bajos del mismo hash
      const d = ex * ex + ey * ey; // al cuadrado; la raíz va al final
      if (d < F1) {
        F2 = F1;
        F1 = d;
      } else if (d < F2) F2 = d;
    }
  }
  F1 = Math.sqrt(F1);
  F2 = Math.sqrt(F2);
}

const saturar = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const suave = (a, b, x) => {
  const t = saturar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);

/* ── Patrones ─────────────────────────────────────────────────── */
const TOWS = 16; // mechones por tile en la sarga de carbono
const VUELTAS_CINTA = 10; // vueltas de la cinta del grip por tile
const BARBAS = 16; // plumas en la falda del gallito (igual que el dibujo de color)

export const PATRONES = {
  /** Fibra de carbono, sarga 2×2: mechones alternos con estrías finas; la resina entre mechones es más rugosa. */
  carbono: {
    relieve: 3,
    altura(u, v) {
      const cx = Math.floor(u * TOWS);
      const cy = Math.floor(v * TOWS);
      const horizontal = (cx + cy) % 4 < 2;
      const t = fract(horizontal ? v * TOWS : u * TOWS);
      const estria = ruido(u, v, horizontal ? 32 : 1024, horizontal ? 1024 : 32, 3);
      return Math.sin(t * Math.PI) * 0.85 + estria * 0.15;
    },
    rugosidad: (u, v, h) => 0.55 + (1 - h) * 0.45,
    tono: (u, v, h) => 0.72 + h * 0.28,
  },

  /** Cinta de grip enrollada en espiral: borde solapado, textura perforada fina y desgaste. */
  cinta: {
    relieve: 4,
    altura(u, v) {
      const s = fract(u + v * VUELTAS_CINTA);
      const solape = suave(0, 0.08, s) * (1 - 0.25 * s); // escalón en el borde de cada vuelta
      worley(u, v, 96, 5);
      const poro = suave(0.15, 0.45, F1);
      return solape * 0.7 + poro * 0.2 + fbm(u, v, 16, 3, 8) * 0.1;
    },
    rugosidad: (u, v, h) => 0.82 + (1 - h) * 0.18 - fbm(u, v, 8, 2, 11) * 0.1,
  },

  /** Felpa: fibras rizadas finas sobre una ondulación suave. */
  felpa: {
    relieve: 2.5,
    altura(u, v, x, y) {
      return fbm(u, v, 12, 3, 1) * 0.45 + fbm(u, v, 96, 2, 4) * 0.35 + hash(x, y, 9) * 0.2;
    },
    rugosidad: (u, v, h) => 0.8 + h * 0.2,
  },

  /** Cuero sintético granulado (balón): granos redondeados; la grieta entre granos es más rugosa. */
  poro: {
    relieve: 3,
    altura(u, v) {
      worley(u, v, 72, 2);
      const grano = 1 - suave(0, 0.75, F1);
      return grano * 0.8 + fbm(u, v, 24, 2, 6) * 0.2;
    },
    rugosidad: (u, v, h) => 0.65 + (1 - h) * 0.35,
  },

  /** Corcho: gránulos con bordes y poros oscuros. */
  corcho: {
    relieve: 3.5,
    altura(u, v) {
      worley(u, v, 48, 12);
      const borde = suave(0, 0.18, F2 - F1);
      const poro = ruido(u, v, 192, 192, 13) > 0.82 ? 0 : 1;
      return borde * 0.55 + poro * 0.25 + fbm(u, v, 32, 2, 14) * 0.2;
    },
    rugosidad: (u, v, h) => 0.7 + (1 - h) * 0.3,
  },

  /** Plumas del gallito: raquis central y barbas diagonales (alineado al dibujo de color 1024×256). */
  plumas: {
    relieve: 2,
    altura(u, v) {
      const ancho = 1024 / BARBAS;
      const xc = u * 1024;
      const yc = (1 - v) * 256; // coordenadas del canvas de color (y hacia abajo)
      const dx = xc - (Math.floor(xc / ancho) + 0.5) * ancho;
      const raquis = Math.exp(-((dx / 2) ** 2));
      const fase = (yc + Math.abs(dx) * (10 / (ancho * 0.45))) / 5;
      const barba = 0.5 + 0.5 * Math.cos(fase * Math.PI * 2);
      return raquis * 0.6 + barba * 0.3 * (1 - raquis) + ruido(u, v, 256, 64, 21) * 0.1;
    },
    rugosidad: (u, v, h) => 0.75 - h * 0.25,
  },

  /** Acero cepillado: vetas finas a lo largo de la pieza (v); la anisotropía varía con ellas. */
  cepillado: {
    relieve: 0.6,
    altura(u, v) {
      return ruido(u, v, 512, 4, 31) * 0.6 + ruido(u, v, 128, 2, 32) * 0.4;
    },
    rugosidad: (u, v, h) => 0.75 + h * 0.25,
    anisotropia: (u, v, h) => 0.65 + h * 0.35,
  },

  /** Cara del palo de golf: ranuras horizontales sobre acero cepillado. */
  ranuras: {
    relieve: 5,
    altura(u, v) {
      const ranura = suave(0.0, 0.12, Math.abs(fract(v * 12) - 0.5) - 0.32);
      return 1 - ranura * 0.8 - ruido(u, v, 256, 4, 41) * 0.2;
    },
    rugosidad: (u, v, h) => 0.7 + (1 - h) * 0.3,
    anisotropia: (u, v, h) => 0.4 + h * 0.4,
  },

  /** Pelota de golf: hoyuelos esféricos; las filas tienen menos hoyuelos hacia los polos (UV esféricas 2:1). */
  hoyuelos: {
    relieve: 6,
    altura(u, v) {
      const FILAS = 26;
      const radio = 0.42; // del paso entre hoyuelos
      let h = 1;
      const fila = Math.round(v * FILAS);
      for (let j = fila - 1; j <= fila + 1; j++) {
        if (j < 0 || j > FILAS) continue;
        const lat = (j / FILAS - 0.5) * Math.PI;
        const n = Math.max(1, Math.round(FILAS * 2 * Math.cos(lat)));
        const desfase = (j % 2) * 0.5;
        const k = Math.round(u * n - desfase);
        // Distancia física en unidades de paso entre filas
        const du = (u - (k + desfase) / n) * FILAS * 2 * Math.cos((v - 0.5) * Math.PI);
        const dv = (v - j / FILAS) * FILAS;
        const d = Math.sqrt(du * du + dv * dv) / radio;
        if (d < 1) h = Math.min(h, d * d);
      }
      return h;
    },
    rugosidad: (u, v, h) => 0.8 + (1 - h) * 0.2,
  },

  /** Arena de la cara de la pala: granos de distinto tamaño sobre una base ondulada. */
  arena: {
    relieve: 3,
    altura(u, v) {
      worley(u, v, 40, 51);
      const grano = (1 - suave(0, 0.55, F1)) ** 2;
      return grano * 0.65 + fbm(u, v, 8, 3, 52) * 0.35;
    },
    rugosidad: (u, v, h) => 0.85 + (1 - h) * 0.15,
  },
};

/** Filas entre pausas del generador (para repartir el trabajo en tramos cortos). */
const FILAS_POR_TRAMO = 16;

/**
 * Genera los mapas RGBA de un patrón. Es un generador: cede cada pocas filas para que el
 * llamador pueda pausar (requestIdleCallback); en el Worker se recorre de corrido.
 * Devuelve { normal, rugosidad, anisotropia?, tono? } como Uint8Array (filas de abajo hacia arriba).
 */
export function* generarMapas(nombre, ancho, alto) {
  const p = PATRONES[nombre];
  const alturas = new Float32Array(ancho * alto);
  for (let y = 0; y < alto; y++) {
    const v = (y + 0.5) / alto;
    for (let x = 0; x < ancho; x++) alturas[y * ancho + x] = p.altura((x + 0.5) / ancho, v, x, y);
    if (y % FILAS_POR_TRAMO === 0) yield;
  }

  const normal = new Uint8Array(ancho * alto * 4);
  const rugosidad = new Uint8Array(ancho * alto * 4);
  const anisotropia = p.anisotropia ? new Uint8Array(ancho * alto * 4) : null;
  const tono = p.tono ? new Uint8Array(ancho * alto * 4) : null;
  // Pendiente referida a 1024 px: el relieve se ve igual a 512 o 1024
  const kx = (p.relieve * ancho) / 2048;
  const ky = (p.relieve * alto) / 2048;
  for (let y = 0; y < alto; y++) {
    const v = (y + 0.5) / alto;
    const fila = y * ancho;
    const arriba = ((y + 1) % alto) * ancho;
    const abajo = ((y + alto - 1) % alto) * ancho;
    for (let x = 0; x < ancho; x++) {
      const i = fila + x;
      const o = i * 4;
      const der = x + 1 === ancho ? 0 : x + 1;
      const izq = x === 0 ? ancho - 1 : x - 1;
      const nx = -(alturas[fila + der] - alturas[fila + izq]) * kx;
      const ny = -(alturas[arriba + x] - alturas[abajo + x]) * ky;
      const largo = Math.sqrt(nx * nx + ny * ny + 1);
      normal[o] = (nx / largo * 0.5 + 0.5) * 255;
      normal[o + 1] = (ny / largo * 0.5 + 0.5) * 255;
      normal[o + 2] = (1 / largo * 0.5 + 0.5) * 255;
      normal[o + 3] = 255;
      const u = (x + 0.5) / ancho;
      const h = alturas[i];
      const r = saturar(p.rugosidad(u, v, h)) * 255;
      rugosidad[o] = r;
      rugosidad[o + 1] = r;
      rugosidad[o + 2] = r;
      rugosidad[o + 3] = r;
      if (anisotropia) {
        // Dirección (1, 0) = la del material (anisotropyRotation); B = fuerza
        anisotropia[o] = 255;
        anisotropia[o + 1] = 128;
        anisotropia[o + 2] = saturar(p.anisotropia(u, v, h)) * 255;
        anisotropia[o + 3] = 255;
      }
      if (tono) {
        const g = saturar(p.tono(u, v, h)) * 255;
        tono[o] = g;
        tono[o + 1] = g;
        tono[o + 2] = g;
        tono[o + 3] = 255;
      }
    }
    if (y % FILAS_POR_TRAMO === 0) yield;
  }
  return { normal, rugosidad, anisotropia, tono };
}

/** Recorre el generador completo (Worker y pruebas). */
export function generarDeCorrido(nombre, ancho, alto) {
  const it = generarMapas(nombre, ancho, alto);
  let paso = it.next();
  while (!paso.done) paso = it.next();
  return paso.value;
}
