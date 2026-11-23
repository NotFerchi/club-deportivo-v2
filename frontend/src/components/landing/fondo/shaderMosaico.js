/**
 * GLSL compartido de las "olas de mosaico" (implementación propia).
 * `mosaico()` devuelve el color premultiplicado de la rejilla en este píxel; lo usan el fondo
 * WebGL suelto (MosaicoOlas, ogl) y el fondo dentro de la escena 3D del hero (three).
 *
 * Uniformes: uRes, uRaton (px de dispositivo, origen abajo a la izquierda), uTiempo,
 * uCelda (px de dispositivo), uOpacidad, uRadioRaton, uBase, uCresta.
 */
export const GLSL_MOSAICO = /* glsl */ `
uniform vec2 uRes;
uniform vec2 uRaton;
uniform float uTiempo;
uniform float uCelda;
uniform float uOpacidad;
uniform float uRadioRaton;
uniform vec3 uBase;
uniform vec3 uCresta;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * ruido(p); p *= 2.02; a *= 0.5; }
  return v;
}

vec4 mosaico(vec2 coord) {
  vec2 celda = floor(coord / uCelda);
  vec2 local = fract(coord / uCelda) - 0.5;
  vec2 centroPx = (celda + 0.5) * uCelda;
  vec2 p = centroPx / uRes.y * 2.6;

  // Olas deformadas con ruido (warp)
  vec2 q = vec2(fbm(p + vec2(0.0, uTiempo * 0.07)), fbm(p + vec2(5.2, 1.3) - uTiempo * 0.05));
  vec2 w = p + q * 1.4;
  float ola = sin(w.x * 2.1 + w.y * 1.2 - uTiempo * 0.8) * 0.5 + 0.5;
  ola = mix(ola, fbm(w * 1.5 + uTiempo * 0.04), 0.35);
  float cresta = smoothstep(0.62, 0.95, ola);

  float raton = exp(-dot(centroPx - uRaton, centroPx - uRaton) / (uRadioRaton * uRadioRaton));

  // Tamaño del mosaico según la ola; cuadrado con borde suave
  float lado = mix(0.18, 0.78, clamp(ola * 0.85 + raton * 0.35, 0.0, 1.0)) * 0.5;
  float d = max(abs(local.x), abs(local.y));
  float borde = 1.0 / uCelda;
  float forma = 1.0 - smoothstep(lado - borde, lado + borde, d);

  // Sobre fondo oscuro: casi invisible en los valles; solo resalta en las crestas y cerca del cursor
  vec3 color = mix(uBase, uCresta, clamp(cresta + raton * 0.6, 0.0, 1.0));
  float alfa = forma * clamp(0.015 + cresta * cresta * 0.985 + raton * 0.7, 0.0, 1.0) * uOpacidad;
  return vec4(color * alfa, alfa);
}
`;

export const hexARgb = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
