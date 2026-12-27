#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: renombrado funcional de cantera/desarrollo.0X.js, fichajes/negociacion.0X.js y mundo/vestuario.0X.js (mapa viejo→nuevo).
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ES = os.path.join(BASE, "es")

MAPA = {
    "cantera/desarrollo.00.js":
        "cantera/progresionAtributosYPotencial.js",
    "cantera/desarrollo.01.js":
        "cantera/estadoJugadorYRecuperacion.js",

    "fichajes/negociacion.00.js":
        "fichajes/negociacionClubVendedor.js",
    "fichajes/negociacion.01.js":
        "fichajes/contratosYOfertasCesion.js",
    "fichajes/negociacion.02.js":
        "fichajes/ejecucionCesiones.js",

    "mundo/vestuario.00.js":
        "mundo/entrenamientoYCapitanes.js",
    "mundo/vestuario.01.js":
        "mundo/conversacionesYEntrenadores.js",
}


def ruta(rel):
    return os.path.join(ES, *rel.split("/"))


def validar():
    errores = []

    for viejo, nuevo in MAPA.items():
        origen = ruta(viejo)
        destino = ruta(nuevo)

        if os.path.exists(origen) and os.path.exists(destino):
            errores.append("Origen y destino existen: " + viejo)
        elif not os.path.exists(origen) and not os.path.exists(destino):
            errores.append("No existe origen ni destino: " + viejo)

    return errores


def actualizar_referencias(dry_run):
    cambios = 0

    for raiz, dirs, archivos in os.walk(ES):
        dirs.sort()
        for nombre in sorted(archivos):
            if not nombre.endswith((".js", ".md")):
                continue

            archivo = os.path.join(raiz, nombre)

            with open(archivo, "r", encoding="utf-8") as f:
                original = f.read()

            contenido = original

            for viejo, nuevo in MAPA.items():
                contenido = contenido.replace(
                    viejo.split("/")[-1],
                    nuevo.split("/")[-1]
                )

            if contenido != original:
                cambios += 1
                print("ACTUALIZAR:", os.path.relpath(archivo, BASE))
                if not dry_run:
                    with open(archivo, "w", encoding="utf-8") as f:
                        f.write(contenido)

    return cambios


def renombrar(dry_run):
    for viejo, nuevo in MAPA.items():
        origen = ruta(viejo)
        destino = ruta(nuevo)

        if os.path.exists(origen):
            print("RENOMBRAR:", viejo, "->", nuevo)
            if not dry_run:
                os.rename(origen, destino)
        else:
            print("OK (ya aplicado):", nuevo)


def main():
    dry_run = "--dry-run" in sys.argv

    errores = validar()
    if errores:
        for error in errores:
            print("ERROR:", error)
        return 1

    cambios = actualizar_referencias(dry_run)
    renombrar(dry_run)

    if dry_run:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
    else:
        print("\nOK: 7 módulos renombrados.")
        print("Archivos con referencias actualizadas:", cambios)

    return 0


if __name__ == "__main__":
    sys.exit(main())
