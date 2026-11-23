import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, MathUtils, Vector2 } from 'three';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import svgLogo from '../../../assets/brand/athlety-principal-A-simbolo-blanco.svg?raw';
import { GLSL_MOSAICO } from '../fondo/shaderMosaico';
import { leerToken } from '../leerToken';
import { extruirSvg } from './extruirSvg';
import { crearBalon, crearGallito, crearPala, crearPaloGolf, crearPelotaTenis, crearRaqueta, liberar } from './objetos';
import { Entorno, crearMaterialCromo } from './vidrio';

const GRADOS_10 = MathUtils.degToRad(10);
const DISTANCIA_CAMARA = 12;

/**
 * Postproceso (solo escritorio). Si cuesta muchos FPS se apaga primero el desenfoque y
 * luego el grano; el bloom se queda.
 * Medido en AMD Radeon integrada (D3D11): con desenfoque, 1920×1080 a 2x bajó a 42 FPS;
 * sin él, 60 FPS en 1440×900 y 1920×1080 a 1x y 2x. Por eso el desenfoque va apagado.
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
  const escalaBase = proporcion < 1 ? Math.min(0.62, proporcion) : MathUtils.clamp(proporcion / 1.3, 0.7, 1);
  // Arriba del centro: debajo va el titular y el botón
  const alturaBase = proporcion < 1 ? 0.95 : 0.6;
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

  useFrame((estado, delta) => {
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
      <primitive object={contenido} />
    </group>
  );
}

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
  vec4 m = mosaico(gl_FragCoord.xy);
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
      uCelda: { value: 14 },
      uOpacidad: { value: 0.24 },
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
    u.uCelda.value = 14 * dpr;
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
    if (POSTPROCESO.bloom) c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.22, 0.35, 1.8));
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
        dpr={[1, 1.75]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, DISTANCIA_CAMARA], fov: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(estado) => {
          // Entorno más tenue para los blancos (no se queman con el bloom); el cromo compensa con su envMapIntensity
          estado.scene.environmentIntensity = 0.65;
          alListo?.();
        }}
      >
        <FondoMuseo centroFocoY={0.6} />
        <Entorno />
        <hemisphereLight args={[blanco, navy, 0.3]} />
        {/* Luz principal y dos luces de borde: celeste y una cálida tenue */}
        <directionalLight position={[2, 5, 8]} intensity={1.15} />
        <directionalLight position={[-6, 3, -4]} intensity={3} color={celeste} />
        <directionalLight position={[6, -2, -4]} intensity={1.1} color={calida} />
        <Logo progresoRef={progresoRef} />
        {OBJETOS.map((def) => (
          <Objeto key={def.id} def={def} progresoRef={progresoRef} alEntrar={alEntrar} alSalir={alSalir} />
        ))}
        <Postproceso />
      </Canvas>
    </div>
  );
}
