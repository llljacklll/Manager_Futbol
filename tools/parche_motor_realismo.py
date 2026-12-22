#!/usr/bin/env python3
"""Corrige pFalta (multiplicacion) y desgaste (tiempo efectivo seg) en motor_partido.js."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

RUTAS = ["motor_partido.js"]

OLD_FALTA = (
    "    const pFalta = CALIB.pFalta * arb.falta * (eqDef.local ? 0.92 : 1.04) * (0.85 + eqDef.presion * 0.08) * (1 + presion * 0.9)\n"
    "- (portador.y > 86 && Math.abs(portador.x - 50) < 22 ? CALIB.fAreaFalta : 1);"
)
NEW_FALTA = (
    "    const pFalta = CALIB.pFalta * arb.falta * (eqDef.local ? 0.92 : 1.04) * (0.85 + eqDef.presion * 0.08) * (1 + presion * 0.9)\n"
    "      * (portador.y > 86 && Math.abs(portador.x - 50) < 22 ? CALIB.fAreaFalta : 1);"
)

OLD_DESG = "    desgaste(eqC, total); desgaste(eqF, total);"
NEW_DESG = "    desgaste(eqC, seg); desgaste(eqF, seg);"

fallos = 0
for ruta in RUTAS:
    if not os.path.exists(ruta):
        print("[AVISO] No existe: " + ruta)
        fallos += 1
        continue
    with open(ruta, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s
    cambios = []
    if OLD_FALTA in s:
        s = s.replace(OLD_FALTA, NEW_FALTA, 1)
        cambios.append("pFalta")
    elif "CALIB.fAreaFalta : 1);" in s and "\n- (portador.y > 86" not in s:
        cambios.append("pFalta(ya)")
    else:
        print("[AVISO] Ancla pFalta no encontrada en: " + ruta)
        fallos += 1

    if OLD_DESG in s:
        s = s.replace(OLD_DESG, NEW_DESG, 1)
        cambios.append("desgaste_seg")
    elif "desgaste(eqC, seg); desgaste(eqF, seg);" in s:
        cambios.append("desgaste_seg(ya)")
    else:
        print("[AVISO] Ancla desgaste no encontrada en: " + ruta)
        fallos += 1

    if s != orig:
        if args.dry_run:
            print("[DRY-RUN] " + ruta + " -> " + ", ".join(cambios))
        else:
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(s)
            print("[OK] " + ruta + " -> " + ", ".join(cambios))
    else:
        print("[SIN CAMBIOS] " + ruta)

if fallos:
    sys.exit(1)
