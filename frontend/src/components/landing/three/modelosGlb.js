/**
 * Modelos GLB que reemplazan a los objetos procedurales del hero (objetos.js).
 *
 * Los archivos de src/assets/models/ salen de scripts/optimizar-modelos.sh (meshopt + texturas
 * WebP). Fuente, autor y licencia (CC BY 4.0) en docs/landing/creditos.md y en la nota de
 * créditos del footer. Solo se descargan en la versión completa de escritorio, después de que
 * el hero ya dibujó el objeto procedural; si un modelo falla, se queda el procedural.
 *
 * Por objeto:
 *   partes - piezas que forman el objeto (el palo de golf lleva su pelota):
 *              url       - archivo GLB
 *              alto      - tamaño final de su lado más largo (unidades de escena)
 *              rotacion  - (opcional) rotación previa, para ponerlo de pie como el procedural
 *              posicion  - (opcional) dónde va dentro del objeto
 *   tintes - (opcional) color por área en materiales concretos, por nombre de material ('*' = todos):
 *              token  - token de color (p. ej. --area-reservas-desde) y su respaldo
 *              fuerza - 0 → color original, 1 → color del token (quita la textura de color)
 *              rugosidad - (opcional) rugosidad fija; quita el mapa de rugosidad del modelo
 *              textura   - (opcional) con fuerza 1, conserva la textura de color y solo cambia el
 *                          color base que la multiplica
 *
 * La pala (Socios) y el gallito (Ludoteca) siguen procedurales: no hay modelo con licencia libre.
 */
import { Box3, Color, Vector3 } from 'three';
import urlBalon from '../../../assets/models/balon.glb?url';
import urlPaloGolf from '../../../assets/models/palo-golf.glb?url';
import urlPelotaGolf from '../../../assets/models/pelota-golf.glb?url';
import urlRaqueta from '../../../assets/models/raqueta.glb?url';
import urlTenis from '../../../assets/models/tenis.glb?url';
import { leerToken } from '../leerToken';

/** Tinte con el color inicial de un área (token --area-<area>-desde). */
const tinteArea = (area, respaldo) => (fuerza) => ({ token: `--area-${area}-desde`, respaldo, fuerza });
const AREA = {
  reservas: tinteArea('reservas', '#1e40af'),
  clases: tinteArea('clases', '#059669'),
  torneos: tinteArea('torneos', '#ea580c'),
};

export const MODELOS_GLB = {
  raqueta: {
    partes: [{ url: urlRaqueta, alto: 3.1 }],
    // Las gomas pasan al azul de Reservas (la roja) y al navy de la marca (la negra); su mapa de
    // rugosidad las volvía un espejo del entorno (se veían blancas). Madera y mango quedan igual.
    tintes: {
      Goma_roja: { ...AREA.reservas(1), rugosidad: 0.6 },
      Goma_negra: { token: '--navy-900', respaldo: '#0f2146', fuerza: 1, rugosidad: 0.6 },
    },
  },
  golf: {
    partes: [
      { url: urlPaloGolf, alto: 3.6, rotacion: [0, 0, -Math.PI / 2] },
      { url: urlPelotaGolf, alto: 0.54, posicion: [0.5, -1.7, 0.25] },
    ],
  },
  tenis: {
    partes: [{ url: urlTenis, alto: 1.3 }],
    // Amarillo verdoso de origen → verde de Clases (nunca lima). La base (lambert1) pierde su
    // textura amarilla; la capa de felpa (lambert3) conserva su textura y solo cambia de color,
    // así siguen las fibras y el relieve de la costura.
    tintes: { lambert1: AREA.clases(1), lambert3: { ...AREA.clases(1), textura: true } },
  },
  balon: {
    partes: [{ url: urlBalon, alto: 1.9 }],
    tintes: { '*': AREA.torneos(0.25) },
  },
};

let cargadorListo = null;

/** GLTFLoader y meshopt van en su propio chunk (three/examples, empaquetados; sin CDN). */
function cargador() {
  cargadorListo ??= Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => {
    const c = new GLTFLoader();
    c.setMeshoptDecoder(MeshoptDecoder);
    return c;
  });
  return cargadorListo;
}

/** Carga una pieza, la rota, la centra y la escala para que su lado más largo mida `alto`. */
async function cargarParte({ url, alto, rotacion, posicion }) {
  const { scene } = await (await cargador()).loadAsync(url);
  if (rotacion) scene.rotation.set(...rotacion);
  scene.updateMatrixWorld(true);
  const caja = new Box3().setFromObject(scene);
  const tam = caja.getSize(new Vector3());
  const centro = caja.getCenter(new Vector3());
  const escala = alto / Math.max(tam.x, tam.y, tam.z || 1);
  scene.scale.setScalar(escala);
  scene.position.copy(centro).multiplyScalar(-escala);
  if (posicion) scene.position.add(new Vector3(...posicion));
  return scene;
}

/** Aplica el color de cada tinte a los materiales indicados ('*' = todos). */
function tenir(objeto, tintes) {
  objeto.traverse((hijo) => {
    if (!hijo.isMesh) return;
    for (const material of Array.isArray(hijo.material) ? hijo.material : [hijo.material]) {
      const tinte = tintes[material.name] ?? tintes['*'];
      if (!tinte) continue;
      const color = new Color(leerToken(tinte.token, tinte.respaldo));
      if (tinte.fuerza >= 1 && tinte.textura) {
        material.color.copy(color);
      } else if (tinte.fuerza >= 1) {
        material.map?.dispose();
        material.map = null;
        material.color.copy(color);
      } else {
        material.color.lerp(color, tinte.fuerza);
      }
      if (tinte.rugosidad != null) {
        material.roughnessMap = null; // puede compartirse con el metalnessMap: liberar() lo libera
        material.roughness = tinte.rugosidad;
      }
      material.needsUpdate = true;
    }
  });
}

/** Carga el modelo configurado para `id` (todas sus piezas en un Group). null si no hay modelo. */
export async function cargarModelo(id) {
  const def = MODELOS_GLB[id];
  if (!def) return null;
  const { Group } = await import('three');
  const grupo = new Group();
  const piezas = await Promise.all(def.partes.map(cargarParte));
  for (const pieza of piezas) grupo.add(pieza);
  if (def.tintes) tenir(grupo, def.tintes);
  return grupo;
}
