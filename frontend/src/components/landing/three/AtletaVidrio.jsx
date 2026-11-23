import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, FrontSide, MathUtils, MeshPhysicalMaterial, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { leerToken } from '../leerToken';
import { crearGeometriaAtleta } from './geometriaAtleta';

/** Reflejos del vidrio con un entorno generado en el navegador (sin HDR descargado). */
function Entorno() {
  const gl = useThree((estado) => estado.gl);
  const entorno = useMemo(() => {
    const pmrem = new PMREMGenerator(gl);
    const textura = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return textura;
  }, [gl]);
  useEffect(() => () => entorno.dispose(), [entorno]);
  // attach: se asigna a scene.environment y se quita al desmontar
  return <primitive object={entorno} attach="environment" />;
}

function Atleta({ progresoRef }) {
  const grupo = useRef(null);
  const malla = useRef(null);

  const geometria = useMemo(() => crearGeometriaAtleta({ alto: 2.6, profundidad: 0.32 }), []);
  const material = useMemo(
    () =>
      // Vidrio: transmisión real (deja ver lo de atrás teñido de azul) + reflejos del entorno.
      new MeshPhysicalMaterial({
        color: new Color(leerToken('--sky-300', '#7dd3fc')),
        metalness: 0,
        roughness: 0.12,
        transmission: 1,
        thickness: 0.35,
        ior: 1.45,
        attenuationColor: new Color(leerToken('--sky-500', '#0ea5e9')),
        attenuationDistance: 0.6,
        // Reflejos teñidos de celeste
        specularIntensity: 1,
        specularColor: new Color(leerToken('--sky-300', '#7dd3fc')),
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        iridescence: 0.3,
        envMapIntensity: 1.6,
        side: FrontSide,
      }),
    [],
  );

  useEffect(
    () => () => {
      geometria.dispose();
      material.dispose();
    },
    [geometria, material],
  );

  useFrame((state, delta) => {
    const p = progresoRef.current || 0;
    const g = grupo.current;
    const m = malla.current;
    if (!g || !m) return;
    // Entra plano (como el logo) → gana volumen y gira levemente con el scroll.
    const volumen = MathUtils.smoothstep(p, 0.2, 0.65);
    m.scale.z = MathUtils.damp(m.scale.z, 0.05 + 0.95 * volumen, 5, delta);
    g.rotation.y = MathUtils.damp(g.rotation.y, -0.12 + p * 0.75 + state.pointer.x * 0.1, 4, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, 0.04 - p * 0.18 - state.pointer.y * 0.06, 4, delta);
    g.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.03;
  });

  return (
    <group ref={grupo}>
      {/* scale.y = -1: el SVG tiene y hacia abajo */}
      <group scale={[1, -1, 1]}>
        <mesh ref={malla} geometry={geometria} material={material} scale={[1, 1, 0.05]} />
      </group>
    </group>
  );
}

/**
 * La gráfica del atleta como objeto 3D de vidrio azul (hero). Se carga con React.lazy.
 *
 * Props:
 *   progresoRef - ref con el avance del scroll del hero (0 → 1)
 *   activo      - false: solo dibuja bajo demanda (fuera de vista o antes de que entre)
 *   className   - clase del contenedor
 */
export default function AtletaVidrio({ progresoRef, activo = true, className }) {
  const celeste = leerToken('--sky-300', '#7dd3fc');
  const azul = leerToken('--sky-500', '#0ea5e9');
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, 2]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, 6], fov: 35 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <Entorno />
        <ambientLight intensity={0.3} />
        <directionalLight position={[3, 4, 5]} intensity={1.8} />
        {/* luces celestes: contraluz y un acento lateral para los reflejos */}
        <directionalLight position={[-4, -2, -3]} intensity={2.4} color={celeste} />
        <pointLight position={[-3, 1.5, 3]} intensity={18} distance={12} color={azul} />
        <Atleta progresoRef={progresoRef} />
      </Canvas>
    </div>
  );
}
