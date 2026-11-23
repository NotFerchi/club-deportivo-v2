/**
 * Motor del efecto "vapor" (implementación propia, canvas 2D).
 *
 * Cada palabra se dibuja en un canvas oculto; sus píxeles se muestrean para obtener puntos.
 * Las partículas se condensan hacia esos puntos, se sostienen y se evaporan hacia arriba con
 * ruido. Al final se condensan en `imagenFinal` (el logotipo) y se avisa con `alTerminar(rect)`
 * para que quien lo usa ponga el logotipo sólido encima. El cursor "sopla" las partículas.
 *
 *   const motor = crearMotorVapor(canvas, {
 *     palabras: ['Reserva', 'Registra'],
 *     imagenFinal: { src: urlSvg, proporcion: 3.59 },
 *     alTerminar: ({ x, y, ancho, alto }) => …,
 *     color: '#7DD3FC',
 *   });
 *   motor?.destruir();
 *
 * Devuelve null si el navegador no da contexto 2D (quien lo usa muestra el texto plano).
 */

/** Duración de cada fase, en segundos. */
export const FASES = { condensar: 1.8, sostener: 2.4, evaporar: 2.0 };

const NIVELES_ALFA = 8;
const RADIO_SOPLIDO = 90;
const RESORTE = 0.06;
const AMORTIGUACION = 0.88;
/** Alto del logotipo respecto al tamaño de letra de las palabras (ascendentes + descendente). */
const ALTO_IMAGEN = 0.9;

const limitar = (v, min, max) => Math.min(Math.max(v, min), max);
const salidaCubica = (t) => 1 - (1 - t) ** 3;
const ruido = (x, y) => Math.sin(x * 1.3 + Math.sin(y * 0.7)) * Math.cos(y * 1.1 - x * 0.5);

function barajar(arreglo) {
  for (let i = arreglo.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arreglo[i], arreglo[j]] = [arreglo[j], arreglo[i]];
  }
  return arreglo;
}

function cargarImagen(src) {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () => resolver(imagen);
    imagen.onerror = () => resolver(null);
    imagen.src = src;
  });
}

export function crearMotorVapor(canvas, opciones) {
  const {
    palabras,
    imagenFinal = null,
    alTerminar,
    color,
    fuente = '"Plus Jakarta Sans", system-ui, sans-serif',
    peso = 800,
    separacion = 2,
    maxParticulas = 12000,
  } = opciones;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let ancho = 1;
  let alto = 1;
  let imagen = null; // logotipo final ya cargado (o null: termina en la última palabra)
  let rectFinal = null;
  let objetivos = []; // por paso de la secuencia: arreglo de [x, y] barajado
  let n = 0;

  // Partículas en arreglos planos (sin objetos por partícula: menos basura por cuadro).
  let inicioX, inicioY, objX, objY, posX, posY, dX, dY, vX, vY, retraso, semilla, nivel;

  let indice = 0;
  let fase = 'condensar';
  let tFase = 0;
  let reloj = 0;
  let raf = 0;
  let ultimo = 0;
  let visible = true;
  let vivo = true;
  let terminado = false;
  let perturbado = false;
  const puntero = { x: 0, y: 0, vx: 0, vy: 0, activoHasta: 0 };

  const totalPasos = () => palabras.length + (imagen ? 1 : 0);
  const esFinal = () => indice === totalPasos() - 1;

  function puntosDe(c, lienzo) {
    const { data } = c.getImageData(0, 0, lienzo.width, lienzo.height);
    const puntos = [];
    for (let y = 0; y < lienzo.height; y += separacion) {
      for (let x = 0; x < lienzo.width; x += separacion) {
        if (data[(y * lienzo.width + x) * 4 + 3] > 140) {
          puntos.push([x + (Math.random() - 0.5) * separacion * 0.5, y + (Math.random() - 0.5) * separacion * 0.5]);
        }
      }
    }
    return barajar(puntos);
  }

  function muestrear() {
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(ancho));
    lienzo.height = Math.max(1, Math.round(alto));
    const c = lienzo.getContext('2d', { willReadFrequently: true });
    if (!c) return [];

    // Un solo tamaño para todas las palabras: el que hace caber a la más ancha.
    let tam = alto * 0.78;
    c.font = `${peso} ${tam}px ${fuente}`;
    const masAncha = Math.max(...palabras.map((p) => c.measureText(p).width));
    if (masAncha > ancho * 0.94) tam *= (ancho * 0.94) / masAncha;
    c.font = `${peso} ${tam}px ${fuente}`;
    if ('letterSpacing' in c) c.letterSpacing = `${(-0.03 * tam).toFixed(1)}px`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';

    const pasos = palabras.map((palabra) => {
      c.clearRect(0, 0, lienzo.width, lienzo.height);
      c.fillText(palabra, lienzo.width / 2, lienzo.height / 2 + tam * 0.04);
      return puntosDe(c, lienzo);
    });

    if (imagen) {
      let h = tam * ALTO_IMAGEN;
      let w = h * imagenFinal.proporcion;
      if (w > ancho * 0.94) {
        w = ancho * 0.94;
        h = w / imagenFinal.proporcion;
      }
      rectFinal = { x: (lienzo.width - w) / 2, y: (lienzo.height - h) / 2, ancho: w, alto: h };
      c.clearRect(0, 0, lienzo.width, lienzo.height);
      c.drawImage(imagen, rectFinal.x, rectFinal.y, w, h);
      pasos.push(puntosDe(c, lienzo));
    }
    return pasos;
  }

  function crearParticulas() {
    n = Math.min(maxParticulas, Math.max(1, ...objetivos.map((o) => o.length)));
    const f = () => new Float32Array(n);
    [inicioX, inicioY, objX, objY, posX, posY, dX, dY, vX, vY, retraso, semilla] = Array.from({ length: 12 }, f);
    nivel = new Uint8Array(n);
    for (let i = 0; i < n; i++) semilla[i] = Math.random();
  }

  /** Fija los destinos del paso actual; `nube` reparte el inicio alrededor (condensar). */
  function asignarPaso(nube) {
    const puntos = objetivos[indice];
    if (!puntos || puntos.length === 0) return;
    for (let i = 0; i < n; i++) {
      const [x, y] = puntos[i % puntos.length];
      objX[i] = x;
      objY[i] = y;
      if (nube) {
        const angulo = Math.random() * Math.PI * 2;
        const radio = Math.sqrt(Math.random());
        inicioX[i] = x + Math.cos(angulo) * radio * ancho * 0.22;
        inicioY[i] = y + Math.sin(angulo) * radio * alto * 0.7 + alto * 0.25;
        retraso[i] = Math.random();
      }
    }
  }

  function medir() {
    const rect = canvas.getBoundingClientRect();
    ancho = Math.max(1, rect.width);
    alto = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(ancho * dpr);
    canvas.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reiniciarLayout() {
    medir();
    objetivos = muestrear();
    if (!inicioX) {
      crearParticulas();
      asignarPaso(true);
    } else {
      asignarPaso(false);
    }
    // Si ya terminó, el logotipo sólido se reacomoda al nuevo tamaño.
    if (terminado && rectFinal) alTerminar?.(rectFinal);
    iniciar();
  }

  function siguienteFase() {
    tFase = 0;
    if (fase === 'condensar') {
      if (esFinal()) {
        fase = 'reposo';
        terminado = true;
        window.removeEventListener('pointermove', alMoverPuntero);
        alTerminar?.(rectFinal);
      } else {
        fase = 'sostener';
      }
    } else if (fase === 'sostener') {
      fase = 'evaporar';
      // La evaporación barre de izquierda a derecha, con algo de azar.
      for (let i = 0; i < n; i++) retraso[i] = 0.6 * (objX[i] / ancho) + 0.4 * Math.random();
    } else if (fase === 'evaporar') {
      indice += 1;
      fase = 'condensar';
      asignarPaso(true);
    }
  }

  function actualizar(dt) {
    tFase += dt;
    const duracion = FASES[fase];
    if (duracion && tFase >= duracion) siguienteFase();

    const soplando = reloj < puntero.activoHasta;
    const velPuntero = Math.hypot(puntero.vx, puntero.vy);
    const k = dt * 60;
    perturbado = false;

    for (let i = 0; i < n; i++) {
      let x;
      let y;
      let a = 1;

      if (fase === 'condensar') {
        const local = limitar((tFase - retraso[i] * FASES.condensar * 0.35) / (FASES.condensar * 0.65), 0, 1);
        const e = salidaCubica(local);
        x = inicioX[i] + (objX[i] - inicioX[i]) * e;
        y = inicioY[i] + (objY[i] - inicioY[i]) * e;
        // La nube aparece ya visible (0.25): entre palabras el título nunca queda vacío.
        a = limitar(0.25 + local * 1.5, 0, 1);
      } else if (fase === 'evaporar') {
        const local = limitar((tFase - retraso[i] * FASES.evaporar * 0.4) / (FASES.evaporar * 0.6), 0, 1);
        const subida = local * local * (alto * 0.55 + semilla[i] * alto * 0.45);
        x = objX[i] + Math.sin(reloj * 1.7 + semilla[i] * 12) * 6 * local
          + ruido(objX[i] * 0.012, objY[i] * 0.012 + reloj * 0.6) * 30 * local;
        y = objY[i] - subida;
        a = 1 - local;
      } else {
        // sostener / reposo: brillo leve en su lugar
        const brillo = fase === 'sostener' ? 0.3 : 0;
        x = objX[i] + Math.sin(reloj * 2.1 + semilla[i] * 20) * brillo;
        y = objY[i] + Math.cos(reloj * 1.8 + semilla[i] * 17) * brillo;
      }

      // Soplido del cursor: empuja lejos del puntero y hacia arriba; un resorte lo regresa.
      if (soplando) {
        const ex = x + dX[i] - puntero.x;
        const ey = y + dY[i] - puntero.y;
        const dist = Math.hypot(ex, ey);
        if (dist < RADIO_SOPLIDO && dist > 0.01) {
          const fuerza = (1 - dist / RADIO_SOPLIDO) ** 2 * (0.4 + Math.min(velPuntero / 20, 1.6)) * 1.6;
          vX[i] += (ex / dist) * fuerza * k;
          vY[i] += ((ey / dist) * fuerza - fuerza * 0.5) * k;
        }
      }
      vX[i] = (vX[i] - dX[i] * RESORTE * k) * AMORTIGUACION ** k;
      vY[i] = (vY[i] - dY[i] * RESORTE * k) * AMORTIGUACION ** k;
      dX[i] += vX[i] * k;
      dY[i] += vY[i] * k;
      if (Math.abs(dX[i]) + Math.abs(dY[i]) > 0.15) perturbado = true;

      posX[i] = x + dX[i];
      posY[i] = y + dY[i];
      nivel[i] = Math.round(a * NIVELES_ALFA);
    }
  }

  function dibujar() {
    ctx.clearRect(0, 0, ancho, alto);
    ctx.fillStyle = color;
    const lado = separacion * 0.8;
    for (let nv = 1; nv <= NIVELES_ALFA; nv++) {
      ctx.globalAlpha = nv / NIVELES_ALFA;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (nivel[i] === nv) ctx.rect(posX[i], posY[i], lado, lado);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function cuadro(ahora) {
    raf = 0;
    if (!vivo || !n) return;
    // Tope de 100 ms por cuadro: en equipos lentos la secuencia casi no se atrasa,
    // y al volver de otra pestaña no da un salto.
    const dt = Math.min(0.1, Math.max(0, (ahora - ultimo) / 1000));
    ultimo = ahora;
    reloj += dt;
    actualizar(dt);
    dibujar();
    // En reposo (logotipo final) el ciclo se detiene cuando las partículas se asientan.
    const enMovimiento = fase !== 'reposo' || perturbado;
    if (visible && !document.hidden && enMovimiento) raf = requestAnimationFrame(cuadro);
  }

  function iniciar() {
    if (raf || !vivo || !visible || document.hidden) return;
    ultimo = performance.now();
    raf = requestAnimationFrame(cuadro);
  }

  function alMoverPuntero(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < -RADIO_SOPLIDO || y < -RADIO_SOPLIDO || x > rect.width + RADIO_SOPLIDO || y > rect.height + RADIO_SOPLIDO) return;
    puntero.vx = x - puntero.x;
    puntero.vy = y - puntero.y;
    puntero.x = x;
    puntero.y = y;
    puntero.activoHasta = reloj + 0.12;
    iniciar();
  }

  const alCambiarVisibilidad = () => {
    if (!document.hidden) iniciar();
  };

  let esperaResize = 0;
  const observadorTam = new ResizeObserver(() => {
    clearTimeout(esperaResize);
    esperaResize = setTimeout(reiniciarLayout, 150);
  });
  const observadorVista = new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    iniciar();
  });

  // Esperar la tipografía (para muestrear con Plus Jakarta Sans y no con la de respaldo)
  // y el logotipo final.
  const fuenteLista = document.fonts?.load
    ? Promise.race([document.fonts.load(`${peso} 100px ${fuente}`), new Promise((r) => setTimeout(r, 1500))])
    : Promise.resolve();
  const imagenLista = imagenFinal ? cargarImagen(imagenFinal.src) : Promise.resolve(null);
  Promise.all([imagenLista, fuenteLista]).then(([img]) => {
    if (!vivo) return;
    imagen = img;
    reiniciarLayout();
    observadorTam.observe(canvas);
    observadorVista.observe(canvas);
    window.addEventListener('pointermove', alMoverPuntero, { passive: true });
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
  });

  return {
    destruir() {
      vivo = false;
      cancelAnimationFrame(raf);
      clearTimeout(esperaResize);
      observadorTam.disconnect();
      observadorVista.disconnect();
      window.removeEventListener('pointermove', alMoverPuntero);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    },
  };
}
