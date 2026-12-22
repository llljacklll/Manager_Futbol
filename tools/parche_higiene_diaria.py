#!/usr/bin/env python3
"""Parche idempotente (Python 3.6) para eventosDiariosJugadores e ingresosTiendaDia."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

RUTAS = [
    "engine2.js",
    os.path.join("es", "temporada", "engine2.04.js"),
    os.path.join("src", "liga", "engine2.03.js"),
]

OLD_DIAS_SET = "  const diasPartidoHoy = new Set();\n"

OLD_ALTA = (
    "      if (j.lesionDias === 0) {\n"
    "        j.lesionTipo = null;\n"
    "        j.energia = clamp(j.energia, 55, 100);\n"
    "      }"
)
NEW_ALTA = (
    "      if (j.lesionDias === 0) {\n"
    "        j.lesionTipo = null;\n"
    "        j.energia = clamp(j.energia, 55, 100);\n"
    "        j._altaHoy = true;\n"
    "      }"
)

OLD_REC = (
    "    if (j.lesionDias === 0) {\n"
    "      recuperarEnergia(j, club);\n"
    "    } else {"
)
NEW_REC = (
    "    if (j.lesionDias === 0 && !j._altaHoy) {\n"
    "      recuperarEnergia(j, club);\n"
    "    } else if (j._altaHoy) {\n"
    "      delete j._altaHoy;\n"
    "    } else {"
)

OLD_SUP = (
    "  const supertas = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].mediaBase >= 85 && JG.jugadores[id].cedidoA == null).length;\n"
    "  const ventasDia = aficionados * 0.00035 * nivelTienda * (1 + estrellas * 0.35) * (1 + supertas * 0.18) * (0.8 + racha * 0.4);"
)
NEW_SUP = (
    "  const superestrellas = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].mediaBase >= 85 && JG.jugadores[id].cedidoA == null).length;\n"
    "  const ventasDia = aficionados * 0.00035 * nivelTienda * (1 + estrellas * 0.35) * (1 + superestrellas * 0.18) * (0.8 + racha * 0.4);"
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
    cambios = []

    if OLD_DIAS_SET in s:
        s = s.replace(OLD_DIAS_SET, "", 1)
        cambios.append("diasPartidoHoy")

    if OLD_ALTA in s and OLD_REC in s:
        s = s.replace(OLD_ALTA, NEW_ALTA, 1)
        s = s.replace(OLD_REC, NEW_REC, 1)
        cambios.append("alta_energia")
    elif "_altaHoy" in s:
        cambios.append("alta_energia(ya)")
    else:
        print("[AVISO] Ancla alta/rec no encontrada en: " + ruta)
        fallos += 1

    if OLD_SUP in s:
        s = s.replace(OLD_SUP, NEW_SUP, 1)
        cambios.append("superestrellas")
    elif "superestrellas" in s and "supertas" not in s:
        cambios.append("superestrellas(ya)")
    else:
        print("[AVISO] Ancla supertas no encontrada en: " + ruta)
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
