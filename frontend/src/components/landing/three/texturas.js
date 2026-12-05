/**
 * Mapas PBR de los objetos del hero (normal, roughness, sheen roughness y anisotropía), generados
 * en el navegador sin imágenes descargadas. Los patrones están en ./patrones.js.
 *
 * Flujo, sin tirón al cargar el hero:
 *   1. `conMapas(material, patron, destino)` pone texturas planas de 1×1 en cada ranura; el objeto se
 *      ve con su material de siempre y el shader ya nace con los mapas (no se recompila después).
 *   2. `mejorarTexturas(objeto)` pide los mapas a un Web Worker (o, si no hay Worker, los genera
 *      en el hilo principal por tramos dentro de requestIdleCallback).
 *   3. Al llegar, se cambian las texturas y `avanzarMejora(objeto, delta)` hace un fundido corto
 *      de la intensidad (normalScale, roughness…) hasta los valores de `destino`.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, SRGBColorSpace } from 'three';
import { CONSULTA_MOVIL } from '../hooks/usePreferenciasLanding';
import { PATRONES, generarMapas } from './patrones';

/**
 * Tamaño (escritorio) y repetición de cada patrón. En celular / pantallas táctiles va a la mitad
 * (máx. 512). Con estos tamaños la generación completa cuesta ~290 ms en escritorio; felpa, poro y
 * arena van a 512, y los objetos chicos en pantalla (grips, corcho, pelota de golf, caña) a 256.
 */
const TEXTURAS = {
  carbono: { tam: [1024, 1024], repetir: [12, 1] },
  cinta: { tam: [256, 256], repetir: [1, 1] },
  felpa: { tam: [512, 512], repetir: [2, 1] },
  poro: { tam: [512, 512], repetir: [4, 2] },
  corcho: { tam: [256, 256], repetir: [3, 1] },
  plumas: { tam: [1024, 256], repetir: [1, 1] },
  cepillado: { tam: [256, 512], repetir: [1, 4] },
  ranuras: { tam: [256, 256], repetir: [2, 2] },
  hoyuelos: { tam: [512, 256], repetir: [1, 1] },
  arena: { tam: [512, 512], repetir: [3, 3] },
};

const ligero = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(`${CONSULTA_MOVIL}, (pointer: coarse)`).matches;

/** Filtrado anisotrópico (three lo limita al máximo de la GPU). */
const ANISOTROPIA = 8;
const DURACION_FUNDIDO = 0.45; // s

/** Qué mapa del patrón va en cada ranura del material, y su valor neutro (1×1) mientras carga. */
const RANURAS = {
  normalMap: { canal: 'normal', plano: [128, 128, 255, 255] },
  roughnessMap: { canal: 'rugosidad', plano: [255, 255, 255, 255] },
  sheenRoughnessMap: { canal: 'rugosidad', plano: [255, 255, 255, 255] },
  anisotropyMap: { canal: 'anisotropia', plano: [255, 128, 255, 255] }, // dirección (1, 0), fuerza 1
  map: { canal: 'tono', plano: [255, 255, 255, 255], color: true },
};

function textura(datos, ancho, alto, color = false) {
  const t = new DataTexture(datos, ancho, alto);
  if (color) t.colorSpace = SRGBColorSpace; // solo el color; normal/roughness/anisotropía son datos lineales
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = ANISOTROPIA;
  t.needsUpdate = true;
  return t;
}

/**
 * Prepara un material para recibir los mapas de `patron`. `destino`: valores finales una vez
 * cargados ({ normalScale, roughness, … }); el resto del material no cambia.
 */
export function conMapas(material, patron, destino) {
  const ranuras = ['normalMap', 'roughnessMap'];
  if (material.sheen > 0) ranuras.push('sheenRoughnessMap');
  if (material.anisotropy > 0 && PATRONES[patron].anisotropia) ranuras.push('anisotropyMap');
  if (PATRONES[patron].tono) ranuras.push('map');
  for (const r of ranuras) material[r] = textura(new Uint8Array(RANURAS[r].plano), 1, 1, RANURAS[r].color);
  material.normalScale.set(0, 0);
  material.userData.mejora = { patron, ranuras, destino, desde: null, t: -1 };
  return material;
}

/* ── Generación: Worker, o requestIdleCallback por tramos ──────── */
let worker = null;
let siguienteId = 0;
const pendientes = new Map();

function cerrarWorker(error) {
  worker?.terminate();
  worker = null;
  for (const { rechazar } of pendientes.values()) rechazar(error);
  pendientes.clear();
}

function enWorker(nombre, ancho, alto) {
  if (typeof Worker === 'undefined') return Promise.reject(new Error('Sin Web Worker'));
  if (!worker) {
    worker = new Worker(new URL('./texturas.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const p = pendientes.get(data.id);
      pendientes.delete(data.id);
      if (data.error) p?.rechazar(new Error(data.error));
      else p?.resolver({ mapas: data.mapas, ms: data.ms });
      // Ya no queda trabajo: se libera el hilo
      if (pendientes.size === 0) cerrarWorker();
    };
    worker.onerror = (e) => cerrarWorker(new Error(e.message || 'Error en el Worker de texturas'));
  }
  const id = siguienteId++;
  return new Promise((resolver, rechazar) => {
    pendientes.set(id, { resolver, rechazar });
    worker.postMessage({ id, nombre, ancho, alto });
  });
}

const esperarReposo =
  typeof window !== 'undefined' && 'requestIdleCallback' in window
    ? (fn) => window.requestIdleCallback(fn, { timeout: 500 })
    : (fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 16);

function enReposo(nombre, ancho, alto) {
  return new Promise((resolver, rechazar) => {
    const it = generarMapas(nombre, ancho, alto);
    let ms = 0;
    const tramo = (plazo) => {
      try {
        const inicio = performance.now();
        let paso = it.next();
        while (!paso.done && plazo.timeRemaining() > 1) paso = it.next();
        ms += performance.now() - inicio;
        if (paso.done) resolver({ mapas: paso.value, ms });
        else esperarReposo(tramo);
      } catch (error) {
        rechazar(error);
      }
    };
    esperarReposo(tramo);
  });
}

/** Texturas de un patrón (una sola vez por página; las comparten todos los materiales). */
const cache = new Map();
function texturasDe(nombre) {
  if (cache.has(nombre)) return cache.get(nombre);
  const { tam, repetir } = TEXTURAS[nombre];
  const [ancho, alto] = ligero() ? tam.map((n) => n / 2) : tam;
  const promesa = enWorker(nombre, ancho, alto)
    .then((r) => ({ ...r, via: 'worker' }))
    .catch(() => enReposo(nombre, ancho, alto).then((r) => ({ ...r, via: 'idle' })))
    .then(({ mapas, ms, via }) => {
      if (import.meta.env.DEV) console.info(`[texturas] ${nombre} ${ancho}×${alto}: ${ms.toFixed(0)} ms (${via})`);
      const resultado = {};
      for (const [canal, datos] of Object.entries(mapas)) {
        if (!datos) continue;
        resultado[canal] = textura(datos, ancho, alto, canal === 'tono');
        resultado[canal].repeat.set(...repetir);
      }
      return resultado;
    });
  promesa.catch(() => cache.delete(nombre)); // si falla, se puede reintentar al volver a montar
  cache.set(nombre, promesa);
  return promesa;
}

/* ── Cambio y fundido ─────────────────────────────────────────── */
function materialesConMejora(objeto) {
  const lista = new Set();
  objeto.traverse((hijo) => {
    if (!hijo.isMesh) return;
    for (const m of Array.isArray(hijo.material) ? hijo.material : [hijo.material]) if (m.userData.mejora) lista.add(m);
  });
  return [...lista];
}

/** Pide los mapas de todos los materiales del objeto. Devuelve la función para cancelar. */
export function mejorarTexturas(objeto) {
  let vigente = true;
  const materiales = materialesConMejora(objeto);
  objeto.userData.materialesMejora = materiales;
  for (const m of materiales) {
    const mejora = m.userData.mejora;
    texturasDe(mejora.patron)
      .then((texturas) => {
        if (!vigente || mejora.t >= 0) return;
        for (const r of mejora.ranuras) {
          m[r].dispose();
          m[r] = texturas[RANURAS[r].canal];
        }
        mejora.desde = Object.fromEntries(Object.keys(mejora.destino).map((k) => [k, k === 'normalScale' ? 0 : m[k]]));
        mejora.t = 0;
      })
      .catch((error) => console.error('[texturas] No se pudieron generar los mapas:', error)); // se queda el material plano
  }
  return () => {
    vigente = false;
  };
}

/** Avanza el fundido de los mapas recién llegados (llamar en cada cuadro). */
export function avanzarMejora(objeto, delta) {
  for (const m of objeto.userData.materialesMejora ?? []) {
    const mejora = m.userData.mejora;
    if (mejora.t < 0 || mejora.t >= 1) continue;
    mejora.t = Math.min(1, mejora.t + delta / DURACION_FUNDIDO);
    const e = MathUtils.smoothstep(mejora.t, 0, 1);
    for (const [k, final] of Object.entries(mejora.destino)) {
      const valor = MathUtils.lerp(mejora.desde[k], final, e);
      if (k === 'normalScale') m.normalScale.set(valor, valor);
      else m[k] = valor;
    }
  }
}
