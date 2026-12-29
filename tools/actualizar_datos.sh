#!/usr/bin/env bash
# Pipeline completo para refrescar los datos desde el scraper de Transfermarkt.
# Uso (raíz del repo):  bash tools/actualizar_datos.sh RUTA_CON_LAS_CARPETAS_salida-* [--posicion-curada]
set -e
[ -n "$1" ] || { echo "Uso: bash tools/actualizar_datos.sh RUTA_salida [--posicion-curada]"; exit 1; }
RUTA="$1"; shift
echo "1/6 copia de seguridad de los datos actuales → _backup_datos/"
mkdir -p _backup_datos && cp -a data_real.js plantillas27.js plantillas_r1r2.js libres_reales.js _backup_datos/
echo "2/6 importar Transfermarkt → data_real.js, plantillas27.js, plantillas_r1r2.js"
python3 tools/importar_transfermarkt.py "$RUTA" "$@"
echo "3/6 parche del cargador (nacionalidad, contrato, id) — idempotente"
python3 tools/aplicar_extras_loader.py
echo "4/6 regenerar es/datos"
rm -f es/datos/plantilla*.js es/datos/equipos_*.js es/datos/competiciones.js es/datos/PRIMERA_RFEF_G*.js es/datos/SEGUNDA_RFEF_G*.js es/datos/equiposPorComp.js
node tools/generadores/gen_fase2_datos.js
echo "5/6 regenerar src/datos y MANIFEST"
node tools/fragmentar_datos.js
echo "6/6 ensamblar manager-futbol-espana.html"
python3 tools/ensamblar_html.py
echo "Listo. Ejecuta: bash tools/ci.sh"
