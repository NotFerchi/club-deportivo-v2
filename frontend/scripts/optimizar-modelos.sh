#!/usr/bin/env sh
# Optimiza los modelos 3D de la landing (SC-05).
#
# Entrada:  frontend/modelos-fuente/*.glb  (originales; ignorados por git, ver .gitignore)
# Salida:   frontend/src/assets/models/*.glb (los que se commitean)
#
# Uso (desde frontend/):  sh scripts/optimizar-modelos.sh
#
# - meshopt: compresión de geometría; three.js la decodifica con su decodificador local
#   (three/examples/jsm/libs/meshopt_decoder.module.js), sin CDN.
# - Texturas a WebP de máx. 1024 px (512 px en las pelotas y la raqueta: se ven pequeñas
#   y la raqueta trae 10 texturas).
# - simplify solo en el balón (20k triángulos de origen).
# Fuente y licencia de cada modelo: docs/landing/creditos.md. No se procesan tails_magnum ni
# tennis_ball_low-poly: su licencia (Sketchfab Standard) no permite redistribuirlos.
set -e

CLI="npx --yes @gltf-transform/cli@4.5.1"
FUENTE="modelos-fuente"
DESTINO="src/assets/models"
mkdir -p "$DESTINO"

optimizar() {
  # $1 origen · $2 destino · $3 tamaño de textura · resto: banderas extra
  origen="$1"; destino="$2"; tam="$3"; shift 3
  $CLI optimize "$FUENTE/$origen" "$DESTINO/$destino" \
    --compress meshopt \
    --texture-compress webp \
    --texture-size "$tam" \
    --flatten true --join true --instance false \
    "$@"
}

optimizar basketball_and1_xcelerate.glb balon.glb       1024 --simplify true --simplify-ratio 0.35 --simplify-error 0.0005
optimizar raqueta_de_ping_pong.glb      raqueta.glb     512  --simplify false
optimizar tennis_ball.glb               tenis.glb       512  --simplify false
optimizar golf_club_iron.glb            palo-golf.glb   1024 --simplify false
optimizar golf_ball.glb                 pelota-golf.glb 512  --simplify false

ls -l "$DESTINO"
