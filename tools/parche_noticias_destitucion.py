#!/usr/bin/env python3
"""Normaliza noticia de destitucionIA en vestuario_mundo.js y es/mundo/vestuario.01.js."""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()

RUTAS = [
    "vestuario_mundo.js",
    os.path.join("es", "mundo", "vestuario.01.js"),
]

OLD_LINE = (
    '        JG.noticias.push({ dia: JG.dia, txt: c.nombre + " destituye a " + viejo + ". " + c.entrenador.nombre + " toma el banquillo." });'
)
NEW_LINE = (
    '        const _txt = c.nombre + " destituye a " + viejo + ". " + c.entrenador.nombre + " toma el banquillo.";\n'
    '        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, tipo: "liga", titulo: "Relevo en el banquillo del " + c.nombre, texto: _txt, txt: _txt });'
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
    if OLD_LINE in s:
        s = s.replace(OLD_LINE, NEW_LINE, 1)
    elif 'titulo: "Relevo en el banquillo del "' in s:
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
