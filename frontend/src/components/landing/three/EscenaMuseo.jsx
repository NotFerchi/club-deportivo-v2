import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, MathUtils, Vector2 } from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import svgLogo from '../../../assets/brand/athlety-principal-A-simbolo-blanco.svg?raw';
import { GLSL_MOSAICO } from '../fondo/shaderMosaico';
import { leerToken } from '../leerToken';
import { extruirSvg } from './extruirSvg';
import { MODELOS_GLB, cargarGLB } from './modelosGlb';
import { crearBalon, crearGallito, crearPala, crearPaloGolf, crearPelotaTenis, crearRaqueta, liberar } from './objetos';
import { Entorno, crearMaterialCromo } from './vidrio';
import { avanzarMejora, mejorarTexturas } from './texturas';

const GRADOS_10 = MathUtils.degToRad(10);

// Luces de área suaves (softbox) en vez de luces puntuales: reflejos amplios, sin destellos duros
RectAreaLightUniformsLib.init();
const DISTANCIA_CAMARA = 12;

/**
 * Postproceso (solo escritorio). Si cuesta muchos FPS se apaga primero el desenfoque y
 * luego el grano; el bloom se queda.
 * Medido en AMD Radeon integrada (D3D11): con desenfoque, 1920×1080 a 2x bajó a 42 FPS, por eso
 * va apagado. Con luces de área y texturas, a 2x bajó a 37 FPS; quitar el grano solo subió a 39, así
 * que el ajuste fue el dpr (máx. 1.5 + calidad adaptativa) y la transmisión a media resolución:
 * 60 FPS en 1440×900 y 1920×1080 a 1x y 2x, con grano.
 */
export const POSTPROCESO = { bloom: true, desenfoque: false, grano: true };

/**
 * Composición del boceto (unidades de escena; la cámara ve ~10 × 6.4 en 16:10).
 *   pos         - pantallas horizontales (x se acerca al centro si es más angosta que 16:10)
 *   posVertical - pantallas verticales (tableta vertical e imagen estática de celular)
 *   rotVertical - (opcional) rotación propia en vertical
 *   z           - los lejanos (z < 0) quedan fuera de foco con el desenfoque de profundidad
 *   profundidad - escala el parallax del cursor; fase - desfasa el vaivén de cada objeto
 */
export const OBJETOS = [
  { id: 'raqueta', crear: crearRaqueta, etiqueta: 'Reservas de canchas', pos: [-4.4, 1.45, -2.2], posVertical: [-2.3, 2.85, -2.2], rot: [0.25, -0.35, 0.6], rotVertical: [0.25, -0.35, -0.5], escala: 1.1, fase: 0, profundidad: 0.5 },
  { id: 'golf', crear: crearPaloGolf, etiqueta: 'Accesos y visitas', pos: [-3.4, -1.2, 0.3], posVertical: [-1.9, -1.85, 0.3], rot: [0.15, 0.35, -0.85], escala: 0.85, fase: 1.7, profundidad: 1.1 },
  { id: 'tenis', crear: crearPelotaTenis, etiqueta: 'Clases', pos: [4.1, 2.1, -1.4], posVertical: [1.9, 2.55, -1.4], rot: [0.4, 0.2, 0], escala: 1, fase: 3.1, profundidad: 0.7 },
  { id: 'gallito', crear: crearGallito, etiqueta: 'Ludoteca', pos: [4.0, -0.2, 0.3], posVertical: [2.2, 0.0, 0.3], rot: [0.35, 0.2, -1.15], escala: 0.9, fase: 4.4, profundidad: 1 },
  { id: 'balon', crear: crearBalon, etiqueta: 'Torneos', pos: [2.5, -2.75, 0.5], posVertical: [0.85, -2.85, 0.5], rot: [0.2, 0.5, 0.1], escala: 0.9, fase: 2.3, profundidad: 1.4 },
  { id: 'pala', crear: crearPala, etiqueta: 'Socios', pos: [6.4, -2.6, -2.6], posVertical: [2.9, -3.2, -2.6], rot: [0.25, -0.45, 0.75], escala: 1.15, fase: 5.2, profundidad: 0.4 },
];

/** Posición y rotación base del objeto según la proporción de la pantalla. */
function useBase(def) {
  const { width, height } = useThree((estado) => estado.size);
  const proporcion = width / height;
  if (proporcion < 1) {
    // Teléfono (más angosto que 0.72): la composición vertical se acerca al centro
    const factorVertical = MathUtils.clamp(proporcion / 0.72, 0.6, 1);
    return { pos: [def.posVertical[0] * factorVertical, def.posVertical[1], def.posVertical[2]], rot: def.rotVertical ?? def.rot };
  }
  const factorX = MathUtils.clamp(proporcion / 1.6, 0.62, 1.15);
  return { pos: [def.pos[0] * factorX, def.pos[1], def.pos[2]], rot: def.rot };
}

function Logo({ progresoRef }) {
  const grupo = useRef(null);
  const malla = useRef(null);
  const { width, height } = useThree((estado) => estado.size);
  const proporcion = width / height;
  const escalaBase = proporcion < 1 ? Math.min(0.58, proporcion) : MathUtils.clamp(proporcion / 1.3, 0.7, 1) * 0.8;
  // Arriba del centro: debajo van chip, titular, subtítulo y botones
  const alturaBase = proporcion < 1 ? 1.35 : 1.1;
  const geometria = useMemo(() => extruirSvg(svgLogo, { alto: 2.5, profundidad: 0.4 }), []);
  const material = useMemo(() => crearMaterialCromo(), []);
  useEffect(
    () => () => {
      geometria.dispose();
      material.dispose();
    },
    [geometria, material],
  );

  useFrame((estado, delta) => {
    const g = grupo.current;
    if (!g) return;
    const p = progresoRef.current || 0;
    const t = estado.clock.elapsedTime;
    // Vaivén amplio para que el brillo del cromo recorra el logo; inclinación al cursor ±10°
    g.rotation.y = MathUtils.damp(g.rotation.y, Math.sin(t * 0.35) * 0.5 + estado.pointer.x * GRADOS_10, 3, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, -estado.pointer.y * GRADOS_10, 3, delta);
    g.position.y = alturaBase + Math.sin(t * 0.7) * 0.06;
    // Al bajar: se aleja (1 → 0.85) y se desvanece
    g.scale.setScalar(escalaBase * (1 - 0.15 * p));
    if (malla.current) malla.current.material.opacity = 1 - 0.75 * p;
  });

  return (
    <group ref={grupo} position={[0, alturaBase, 0]}>
      <group scale={[1, -1, 1]}>
        <mesh ref={malla} geometry={geometria} material={material} />
      </group>
    </group>
  );
}

function Objeto({ def, progresoRef, alEntrar, alSalir }) {
  const grupo = useRef(null);
  const { pos, rot } = useBase(def);
  const [x, y0, z0] = pos;
  const contenido = useMemo(() => def.crear(), [def]);
  useEffect(() => () => liberar(contenido), [contenido]);
  // Mapas PBR fuera del hilo principal; mientras tanto se ve el material base
  useEffect(() => mejorarTexturas(contenido), [contenido]);

  // Opcional: si hay un GLB configurado para este objeto (modelosGlb.js), reemplaza al procedural
  const [modelo, setModelo] = useState(null);
  useEffect(() => {
    const url = MODELOS_GLB[def.id];
    if (!url) return undefined;
    let vigente = true;
    let cargado = null;
    cargarGLB(url)
      .then((escena) => {
        cargado = escena;
        if (vigente) setModelo(escena);
        else liberar(escena);
      })
      .catch(() => {}); // si falla, se queda el procedural
    return () => {
      vigente = false;
      if (cargado) liberar(cargado);
    };
  }, [def.id]);

  useFrame((estado, delta) => {
    avanzarMejora(contenido, delta);
    const g = grupo.current;
    if (!g) return;
    const p = progresoRef.current || 0;
    const t = estado.clock.elapsedTime;
    // Dispersión hacia afuera desde el centro al iniciar el scroll
    const largo = Math.hypot(x, y0) || 1;
    const empuje = p * p * 7;
    const objetivoX = x + (x / largo) * empuje + estado.pointer.x * 0.3 * def.profundidad;
    const objetivoY = y0 + (y0 / largo) * empuje + Math.sin(t * 0.6 + def.fase) * 0.14 + estado.pointer.y * 0.2 * def.profundidad;
    g.position.x = MathUtils.damp(g.position.x, objetivoX, 4, delta);
    g.position.y = MathUtils.damp(g.position.y, objetivoY, 4, delta);
    g.position.z = z0 + p * 2;
    g.rotation.x = rot[0] + Math.sin(t * 0.45 + def.fase) * 0.1 + p * 0.6;
    g.rotation.y = rot[1] + Math.sin(t * 0.35 + def.fase * 1.3) * 0.18 + p * 0.8;
    g.rotation.z = rot[2] + Math.cos(t * 0.4 + def.fase) * 0.06;
  });

  return (
    <group
      ref={grupo}
      position={[x, y0, z0]}
      scale={def.escala}
      onPointerOver={(e) => {
        e.stopPropagation();
        alEntrar(def.etiqueta);
      }}
      onPointerOut={() => alSalir(def.etiqueta)}
    >
      <primitive object={modelo ?? contenido} />
    </group>
  );
}

/** Tiles del mosaico (px CSS). */
const TAM_MOSAICO = 5.5;

const VERTICE_FONDO = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

const FRAGMENTO_FONDO = /* glsl */ `
${GLSL_MOSAICO}
uniform vec3 uProfundo;
uniform vec3 uNavy;
uniform vec3 uFoco;
uniform vec2 uCentroFoco;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  // Navy profundo arriba → navy abajo, con un foco de luz celeste detrás del logo
  vec3 fondo = mix(uNavy, uProfundo, uv.y);
  vec2 d = (uv - uCentroFoco) * vec2(uRes.x / uRes.y, 1.0);
  fondo += uFoco * exp(-dot(d, d) / 0.08) * 0.32;
  // Viñeta: el mosaico se apaga hacia los bordes y el fondo se oscurece un poco
  float vineta = 1.0 - smoothstep(0.45, 0.95, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  fondo *= mix(0.75, 1.0, vineta);
  vec4 m = mosaico(gl_FragCoord.xy) * vineta;
  gl_FragColor = vec4(fondo * (1.0 - m.a) + m.rgb, 1.0);
}
`;

/**
 * Fondo dentro de la escena (un plano a pantalla completa detrás de todo): degradado navy,
 * foco celeste y olas de mosaico. Así el canvas es opaco y el postproceso no pierde el alfa.
 */
function FondoMuseo({ centroFocoY }) {
  const uniforms = useMemo(
    () => ({
      uRes: { value: new Vector2(1, 1) },
      uRaton: { value: new Vector2(-9999, -9999) },
      uTiempo: { value: 0 },
      uCelda: { value: TAM_MOSAICO },
      uOpacidad: { value: 0.16 },
      uRadioRaton: { value: 140 },
      uBase: { value: new Color(leerToken('--sky-500', '#0ea5e9')) },
      uCresta: { value: new Color(leerToken('--sky-300', '#7dd3fc')) },
      uProfundo: { value: new Color(leerToken('--navy-950', '#081226')) },
      uNavy: { value: new Color(leerToken('--navy-900', '#0f2146')) },
      uFoco: { value: new Color(leerToken('--sky-500', '#0ea5e9')) },
      uCentroFoco: { value: new Vector2(0.5, 0.6) },
    }),
    [],
  );
  const material = useRef(null);

  useFrame((estado, delta) => {
    const u = material.current?.uniforms;
    if (!u) return;
    const dpr = estado.gl.getPixelRatio();
    const ancho = estado.size.width * dpr;
    const alto = estado.size.height * dpr;
    u.uRes.value.set(ancho, alto);
    u.uCelda.value = TAM_MOSAICO * dpr;
    u.uRadioRaton.value = 140 * dpr;
    u.uTiempo.value += delta;
    u.uRaton.value.set(((estado.pointer.x + 1) / 2) * ancho, ((estado.pointer.y + 1) / 2) * alto);
    u.uCentroFoco.value.y = centroFocoY;
  });

  return (
    <mesh frustumCulled={false} renderOrder={-1} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={VERTICE_FONDO}
        fragmentShader={FRAGMENTO_FONDO}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Softbox (RectAreaLight) apuntando al centro de la escena. */
function LuzSuave({ position, color, intensidad, ancho, alto }) {
  const luz = useRef(null);
  useLayoutEffect(() => {
    luz.current?.lookAt(0, 0, 0);
  }, []);
  return <rectAreaLight ref={luz} position={position} args={[color, intensidad, ancho, alto]} />;
}

/** Bloom sutil en reflejos, desenfoque de los objetos lejanos y grano de película leve. */
function Postproceso() {
  const gl = useThree((estado) => estado.gl);
  const scene = useThree((estado) => estado.scene);
  const camera = useThree((estado) => estado.camera);
  const size = useThree((estado) => estado.size);

  const compositor = useMemo(() => {
    const c = new EffectComposer(gl);
    c.addPass(new RenderPass(scene, camera));
    if (POSTPROCESO.desenfoque) {
      // Foco en el logo (z = 0); los objetos lejanos (z ≈ -1.4…-2.6) se desenfocan
      c.addPass(new BokehPass(scene, camera, { focus: DISTANCIA_CAMARA, aperture: 0.0015, maxblur: 0.005 }));
    }
    // Bloom solo en los reflejos más intensos (umbral alto), no en superficies blancas
    if (POSTPROCESO.bloom) c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.18, 0.35, 3.2));
    if (POSTPROCESO.grano) c.addPass(new FilmPass(0.12, false));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);

  useEffect(() => {
    compositor.setPixelRatio(gl.getPixelRatio());
    compositor.setSize(size.width, size.height);
  }, [compositor, gl, size]);
  useEffect(() => () => compositor.dispose(), [compositor]);

  // Prioridad 1: este cuadro reemplaza al render normal de r3f
  useFrame((_, delta) => compositor.render(delta), 1);
  return null;
}

/** Por debajo de estos FPS (promedio de 60 cuadros) se baja el dpr un paso, hasta 1. */
const FPS_MINIMOS = 50;
const DPR_MAXIMO = 1.5;

/** Calidad adaptativa: baja la resolución del canvas si la GPU no sostiene los FPS. */
function CalidadAdaptativa() {
  const setDpr = useThree((estado) => estado.setDpr);
  const medicion = useRef({ cuadros: 0, tiempo: 0, dpr: DPR_MAXIMO });
  useFrame((estado, delta) => {
    const m = medicion.current;
    m.cuadros += 1;
    m.tiempo += delta;
    if (m.cuadros < 60) return;
    const fps = m.cuadros / m.tiempo;
    m.cuadros = 0;
    m.tiempo = 0;
    const actual = estado.viewport.dpr;
    if (fps < FPS_MINIMOS && actual > 1) setDpr(Math.max(1, actual - 0.25));
  });
  return null;
}

/**
 * Hero "Museo flotante": logo principal cromado al centro y objetos deportivos alrededor.
 * Se carga con React.lazy.
 *
 * Props:
 *   progresoRef - ref con el avance del scroll del hero (0 → 1)
 *   activo      - false: solo dibuja bajo demanda (fuera de vista o ya cubierto)
 *   alEntrar    - (etiqueta) al pasar el cursor sobre un objeto
 *   alSalir     - (etiqueta) al salir de él
 *   alListo     - cuando el canvas ya está creado (para retirar la imagen estática)
 *   className   - clase del contenedor
 */
export default function EscenaMuseo({ progresoRef, activo = true, alEntrar, alSalir, alListo, className }) {
  const celeste = leerToken('--sky-300', '#7dd3fc');
  const calida = leerToken('--orange-200', '#fed7aa');
  const navy = leerToken('--navy-900', '#0f2146');
  const blanco = leerToken('--white', '#ffffff');
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, DPR_MAXIMO]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, DISTANCIA_CAMARA], fov: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(estado) => {
          // Entorno más tenue para los blancos (no se queman con el bloom); el cromo compensa con su envMapIntensity
          estado.scene.environmentIntensity = 0.65;
          // La transmisión (plumas del gallito) se calcula a media resolución
          estado.gl.transmissionResolutionScale = 0.5;
          alListo?.();
        }}
      >
        <CalidadAdaptativa />
        <FondoMuseo centroFocoY={0.66} />
        <Entorno />
        <hemisphereLight args={[blanco, navy, 0.3]} />
        {/* Luz principal y dos luces de borde: celeste y una cálida tenue */}
        <LuzSuave position={[0, 4.5, 8]} color={blanco} intensidad={3.2} ancho={9} alto={3} />
        <LuzSuave position={[-7, 2.5, -4]} color={celeste} intensidad={5} ancho={4} alto={6} />
        <LuzSuave position={[7, -1.5, -4]} color={calida} intensidad={1.8} ancho={4} alto={5} />
        <Logo progresoRef={progresoRef} />
        {OBJETOS.map((def) => (
          <Objeto key={def.id} def={def} progresoRef={progresoRef} alEntrar={alEntrar} alSalir={alSalir} />
        ))}
        <Postproceso />
      </Canvas>
    </div>
  );
}
