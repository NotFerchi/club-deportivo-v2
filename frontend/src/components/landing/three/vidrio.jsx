import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, MeshPhysicalMaterial, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { leerToken } from '../leerToken';

/** Reflejos con un entorno generado en el navegador (sin HDR descargado). */
export function Entorno() {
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

/**
 * Vidrio azul de la marca: cuerpo celeste con transmisión, reflejos teñidos de celeste
 * y capa transparente. `transparent` permite bajar la opacidad (p. ej. al alejarse con el scroll).
 */
export function crearMaterialVidrio() {
  return new MeshPhysicalMaterial({
    color: new Color(leerToken('--sky-500', '#0ea5e9')),
    metalness: 0,
    roughness: 0.1,
    // Poca transmisión: sobre fondo claro, mucha transmisión lava el color a blanco
    transmission: 0.25,
    thickness: 0.8,
    ior: 1.45,
    attenuationColor: new Color(leerToken('--navy-900', '#0f2146')),
    attenuationDistance: 0.5,
    specularIntensity: 0.7,
    specularColor: new Color(leerToken('--sky-300', '#7dd3fc')),
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    iridescence: 0.3,
    envMapIntensity: 0.9,
    transparent: true,
  });
}
