/**
 * Objetos deportivos procedurales del hero (sin modelos descargados).
 * Cada fábrica devuelve un Group centrado aproximadamente en su origen, de ~2 unidades de alto.
 * Color por área de la marca (degradados por vértice) y materiales distintos. Nunca lima.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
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
import { leerToken } from '../leerToken';
import { degradar } from './vidrio';

const color = (token, respaldo) => new Color(leerToken(token, respaldo));

const paleta = () => ({
  navy: color('--navy-900', '#0f2146'),
  celeste: color('--sky-300', '#7dd3fc'),
  blanco: color('--white', '#ffffff'),
  plata: color('--slate-200', '#e2e8f0'),
  reservas: [color('--area-reservas-desde', '#1e40af'), color('--area-reservas-hasta', '#06b6d4')],
  clases: [color('--area-clases-desde', '#059669'), color('--area-clases-hasta', '#2dd4bf')],
  torneos: [color('--area-torneos-desde', '#ea580c'), color('--area-torneos-hasta', '#fb7185')],
  ludoteca: [color('--area-ludoteca-desde', '#a78bfa'), color('--area-ludoteca-hasta', '#f472b6')],
});

const plastico = (c, extra = {}) =>
  new MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, ...extra });

const cromo = (c) => new MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5 });

/** Metal pintado con degradado por vértice. */
const metalDegradado = () =>
  new MeshPhysicalMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.3 });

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
      m.map?.dispose();
      m.bumpMap?.dispose();
      m.dispose();
    }
  });
}

/* ── Raqueta de tenis: marco metálico azul → cian (reservas) ──── */
export function crearRaqueta() {
  const c = paleta();
  const g = new Group();
  const [desde, hasta] = c.reservas;
  const marco = metalDegradado();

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

  const grip = new Mesh(new CylinderGeometry(0.088, 0.088, 0.9, 16), plastico(c.navy, { roughness: 0.75, clearcoat: 0 }));
  grip.position.y = -1.42;
  g.add(grip);

  // Cuerdas: rejilla blanca translúcida
  const cuerdas = texturaCanvas(256, 256, (ctx, w, h) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 8; i < w; i += 15) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
  const red = new Mesh(
    new CircleGeometry(1, 48).scale(0.76, 0.98, 1),
    new MeshStandardMaterial({ map: cuerdas, transparent: true, alphaTest: 0.3, side: DoubleSide, roughness: 0.5 }),
  );
  red.position.y = 0.95;
  g.add(red);
  return g;
}

/* ── Palo de golf: cabeza y vara cromadas, con su pelota ──────── */
export function crearPaloGolf() {
  const c = paleta();
  const g = new Group();
  const acero = cromo(c.plata);

  g.add(new Mesh(new CylinderGeometry(0.03, 0.038, 3.2, 12), acero));
  const grip = new Mesh(new CylinderGeometry(0.06, 0.055, 0.85, 16), plastico(c.navy, { roughness: 0.8, clearcoat: 0 }));
  grip.position.y = 1.25;
  g.add(grip);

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
    acero,
  );
  cabeza.position.set(-0.04, -1.85, -0.05);
  g.add(cabeza);

  // Pelota: blanca con hoyuelos (bump de puntos)
  const hoyuelos = texturaCanvas(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9a9a9a';
    for (let y = 6; y < h; y += 12) {
      for (let x = (y / 12) % 2 ? 6 : 12; x < w; x += 12) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  const pelota = new Mesh(
    new SphereGeometry(0.27, 48, 32),
    new MeshStandardMaterial({ color: c.blanco, roughness: 0.4, bumpMap: hoyuelos, bumpScale: 1.2 }),
  );
  pelota.position.set(1.05, -1.95, 0.25);
  g.add(pelota);
  return g;
}

/* ── Pelota de tenis: felpa verde → teal (clases), costura blanca ─ */
export function crearPelotaTenis() {
  const c = paleta();
  const g = new Group();
  const radio = 0.62;
  const [desde, hasta] = c.clases;
  g.add(
    new Mesh(
      degradar(new SphereGeometry(radio, 64, 48), desde, hasta, 'y'),
      // Felpa: mate, con sheen claro en los bordes
      new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 1, sheenColor: hasta, sheenRoughness: 0.5 }),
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
      new MeshStandardMaterial({ color: c.blanco, roughness: 0.45 }),
    ),
  );
  return g;
}

/* ── Gallito: plumas blancas, corcho lila → rosa (ludoteca) ───── */
export function crearGallito() {
  const c = paleta();
  const g = new Group();
  const [desde, hasta] = c.ludoteca;

  const corcho = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 });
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
    new MeshStandardMaterial({ map: plumas, transparent: true, alphaTest: 0.4, side: DoubleSide, roughness: 0.6 }),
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
  return geo;
}

export function crearBalon() {
  const c = paleta();
  const g = new Group();
  const radio = 0.95;
  const [desde, hasta] = c.torneos;
  const geo = geometriaBalon(radio, (destino, t) => destino.copy(desde).lerp(hasta, t), c.blanco);
  g.add(new Mesh(geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.2 })));
  // Esfera interior oscura: se ve en las uniones como costura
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
      plastico(c.navy, { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
      new MeshPhysicalMaterial({ color: c.celeste, emissive: c.celeste, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.15, clearcoat: 1 }),
    ],
  );
  cara.position.z = -0.06;
  g.add(cara);
  const mango = new Mesh(new CylinderGeometry(0.075, 0.07, 0.8, 16), plastico(c.blanco, { roughness: 0.75, clearcoat: 0 }));
  mango.position.y = -0.92;
  g.add(mango);
  g.position.y = -0.3;
  const contenedor = new Group();
  contenedor.add(g);
  return contenedor;
}
