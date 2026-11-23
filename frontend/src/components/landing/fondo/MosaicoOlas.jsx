import React, { useEffect, useRef } from 'react';
import { Mesh, Program, Renderer, Triangle } from 'ogl';
import { leerToken } from '../leerToken';
import './MosaicoOlas.css';

/**
 * Fondo "olas de mosaico" (implementación propia, WebGL con ogl).
 * Una rejilla de mosaicos cuadrados por la que pasan olas deformadas con ruido; en las
 * crestas el mosaico crece y se aclara. El cursor ilumina los mosaicos cercanos.
 *
 * Props:
 *   opacidad  - opacidad máxima del mosaico (0.15 en el hero)
 *   celda     - separación de la rejilla en px CSS
 *   activo    - false pausa la animación (fuera de vista o cubierto)
 *   className - clase del contenedor
 */

const vertice = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragmento = /* glsl */ `
precision highp float;
uniform vec2 uRes;      // px de dispositivo
uniform vec2 uRaton;    // px de dispositivo (origen abajo a la izquierda)
uniform float uTiempo;
uniform float uCelda;   // px de dispositivo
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

void main() {
  vec2 celda = floor(gl_FragCoord.xy / uCelda);
  vec2 local = fract(gl_FragCoord.xy / uCelda) - 0.5;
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

  vec3 color = mix(uBase, uCresta, clamp(cresta + raton * 0.6, 0.0, 1.0));
  float alfa = forma * clamp(0.3 + ola * 0.7 + raton * 0.8, 0.0, 1.0) * uOpacidad;
  gl_FragColor = vec4(color * alfa, alfa);
}
`;

const hexARgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const DPR_MAX = 1.5;
/** Calidad adaptativa: si el cuadro promedio pasa de esto (ms), se baja el dpr. */
const CUADRO_LENTO_MS = 22;

export default function MosaicoOlas({ opacidad = 0.15, celda = 14, activo = true, className = '' }) {
  const contenedorRef = useRef(null);
  const activoRef = useRef(activo);
  const despertarRef = useRef(null);

  useEffect(() => {
    activoRef.current = activo;
    despertarRef.current?.();
  }, [activo]);

  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!contenedor) return undefined;

    const renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    const { gl } = renderer;
    const lienzo = gl.canvas;
    lienzo.setAttribute('aria-hidden', 'true');
    lienzo.className = 'mosaico-olas__lienzo';
    contenedor.appendChild(lienzo);

    const uniforms = {
      uRes: { value: [1, 1] },
      uRaton: { value: [-9999, -9999] },
      uTiempo: { value: 0 },
      uCelda: { value: celda },
      uOpacidad: { value: opacidad },
      uRadioRaton: { value: 140 },
      uBase: { value: hexARgb(leerToken('--sky-500', '#0ea5e9')) },
      uCresta: { value: hexARgb(leerToken('--ice-300', '#bae6fd')) },
    };
    const malla = new Mesh(gl, { geometry: new Triangle(gl), program: new Program(gl, { vertex: vertice, fragment: fragmento, uniforms }) });

    let dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
    let visible = true;
    let raf = 0;
    let ultimo = performance.now();
    let tiempo = 0;
    let muestras = 0;
    let acumulado = 0;

    const medir = () => {
      const { clientWidth: w, clientHeight: h } = contenedor;
      renderer.dpr = dpr;
      renderer.setSize(Math.max(1, w), Math.max(1, h));
      uniforms.uRes.value = [lienzo.width, lienzo.height];
      uniforms.uCelda.value = celda * dpr;
      uniforms.uRadioRaton.value = 140 * dpr;
    };

    const cuadro = (ahora) => {
      raf = 0;
      const dt = Math.min(0.1, (ahora - ultimo) / 1000);
      ultimo = ahora;
      tiempo += dt;
      uniforms.uTiempo.value = tiempo;
      renderer.render({ scene: malla });

      // Calidad adaptativa: promedio de 60 cuadros; si va lento, bajar dpr (1.5 → 1 → 0.75)
      acumulado += dt * 1000;
      muestras += 1;
      if (muestras === 60) {
        if (acumulado / muestras > CUADRO_LENTO_MS && dpr > 0.75) {
          dpr = dpr > 1 ? 1 : 0.75;
          medir();
        }
        muestras = 0;
        acumulado = 0;
      }
      iniciar();
    };

    function iniciar() {
      if (raf || !visible || !activoRef.current || document.hidden) return;
      raf = requestAnimationFrame(cuadro);
    }
    const despertar = () => {
      ultimo = performance.now();
      iniciar();
    };
    despertarRef.current = despertar;

    const alMoverRaton = (e) => {
      const rect = contenedor.getBoundingClientRect();
      uniforms.uRaton.value = [(e.clientX - rect.left) * dpr, (rect.bottom - e.clientY) * dpr];
    };
    const alCambiarVisibilidad = () => {
      if (!document.hidden) despertar();
    };

    const observadorTam = new ResizeObserver(medir);
    observadorTam.observe(contenedor);
    const observadorVista = new IntersectionObserver(([entrada]) => {
      visible = entrada.isIntersecting;
      despertar();
    });
    observadorVista.observe(contenedor);
    window.addEventListener('pointermove', alMoverRaton, { passive: true });
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    medir();
    despertar();

    return () => {
      cancelAnimationFrame(raf);
      despertarRef.current = null;
      observadorTam.disconnect();
      observadorVista.disconnect();
      window.removeEventListener('pointermove', alMoverRaton);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      lienzo.remove();
    };
  }, [celda, opacidad]);

  return <div ref={contenedorRef} className={`mosaico-olas ${className}`.trim()} />;
}
