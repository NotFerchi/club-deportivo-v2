import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { leerToken } from '../leerToken';
import { leerTramo } from '../tramosTelefono';
import { PALABRAS_CILINDRO } from '../vistasSocio';
import { CalidadAdaptativa, DPR_MAXIMO } from './calidadAdaptativa';
import { Entorno } from './vidrio';

const CAMARA = { z: 12, fov: 30 };

/** Teléfono (unidades de escena; la cámara ve ~6.4 de alto). Pantalla 780×1688 → 0.462. */
const TELEFONO = { ancho: 1.86, alto: 3.84, grosor: 0.2, radio: 0.26 };
const PANTALLA = { ancho: 1.72, alto: 3.72, radio: 0.2 };

/**
 * Cilindro vertical de las palabras (acto 1). Radio mayor que el ancho visible: la palabra del
 * centro se ve casi plana y las de los lados se doblan hacia atrás desde la orilla.
 *   frente     - z del frente del cilindro (detrás del teléfono, que llega a z ≈ 0.1)
 *   separacion - ángulo entre palabras (rad): con una al centro, las vecinas quedan fuera
 *   espiral    - cuánto más abajo va una palabra por cada radián que le falta para el centro
 *   altoMax    - alto de las mayúsculas al centro (fracción del alto visible), si caben
 *   anchoMax   - ancho máximo de la palabra más larga (fracción del ancho visible)
 *   compresion - estrechamiento horizontal de las letras
 */
const CILINDRO = {
  radio: 12,
  frente: -1.6,
  separacion: 1.0,
  espiral: 1.1,
  altoMax: 0.58,
  anchoMax: 0.98,
  compresion: 0.85,
  segmentos: 64,
};
/** Lejos del frente (fuera de cuadro) las palabras se apagan, para que no asomen por detrás. */
const APAGADO = [0.95, 1.25];

/** Acto 2: el teléfono gira, se acerca y se hace a un lado del bloque de texto, mirándolo un poco. */
const ACTO2 = { zoom: 2.4, desplazamiento: 1.25, giroHacia: 0.28, entrada: 0.12 };
const DURACION_CAMBIO = 0.7; // s: crossfade de capturas

const FUENTE = '"Plus Jakarta Sans", system-ui, sans-serif';
const TAM_FUENTE = 320; // px del lienzo de cada palabra
const MARGEN_LIENZO = 24;

/**
 * Dibuja `palabra` (Plus Jakarta Sans 800, tracking −0.03em, `color` sobre transparente) en un
 * lienzo a su medida. `altoPorGlifo`: alto del lienzo / alto de las mayúsculas.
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
  return { lienzo, altoPorGlifo: lienzo.height / glifo, anchoPorGlifo: lienzo.width / glifo };
}

/**
 * Trozo de cilindro de radio `radio` centrado en el frente (+z), de `ancho` (medido sobre el
 * arco) por `alto`. Mira hacia afuera y u avanza hacia la derecha.
 */
function geometriaArco(ancho, alto, radio, segmentos) {
  const angulo = ancho / radio;
  const posiciones = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segmentos; i++) {
    const u = i / segmentos;
    const a = (u - 0.5) * angulo;
    const x = Math.sin(a) * radio;
    const z = Math.cos(a) * radio;
    posiciones.push(x, -alto / 2, z, x, alto / 2, z);
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segmentos; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Acto 1: una palabra a la vez sobre el cilindro. Con el scroll el cilindro gira: la palabra
 * entra por la derecha (más abajo), llega al centro plana y sale por la izquierda; al final
 * "ENTRA" cae y sale por abajo. Siempre detrás del teléfono.
 */
function Cilindro({ progresoRef }) {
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

  const { palabras, altoVisible } = useMemo(() => {
    const dibujos = PALABRAS_CILINDRO.map(({ palabra }) => dibujarPalabra(palabra, navy));
    const altoVisible = 2 * (CAMARA.z - CILINDRO.frente) * Math.tan(MathUtils.degToRad(CAMARA.fov / 2));
    const masAncha = Math.max(...dibujos.map((d) => d.anchoPorGlifo)) * CILINDRO.compresion;
    const altoGlifo = Math.min(CILINDRO.altoMax * altoVisible, (CILINDRO.anchoMax * altoVisible * aspecto) / masAncha);
    const palabras = dibujos.map(({ lienzo, altoPorGlifo }) => {
      const alto = altoGlifo * altoPorGlifo;
      const ancho = ((alto * lienzo.width) / lienzo.height) * CILINDRO.compresion;
      const textura = new CanvasTexture(lienzo);
      textura.colorSpace = SRGBColorSpace;
      textura.anisotropy = 8;
      return {
        alto,
        geometria: geometriaArco(ancho, alto, CILINDRO.radio, CILINDRO.segmentos),
        material: new MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false }),
      };
    });
    return { palabras, altoVisible };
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
    const { palabra, caida } = leerTramo(progresoRef.current || 0);
    const ultima = palabras.length - 1;
    palabras.forEach(({ alto, material }, i) => {
      const malla = mallas.current[i];
      if (!malla) return;
      const angulo = (i - palabra) * CILINDRO.separacion;
      // Mientras "ENTRA" cae, lo que asoma de las demás se apaga (el acto 2 va sin texto gigante)
      const restante = i === ultima ? 1 : 1 - caida;
      const opacidad = (1 - MathUtils.smoothstep(Math.abs(angulo), APAGADO[0], APAGADO[1])) * restante;
      malla.visible = opacidad > 0.001;
      material.opacity = opacidad;
      malla.rotation.y = angulo;
      // Espiral: más abajo mientras le falta para llegar al centro; la última cae al final
      let y = -angulo * CILINDRO.espiral;
      if (i === ultima) y -= caida * caida * (altoVisible / 2 + alto) * 1.1;
      malla.position.y = y;
    });
  });

  return (
    <group position={[0, 0, CILINDRO.frente - CILINDRO.radio]}>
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
uniform vec2 uTam;
uniform float uRadio;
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
  // Reflejo fijo del vidrio, arriba a la izquierda
  color += smoothstep(0.55, 1.0, vUv.y) * smoothstep(0.75, 0.15, vUv.x) * 0.05;
  // Isla de la cámara
  if (caja(p - vec2(0.0, uTam.y * 0.5 - 0.13), vec2(0.21, 0.055), 0.055) < 0.0) color = vec3(0.01);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

function Telefono({ capturas, indice, progresoRef }) {
  const grupo = useRef(null);
  const movimiento = useRef({ x: 0, balanceo: 0 });
  const navy = leerToken('--navy-900', '#0f2146');

  const texturas = useMemo(() => {
    const cargador = new TextureLoader();
    return capturas.map(({ src }) => {
      const t = cargador.load(src);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  }, [capturas]);

  const { cuerpo, materialCuerpo, pantalla, materialPantalla } = useMemo(
    () => ({
      cuerpo: new RoundedBoxGeometry(TELEFONO.ancho, TELEFONO.alto, TELEFONO.grosor, 5, TELEFONO.radio),
      materialCuerpo: new MeshPhysicalMaterial({ color: navy, metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
      pantalla: new PlaneGeometry(PANTALLA.ancho, PANTALLA.alto),
      materialPantalla: new ShaderMaterial({
        vertexShader: VERTICE_PANTALLA,
        fragmentShader: FRAGMENTO_PANTALLA,
        uniforms: {
          uA: { value: null },
          uB: { value: null },
          uMezcla: { value: 1 },
          uTam: { value: new Vector2(PANTALLA.ancho, PANTALLA.alto) },
          uRadio: { value: PANTALLA.radio },
        },
      }),
    }),
    [navy],
  );
  useEffect(
    () => () => {
      for (const o of [cuerpo, materialCuerpo, pantalla, materialPantalla, ...texturas]) o.dispose();
    },
    [cuerpo, materialCuerpo, pantalla, materialPantalla, texturas],
  );

  // Cambio de vista (en el cuadro, por el ref de la malla): la captura actual pasa a uA y la
  // nueva entra por uB con crossfade + brillo.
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
    const g = grupo.current;
    if (!g) return;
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
    g.position.set(m.x, Math.sin(t * 0.8) * 0.08, entrada * ACTO2.zoom);
    g.rotation.y = m.balanceo + entrada * Math.PI * 2;
    g.rotation.x = MathUtils.damp(g.rotation.x, -estado.pointer.y * 0.1, 3, delta);
    g.rotation.z = Math.sin(t * 0.6) * 0.03;
  });

  return (
    <group ref={grupo}>
      <mesh geometry={cuerpo} material={materialCuerpo} />
      <mesh ref={pantallaRef} geometry={pantalla} material={materialPantalla} position={[0, 0, TELEFONO.grosor / 2 + 0.002]} />
    </group>
  );
}

/**
 * Pantalla 3: teléfono 3D con las palabras en un cilindro detrás (acto 1) y el teléfono solo,
 * acercándose (acto 2). Se carga con React.lazy (three.js ya viene en el chunk del hero).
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
        <directionalLight position={[3, 5, 6]} intensity={1.4} color={blanco} />
        <directionalLight position={[-6, -2, -3]} intensity={1.2} color={celeste} />
        <Cilindro progresoRef={progresoRef} />
        <Telefono capturas={capturas} indice={indice} progresoRef={progresoRef} />
      </Canvas>
    </div>
  );
}
