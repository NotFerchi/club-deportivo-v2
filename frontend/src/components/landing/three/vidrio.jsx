import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, Float32BufferAttribute, MeshPhysicalMaterial, PMREMGenerator } from 'three';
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
 * Plata cromada: metal satinado (roughness 0.28) que refleja el entorno; el brillo recorre la
 * pieza al rotar sin destellos duros.
 * `transparent` permite bajar la opacidad (p. ej. al alejarse con el scroll).
 */
export function crearMaterialCromo() {
  return new MeshPhysicalMaterial({
    color: new Color(leerToken('--slate-200', '#e2e8f0')),
    metalness: 1,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.4,
    transparent: true,
  });
}

/**
 * Pinta un degradado por vértice a lo largo de un eje de la geometría (para materiales con
 * vertexColors: el color por área de la marca, de `desde` a `hasta`).
 */
export function degradar(geometria, desde, hasta, eje = 'y') {
  geometria.computeBoundingBox();
  const caja = geometria.boundingBox;
  const min = caja.min[eje];
  const rango = caja.max[eje] - min || 1;
  const pos = geometria.attributes.position;
  const colores = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getComponent(i, { x: 0, y: 1, z: 2 }[eje]) - min) / rango;
    c.copy(desde).lerp(hasta, t);
    colores.set([c.r, c.g, c.b], i * 3);
  }
  geometria.setAttribute('color', new Float32BufferAttribute(colores, 3));
  return geometria;
}
