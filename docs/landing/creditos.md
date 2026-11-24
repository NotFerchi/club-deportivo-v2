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

### Modelos descargados

Cuatro tienen licencia **CC BY 4.0**, que exige atribución visible, y la raqueta de tenis tiene licencia **Sketchfab Standard**. Por eso los créditos también aparecen en la página, en una línea desplegable del footer (`LandingFooter.jsx`, datos en `creditosModelos.js`). El footer enlaza la página de cada autor y la licencia; son enlaces de texto y no cargan recursos externos.

| Archivo (`frontend/src/assets/models/`) | Título original | Autor | Fuente | Cambios |
|---|---|---|---|---|
| `balon.glb` (572 kB) | BASKETBALL AND1 XCELERATE | Mikhail Kadilnikov | [sketchfab.com/MikhailKadilnikov](https://sketchfab.com/3d-models/basketball-and1-xcelerate-fb622d6d508044a4b312f08fec445215) | Simplificado de 20 784 a 9 512 triángulos, meshopt, texturas WebP de 1024 px y tinte de Torneos al 25 %. |
| `raqueta.glb` (113 kB) | Tails Magnum Mg.05 (Sketchfab Standard) | TerraziCaio | [sketchfab.com/TerraziCaio](https://sketchfab.com/3d-models/tails-magnum-mg05-cfc214c69a534b079bdc31a710a83294) | Meshopt y texturas WebP de 512 px. Colores originales. |
| `tenis.glb` (314 kB) | Tennis Ball | Tentrox | [sketchfab.com/sudharsanme](https://sketchfab.com/3d-models/tennis-ball-edc344dcc65440ea97b5eae84f1957a4) | Meshopt y texturas WebP de 512 px. Con su color original (amarillo verdoso). |
| `palo-golf.glb` (47 kB) | Golf club Iron | real_slimshady | [sketchfab.com/real_slimshady](https://sketchfab.com/3d-models/golf-club-iron-dc748ddd268c4acab25c54c4048b3912) | Meshopt y texturas WebP. |
| `pelota-golf.glb` (114 kB) | Golf Ball | Scott VanArsdale | [sketchfab.com/vanart](https://sketchfab.com/3d-models/golf-ball-b0b50a16aa5d431e8ed799c1a413025c) | Meshopt y texturas WebP de 512 px. |

En total pesan 1.13 MB. Se descargan solo en la versión completa de escritorio, después de que el hero ya dibujó los objetos procedurales. En celular, con movimiento reducido o con WebGL por software no se descargan.

**Cómo se optimizaron.** Con `frontend/scripts/optimizar-modelos.sh`, que usa `@gltf-transform/cli` 4.5.1 por `npx`, sin agregarlo a `package.json`. El decodificador meshopt viene de `three/examples` y va empaquetado en el repo, sin CDN.

**Originales.** Están en `frontend/modelos-fuente/`, que se ignora en git.

### Licencia Sketchfab Standard

`tails_magnum_mg.05.glb` (raqueta de tenis) tiene la licencia *Sketchfab Standard*, que no permite redistribuir el archivo como tal; un GLB servido en una web se puede descargar. Se usa por decisión del dueño del proyecto (24/11/2026) y reemplaza a la raqueta de ping pong (CC BY), que ya no se usa. `tennis_ball_low-poly_pbr.glb`, con la misma licencia, no se usa. Los originales están en `modelos-fuente/`, ignorados en git.

### Procedurales

La **pala de pádel** (Socios) y el **gallito** (Ludoteca, corcho celeste de la marca) siguen siendo geometría procedural (`three/objetos.js`), con texturas generadas en canvas (`three/texturas.js`). Los procedurales de los demás objetos se quedan como respaldo: se ven mientras carga el GLB o si falla.

El logo 3D es la extrusión del SVG de la marca (`assets/brand/athlety-principal-A-simbolo-blanco.svg`).

## Imágenes

Todas están en el repo, en WebP, y no hay URLs externas.

| Archivo (`frontend/src/assets/img/landing/`) | Origen |
|---|---|
| `hero-museo-escritorio.webp`, `hero-museo-movil.webp` | Render de la propia escena 3D del hero, ya con los modelos GLB. Es la imagen estática para celular, para movimiento reducido y para equipos con WebGL por software. |
| `socio-reservas.webp`, `socio-clases.webp`, `socio-torneos.webp`, `socio-qr.webp`, `socio-cuenta.webp` | Capturas de las vistas reales del socio a 390×844. |
| `rol-recepcion.webp`, `rol-instructor.webp`, `rol-coordinador.webp`, `rol-admin.webp` | Capturas de los tableros reales de cada rol a 1440×900. |

**Cómo se tomaron las capturas.** Se usó el frontend en modo desarrollo con Playwright, que interceptaba todas las llamadas a `/api` y respondía con **datos semilla locales ficticios** (nombres, reservas, QR de ejemplo). No se levantó el backend ni se conectó a ninguna base de datos, y el script abortaba cualquier petición a un dominio externo.

**Imágenes dentro de las capturas.** Las fotos de deportes que se ven dentro de las capturas son las que ya tenía la app en `assets/img/deporte-*.webp`; no se agregaron fotos nuevas.

**La mano.** La mano que sostiene el teléfono es una ilustración SVG propia, dentro de `TelefonoEnMano.jsx`.

**Logos de clubes.** Los clubes de la sección "Para clubes" son ficticios: solo iniciales sobre los degradados de la marca, sin marcas reales.

## Tipografías y marca

- **Plus Jakarta Sans:** SIL Open Font License; se carga desde Google Fonts, igual que en el resto de la app.
- **Wordmark "athlety":** es Space Grotesk 500 ya trazado en el SVG del logotipo principal. Se recortó sin cambios en `assets/brand/athlety-wordmark-blanco.svg`.
