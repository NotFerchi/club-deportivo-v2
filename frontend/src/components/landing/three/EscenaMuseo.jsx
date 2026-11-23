import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MathUtils } from 'three';
import svgLogo from '../../../assets/brand/athlety-principal-A-simbolo-blanco.svg?raw';
import { leerToken } from '../leerToken';
import { extruirSvg } from './extruirSvg';
import { crearBalon, crearGallito, crearPala, crearPaloGolf, crearPelotaTenis, crearRaqueta, liberar } from './objetos';
import { Entorno, crearMaterialVidrio } from './vidrio';

const GRADOS_10 = MathUtils.degToRad(10);

/**
 * Composición del boceto (unidades de escena; la cámara ve ~10 × 6.4 en 16:10).
 *   pos         - pantallas horizontales (x se acerca al centro si es más angosta que 16:10)
 *   posVertical - pantallas verticales (tableta vertical e imagen estática de celular)
 *   profundidad - escala el parallax del cursor; fase - desfasa el vaivén de cada objeto
 */
export const OBJETOS = [
  { id: 'raqueta', crear: crearRaqueta, etiqueta: 'Reservas de canchas', pos: [-3.9, 1.3, -0.6], posVertical: [-1.9, 2.35, -0.6], rot: [0.25, -0.35, 0.6], escala: 0.95, fase: 0, profundidad: 0.6 },
  { id: 'golf', crear: crearPaloGolf, etiqueta: 'Accesos y visitas', pos: [-3.4, -1.15, 0.4], posVertical: [-1.95, -1.75, 0.4], rot: [0.15, 0.35, -0.85], escala: 0.85, fase: 1.7, profundidad: 1 },
  { id: 'tenis', crear: crearPelotaTenis, etiqueta: 'Clases', pos: [3.7, 1.9, 0.2], posVertical: [1.75, 2.3, 0.2], rot: [0.4, 0.2, 0], escala: 0.9, fase: 3.1, profundidad: 0.8 },
  { id: 'gallito', crear: crearGallito, etiqueta: 'Ludoteca', pos: [4.0, -0.25, 0.5], posVertical: [2.05, -0.75, 0.5], rot: [0.35, 0.2, -1.15], escala: 0.9, fase: 4.4, profundidad: 1.1 },
  { id: 'balon', crear: crearBalon, etiqueta: 'Torneos', pos: [1.7, -2.5, 1.2], posVertical: [0.75, -2.75, 1.2], rot: [0.2, 0.5, 0.1], escala: 0.9, fase: 2.3, profundidad: 1.4 },
  { id: 'pala', crear: crearPala, etiqueta: 'Socios', pos: [5.6, -2.3, -0.8], posVertical: [2.55, -2.95, -0.8], rot: [0.25, -0.45, 0.75], escala: 1, fase: 5.2, profundidad: 0.5 },
];

/** Posición base del objeto según la proporción de la pantalla. */
function usePosicionBase(def) {
  const { width, height } = useThree((estado) => estado.size);
  const proporcion = width / height;
  if (proporcion < 1) {
    // Teléfono (más angosto que 0.72): la composición vertical se acerca al centro
    const factorVertical = MathUtils.clamp(proporcion / 0.72, 0.6, 1);
    return [def.posVertical[0] * factorVertical, def.posVertical[1], def.posVertical[2]];
  }
  const factorX = MathUtils.clamp(proporcion / 1.6, 0.62, 1.15);
  return [def.pos[0] * factorX, def.pos[1], def.pos[2]];
}

function Logo({ progresoRef }) {
  const grupo = useRef(null);
  const malla = useRef(null);
  const { width, height } = useThree((estado) => estado.size);
  const proporcion = width / height;
  const escalaBase = proporcion < 1 ? Math.min(0.62, proporcion) : MathUtils.clamp(proporcion / 1.3, 0.7, 1);
  const geometria = useMemo(() => extruirSvg(svgLogo, { alto: 2.5, profundidad: 0.4 }), []);
  const material = useMemo(() => crearMaterialVidrio(), []);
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
    // Rota lento (vaivén) y se inclina hacia el cursor, máx. ±10°
    g.rotation.y = MathUtils.damp(g.rotation.y, Math.sin(t * 0.3) * 0.32 + estado.pointer.x * GRADOS_10, 3, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, -estado.pointer.y * GRADOS_10, 3, delta);
    g.position.y = Math.sin(t * 0.7) * 0.06;
    // Al bajar: se aleja (1 → 0.85) y se desvanece
    g.scale.setScalar(escalaBase * (1 - 0.15 * p));
    if (malla.current) malla.current.material.opacity = 1 - 0.75 * p;
  });

  return (
    <group ref={grupo}>
      <group scale={[1, -1, 1]}>
        <mesh ref={malla} geometry={geometria} material={material} />
      </group>
    </group>
  );
}

function Objeto({ def, progresoRef, alEntrar, alSalir }) {
  const grupo = useRef(null);
  const [x, y0, z0] = usePosicionBase(def);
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
    g.rotation.x = def.rot[0] + Math.sin(t * 0.45 + def.fase) * 0.1 + p * 0.6;
    g.rotation.y = def.rot[1] + Math.sin(t * 0.35 + def.fase * 1.3) * 0.18 + p * 0.8;
    g.rotation.z = def.rot[2] + Math.cos(t * 0.4 + def.fase) * 0.06;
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

/**
 * Hero "Museo flotante": logo principal de vidrio al centro y objetos deportivos alrededor.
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
  const hielo = leerToken('--ice-300', '#bae6fd');
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, 12], fov: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => alListo?.()}
      >
        <Entorno />
        {/* Luz clara y pareja, sin sombras */}
        <hemisphereLight args={['#ffffff', hielo, 1.4]} />
        <directionalLight position={[2, 5, 8]} intensity={1.3} />
        <directionalLight position={[-6, -2, 4]} intensity={0.5} color={hielo} />
        <Logo progresoRef={progresoRef} />
        {OBJETOS.map((def) => (
          <Objeto key={def.id} def={def} progresoRef={progresoRef} alEntrar={alEntrar} alSalir={alSalir} />
        ))}
      </Canvas>
    </div>
  );
}
