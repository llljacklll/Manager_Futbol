#!/usr/bin/env bash
# verificar_paquete.sh — VALIDACIÓN PRE-SUBIDA del repo (v1.1)
# Se ejecuta sobre el directorio que se va a subir a GitHub. Sale 0 si TODO verde.
# Uso: bash tools/verificar_paquete.sh [directorio]  (default: el propio repo)
# Requisitos: node, python3, navegador (usa Playwright si está disponible).
# v15: cabecera de documentación
# Validación pre-subida: estructura, puntos de entrada, sintaxis JS, imports ES, tamaños de es/, batería Node y smoke de navegador materializando smoke_juego.js desde payload base85.
set -uo pipefail
DIR="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$DIR" || exit 1
FALLOS=0
pasa()  { echo "  ✅ $1"; }
fallo() { echo "  ❌ $1"; FALLOS=$((FALLOS+1)); }
seccion() { echo; echo "== $1 =="; }

seccion "1. Estructura (ficheros imprescindibles)"
for f in index.html index_modulos.html manager-futbol-espana.html \
         engine.js engine2.js ui.js tactica.js motor_partido.js data_real.js \
         es/app/iniciarAplicacion.js es/core/index.js es/futbol/index.js \
         tools/ci.sh docs/FASE1_PLAN.md README.md; do
  [ -f "$f" ] && pasa "$f" || fallo "FALTA $f"
done

seccion "2. Puntos de entrada coherentes"
# index.html debe cargar los 14 monolíticos (no quedar carcasa vacía)
n=$(grep -c '<script src=' index.html 2>/dev/null); n=${n:-0}
[ "$n" -eq 14 ] && pasa "index.html carga 14 monolíticos" || fallo "index.html: $n <script src> (esperados 14)"
grep -q '\[MOTOR\]' index.html && fallo "index.html sigue siendo la carcasa (marcador [MOTOR])" || pasa "index.html ensamblado"
# autocontenido con motor v4.1
grep -q "_SNAPSHOTS_SIEMPRE" manager-futbol-espana.html && pasa "autocontenido con motor v4.1" || fallo "autocontenido sin motor v4.1"
# index_modulos: guard file:// documentado
grep -q 'location.protocol === "file:"' index_modulos.html && pasa "index_modulos.html con guard file://" || fallo "index_modulos.html sin guard file://"

seccion "3. Sintaxis de TODOS los JS (node --check)"
ERR=0
while IFS= read -r -d '' f; do
  node --check "$f" 2>/dev/null || { echo "    sintaxis: $f"; ERR=1; }
done < <(find . -name "*.js" -not -path "./src/*" -print0)
[ $ERR -eq 0 ] && pasa "todos los .js parsean" || fallo "sintaxis JS"

seccion "4. Imports ES rotos / símbolos sin exportar (es/)"
python3 tools/verificar_imports.py >/dev/null 2>&1 && pasa "imports resueltos" || fallo "imports rotos (ejecutar tools/verificar_imports.py)"

seccion "5. Tamaños ≤10.240 B (es/, sin excepciones)"
python3 - "$PWD" <<'PY' && pasa "tamaños OK" || fallo "tamaño >10.240 B sin excepción"
import os, sys, json
raiz = sys.argv[1]
excp = set()
d = os.path.join(raiz, "docs/auditoria")
for f in ("EXCEPCIONES_TAMANO.json",):
    p = os.path.join(d, f)
    if os.path.exists(p):
        excp = {x["fichero"] for x in json.load(open(p))} if f.endswith(".json") else set()
# fallback: la excepción conocida de FASE8 es ui.07
mal = []
for root, _, files in os.walk(os.path.join(raiz, "es")):
    for x in files:
        if x.endswith(".js"):
            rel = os.path.relpath(os.path.join(root, x), raiz)
            if os.path.getsize(os.path.join(root, x)) > 10240 and rel not in excp:
                mal.append(rel)
sys.exit(1 if mal else 0)
PY

seccion "6. Batería Node rápida (paridad + grafo + persistencia)"
node tools/test_paridad_logica.js >/dev/null 2>&1 && pasa "paridad lógica" || fallo "paridad lógica"
node tools/test_grafo_completo.js >/dev/null 2>&1 && pasa "grafo completo" || fallo "grafo completo"
node tools/test_persistencia_modular.js >/dev/null 2>&1 && pasa "persistencia 12/12" || fallo "persistencia"

seccion "7. Smoke de jugabilidad en navegador (3 puntos de entrada)"
command -v node >/dev/null && node -e "require.resolve('playwright')" 2>/dev/null && PLAY=1 || PLAY=0
if [ $PLAY -eq 1 ]; then
  # smoke autocontenido: se materializa junto al script (mismo paquete, cero dependencias externas)
  SMOKE="$(dirname "$0")/smoke_juego.js"
  python3 - "$SMOKE" <<'PY' || true
import os, sys
p = sys.argv[1]
if not os.path.exists(p):
    import base64, zlib
    src = open(os.path.join(os.path.dirname(p), "verificar_paquete.sh"), encoding="utf-8").read()
    ini = src.index("#__SMOKE_B64__\n") + len("#__SMOKE_B64__\n")
    fin = src.index("\n#__FIN_SMOKE__", ini)
    open(p, "wb").write(zlib.decompress(base64.b85decode(src[ini:fin])))
    os.chmod(p, 0o755)
    print("    smoke materializado:", p)
PY
  if [ -f "$SMOKE" ]; then
    PORT=$((8200 + RANDOM % 500))
    python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
    SRV=$!; sleep 1
    for u in "file://$PWD/index.html" \
             "file://$PWD/manager-futbol-espana.html" \
             "http://127.0.0.1:$PORT/index_modulos.html"; do
      node "$SMOKE" "$u" >/dev/null 2>&1 && pasa "smoke $u" || fallo "smoke $u"
    done
    kill $SRV 2>/dev/null
  else
    echo "  ⚠ no pude materializar smoke_juego.js; validar a mano en el navegador"
  fi
else
  echo "  ⚠ sin Playwright: smoke saltado (validar a mano en el navegador)"
fi

echo
if [ $FALLOS -eq 0 ]; then
  echo "✅ PAQUETE LISTO PARA SUBIR — todo verde"
  exit 0
else
  echo "❌ $FALLOS fallos — NO subir todavía"
  exit 1
fi
#__SMOKE_B64__
c$|e+TT&Z26#ZuvmrhmE9b9cglBpUKLovijO^U=6gfEJjlDjWPAWM#<hIoj7X92U1`N|TqlUd1JJ-XdCdHBa_>ArMy?&HyBw=%jr=CX_O7Njb1qx%$2r|Jg5qOnjSTvrn|=7N{3gu~Ih<D=n+5zLroP*hBOtT<|zRnjUajM8dWvU~#o4mC0-Xh{|R`}-fj>5SuFVa;xtq-FW_UuOKqb%hfKD58e5CZIAE(_A@g=~&sXU!>ojs*;J!s~JA2Fj|wO<@P3|L@p_QMmv{WG7$notpK%F8jTCKP|_$tf}i+=Jmzp_RNtcj#zF9>i%I3z23}TL?7`FShEuU{55<*MQ(jGB0RzxTC}>QRnPBrf%_mnj$#yq3QfB6|fHZ@_9^6v|L7Qxm(oCxYjmepw+@9}T>^8?^t?mqAIskUZxNThJf>pA(O0%Wtj7_kSi+Z`lyJOmK%hh)tz`1wi^l~LBU|RUYqyy-pjFS1RGFNGGeDG#CJUJPi^dW&Qz<f#(J6$7qfoZP;JH1|(Wh*uVsz?^6&f+w;^BFn}1_MZfGkE-X&C}uN{psjv82pe5ezIxy&<*(sm-XHz%Bqym?9hX_-7{&qAQM8dlH6N9MOE28JnPX97Cy|Dx?8<g`a=*)w_lJG@1om<?VPBH6Rx2U)fncEyF^{xK<c*#ZF6|bM8zzo%lEE@-OG@0sfub!8IpgjP|r`vL1C3X5F$+;85Bce(M&;(9}^!c0KbHE(<$cy<-}fPL^WG!39=F*h`7`9-bG#zR5xkVi&EeAx9%*buO!>|m>()>ok9crvt9=K`;EVVp%2Rekbxy~-T_e#hVDJn#Bk}cA-16eN-n`E4U={3*T8BbouC~Gbj#o7zn5t;wsIJdPqO-sKY7PrTF<zX!?-F0_G5+6yHqfst{|=kxB}$<>#D<OfdzJa+0&2^MJwU!NJ%M9_$9l+H2sv-$^=tr`cM$1Nrj#qhNfUM?1r6pPJomI+89Qu932SW=+(R>XK~Y+zf>AhC(iv2{k??k9k<xp%2t@gih`5BpA)fG2p1oGA8{{G6R>eJrYcVreh~F3fBk}<gc);0Pn?sWWn7vxQF5v7s1lX4CK8X|8t{F1fHb6zOd4HPb&}6tn5?l7Yo(R1qHqjtjq6Xwm9<KqE9uGe#~`^yeNuahy2-_pCg2eA(k?~a^3tSPonlE0KiP%FiiJB)-RLfFF~C`BeYTB+?G+pK5wncAR0i6)UoAoqD!NO=CZbfoQ#vCC1*XRq>ieeeXCR2>W6i&Q$@*ZJpc*GQb!N4(hU}?7`vFx*<^*S6Z1u$(W#UP_&ei3mL3>Q;B`s`HGjK&E!W$$WfcpTK7~4;RItaObCV8RO0&@{<j`NZmHWpZV_YeKXV$pJ3pP-qc56SN@T6Mb4MAzkNQe^81zO@w;P#AomReQ~rRpQ6;H8s9bhC`bAVoZ$CSi|uBviYs}VIQ7T=j_9;z4lF;8n!o}^Nc1BWH-J&#IpM=Um3o_%vMoCEGH6w{Mw)XsCcEJW|W-u;q4oGH%5J(da-g-rr&D5I==6m1-kpA)_2F7x%RK1U9ldGuPLGP8=RYzM4J=%{2A^SS!}pLt$xHlIMITty)1oBk?i?JElXe}vRftumt%Ivx69Cp!kyI(U9}#2qK<>R=SaB%>bBo%VbqFm52(TQ>e-G4tz4){`u246J~vi#IpLS{h?*ab)J*`Uvvl#G?{wO}!kuHB{U+dMBzTe06DZ5Xa9w1H*`gCLfbDj-t|!z&C==(?dJ3iy+@=K3J~+DV(AgrR0kB|}CSE_8-Z%HfK=IcH9}bTCZg8!~Qp(^Jd)u_(QuKdbawaw
#__FIN_SMOKE__
