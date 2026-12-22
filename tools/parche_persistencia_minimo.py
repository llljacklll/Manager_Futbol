#!/usr/bin/env python3
"""Acota noticias/transferencias en compactarJGParaGuardado(jg, minimo)."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

RUTAS = [
    "ui.js",
    os.path.join("es", "interfaz", "ui.17.js"),
]

OLD_ANCHOR = "  // 3) prensa: memoria limitada ya por diseño (25/12 entradas)\n  return copia;"
NEW_ANCHOR = (
    "  // 3) prensa y colecciones largas en modo minimo\n"
    "  if (minimo) {\n"
    "    if (Array.isArray(copia.noticias) && copia.noticias.length > 80) copia.noticias = copia.noticias.slice(-80);\n"
    "    if (Array.isArray(copia.transferencias) && copia.transferencias.length > 150) copia.transferencias = copia.transferencias.slice(-150);\n"
    "  }\n"
    "  return copia;"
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
    if OLD_ANCHOR in s:
        s = s.replace(OLD_ANCHOR, NEW_ANCHOR, 1)
    elif "copia.transferencias = copia.transferencias.slice(-150)" in s:
        pass
    else:
        print("[AVISO] Ancla no encontrada en: " + ruta)
        fallos += 1
        continue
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
