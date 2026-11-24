# SC-05 · Landing Athlety — Pendientes y simplificaciones

> Lo que quedó pendiente o simplificado en la rama `feat/landing-athlety`, al 24/11/2026.

## Pendientes antes de publicar

1. **Datos de demostración.**
   - El contacto del modal "Agenda una demo" viene de `brand.contacto`, que tiene `esDemo: true`.
   - Las cifras de la sección *Plataforma* están marcadas `// DEMO` en `Cifras.jsx` y llevan un aviso visible.
   - Hay que reemplazar ambos con datos reales o quitarlos.
2. **Capturas y GIF del PR.** El PR necesita capturas de escritorio y celular y un GIF corto del scroll. Hay que grabarlos a mano: el entorno donde se hizo esta rama no puede grabar video.
3. **Lighthouse móvil.** No se ha medido. Lo que debería ayudar a llegar a los objetivos (Performance ≥ 70, Accessibility ≥ 90):
   - En celular no se carga three.js, GSAP, Lenis ni ogl.
   - El hero en celular es una imagen WebP de unos 100 kB.
   - Falta confirmarlo con Lighthouse en un despliegue de vista previa.
4. **Rendimiento en otros equipos.** Solo se midió en una AMD Radeon integrada: 60 FPS en todas las secciones, en 1440×900 a 1x y en 1920×1080 a 2x. En GPUs más débiles actúan dos protecciones:
   - La calidad adaptativa baja la resolución del canvas si los FPS caen de 50.
   - Con WebGL por software (SwiftShader o llvmpipe) se usa la imagen estática.

## Simplificaciones

- **Desenfoque de profundidad:** está implementado pero **apagado**. Con él, la escena bajaba a 42 FPS en 1920×1080 a 2x. Se activa con `POSTPROCESO.desenfoque` en `EscenaMuseo.jsx`.
- **Objetos 3D:** la raqueta, el palo de golf, la pelota de tenis y el balón son modelos GLB CC BY (ver `creditos.md`). La pala y el gallito siguen procedurales porque no hay modelo con licencia libre.
- **Órbita de "Para clubes":** el logo central es la imagen SVG y la órbita está hecha en CSS 3D. No usa otro canvas WebGL, para no sumar contextos.
- **Pantalla 3 (teléfono y rodillo):** usa un segundo canvas WebGL, que solo se monta al acercarse. El del hero deja de dibujar cuando la cortina lo cubre, así que nunca se dibujan las dos escenas a la vez. El teléfono es propio (cuerpo extruido con canto de aluminio, cristal, isla dinámica en el shader de la pantalla y sombra de contacto), no un modelo descargado. En el acto 1 las palabras van en un rodillo de eje horizontal; la más larga ocupa el 96 % del ancho y todas comparten alto de letra, recalculado al cambiar el tamaño de la ventana (`three/rodillo.js`). Con Plus Jakarta 800 estrechada a 0.85 eso da ~29 % del alto en 16:10. El reparto del scroll entre los dos actos está en `tramosTelefono.js`. En el acto 2, la palabra clave de cada título usa un degradado de área con el extremo claro un tono más oscuro (`--gradient-texto-*`) para quedar ≥ 3:1 sobre el fondo claro; con el fondo más hielo del final del recorrido puede bajar a ~3:1. Las capturas del teléfono aún muestran el encabezado "Club Social y Deportivo" de `SocioLayout`: se retoman cuando se cambie por el logo de Athlety.
- **Fondo continuo (pantalla 2 en adelante):** las secciones no tienen fondo propio. Un lienzo pegado a la ventana (`fondo/RecorridoContinuo`) pinta el degradado claro con el mosaico de olas tenue (solo escritorio) y pasa a navy en las secciones de contraste (Módulos, Plataforma, Para clubes, Cierre) a lo largo de 50vh (`fondo/tonoRecorrido.js`). El texto se interpola con el fondo y el contenido de la sección que entra aparece cuando el fondo ya cambió, así que a media transición se ve solo el fondo. El paralaje de los objetos conectores usa scroll-driven animations; sin soporte (Firefox), solo flotan.
- **Objetos de la pantalla 2:** son renders WebP de los mismos modelos, con fondo transparente. No son 3D en vivo.
- **Visión multiclub:** "Para clubes" es una sección de **visión**. Aclara que hoy Athlety opera un club a la vez; el modo multiclub no existe en la app.
- **Celular y movimiento reducido:** no hay pin ni scroll horizontal. Las escenas fijadas pasan a secciones apiladas con fade. En la pantalla 3, el teléfono es una imagen con carrusel y chips, las palabras son una banda detrás del teléfono (se desplaza en celular y queda quieta con movimiento reducido) y los bloques del acto 2 van apilados.
- **Vapor del cierre:** el ciclo hasta "athlety" dura unos 27 s, igual que en la especificación original del hero. Si se quiere más corto, se ajusta con `FASES` en `vapor/motorVapor.js`.

## Fuera del alcance de esta rama

- **CSS viejo:** `frontend/css/main.css` y `frontend/css/home.css` ya no los importa nadie, pero se dejaron en el repo. Su borrado va en un `chore/` aparte, como se acordó.
- **Título de la pestaña:** `index.html` sigue con el título "Club Deportivo" para toda la app. No se cambió porque afecta a más pantallas que la landing.
- **Favicon:** `index.html` no declara ninguno, así que el navegador pide `/favicon.ico` y recibe un 404. Pasa en toda la app; no es de la landing.
- **Advertencia de ESLint:** `FocusList.jsx` tiene una advertencia de `eslint-disable` sin uso. Es anterior a esta rama.
