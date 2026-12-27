#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: renombrado funcional de es/core/engine.0X.js (constantes, utilidades, clubes, generadores, cargarPlantillasReales...).
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = os.path.join(BASE, "es", "core")

MAPA = {
    "engine.01.js": "generarPlantillas.js",
    "engine.02.js": "generarCantera.js",
    "engine.03.js": "cargarPlantillasReales.js",
}


def main():
    rapido = "--dry-run" in sys.argv
    errores = []

    for viejo, nuevo in MAPA.items():
        origen = os.path.join(CARPETA, viejo)
        destino = os.path.join(CARPETA, nuevo)

        if os.path.exists(origen) and os.path.exists(destino):
            errores.append("Origen y destino existen: " + viejo)
        elif not os.path.exists(origen) and not os.path.exists(destino):
            errores.append("No existe origen ni destino: " + viejo)

    if errores:
        for error in errores:
            print("ERROR:", error)
        return 1

    cambios = 0

    for raiz, dirs, archivos in os.walk(os.path.join(BASE, "es")):
        for nombre in archivos:
            if not nombre.endswith((".js", ".md")):
                continue

            ruta = os.path.join(raiz, nombre)

            with open(ruta, "r", encoding="utf-8") as f:
                contenido = f.read()

            original = contenido

            for viejo, nuevo in MAPA.items():
                contenido = contenido.replace(viejo, nuevo)

            if contenido != original:
                cambios += 1
                print("ACTUALIZAR REFERENCIAS:", os.path.relpath(ruta, BASE))
                if not rapido:
                    with open(ruta, "w", encoding="utf-8") as f:
                        f.write(contenido)

    for viejo, nuevo in MAPA.items():
        origen = os.path.join(CARPETA, viejo)
        destino = os.path.join(CARPETA, nuevo)

        if os.path.exists(origen):
            print("RENOMBRAR:", viejo, "->", nuevo)
            if not rapido:
                os.rename(origen, destino)
        else:
            print("OK (ya aplicado):", nuevo)

    if rapido:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
    else:
        print("\nOK: core, 3 módulos renombrados.")
        print("Referencias actualizadas en", cambios, "archivos.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
