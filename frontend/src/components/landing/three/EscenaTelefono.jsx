import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  FrontSide,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { leerToken } from '../leerToken';
import { TEXTO_HELICE } from '../vistasSocio';
import { CalidadAdaptativa, DPR_MAXIMO } from './calidadAdaptativa';
import { Entorno } from './vidrio';

/** Teléfono (unidades de escena; la cámara ve ~6.4 de alto). Pantalla 780×1688 → 0.462. */
const TELEFONO = { ancho: 1.86, alto: 3.84, grosor: 0.2, radio: 0.26 };
const PANTALLA = { ancho: 1.72, alto: 3.72, radio: 0.2 };

/**
 * Cinta de texto en hélice alrededor del teléfono (como el texto que rodea a la medusa de la
 * referencia): `vueltas` vueltas de radio `radio`; cada vuelta sube `paso`.
 */
const HELICE = { radio: 2.6, alto: 0.9, vueltas: 1.5, paso: 1.7, segmentos: 240, inclinacion: [0.12, 0, -0.14] };
/** Giro (vueltas) y subida (unidades) de la hélice en todo el recorrido del scroll. */
const GIRO_SCROLL = 1.25;
const SUBIDA_SCROLL = 1.6;
const GIRO_SOLO = 0.06; // rad/s: gira un poco aunque no haya scroll
const DURACION_CAMBIO = 0.7; // s: crossfade de capturas
/** Opacidad de la parte de la hélice que pasa por delante del teléfono. */
const OPACIDAD_FRENTE = 0.6;

/** Cinta helicoidal: el lado de fuera mira hacia afuera (normal +z en el frente) y u avanza a la derecha. */
function geometriaHelice({ radio, alto, vueltas, paso, segmentos }) {
  const posiciones = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segmentos; i++) {
    const u = i / segmentos;
    const angulo = u * vueltas * Math.PI * 2;
    const centroY = (u - 0.5) * vueltas * paso;
    const x = Math.sin(angulo) * radio;
    const z = Math.cos(angulo) * radio;
    posiciones.push(x, centroY - alto / 2, z, x, centroY + alto / 2, z);
    uvs.push(u * vueltas, 0, u * vueltas, 1);
  }
  for (let i = 0; i < segmentos; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const FUENTE_HELICE = '"Plus Jakarta Sans", system-ui, sans-serif';

/**
 * Dibuja TEXTO_HELICE (Plus Jakarta Sans 800, `color` sobre transparente) en `lienzo`, que mide
 * lo que mida el texto (máx. 4096 px). Devuelve cuántas veces cabe por vuelta de la hélice, para
 * que las letras no se estiren.
 */
function dibujarTexto(lienzo, color) {
  const ALTO = 256;
  const c = lienzo.getContext('2d');
  let tam = ALTO * 0.8;
  c.font = `800 ${tam}px ${FUENTE_HELICE}`;
  let ancho = c.measureText(TEXTO_HELICE).width;
  if (ancho > 4096) {
    tam *= 4096 / ancho;
    ancho = 4096;
  }
  lienzo.width = Math.ceil(ancho);
  lienzo.height = ALTO;
  c.font = `800 ${tam}px ${FUENTE_HELICE}`;
  c.fillStyle = color;
  c.textBaseline = 'middle';
  c.fillText(TEXTO_HELICE, 0, ALTO / 2 + tam * 0.04);
  const circunferencia = 2 * Math.PI * HELICE.radio;
  return Math.max(1, Math.round(circunferencia / HELICE.alto / (lienzo.width / ALTO)));
}

function texturaTexto(lienzo) {
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.wrapS = RepeatWrapping;
  textura.anisotropy = 8;
  return textura;
}

function Helice({ progresoRef }) {
  const grupo = useRef(null);
  const navy = leerToken('--navy-900', '#0f2146');
  const { lienzo, geometria, frente, atras } = useMemo(() => {
    const lienzo = document.createElement('canvas');
    const repeticiones = dibujarTexto(lienzo, navy);
    const textura = texturaTexto(lienzo);
    textura.repeat.x = repeticiones;
    // Por dentro (la parte de atrás) se vería en espejo: esa copia va invertida en x
    const invertida = texturaTexto(lienzo);
    invertida.repeat.x = -repeticiones;
    return {
      lienzo,
      geometria: geometriaHelice(HELICE),
      // Enfrente: transparente para que la pantalla del teléfono se siga leyendo
      frente: new MeshBasicMaterial({ map: textura, transparent: true, opacity: OPACIDAD_FRENTE, depthWrite: false, side: FrontSide }),
      atras: new MeshBasicMaterial({ map: invertida, transparent: true, alphaTest: 0.4, side: BackSide }),
    };
  }, [navy]);
  useEffect(
    () => () => {
      geometria.dispose();
      for (const m of [frente, atras]) {
        m.map.dispose();
        m.dispose();
      }
    },
    [geometria, frente, atras],
  );

  // Si Plus Jakarta 800 aún no estaba cargada, se redibuja con ella en cuanto llega
  useEffect(() => {
    let vigente = true;
    document.fonts?.load(`800 100px ${FUENTE_HELICE}`).then(() => {
      if (!vigente) return;
      const repeticiones = dibujarTexto(lienzo, navy);
      frente.map.repeat.x = repeticiones;
      atras.map.repeat.x = -repeticiones;
      // El lienzo pudo cambiar de ancho: se libera la textura en GPU para que se vuelva a reservar
      for (const mapa of [frente.map, atras.map]) {
        mapa.dispose();
        mapa.needsUpdate = true;
      }
    });
    return () => {
      vigente = false;
    };
  }, [lienzo, navy, frente, atras]);

  useFrame((estado) => {
    const g = grupo.current;
    if (!g) return;
    const p = progresoRef.current || 0;
    // Al bajar, gira y sube como un tornillo; además gira un poco solo
    g.rotation.y = -p * GIRO_SCROLL * Math.PI * 2 - estado.clock.elapsedTime * GIRO_SOLO;
    g.position.y = (p - 0.5) * SUBIDA_SCROLL;
  });

  return (
    <group rotation={HELICE.inclinacion}>
      <group ref={grupo}>
        <mesh geometry={geometria} material={atras} />
        <mesh geometry={geometria} material={frente} renderOrder={2} />
      </group>
    </group>
  );
}

const VERTICE_PANTALLA = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENTO_PANTALLA = /* glsl */ `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMezcla;
uniform vec2 uTam;
uniform float uRadio;
varying vec2 vUv;

float caja(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = (vUv - 0.5) * uTam;
  if (caja(p, uTam * 0.5, uRadio) > 0.0) discard;
  vec3 color = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, smoothstep(0.0, 1.0, uMezcla));
  // Brillo: una banda diagonal cruza la pantalla durante el cambio
  float banda = vUv.x * 0.55 + vUv.y * 0.45;
  float centro = mix(-0.3, 1.3, uMezcla);
  color += exp(-pow((banda - centro) / 0.07, 2.0)) * sin(uMezcla * 3.14159) * 0.35;
  // Reflejo fijo del vidrio, arriba a la izquierda
  color += smoothstep(0.55, 1.0, vUv.y) * smoothstep(0.75, 0.15, vUv.x) * 0.05;
  // Isla de la cámara
  if (caja(p - vec2(0.0, uTam.y * 0.5 - 0.13), vec2(0.21, 0.055), 0.055) < 0.0) color = vec3(0.01);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

function Telefono({ capturas, indice }) {
  const grupo = useRef(null);
  const navy = leerToken('--navy-900', '#0f2146');

  const texturas = useMemo(() => {
    const cargador = new TextureLoader();
    return capturas.map(({ src }) => {
      const t = cargador.load(src);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  }, [capturas]);

  const { cuerpo, materialCuerpo, pantalla, materialPantalla } = useMemo(
    () => ({
      cuerpo: new RoundedBoxGeometry(TELEFONO.ancho, TELEFONO.alto, TELEFONO.grosor, 5, TELEFONO.radio),
      materialCuerpo: new MeshPhysicalMaterial({ color: navy, metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
      pantalla: new PlaneGeometry(PANTALLA.ancho, PANTALLA.alto),
      materialPantalla: new ShaderMaterial({
        vertexShader: VERTICE_PANTALLA,
        fragmentShader: FRAGMENTO_PANTALLA,
        uniforms: {
          uA: { value: null },
          uB: { value: null },
          uMezcla: { value: 1 },
          uTam: { value: new Vector2(PANTALLA.ancho, PANTALLA.alto) },
          uRadio: { value: PANTALLA.radio },
        },
      }),
    }),
    [navy],
  );
  useEffect(
    () => () => {
      for (const o of [cuerpo, materialCuerpo, pantalla, materialPantalla, ...texturas]) o.dispose();
    },
    [cuerpo, materialCuerpo, pantalla, materialPantalla, texturas],
  );

  // Cambio de vista (en el cuadro, por el ref de la malla): la captura actual pasa a uA y la
  // nueva entra por uB con crossfade + brillo.
  const pantallaRef = useRef(null);
  const mostrada = useRef(-1);

  useFrame((estado, delta) => {
    const u = pantallaRef.current?.material.uniforms;
    if (u) {
      if (mostrada.current === -1) {
        u.uA.value = texturas[indice];
        u.uB.value = texturas[indice];
      } else if (mostrada.current !== indice) {
        u.uA.value = u.uMezcla.value < 0.5 ? u.uA.value : u.uB.value;
        u.uB.value = texturas[indice];
        u.uMezcla.value = 0;
      }
      mostrada.current = indice;
      if (u.uMezcla.value < 1) u.uMezcla.value = Math.min(1, u.uMezcla.value + delta / DURACION_CAMBIO);
    }
    const g = grupo.current;
    if (!g) return;
    const t = estado.clock.elapsedTime;
    // Vaivén suave; se inclina un poco hacia el cursor
    g.position.y = Math.sin(t * 0.8) * 0.08;
    g.rotation.y = MathUtils.damp(g.rotation.y, Math.sin(t * 0.45) * 0.22 + estado.pointer.x * 0.15, 3, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, -estado.pointer.y * 0.1, 3, delta);
    g.rotation.z = Math.sin(t * 0.6) * 0.03;
  });

  return (
    <group ref={grupo}>
      <mesh geometry={cuerpo} material={materialCuerpo} />
      <mesh ref={pantallaRef} geometry={pantalla} material={materialPantalla} position={[0, 0, TELEFONO.grosor / 2 + 0.002]} />
    </group>
  );
}

/**
 * Pantalla 3: teléfono 3D con texto en hélice. Se carga con React.lazy (three.js ya viene en el
 * chunk del hero).
 *
 * Props:
 *   progresoRef - avance del scroll dentro de la escena fijada (0 → 1)
 *   indice      - vista visible en la pantalla del teléfono
 *   capturas    - [{ src, alt }]
 *   activo      - false: solo dibuja bajo demanda (fuera de vista)
 *   alListo     - cuando el canvas ya está creado
 *   className   - clase del contenedor
 */
export default function EscenaTelefono({ progresoRef, indice, capturas, activo = true, alListo, className }) {
  const blanco = leerToken('--white', '#ffffff');
  const celeste = leerToken('--sky-300', '#7dd3fc');
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, DPR_MAXIMO]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, 12], fov: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => alListo?.()}
      >
        <CalidadAdaptativa />
        <Entorno />
        <directionalLight position={[3, 5, 6]} intensity={1.4} color={blanco} />
        <directionalLight position={[-6, -2, -3]} intensity={1.2} color={celeste} />
        <Helice progresoRef={progresoRef} />
        <Telefono capturas={capturas} indice={indice} />
      </Canvas>
    </div>
  );
}
