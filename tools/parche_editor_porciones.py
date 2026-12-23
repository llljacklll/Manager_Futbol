#!/usr/bin/env python3
"""Anade porciones delimitadas por posicion y resaltado drag en el editor tactico."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

RUTAS = [
    "ui.js",
    os.path.join("es", "interfaz", "ui.07.js"),
]

OLD_ZONAS = (
    '      \'<div class="zonatac" style="top:0;height:18%">DEFENSA</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;height:26%">MEDIOCAMPO</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;height:30%">CREACIÓN</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;height:26%">ATAQUE</div>\' +'
)

NEW_ZONAS = (
    '      \'<div class="zonatac" style="top:0;left:0;width:25%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">LI</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:25%;width:50%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">DEFENSA · DFC</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:75%;width:25%;height:18%">LD</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:0;width:22%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">CAR / II</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:22%;width:56%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">MEDIOCAMPO · MCD/MC</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:78%;width:22%;height:26%">CAR / ID</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:0;width:24%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">BI</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:24%;width:52%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">CREACIÓN · ORG/MP</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:76%;width:24%;height:30%">BD</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:0;width:28%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">EI</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:28%;width:44%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">DC</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:72%;width:28%;height:26%">ED</div>\' +'
)

OLD_DRAG = "    campoEd.ondragover = e => e.preventDefault();"
NEW_DRAG = (
    "    let _zonaActiva = null;\n"
    "    const _limpiarZonas = () => campoEd.querySelectorAll('.zonatac').forEach(z => { z.style.background = ''; z.style.outline = ''; });\n"
    "    campoEd.ondragover = e => {\n"
    "      e.preventDefault();\n"
    "      const rect = campoEd.getBoundingClientRect();\n"
    "      const xp = ((e.clientX - rect.left) / rect.width) * 100;\n"
    "      const yp = ((e.clientY - rect.top) / rect.height) * 100;\n"
    "      const clave = (yp < 18 ? 'def' : yp < 44 ? 'med' : yp < 74 ? 'cre' : 'ata') + ':' + (xp < 26 ? 'i' : xp > 74 ? 'd' : 'c');\n"
    "      if (clave !== _zonaActiva) {\n"
    "        _zonaActiva = clave;\n"
    "        _limpiarZonas();\n"
    "        const zs = campoEd.querySelectorAll('.zonatac');\n"
    "        const idx = (yp < 18 ? 0 : yp < 44 ? 3 : yp < 74 ? 6 : 9) + (xp < 25 ? 0 : xp > 75 ? 2 : 1);\n"
    "        if (zs[idx]) { zs[idx].style.background = 'rgba(250,204,21,.16)'; zs[idx].style.outline = '1px solid rgba(250,204,21,.65)'; }\n"
    "      }\n"
    "    };\n"
    "    campoEd.ondragleave = () => { _zonaActiva = null; _limpiarZonas(); };"
)

fallos = 0
for ruta in RUTAS:
    if not os.path.exists(ruta):
        print("[AVISO] No existe: " + ruta)
        fallos += 1
        continue
    with open(ruta, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s
    if OLD_ZONAS in s:
        s = s.replace(OLD_ZONAS, NEW_ZONAS, 1)
    elif "ATAQUE · ED</div>" in s or ">ED</div>" in s:
        pass
    else:
        print("[AVISO] Ancla zonas no encontrada en: " + ruta)
        fallos += 1
    if OLD_DRAG in s:
        s = s.replace(OLD_DRAG, NEW_DRAG, 1)
    elif "_limpiarZonas" in s:
        pass
    else:
        print("[AVISO] Ancla dragover no encontrada en: " + ruta)
        fallos += 1
    if s != orig:
        if args.dry_run:
            print("[DRY-RUN] " + ruta)
        else:
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(s)
            print("[OK] " + ruta)
    else:
        print("[SIN CAMBIOS] " + ruta)

if fallos:
    sys.exit(1)
