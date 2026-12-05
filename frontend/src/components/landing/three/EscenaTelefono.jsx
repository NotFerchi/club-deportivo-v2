import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector4,
} from 'three';
import { leerToken } from '../leerToken';
import { leerTramo } from '../tramosTelefono';
import { PALABRAS_CILINDRO } from '../vistasSocio';
import { CalidadAdaptativa, DPR_MAXIMO } from './calidadAdaptativa';
import { medirRodillo } from './rodillo';
import { Entorno } from './vidrio';

const CAMARA = { z: 12, fov: 30 };

/**
 * Teléfono (unidades de escena; la cámara ve ~6.4 de alto). El cuerpo es un rectángulo redondeado
 * extruido con bisel (el canto de aluminio); al frente, cristal negro y la pantalla
 * (780×1688 → 0.462); atrás, cristal navy.
 */
const TELEFONO = { ancho: 1.86, alto: 3.84, radio: 0.3, fondo: 0.12, bisel: 0.06, canto: 0.05 };
const PANTALLA = { ancho: 1.66, alto: 3.59, radio: 0.22 };
/** Isla dinámica: ~32 % del ancho y ~4.3 % del alto de la pantalla, separada del borde superior. */
const ISLA = { ancho: 0.32, alto: 0.043, margen: 0.014 };
/** Sombra de contacto: elipse difusa en el "piso", debajo del teléfono. */
const SOMBRA = { ancho: 2.4, fondo: 0.7, separacion: 0.32, opacidad: 0.42 };

/** Rodillo de palabras (acto 1): z de su frente (detrás del teléfono, cuyo frente llega a 0.12). */
const FRENTE_RODILLO = -1.6;
const COMPRESION = 0.85; // estrechamiento horizontal de las letras
/** Los renglones vecinos se ven más tenues; lo que gira hacia atrás del rodillo se apaga. */
const OPACIDAD_VECINO = 0.45;
const APAGADO = [1.15, 1.45]; // rad

/** Acto 2: el teléfono gira, se acerca y se hace a un lado del bloque de texto, mirándolo un poco. */
const ACTO2 = { zoom: 2.4, desplazamiento: 1.25, giroHacia: 0.28, entrada: 0.12 };
const DURACION_CAMBIO = 0.7; // s: crossfade de capturas

const FUENTE = '"Plus Jakarta Sans", system-ui, sans-serif';
const TAM_FUENTE = 320; // px del lienzo de cada palabra
const MARGEN_LIENZO = 24;

/**
 * Dibuja `palabra` (Plus Jakarta Sans 800, tracking −0.03em, `color` sobre transparente) en un
 * lienzo a su medida. Medidas en altos de letra: `altoPorGlifo` (lienzo) y `anchoTexto` (texto).
 */
function dibujarPalabra(palabra, color) {
  const lienzo = document.createElement('canvas');
  const c = lienzo.getContext('2d');
  const preparar = () => {
    c.font = `800 ${TAM_FUENTE}px ${FUENTE}`;
    c.letterSpacing = `${-0.03 * TAM_FUENTE}px`;
  };
  preparar();
  const medida = c.measureText(palabra);
  const glifo = Math.ceil(medida.actualBoundingBoxAscent);
  lienzo.width = Math.ceil(medida.width + MARGEN_LIENZO * 2);
  lienzo.height = glifo + MARGEN_LIENZO * 2;
  preparar(); // cambiar el tamaño del lienzo reinicia el contexto
  c.fillStyle = color;
  c.textBaseline = 'alphabetic';
  c.fillText(palabra, MARGEN_LIENZO, MARGEN_LIENZO + glifo);
  return { lienzo, altoPorGlifo: lienzo.height / glifo, anchoTexto: medida.width / glifo };
}

/**
 * Renglón sobre un rodillo de eje horizontal (x) y radio `radio`, centrado en el frente (+z):
 * recto a lo ancho y curvado a lo alto (`alto` medido sobre el arco). Mira hacia afuera.
 */
function geometriaRenglon(ancho, alto, radio, segmentos) {
  const angulo = alto / radio;
  const posiciones = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= segmentos; j++) {
    const v = j / segmentos;
    const a = (v - 0.5) * angulo;
    const y = Math.sin(a) * radio;
    const z = Math.cos(a) * radio;
    posiciones.push(-ancho / 2, y, z, ancho / 2, y, z);
    uvs.push(0, v, 1, v);
  }
  for (let j = 0; j < segmentos; j++) {
    const a = j * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Acto 1: las palabras, una por renglón, en un rodillo acostado detrás del teléfono. Con el scroll
 * rueda y suben: la del centro queda plana; las de arriba y abajo se doblan hacia atrás, se
 * encogen y se ven más tenues. Tamaño fluido: la palabra más larga ocupa el 96 % del ancho
 * (todas con el mismo alto de letra) y se recalcula al cambiar el tamaño de la ventana.
 */
function Rodillo({ progresoRef }) {
  const navy = leerToken('--navy-900', '#0f2146');
  const aspecto = useThree((estado) => estado.size.width / Math.max(1, estado.size.height));
  // Si Plus Jakarta 800 aún no estaba cargada, se redibuja con ella en cuanto llega
  const [fuenteLista, setFuenteLista] = useState(false);
  useEffect(() => {
    let vigente = true;
    document.fonts?.load(`800 100px ${FUENTE}`).then(() => vigente && setFuenteLista(true));
    return () => {
      vigente = false;
    };
  }, []);

  const { palabras, radio, separacion } = useMemo(() => {
    const dibujos = PALABRAS_CILINDRO.map(({ palabra }) => dibujarPalabra(palabra, navy));
    const altoVisible = 2 * (CAMARA.z - FRENTE_RODILLO) * Math.tan(MathUtils.degToRad(CAMARA.fov / 2));
    const { altoGlifo, radio, separacion } = medirRodillo({
      anchoVisible: altoVisible * aspecto,
      altoVisible,
      anchoPorGlifo: Math.max(...dibujos.map((d) => d.anchoTexto)) * COMPRESION,
      altoPorGlifo: Math.max(...dibujos.map((d) => d.altoPorGlifo)),
    });
    const palabras = dibujos.map(({ lienzo, altoPorGlifo }) => {
      const alto = altoGlifo * altoPorGlifo;
      const ancho = ((alto * lienzo.width) / lienzo.height) * COMPRESION;
      const textura = new CanvasTexture(lienzo);
      textura.colorSpace = SRGBColorSpace;
      textura.anisotropy = 8;
      return {
        geometria: geometriaRenglon(ancho, alto, radio, 24),
        material: new MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false }),
      };
    });
    return { palabras, radio, separacion };
    // fuenteLista no se lee: solo pide redibujar cuando llega la fuente
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navy, aspecto, fuenteLista]);
  useEffect(
    () => () => {
      for (const { geometria, material } of palabras) {
        geometria.dispose();
        material.map.dispose();
        material.dispose();
      }
    },
    [palabras],
  );

  const mallas = useRef([]);
  useFrame(() => {
    const { palabra } = leerTramo(progresoRef.current || 0);
    palabras.forEach(({ material }, i) => {
      const malla = mallas.current[i];
      if (!malla) return;
      // > 0: arriba del centro (ya pasó); < 0: abajo (viene subiendo)
      const angulo = (palabra - i) * separacion;
      const lejos = Math.abs(angulo);
      const opacidad =
        (1 - (1 - OPACIDAD_VECINO) * MathUtils.smoothstep(lejos, 0, separacion)) *
        (1 - MathUtils.smoothstep(lejos, APAGADO[0], APAGADO[1]));
      malla.visible = opacidad > 0.001;
      material.opacity = opacidad;
      malla.rotation.x = -angulo;
    });
  });

  return (
    <group position={[0, 0, FRENTE_RODILLO - radio]}>
      {palabras.map(({ geometria, material }, i) => (
        <mesh
          key={PALABRAS_CILINDRO[i].palabra}
          ref={(m) => {
            mallas.current[i] = m;
          }}
          geometry={geometria}
          material={material}
        />
      ))}
    </group>
  );
}

const VERTICE_PANTALLA = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENTO_PANTALLA = /* glsl */ `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMezcla;
uniform float uGiro;
uniform vec2 uTam;
uniform float uRadio;
uniform vec4 uIsla; // centro y, medio ancho, medio alto, radio
varying vec2 vUv;

float caja(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = (vUv - 0.5) * uTam;
  if (caja(p, uTam * 0.5, uRadio) > 0.0) discard;
  vec3 color = mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, smoothstep(0.0, 1.0, uMezcla));
  // Brillo: una banda diagonal cruza la pantalla durante el cambio
  float banda = vUv.x * 0.55 + vUv.y * 0.45;
  float centro = mix(-0.3, 1.3, uMezcla);
  color += exp(-pow((banda - centro) / 0.07, 2.0)) * sin(uMezcla * 3.14159) * 0.35;
  // Reflejo del cristal: diagonal suave que se desplaza con el giro del teléfono
  float reflejo = vUv.x * 0.6 + vUv.y * 0.4;
  color += smoothstep(0.16, 0.0, abs(reflejo - (0.62 + uGiro * 0.7))) * 0.07;
  // Isla dinámica (píldora), con un filo apenas más claro
  float isla = caja(p - vec2(0.0, uIsla.x), uIsla.yz, uIsla.w);
  if (isla < 0.0) color = mix(vec3(0.0), vec3(0.06), smoothstep(-0.012, 0.0, isla));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

/** Contorno de rectángulo redondeado centrado en el origen. */
function rectanguloRedondeado(ancho, alto, radio) {
  const x = -ancho / 2;
  const y = -alto / 2;
  const s = new Shape();
  s.moveTo(x + radio, y);
  s.lineTo(x + ancho - radio, y);
  s.quadraticCurveTo(x + ancho, y, x + ancho, y + radio);
  s.lineTo(x + ancho, y + alto - radio);
  s.quadraticCurveTo(x + ancho, y + alto, x + ancho - radio, y + alto);
  s.lineTo(x + radio, y + alto);
  s.quadraticCurveTo(x, y + alto, x, y + alto - radio);
  s.lineTo(x, y + radio);
  s.quadraticCurveTo(x, y, x + radio, y);
  return s;
}

/** Sombra de contacto: degradado radial difuso (navy profundo a transparente). */
function texturaSombra(color) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 128;
  lienzo.height = 128;
  const c = lienzo.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(lienzo);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * Teléfono de estudio: canto de aluminio satinado, cristal negro al frente con la pantalla real,
 * cristal navy atrás, botones laterales y sombra de contacto suave en el piso.
 */
function Telefono({ capturas, indice, progresoRef }) {
  const posicion = useRef(null);
  const cuerpoRef = useRef(null);
  const sombraRef = useRef(null);
  const movimiento = useRef({ x: 0, balanceo: 0 });
  const navy = leerToken('--navy-900', '#0f2146');
  const navyProfundo = leerToken('--navy-950', '#081226');
  const aluminio = leerToken('--slate-300', '#cbd5e1');

  const texturas = useMemo(() => {
    const cargador = new TextureLoader();
    return capturas.map(({ src }) => {
      const t = cargador.load(src);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  }, [capturas]);

  const piezas = useMemo(() => {
    const { ancho, alto, radio, fondo, bisel, canto } = TELEFONO;
    const tapa = { ancho: ancho - canto * 2, alto: alto - canto * 2, radio: radio - canto };
    const cuerpo = new ExtrudeGeometry(rectanguloRedondeado(tapa.ancho, tapa.alto, tapa.radio), {
      depth: fondo,
      bevelEnabled: true,
      bevelThickness: bisel,
      bevelSize: canto,
      bevelSegments: 6,
      curveSegments: 24,
    });
    cuerpo.translate(0, 0, -fondo / 2);
    const cara = new ShapeGeometry(rectanguloRedondeado(tapa.ancho, tapa.alto, tapa.radio), 24);
    const isla = {
      medioAncho: (PANTALLA.ancho * ISLA.ancho) / 2,
      medioAlto: (PANTALLA.alto * ISLA.alto) / 2,
    };
    return {
      grosor: fondo / 2 + bisel,
      cuerpo,
      cara,
      boton: new BoxGeometry(0.03, 0.34, 0.07),
      pantalla: new PlaneGeometry(PANTALLA.ancho, PANTALLA.alto),
      sombra: new PlaneGeometry(1, 1),
      materiales: {
        aluminio: new MeshPhysicalMaterial({ color: new Color(aluminio), metalness: 1, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
        frente: new MeshPhysicalMaterial({ color: new Color('#05070c'), metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 }),
        trasera: new MeshPhysicalMaterial({ color: new Color(navy), metalness: 0.3, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 }),
        sombra: new MeshBasicMaterial({ map: texturaSombra(navyProfundo), transparent: true, depthWrite: false, toneMapped: false }),
        pantalla: new ShaderMaterial({
          vertexShader: VERTICE_PANTALLA,
          fragmentShader: FRAGMENTO_PANTALLA,
          uniforms: {
            uA: { value: null },
            uB: { value: null },
            uMezcla: { value: 1 },
            uGiro: { value: 0 },
            uTam: { value: new Vector2(PANTALLA.ancho, PANTALLA.alto) },
            uRadio: { value: PANTALLA.radio },
            uIsla: {
              value: new Vector4(
                PANTALLA.alto / 2 - PANTALLA.alto * ISLA.margen - isla.medioAlto,
                isla.medioAncho,
                isla.medioAlto,
                isla.medioAlto,
              ),
            },
          },
        }),
      },
    };
  }, [navy, navyProfundo, aluminio]);
  useEffect(
    () => () => {
      const { cuerpo, cara, boton, pantalla, sombra, materiales } = piezas;
      materiales.sombra.map.dispose();
      for (const o of [cuerpo, cara, boton, pantalla, sombra, ...Object.values(materiales), ...texturas]) o.dispose();
    },
    [piezas, texturas],
  );

  // Cambio de vista: la captura actual pasa a uA y la nueva entra por uB con crossfade + brillo.
  const pantallaRef = useRef(null);
  const mostrada = useRef(-1);

  useFrame((estado, delta) => {
    const u = pantallaRef.current?.material.uniforms;
    if (u) {
      if (mostrada.current === -1) {
        u.uA.value = texturas[indice];
        u.uB.value = texturas[indice];
      } else if (mostrada.current !== indice) {
        u.uA.value = u.uMezcla.value < 0.5 ? u.uA.value : u.uB.value;
        u.uB.value = texturas[indice];
        u.uMezcla.value = 0;
      }
      mostrada.current = indice;
      if (u.uMezcla.value < 1) u.uMezcla.value = Math.min(1, u.uMezcla.value + delta / DURACION_CAMBIO);
    }
    const g = cuerpoRef.current;
    if (!g || !posicion.current) return;
    const t = estado.clock.elapsedTime;
    const { acto2, bloque } = leerTramo(progresoRef.current || 0);
    // Acto 2: una vuelta completa mientras se acerca; luego se pone del otro lado del bloque
    // (bloques pares a la izquierda → teléfono a la derecha) y lo mira un poco
    const entrada = MathUtils.smootherstep(acto2, 0, ACTO2.entrada);
    const lado = bloque < 0 ? 0 : bloque % 2 === 0 ? 1 : -1;
    const m = movimiento.current;
    m.x = MathUtils.damp(m.x, lado * ACTO2.desplazamiento, 2.5, delta);
    const balanceo = Math.sin(t * 0.45) * 0.22 * (1 - entrada * 0.5) + estado.pointer.x * 0.15 - lado * ACTO2.giroHacia;
    m.balanceo = MathUtils.damp(m.balanceo, balanceo, 3, delta);
    posicion.current.position.set(m.x, 0, entrada * ACTO2.zoom);
    const flotar = Math.sin(t * 0.8) * 0.08;
    g.position.y = flotar;
    g.rotation.y = m.balanceo + entrada * Math.PI * 2;
    g.rotation.x = MathUtils.damp(g.rotation.x, -estado.pointer.y * 0.1, 3, delta);
    g.rotation.z = Math.sin(t * 0.6) * 0.03;
    if (u) u.uGiro.value = Math.sin(g.rotation.y);
    // Sombra de contacto: más grande y tenue cuando el teléfono sube
    const s = sombraRef.current;
    if (s) {
      const escala = 1 + flotar * 0.8;
      s.scale.set(SOMBRA.ancho * escala, SOMBRA.fondo * escala, 1);
      s.material.opacity = SOMBRA.opacidad * (1 - flotar * 2.5);
    }
  });

  const { grosor, cuerpo, cara, boton, pantalla, sombra, materiales } = piezas;
  const ladoX = TELEFONO.ancho / 2 + 0.005;
  return (
    <group ref={posicion}>
      <mesh
        ref={sombraRef}
        geometry={sombra}
        material={materiales.sombra}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -TELEFONO.alto / 2 - SOMBRA.separacion, 0]}
      />
      <group ref={cuerpoRef}>
        <mesh geometry={cuerpo} material={materiales.aluminio} />
        <mesh geometry={cara} material={materiales.frente} position={[0, 0, grosor + 0.001]} />
        <mesh geometry={cara} material={materiales.trasera} position={[0, 0, -grosor - 0.001]} rotation={[0, Math.PI, 0]} />
        <mesh ref={pantallaRef} geometry={pantalla} material={materiales.pantalla} position={[0, 0, grosor + 0.003]} />
        {/* Botones: volumen a la izquierda, encendido a la derecha */}
        <mesh geometry={boton} material={materiales.aluminio} position={[-ladoX, 0.75, 0]} />
        <mesh geometry={boton} material={materiales.aluminio} position={[-ladoX, 0.3, 0]} />
        <mesh geometry={boton} material={materiales.aluminio} position={[ladoX, 0.55, 0]} scale={[1, 1.4, 1]} />
      </group>
    </group>
  );
}

/**
 * Pantalla 3: teléfono 3D de estudio con las palabras en un rodillo detrás (acto 1) y el teléfono
 * solo, acercándose (acto 2). Se carga con React.lazy (three.js ya viene en el chunk del hero).
 *
 * Props:
 *   progresoRef - avance del scroll dentro de la escena fijada (0 → 1), ver tramosTelefono.js
 *   indice      - vista visible en la pantalla del teléfono
 *   capturas    - [{ src, alt }]
 *   activo      - false: solo dibuja bajo demanda (fuera de vista)
 *   alListo     - cuando el canvas ya está creado
 *   className   - clase del contenedor
 */
export default function EscenaTelefono({ progresoRef, indice, capturas, activo = true, alListo, className }) {
  const blanco = leerToken('--white', '#ffffff');
  const celeste = leerToken('--sky-300', '#7dd3fc');
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        dpr={[1, DPR_MAXIMO]}
        frameloop={activo ? 'always' : 'demand'}
        camera={{ position: [0, 0, CAMARA.z], fov: CAMARA.fov }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => alListo?.()}
      >
        <CalidadAdaptativa />
        <Entorno />
        {/* Luz de estudio: principal cálida-neutra, relleno frío y contorno que dibuja el canto */}
        <directionalLight position={[3, 5, 6]} intensity={1.6} color={blanco} />
        <directionalLight position={[-6, -2, -3]} intensity={1} color={celeste} />
        <directionalLight position={[-4, 3, -6]} intensity={1.5} color={blanco} />
        <Rodillo progresoRef={progresoRef} />
        <Telefono capturas={capturas} indice={indice} progresoRef={progresoRef} />
      </Canvas>
    </div>
  );
}
