/**
 * Genera los mapas de los objetos del hero fuera del hilo principal.
 * Mensaje: { id, nombre, ancho, alto } → { id, ms, mapas } (buffers transferidos, sin copia).
 */
import { generarDeCorrido } from './patrones';

self.onmessage = ({ data: { id, nombre, ancho, alto } }) => {
  try {
    const inicio = performance.now();
    const mapas = generarDeCorrido(nombre, ancho, alto);
    const transferir = Object.values(mapas).filter(Boolean).map((m) => m.buffer);
    self.postMessage({ id, ms: performance.now() - inicio, mapas }, transferir);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
