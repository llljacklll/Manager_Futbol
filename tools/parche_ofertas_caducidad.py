#!/usr/bin/env python3
"""Caduca ofertas recibidas vencidas o invalidas al iniciar temporada."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

HELPER = (
    "function caducarOfertasRecibidas() {\n"
    "  if (!Array.isArray(JG.ofertasRecibidas)) return;\n"
    "  const clubId = JG.clubUsuario;\n"
    "  for (const of of JG.ofertasRecibidas) {\n"
    "    if (of.estado === \"pendiente\") {\n"
    "      const j = JG.jugadores && JG.jugadores[of.jugador];\n"
    "      if ((of.expira != null && JG.dia > of.expira) || !j || j.clubId !== clubId) {\n"
    "        of.estado = \"caducada\";\n"
    "      }\n"
    "    }\n"
    "    if (of.tipo === \"cesion\" && !of.resuelta) {\n"
    "      const j = JG.jugadores && JG.jugadores[of.jugador];\n"
    "      if (!j || j.clubId !== clubId || j.cedidoA != null || (of.dia != null && JG.dia - of.dia > 30)) {\n"
    "        of.resuelta = true;\n"
    "      }\n"
    "    }\n"
    "  }\n"
    "}\n"
)

OLD_ANCHOR = "  JG.ofertasRecibidas = JG.ofertasRecibidas || [];\n"
NEW_ANCHOR = "  JG.ofertasRecibidas = JG.ofertasRecibidas || [];\n  caducarOfertasRecibidas();\n"

RUTAS = [
    ("engine2.js", True),
    (os.path.join("es", "temporada", "engine2.13.js"), True),
]

for root, _, files in os.walk("src"):
    for fn in sorted(files):
        if fn.endswith(".js"):
            p = os.path.join(root, fn)
            with open(p, "r", encoding="utf-8") as f:
                txt = f.read()
            if "function iniciarTemporada" in txt and OLD_ANCHOR in txt:
                RUTAS.append((p, False))

fallos = 0
for ruta, define_helper in RUTAS:
    if not os.path.exists(ruta):
        print("[AVISO] No existe: " + ruta)
        fallos += 1
        continue
    with open(ruta, "r", encoding="utf-8") as f:
        s = f.read()
    orig = s
    if OLD_ANCHOR not in s:
        print("[AVISO] Ancla no encontrada en: " + ruta)
        fallos += 1
        continue
    if "function caducarOfertasRecibidas" not in s and define_helper:
        s = s.replace("function iniciarTemporada(", HELPER + "\nfunction iniciarTemporada(", 1)
    if NEW_ANCHOR not in s:
        s = s.replace(OLD_ANCHOR, NEW_ANCHOR, 1)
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
