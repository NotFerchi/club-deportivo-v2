/**
 * Objetos deportivos procedurales del hero. La pala y el gallito se usan siempre; los demás son el
 * respaldo de su modelo GLB (modelosGlb.js): se ven mientras carga o si falla.
 * Cada fábrica devuelve un Group centrado aproximadamente en su origen, de ~2 unidades de alto.
 * Color por área de la marca (degradados por vértice) y materiales distintos. Nunca lima.
 * Los mapas PBR (normal, roughness, sheen, anisotropía) llegan después, generados fuera del hilo
 * principal (texturas.js): `conMapas` deja el material listo y `destino` son sus valores finales.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leerToken } from '../leerToken';
import { conMapas } from './texturas';
import { degradar } from './vidrio';

const color = (token, respaldo) => new Color(leerToken(token, respaldo));

const paleta = () => ({
  navy: color('--navy-900', '#0f2146'),
  celeste: color('--sky-300', '#7dd3fc'),
  blanco: color('--white', '#ffffff'),
  plata: color('--slate-200', '#e2e8f0'),
  reservas: [color('--area-reservas-desde', '#1e40af'), color('--area-reservas-hasta', '#06b6d4')],
  fieltro: [color('--objeto-tenis-desde', '#e9f07c'), color('--objeto-tenis-hasta', '#cfe048')],
  torneos: [color('--area-torneos-desde', '#ea580c'), color('--area-torneos-hasta', '#fb7185')],
  corcho: [color('--sky-300', '#7dd3fc'), color('--sky-500', '#0ea5e9')],
});

const plastico = (c, extra = {}) =>
  new MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, ...extra });

/** Metal cepillado: anisotropía a lo largo de la pieza, con vetas (patrón) o ranuras (cara del palo). */
const cepillado = (c, patron = 'cepillado', destino = { normalScale: 0.15, roughness: 0.4 }) =>
  conMapas(
    new MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.32, anisotropy: 0.85, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.4 }),
    patron,
    destino,
  );

/** Fibra de carbono con el color del área (degradado por vértice) y barniz liso encima. */
const fibraCarbono = () =>
  conMapas(
    new MeshPhysicalMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }),
    'carbono',
    { normalScale: 0.9, roughness: 0.6 },
  );

/** Grip de cinta enrollada (mate, con el borde de cada vuelta en relieve). */
const grip = (c) => conMapas(plastico(c, { roughness: 0.75, clearcoat: 0 }), 'cinta', { normalScale: 1, roughness: 0.95 });

function texturaCanvas(ancho, alto, dibujar) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  dibujar(lienzo.getContext('2d'), ancho, alto);
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

/** Libera geometrías, materiales y texturas de un objeto al desmontar. */
export function liberar(objeto) {
  objeto.traverse((hijo) => {
    if (!hijo.isMesh) return;
    hijo.geometry.dispose();
    const materiales = Array.isArray(hijo.material) ? hijo.material : [hijo.material];
    for (const m of materiales) {
      for (const mapa of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'sheenRoughnessMap', 'anisotropyMap']) m[mapa]?.dispose();
      m.dispose();
    }
  });
}

/** Cuerdas con relieve: cilindros finos dentro del aro elíptico, fusionados en una sola malla. */
function geometriaCuerdas(rx, ry, cy, paso = 0.085, radio = 0.009) {
  const piezas = [];
  for (let x = -rx + paso; x < rx; x += paso) {
    const largo = 2 * ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
    piezas.push(new CylinderGeometry(radio, radio, largo, 5).translate(x, cy, 0.004));
  }
  for (let y = -ry + paso; y < ry; y += paso) {
    const largo = 2 * rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2));
    piezas.push(new CylinderGeometry(radio, radio, largo, 5).rotateZ(Math.PI / 2).translate(0, cy + y, -0.004));
  }
  const unidas = mergeGeometries(piezas);
  for (const p of piezas) p.dispose();
  return unidas;
}

/* ── Raqueta de tenis: fibra de carbono azul → cian (reservas) ── */
export function crearRaqueta() {
  const c = paleta();
  const g = new Group();
  const [desde, hasta] = c.reservas;
  const marco = fibraCarbono();

  const puntosAro = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    return new Vector3(Math.cos(a) * 0.78, 0.95 + Math.sin(a) * 1.0, 0);
  });
  const aro = new TubeGeometry(new CatmullRomCurve3(puntosAro, true), 128, 0.06, 12, true);
  const brazos = [-1, 1].map((lado) =>
    new TubeGeometry(
      new CatmullRomCurve3([new Vector3(lado * 0.5, 0.2, 0), new Vector3(lado * 0.2, -0.25, 0), new Vector3(lado * 0.06, -0.55, 0)]),
      24, 0.05, 10,
    ),
  );
  const mango = new CylinderGeometry(0.075, 0.08, 1.35, 16).translate(0, -1.2, 0);
  // Mismo degradado para todas las piezas del marco: de abajo (azul) a arriba (cian)
  for (const geo of [aro, ...brazos, mango]) {
    geo.computeBoundingBox();
    const pos = geo.attributes.position;
    const colores = new Float32Array(pos.count * 3);
    const tmp = new Color();
    for (let i = 0; i < pos.count; i++) {
      tmp.copy(desde).lerp(hasta, Math.min(1, Math.max(0, (pos.getY(i) + 1.9) / 3.85)));
      colores.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new Float32BufferAttribute(colores, 3));
    g.add(new Mesh(geo, marco));
  }

  const empunadura = new Mesh(new CylinderGeometry(0.088, 0.088, 0.9, 16), grip(c.navy));
  empunadura.position.y = -1.42;
  g.add(empunadura);

  // Cuerdas con relieve real (geometría), blancas satinadas
  g.add(new Mesh(geometriaCuerdas(0.74, 0.96, 0.95), plastico(c.blanco, { roughness: 0.45, clearcoat: 0.3 })));
  return g;
}

/* ── Palo de golf: metal cepillado, con su pelota ─────────────── */
export function crearPaloGolf() {
  const c = paleta();
  const g = new Group();
  const acero = cepillado(c.plata);

  g.add(new Mesh(new CylinderGeometry(0.03, 0.038, 3.2, 12), acero));
  const empunadura = new Mesh(new CylinderGeometry(0.06, 0.055, 0.85, 16), grip(c.navy));
  empunadura.position.y = 1.25;
  g.add(empunadura);

  const perfil = new Shape();
  perfil.moveTo(0, 0);
  perfil.lineTo(0.62, 0);
  perfil.quadraticCurveTo(0.78, 0.02, 0.76, 0.18);
  perfil.lineTo(0.7, 0.42);
  perfil.quadraticCurveTo(0.68, 0.5, 0.58, 0.48);
  perfil.lineTo(0.08, 0.3);
  perfil.quadraticCurveTo(0, 0.27, 0, 0.18);
  perfil.closePath();
  const cabeza = new Mesh(
    new ExtrudeGeometry(perfil, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }),
    // Grupo 0 = caras (ranuras de la cara del palo), grupo 1 = laterales (acero cepillado)
    [cepillado(c.plata, 'ranuras', { normalScale: 0.5, roughness: 0.42 }), acero],
  );
  cabeza.position.set(-0.04, -1.85, -0.05);
  g.add(cabeza);

  // Pelota: blanca con hoyuelos (normal map; menos hoyuelos por fila hacia los polos)
  const pelota = new Mesh(
    new SphereGeometry(0.27, 48, 32),
    conMapas(new MeshStandardMaterial({ color: c.blanco, roughness: 0.4 }), 'hoyuelos', { normalScale: 1, roughness: 0.45 }),
  );
  pelota.position.set(1.05, -1.95, 0.25);
  g.add(pelota);
  return g;
}

/* ── Pelota de tenis: felpa amarillo verdoso (como el modelo GLB), costura blanca ─ */
export function crearPelotaTenis() {
  const c = paleta();
  const g = new Group();
  const radio = 0.62;
  const [desde, hasta] = c.fieltro;
  g.add(
    new Mesh(
      degradar(new SphereGeometry(radio, 64, 48), desde, hasta, 'y'),
      // Felpa: mate, sheen claro en los bordes; fibras en normal, roughness y sheen roughness
      conMapas(
        new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 1, sheenColor: hasta, sheenRoughness: 0.45 }),
        'felpa',
        { normalScale: 0.8, roughness: 1, sheenRoughness: 0.6 },
      ),
    ),
  );
  const a = 0.75;
  const b = 0.25;
  const k = 2 * Math.sqrt(a * b);
  const puntos = Array.from({ length: 160 }, (_, i) => {
    const t = (i / 160) * Math.PI * 2;
    return new Vector3(a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), k * Math.sin(2 * t))
      .normalize()
      .multiplyScalar(radio * 1.004);
  });
  g.add(
    new Mesh(
      new TubeGeometry(new CatmullRomCurve3(puntos, true), 320, 0.026, 8, true),
      new MeshStandardMaterial({ color: c.blanco, roughness: 0.6 }), // goma de la costura
    ),
  );
  return g;
}

/* ── Gallito: plumas blancas, corcho celeste de marca (sky-300 → sky-500) ─ */
export function crearGallito() {
  const c = paleta();
  const g = new Group();
  const [desde, hasta] = c.corcho;

  // Corcho pintado: gránulos en relieve; el barniz baja para que se vea el grano
  const corcho = conMapas(
    new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    'corcho',
    { normalScale: 1.2, roughness: 0.85, clearcoat: 0.35 },
  );
  g.add(new Mesh(degradar(new SphereGeometry(0.24, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), desde, hasta, 'y'), corcho));
  g.add(new Mesh(degradar(new CylinderGeometry(0.24, 0.24, 0.14, 32).translate(0, 0.07, 0), hasta, hasta, 'y'), corcho));
  const banda = new Mesh(new TorusGeometry(0.245, 0.025, 10, 48), plastico(c.navy));
  banda.rotation.x = Math.PI / 2;
  banda.position.y = 0.12;
  g.add(banda);

  const plumas = texturaCanvas(1024, 256, (ctx, w, h) => {
    const n = 16;
    const ancho = w / n;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 34, w, h);
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.5) * ancho, 36, ancho * 0.46, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(15, 33, 70, 0.18)';
    // Barbas de cada pluma: trazos finos diagonales desde el raquis
    ctx.strokeStyle = 'rgba(15, 33, 70, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * ancho;
      for (let y = 40; y < h; y += 5) {
        for (const lado of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx + lado * ancho * 0.45, y - 10);
          ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = 'rgba(15, 33, 70, 0.18)';
    ctx.lineWidth = 3;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo((i + 0.5) * ancho, 30);
      ctx.lineTo((i + 0.5) * ancho, h);
      ctx.stroke();
    }
  });
  const falda = new Mesh(
    new CylinderGeometry(0.62, 0.22, 1.0, 48, 1, true),
    // Plumas con algo de transmisión: dejan pasar la luz como pluma real; raquis y barbas en relieve
    conMapas(
      new MeshPhysicalMaterial({ map: plumas, alphaTest: 0.4, side: DoubleSide, roughness: 0.6, transmission: 0.35, thickness: 0.05 }),
      'plumas',
      { normalScale: 0.6, roughness: 0.75 },
    ),
  );
  falda.position.y = 0.64;
  g.add(falda);
  for (const [y, r] of [[0.45, 0.33], [0.7, 0.45]]) {
    const hilo = new Mesh(new TorusGeometry(r, 0.012, 6, 64), plastico(hasta));
    hilo.rotation.x = Math.PI / 2;
    hilo.position.y = y;
    g.add(hilo);
  }
  g.position.y = -0.4;
  const contenedor = new Group();
  contenedor.add(g);
  return contenedor;
}

/* ── Balón: icosaedro truncado esferizado, parches naranja → rosa ─ */
function geometriaBalon(radio, colorParche, colorBase, nivel = 4, separacion = 0.955) {
  const fi = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, fi, 0], [1, fi, 0], [-1, -fi, 0], [1, -fi, 0],
    [0, -1, fi], [0, 1, fi], [0, -1, -fi], [0, 1, -fi],
    [fi, 0, -1], [fi, 0, 1], [-fi, 0, -1], [-fi, 0, 1],
  ].map(([x, y, z]) => new Vector3(x, y, z));

  const vecinos = v.map((a, i) => v.map((b, j) => j).filter((j) => j !== i && Math.abs(a.distanceTo(v[j]) - 2) < 1e-6));
  const punto = (i, j) => v[i].clone().lerp(v[j], 1 / 3); // vértice truncado cerca de i sobre la arista i–j

  const poligonos = []; // { puntos: Vector3[], pentagono: boolean }
  v.forEach((centro, i) => {
    const pts = vecinos[i].map((j) => punto(i, j));
    const eje = centro.clone().normalize();
    const ref = pts[0].clone().sub(centro).normalize();
    const otro = new Vector3().crossVectors(eje, ref);
    pts.sort((p, q) => {
      const dp = p.clone().sub(centro);
      const dq = q.clone().sub(centro);
      return Math.atan2(dp.dot(otro), dp.dot(ref)) - Math.atan2(dq.dot(otro), dq.dot(ref));
    });
    poligonos.push({ puntos: pts, pentagono: true });
  });
  for (let a = 0; a < 12; a++) {
    for (const b of vecinos[a]) {
      for (const c of vecinos[b]) {
        if (a < b && b < c && vecinos[a].includes(c)) {
          poligonos.push({ puntos: [punto(a, b), punto(b, a), punto(b, c), punto(c, b), punto(c, a), punto(a, c)], pentagono: false });
        }
      }
    }
  }

  const posiciones = [];
  const colores = [];
  const tmp = new Color();
  for (const { puntos, pentagono } of poligonos) {
    const centro = puntos.reduce((s, p) => s.add(p), new Vector3()).divideScalar(puntos.length);
    const encogidos = puntos.map((p) => centro.clone().lerp(p, separacion));
    for (let k = 0; k < encogidos.length; k++) {
      let p1 = encogidos[k];
      let p2 = encogidos[(k + 1) % encogidos.length];
      const normal = new Vector3().crossVectors(p1.clone().sub(centro), p2.clone().sub(centro));
      if (normal.dot(centro) < 0) [p1, p2] = [p2, p1];
      const en = (i, j) => {
        const u = i / nivel;
        const w = j / nivel;
        return centro.clone().multiplyScalar(1 - u - w).add(p1.clone().multiplyScalar(u)).add(p2.clone().multiplyScalar(w))
          .normalize().multiplyScalar(radio);
      };
      for (let i = 0; i < nivel; i++) {
        for (let j = 0; j < nivel - i; j++) {
          const tri = [[en(i, j), en(i + 1, j), en(i, j + 1)]];
          if (j < nivel - i - 1) tri.push([en(i + 1, j), en(i + 1, j + 1), en(i, j + 1)]);
          for (const t of tri) {
            for (const p of t) {
              posiciones.push(p.x, p.y, p.z);
              // Parches: degradado por altura (naranja abajo → rosa arriba); el resto blanco
              if (pentagono) colorParche(tmp, (p.y / radio + 1) / 2);
              else tmp.copy(colorBase);
              colores.push(tmp.r, tmp.g, tmp.b);
            }
          }
        }
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colores, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(posiciones.map((n) => n / radio), 3));
  // UV esféricas para el poro del cuero (normal map)
  const uv = [];
  for (let i = 0; i < posiciones.length; i += 3) {
    const [x, y, z] = [posiciones[i] / radio, posiciones[i + 1] / radio, posiciones[i + 2] / radio];
    uv.push(0.5 + Math.atan2(z, x) / (2 * Math.PI), 0.5 + Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI);
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geo;
}

export function crearBalon() {
  const c = paleta();
  const g = new Group();
  const radio = 0.95;
  const [desde, hasta] = c.torneos;
  const geo = geometriaBalon(radio, (destino, t) => destino.copy(desde).lerp(hasta, t), c.blanco);
  // Cuero sintético granulado (normal + roughness); las uniones quedan hundidas sobre la esfera interior
  g.add(
    new Mesh(
      geo,
      conMapas(
        new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
        'poro',
        { normalScale: 0.6, roughness: 0.75, clearcoat: 0.3 },
      ),
    ),
  );
  // Esfera interior oscura: se ve en las uniones como costura hundida
  g.add(new Mesh(new SphereGeometry(radio * 0.985, 48, 32), new MeshStandardMaterial({ color: c.navy, roughness: 0.8 })));
  return g;
}

/* ── Pala de pádel: navy, perforaciones celestes y borde brillante ─ */
export function crearPala() {
  const c = paleta();
  const g = new Group();
  const forma = new Shape();
  forma.moveTo(-0.12, -0.55);
  forma.lineTo(-0.16, -0.1);
  forma.bezierCurveTo(-0.62, 0.1, -0.68, 0.75, -0.58, 1.05);
  forma.bezierCurveTo(-0.42, 1.55, 0.42, 1.55, 0.58, 1.05);
  forma.bezierCurveTo(0.68, 0.75, 0.62, 0.1, 0.16, -0.1);
  forma.lineTo(0.12, -0.55);
  forma.closePath();
  for (let fila = 0; fila < 6; fila++) {
    const y = 0.32 + fila * 0.17;
    const columnas = fila === 0 || fila === 5 ? 4 : 5;
    for (let col = 0; col < columnas; col++) {
      const x = (col - (columnas - 1) / 2) * 0.17;
      const hueco = new Path();
      hueco.absarc(x, y, 0.035, 0, Math.PI * 2, true);
      forma.holes.push(hueco);
    }
  }
  // Grupo 0 = caras (navy), grupo 1 = laterales: el borde y el interior de las perforaciones
  // (celeste brillante, con un leve brillo propio)
  const cara = new Mesh(
    new ExtrudeGeometry(forma, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 }),
    [
      // Cara mate con arena (superficie de agarre)
      conMapas(new MeshPhysicalMaterial({ color: c.navy, roughness: 0.85 }), 'arena', { normalScale: 1.1, roughness: 0.95 }),
      new MeshPhysicalMaterial({ color: c.celeste, emissive: c.celeste, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.15, clearcoat: 1 }),
    ],
  );
  cara.position.z = -0.06;
  g.add(cara);
  const mango = new Mesh(new CylinderGeometry(0.075, 0.07, 0.8, 16), grip(c.blanco));
  mango.position.y = -0.92;
  g.add(mango);
  g.position.y = -0.3;
  const contenedor = new Group();
  contenedor.add(g);
  return contenedor;
}
