#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: renombrado funcional de es/interfaz/ui.18.js a ui.25.js (carga/migración, entrenamientos, vestuario, prensa, mercado...).
import os
import sys
import argparse

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ES = os.path.join(RAIZ, "es")
INTERFAZ = os.path.join(ES, "interfaz")

RENOMBRES = [
    ("ui.18.js", "cargaMigracionYEventos.js"),
    ("ui.19.js", "entrenamientosYAccionesFicha.js"),
    ("ui.20.js", "devolucionJugadoresCedidos.js"),
    ("ui.22.js", "jornadaYPartidoDelUsuario.js"),
    ("ui.23.js", "vestuarioYNegociacionContratos.js"),
    ("ui.24.js", "salaPrensaYRadarRumores.js"),
    ("ui.25.js", "respuestasPrensaYPeriodistas.js"),
]


def archivos_texto():
    encontrados = []
    for base, dirs, nombres in os.walk(ES):
        dirs.sort()
        for nombre in sorted(nombres):
            if nombre.endswith((".js", ".md")):
                encontrados.append(os.path.join(base, nombre))
    return encontrados


def leer(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    errores = []

    for viejo, nuevo in RENOMBRES:
        origen = os.path.join(INTERFAZ, viejo)
        destino = os.path.join(INTERFAZ, nuevo)

        if not os.path.isfile(origen):
            errores.append("Falta origen: " + viejo)
        if os.path.exists(destino):
            errores.append("Destino ya existe: " + nuevo)

    if errores:
        for error in errores:
            print("ERROR:", error)
        return 1

    cambios = {}
    referencias = {}

    for path in archivos_texto():
        original = leer(path)
        nuevo_texto = original

        for viejo, nuevo in RENOMBRES:
            cantidad = nuevo_texto.count(viejo)
            if cantidad:
                referencias[viejo] = referencias.get(viejo, 0) + cantidad
                nuevo_texto = nuevo_texto.replace(viejo, nuevo)

        if nuevo_texto != original:
            cambios[path] = nuevo_texto

    for viejo, nuevo in RENOMBRES:
        if referencias.get(viejo, 0) == 0:
            errores.append("No se encontró ninguna referencia a " + viejo)

    for path, contenido in cambios.items():
        for viejo, nuevo in RENOMBRES:
            if viejo in contenido:
                errores.append(
                    "Referencia antigua residual en " +
                    os.path.relpath(path, RAIZ) + ": " + viejo
                )

    if errores:
        for error in errores:
            print("ERROR:", error)
        return 1

    print("===== RENOMBRADOS =====")
    for viejo, nuevo in RENOMBRES:
        print("  {} -> {}".format(viejo, nuevo))
        print("    Referencias: {}".format(referencias.get(viejo, 0)))

    print("\n===== ARCHIVOS CON REFERENCIAS =====")
    for path in sorted(cambios):
        print("  " + os.path.relpath(path, RAIZ))
    print("\nTotal: {} archivos".format(len(cambios)))

    if args.dry_run:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
        return 0

    # Preparación global completada. Escribir referencias.
    for path, contenido in cambios.items():
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(contenido)

    # Renombrar solo después de actualizar las referencias.
    for viejo, nuevo in RENOMBRES:
        os.rename(
            os.path.join(INTERFAZ, viejo),
            os.path.join(INTERFAZ, nuevo)
        )
        print("RENOMBRADO: {} -> {}".format(viejo, nuevo))

    print("\nOK: tanda ui.18.js–ui.25.js aplicada.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
