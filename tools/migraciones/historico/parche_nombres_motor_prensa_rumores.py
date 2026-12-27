#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: renombrado funcional de motor/partido.0X.js y prensa/rumores a nombres por funcionalidad.
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ES = os.path.join(BASE, "es")

MAPA = {
    "motor/partido.00.js": "motor/arbitrajeYBaseJugador.js",
    "motor/partido.01.js": "motor/equiposYCambios.js",
    "motor/partido.02.js": "motor/probabilidadesYModeloXG.js",
    "motor/partido.03.js": "motor/movimientoYSeleccionAcciones.js",
    "motor/partido.04.js": "motor/faltasTarjetasYCorners.js",
    "motor/partido.05.js": "motor/centrosYRemates.js",
    "motor/partido.06.js": "motor/posesionDesgasteYLesiones.js",
    "motor/partido.07.js": "motor/simulacionYEstadisticas.js",

    "prensa/prensa.00.js": "prensa/periodistasYRelacionPrensa.js",
    "prensa/prensa.01.js": "prensa/coberturaPostpartido.js",
    "prensa/prensa.02.js": "prensa/noticiasYFichajes.js",
    "prensa/prensa.03.js": "prensa/ruedasDePrensa.js",
    "prensa/prensa.04.js": "prensa/prensaDiariaYRespuestas.js",

    "rumores/rumores.00.js": "rumores/estadoYFiabilidad.js",
    "rumores/rumores.01.js": "rumores/generacionRumores.js",
    "rumores/rumores.02.js": "rumores/evolucionYEfectos.js",
    "rumores/rumores.03.js": "rumores/respuestasYFiltraciones.js",
    "rumores/rumores.04.js": "rumores/cierreYConsulta.js",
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
        print("\nOK: 18 módulos renombrados.")
        print("Archivos con referencias actualizadas:", cambios)

    return 0


if __name__ == "__main__":
    sys.exit(main())
