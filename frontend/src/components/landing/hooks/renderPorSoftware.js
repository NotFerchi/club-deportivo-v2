const PATRON_SOFTWARE = /swiftshader|llvmpipe|softpipe|software/i;

let resultado = null;

/**
 * true si WebGL corre por software (SwiftShader, llvmpipe…) o no está disponible:
 * entonces el hero usa la imagen estática en vez de la escena 3D. Se calcula una sola vez.
 */
export function esRenderPorSoftware() {
  if (resultado !== null) return resultado;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) {
      resultado = true;
      return resultado;
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    resultado = PATRON_SOFTWARE.test(String(renderer));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    resultado = true;
  }
  return resultado;
}
