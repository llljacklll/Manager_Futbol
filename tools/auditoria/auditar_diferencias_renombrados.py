#!/usr/bin/env python3
# Python 3.6+
# v15: cabecera de documentación
# Auditoría del renombrado masivo: para cada es/*.js borrado en el árbol de trabajo busca el mejor candidato nuevo por similitud difflib y muestra su % de coincidencia con diff unificado (primeras 100 líneas).
from pathlib import Path
import difflib
import subprocess

salida = subprocess.check_output(
    ["git", "status", "--short", "--untracked-files=all"],
    universal_newlines=True
)

antiguos = []
nuevos = []

for linea in salida.splitlines():
    estado = linea[:2]
    ruta = linea[3:].strip()

    if "D" in estado and ruta.startswith("es/") and ruta.endswith(".js"):
        antiguos.append(ruta)

    if estado == "??" and ruta.startswith("es/") and ruta.endswith(".js"):
        nuevos.append(ruta)

def contenido_antiguo(ruta):
    return subprocess.check_output(
        ["git", "show", "HEAD:" + ruta],
        universal_newlines=False
    ).decode("utf-8", errors="replace").splitlines(True)

def contenido_nuevo(ruta):
    return Path(ruta).read_text(
        encoding="utf-8"
    ).splitlines(True)

print("ANTIGUOS:", len(antiguos))
print("NUEVOS:", len(nuevos))

for antiguo in sorted(antiguos):
    original = contenido_antiguo(antiguo)
    candidatos = []

    for nuevo in nuevos:
        actual = contenido_nuevo(nuevo)
        ratio = difflib.SequenceMatcher(
            None, original, actual, autojunk=False
        ).ratio()
        candidatos.append((ratio, nuevo, actual))

    candidatos.sort(reverse=True, key=lambda x: x[0])

    if not candidatos:
        print("\nSIN CANDIDATOS:", antiguo)
        continue

    ratio, nuevo, actual = candidatos[0]

    print("\n" + "=" * 78)
    print("ANTIGUO:", antiguo)
    print("MEJOR CANDIDATO:", nuevo)
    print("SIMILITUD: {:.2%}".format(ratio))

    diferencias = list(difflib.unified_diff(
        original,
        actual,
        fromfile=antiguo,
        tofile=nuevo,
        n=2
    ))

    if diferencias:
        print("DIFERENCIAS:")
        print("".join(diferencias[:100]))
    else:
        print("SIN DIFERENCIAS")
