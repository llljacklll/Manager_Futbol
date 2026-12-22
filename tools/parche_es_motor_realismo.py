#!/usr/bin/env python3
"""Sincroniza pFalta (multiplicacion) y desgaste (seg) en es/motor/."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

R6 = os.path.join("es", "motor", "partido.06.js")
R7 = os.path.join("es", "motor", "partido.07.js")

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

if os.path.exists(R6):
    with open(R6, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s
    if OLD_FALTA in s:
        s = s.replace(OLD_FALTA, NEW_FALTA, 1)
    elif "CALIB.fAreaFalta : 1);" in s and "\n- (portador.y > 86" not in s:
        pass
    else:
        print("[AVISO] Ancla pFalta no encontrada en: " + R6)
        fallos += 1
    if s != orig:
        if args.dry_run:
            print("[DRY-RUN] " + R6)
        else:
            with open(R6, "w", encoding="utf-8") as f:
                f.write(s)
            print("[OK] " + R6)
    else:
        print("[SIN CAMBIOS] " + R6)
else:
    print("[AVISO] No existe: " + R6)
    fallos += 1

if os.path.exists(R7):
    with open(R7, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s
    if OLD_DESG in s:
        s = s.replace(OLD_DESG, NEW_DESG, 1)
    elif "desgaste(eqC, seg); desgaste(eqF, seg);" in s:
        pass
    else:
        print("[AVISO] Ancla desgaste no encontrada en: " + R7)
        fallos += 1
    if s != orig:
        if args.dry_run:
            print("[DRY-RUN] " + R7)
        else:
            with open(R7, "w", encoding="utf-8") as f:
                f.write(s)
            print("[OK] " + R7)
    else:
        print("[SIN CAMBIOS] " + R7)
else:
    print("[AVISO] No existe: " + R7)
    fallos += 1

if fallos:
    sys.exit(1)
