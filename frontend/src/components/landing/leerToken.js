/**
 * Lee un token de src/styles/tokens.css para los canvas (WebGL y 2D), que no entienden var(--…).
 * `respaldo` solo se usa si la hoja de tokens no está cargada (pruebas con css: false).
 */
export function leerToken(nombre, respaldo) {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return respaldo;
  const valor = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  return valor || respaldo;
}
