#!/usr/bin/env python3
# Renombrado funcional de es/interfaz/ui.09.js a ui.17.js
# Compatible con Python 3.6.
# Actualiza referencias en todo es/ y valida todo antes de modificar.

# v15: cabecera de documentación
# Histórico: renombrado funcional de es/interfaz/ui.09.js a ui.17.js (gestión, resultados, jornadas, finanzas, copa, noticias...).
import os
import sys

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ES = os.path.join(RAIZ, "es")

RENOMBRES = [
    ("ui.09.js", "gestionCanteraYFilial.js"),
    ("ui.10.js", "vistaMercadoYAlertas.js"),
    ("ui.11.js", "resultadosMercadoYCesiones.js"),
    ("ui.12.js", "ofertasRecibidasYCesiones.js"),
    ("ui.13.js", "finanzasEInstalaciones.js"),
    ("ui.14.js", "competicionesYEstadisticas.js"),
    ("ui.15.js", "copaYHistoriaDelClub.js"),
    ("ui.16.js", "noticiasAjustesYAvanceDia.js"),
    ("ui.17.js", "persistenciaYFinTemporada.js"),
]

DRY_RUN = "--dry-run" in sys.argv


def error(msg):
    print("ERROR:", msg)
    sys.exit(1)


def archivos_texto():
    encontrados = []
    for raiz, dirs, nombres in os.walk(ES):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for nombre in nombres:
            if nombre.endswith((".js", ".md")):
                encontrados.append(os.path.join(raiz, nombre))
    return encontrados


def main():
    if not os.path.isdir(ES):
        error("No existe el directorio es/.")

    # 1. Validar todos los orígenes y destinos antes de modificar nada.
    for origen, destino in RENOMBRES:
        ruta_origen = os.path.join(ES, "interfaz", origen)
        ruta_destino = os.path.join(ES, "interfaz", destino)

        if not os.path.isfile(ruta_origen):
            error("No existe el origen: es/interfaz/" + origen)

        if os.path.exists(ruta_destino):
            error("El destino ya existe: es/interfaz/" + destino)

    # 2. Preparar todas las sustituciones en memoria.
    cambios = {}
    conteos = dict((origen, 0) for origen, destino in RENOMBRES)

    for ruta in archivos_texto():
        try:
            with open(ruta, "r", encoding="utf-8") as f:
                original = f.read()
        except Exception as exc:
            error("No se puede leer %s: %s" % (ruta, exc))

        nuevo = original

        for origen, destino in RENOMBRES:
            cantidad = nuevo.count(origen)
            if cantidad:
                conteos[origen] += cantidad
                nuevo = nuevo.replace(origen, destino)

        if nuevo != original:
            cambios[ruta] = nuevo

    # 3. Exigir que cada nombre antiguo tenga referencias reconocidas.
    for origen, destino in RENOMBRES:
        if conteos[origen] == 0:
            error("No se ha encontrado ninguna referencia a " + origen)

    # 4. Validación final de las referencias preparadas.
    for ruta, contenido in cambios.items():
        for origen, destino in RENOMBRES:
            if origen in contenido:
                error("Queda una referencia antigua en " + ruta)

    print("===== RENOMBRADOS =====")
    for origen, destino in RENOMBRES:
        print("  %s -> %s" % (origen, destino))
        print("    Referencias: %d" % conteos[origen])

    print("\n===== ARCHIVOS CON REFERENCIAS =====")
    for ruta in sorted(cambios):
        print("  %s" % os.path.relpath(ruta, RAIZ))

    print("\nTotal de archivos con referencias:", len(cambios))

    if DRY_RUN:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
        return

    # 5. Aplicar las referencias ya validadas.
    for ruta, contenido in cambios.items():
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(contenido)

    # 6. Renombrar los nueve módulos.
    for origen, destino in RENOMBRES:
        ruta_origen = os.path.join(ES, "interfaz", origen)
        ruta_destino = os.path.join(ES, "interfaz", destino)
        os.rename(ruta_origen, ruta_destino)
        print("RENOMBRADO:", origen, "->", destino)

    print("\nOK: tanda ui.09.js–ui.17.js aplicada.")


if __name__ == "__main__":
    main()
