import { ExtrudeGeometry, Shape, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import svgAtleta from '../../../assets/brand/athlety-grafica-atleta-simbolo-blanco-v2.svg?raw';

/**
 * Convierte una polilínea abierta con grosor (stroke del SVG) en un contorno cerrado,
 * desplazando cada punto media anchura a cada lado sobre su normal.
 */
function trazoAForma(puntos, ancho) {
  const mitad = ancho / 2;
  const izquierda = [];
  const derecha = [];
  for (let i = 0; i < puntos.length; i++) {
    const anterior = puntos[Math.max(0, i - 1)];
    const siguiente = puntos[Math.min(puntos.length - 1, i + 1)];
    const tx = siguiente.x - anterior.x;
    const ty = siguiente.y - anterior.y;
    const largo = Math.hypot(tx, ty);
    if (largo < 1e-6) continue;
    const nx = -ty / largo;
    const ny = tx / largo;
    izquierda.push(new Vector2(puntos[i].x + nx * mitad, puntos[i].y + ny * mitad));
    derecha.push(new Vector2(puntos[i].x - nx * mitad, puntos[i].y - ny * mitad));
  }
  return new Shape([...izquierda, ...derecha.reverse()]);
}

/**
 * Geometría extruida de la gráfica del atleta (-v2): el relleno (semitono de diamantes, evenodd)
 * y el óvalo (dos trazos abiertos). Centrada en el origen y escalada a `alto` unidades.
 * El SVG tiene y hacia abajo: quien la usa la voltea con scale.y = -1.
 */
export function crearGeometriaAtleta({ alto = 2, profundidad = 0.12 } = {}) {
  const { paths } = new SVGLoader().parse(svgAtleta);
  const formas = [];
  for (const path of paths) {
    const estilo = path.userData.style;
    if (estilo.fill && estilo.fill !== 'none') {
      formas.push(...path.toShapes()); // respeta fill-rule: evenodd del SVG
    }
    if (estilo.stroke && estilo.stroke !== 'none') {
      for (const sub of path.subPaths) formas.push(trazoAForma(sub.getPoints(), estilo.strokeWidth));
    }
  }

  // Extruir en unidades del SVG y luego escalar a unidades de escena.
  const geometria = new ExtrudeGeometry(formas, {
    depth: 1,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 6,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geometria.computeBoundingBox();
  const caja = geometria.boundingBox;
  const escala = alto / (caja.max.y - caja.min.y);
  geometria.center();
  geometria.scale(escala, escala, profundidad / 1.5);
  geometria.computeVertexNormals();
  return geometria;
}
