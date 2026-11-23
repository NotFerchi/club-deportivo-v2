/**
 * Cargador GLB opcional (preparado, sin uso por ahora).
 *
 * Para reemplazar un objeto procedural por un modelo CC0:
 *   1. Optimiza el modelo con meshopt (p. ej. `gltfpack -i balon.glb -o balon.glb -cc`), < 300 KB.
 *   2. Cópialo a src/assets/models/ y anota fuente y licencia en docs/landing/creditos.md.
 *   3. Pon su URL aquí, p. ej.:
 *        balon: new URL('../../../assets/models/balon.glb', import.meta.url).href,
 *
 * GLTFLoader y el decodificador meshopt vienen de three/examples (se empaquetan locales, sin CDN)
 * y solo se descargan si algún modelo está configurado.
 */
import { Box3, Vector3 } from 'three';

export const MODELOS_GLB = {
  balon: null,
  tenis: null,
  gallito: null,
};

/** Carga un GLB y lo centra y escala a `alto` unidades (como los objetos procedurales). */
export async function cargarGLB(url, alto = 2) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const cargador = new GLTFLoader();
  cargador.setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await cargador.loadAsync(url);
  const caja = new Box3().setFromObject(scene);
  const tam = caja.getSize(new Vector3());
  const centro = caja.getCenter(new Vector3());
  const escala = alto / Math.max(tam.x, tam.y, tam.z || 1);
  scene.scale.setScalar(escala);
  scene.position.copy(centro).multiplyScalar(-escala);
  return scene;
}
