# SC-05 · Landing Athlety — Créditos y licencias

> Fuente y licencia de cada dependencia, modelo, imagen y componente de terceros que usa la landing (`frontend/src/components/landing/`).
> Actualizado el 24/11/2026 en la rama `feat/landing-athlety`.

## Dependencias npm nuevas

| Paquete | Versión | Licencia | Para qué |
|---|---|---|---|
| `three` | 0.187.0 | MIT | Escena 3D del hero; además `SVGLoader`, `RoomEnvironment`, `RectAreaLightUniformsLib`, `BufferGeometryUtils`, los pases de postproceso (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, `BokehPass`, `FilmPass`, `OutputPass`) y, de forma opcional, `GLTFLoader` y el decodificador meshopt, todos de `three/examples`. |
| `@react-three/fiber` | 9.8.2 | MIT | Escena de three.js en React. |
| `gsap` (con ScrollTrigger) | 3.15.1 | Standard "No Charge" License de GSAP (Webflow) | Avance del scroll en las escenas fijadas. Es gratis, también para uso comercial. Solo prohíbe usarlo en herramientas visuales que compitan con Webflow. |
| `lenis` | 1.3.27 | MIT | Scroll suave sincronizado con ScrollTrigger (solo en escritorio). |
| `ogl` | 1.0.11 | Unlicense (dominio público) | WebGL ligero para el fondo de olas de mosaico. |

GSAP y Lenis se cargan con `import()` solo en la versión completa de escritorio. three.js va en un chunk aparte y se pide después de la primera pintura.

## Componentes de terceros

**Ninguno.** Todo lo de la landing es implementación propia:

- **Olas de mosaico** (`fondo/shaderMosaico.js`, `fondo/MosaicoOlas.jsx`): shader propio inspirado en el efecto *Mosaic Waves* de React Bits Pro. No se instaló ni se copió código de React Bits Pro, que es de pago y tiene todos los derechos reservados.
- **Efecto vapor** (`vapor/motorVapor.js`): canvas 2D propio inspirado en el efecto *Vapor Type* de React Bits Pro. Tampoco se copió código.
- **Micro Slats** (React Bits, MIT + Commons Clause): estuvo en el commit `1804e29` y **se quitó** en `8ddb3f0`. Ya no está en el código.

## Modelos 3D

**Ninguno descargado.** Todos son geometría procedural generada en el navegador (`three/objetos.js`): raqueta, palo de golf con pelota, pelota de tenis, gallito, balón y pala de pádel. Sus texturas también se generan en canvas (`three/texturas.js`).

El logo 3D es la extrusión del SVG de la marca (`assets/brand/athlety-principal-A-simbolo-blanco.svg`).

El cargador GLB (`three/modelosGlb.js`) está preparado pero vacío. Si se agrega un modelo, hay que anotar aquí su fuente y licencia (de preferencia CC0) y guardarlo en `src/assets/models/`.

## Imágenes

Todas están en el repo, en WebP, y no hay URLs externas.

| Archivo (`frontend/src/assets/img/landing/`) | Origen |
|---|---|
| `hero-museo-escritorio.webp`, `hero-museo-movil.webp` | Render de la propia escena 3D del hero. Es la imagen estática para celular, para movimiento reducido y para equipos con WebGL por software. |
| `socio-reservas.webp`, `socio-clases.webp`, `socio-torneos.webp`, `socio-qr.webp`, `socio-cuenta.webp` | Capturas de las vistas reales del socio a 390×844. |
| `rol-recepcion.webp`, `rol-instructor.webp`, `rol-coordinador.webp`, `rol-admin.webp` | Capturas de los tableros reales de cada rol a 1440×900. |

**Cómo se tomaron las capturas.** Se usó el frontend en modo desarrollo con Playwright, que interceptaba todas las llamadas a `/api` y respondía con **datos semilla locales ficticios** (nombres, reservas, QR de ejemplo). No se levantó el backend ni se conectó a ninguna base de datos, y el script abortaba cualquier petición a un dominio externo.

**Imágenes dentro de las capturas.** Las fotos de deportes que se ven dentro de las capturas son las que ya tenía la app en `assets/img/deporte-*.webp`; no se agregaron fotos nuevas.

**La mano.** La mano que sostiene el teléfono es una ilustración SVG propia, dentro de `TelefonoEnMano.jsx`.

**Logos de clubes.** Los clubes de la sección "Para clubes" son ficticios: solo iniciales sobre los degradados de la marca, sin marcas reales.

## Tipografías y marca

- **Plus Jakarta Sans:** SIL Open Font License; se carga desde Google Fonts, igual que en el resto de la app.
- **Wordmark "athlety":** es Space Grotesk 500 ya trazado en el SVG del logotipo principal. Se recortó sin cambios en `assets/brand/athlety-wordmark-blanco.svg`.
