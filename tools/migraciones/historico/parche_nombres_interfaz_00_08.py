#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Renombrado funcional de interfaz 00-08. Python 3.6."""

import os
import sys

DRY_RUN = "--dry-run" in sys.argv
BASE = "es/interfaz"

RENOMBRES = [
    ("ui.00.js", "baseInterfazYInicio.js",
     "const UI = {", "iniciarPartida"),
    ("ui.01.js", "panelPrincipalYResumen.js",
     "function pintarTodo()", "function vistaResumen()"),
    ("ui.02.js", "detallePartido.js",
     "function abrirPartido(pid)", "export { abrirPartido"),
    ("ui.03.js", "calendarioPartidos.js",
     "function vistaPartidos()", "export { vistaPartidos"),
    ("ui.04.js", "plantillaYEstadoJugador.js",
     "function vistaPlantilla()", "function energiaTxt"),
    ("ui.05.js", "fichaJugadorYModal.js",
     "function abrirFichaJugador(jid)", "function cerrarModal()"),
    ("ui.06.js", "formulariosJugadorYOnce.js",
     "const formRenovar", "function sincronizarOnceV3"),
    ("ui.08.js", "gestionAlineacionYTacticas.js",
     "const guardarTacticaPersonalizada", "function soltarEnCampo"),
]


def leer(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return f.read()


def archivos_interfaz():
    encontrados = []
    for nombre in sorted(os.listdir(BASE)):
        ruta = os.path.join(BASE, nombre)
        if os.path.isfile(ruta) and nombre.endswith((".js", ".md")):
            encontrados.append(ruta)
    return encontrados


def main():
    if not os.path.isdir(BASE):
        raise RuntimeError("No existe " + BASE)

    archivos = archivos_interfaz()
    contenidos = {}
    for ruta in archivos:
        contenidos[ruta] = leer(ruta)

    # Validar todos los orígenes, destinos y anclas antes de modificar.
    referencias = {}
    for viejo, nuevo, ancla1, ancla2 in RENOMBRES:
        origen = os.path.join(BASE, viejo)
        destino = os.path.join(BASE, nuevo)

        if not os.path.isfile(origen):
            raise RuntimeError("Falta el origen: " + origen)

        if os.path.exists(destino):
            raise RuntimeError("El destino ya existe: " + destino)

        contenido = contenidos[origen]
        if ancla1 not in contenido or ancla2 not in contenido:
            raise RuntimeError("Contenido no reconocido: " + origen)

        referencias[viejo] = 0

    # Preparar todos los reemplazos en memoria.
    preparados = {}
    for ruta, contenido in contenidos.items():
        nuevo_contenido = contenido

        for viejo, nuevo, _, _ in RENOMBRES:
            cantidad = nuevo_contenido.count(viejo)
            referencias[viejo] += cantidad
            nuevo_contenido = nuevo_contenido.replace(viejo, nuevo)

        if nuevo_contenido != contenido:
            preparados[ruta] = nuevo_contenido

    # Todos los módulos deben tener referencias comprobables.
    for viejo, nuevo, _, _ in RENOMBRES:
        if referencias[viejo] == 0:
            raise RuntimeError(
                "No se encontró ninguna referencia a " + viejo
            )

    print("===== RENOMBRADOS =====")
    for viejo, nuevo, _, _ in RENOMBRES:
        print("%s -> %s | referencias: %d" %
              (viejo, nuevo, referencias[viejo]))

    print("\\n===== ARCHIVOS CON REFERENCIAS ACTUALIZADAS =====")
    for ruta in sorted(preparados):
        print("CAMBIAR:", ruta)

    print("\\n===== VALIDACIÓN GLOBAL =====")
    print("OK: 8 orígenes, 8 destinos libres y todas las anclas reconocidas.")
    print("OK: %d archivos con referencias actualizadas." % len(preparados))

    if DRY_RUN:
        print("\\nDRY-RUN: no se ha modificado ningún archivo.")
        return

    # Preparar temporales antes de sustituir los originales.
    temporales = {}
    try:
        for ruta, contenido in preparados.items():
            temporal = ruta + ".rename_tmp"
            if os.path.exists(temporal):
                raise RuntimeError("Temporal preexistente: " + temporal)
            with open(temporal, "w", encoding="utf-8", newline="") as f:
                f.write(contenido)
            temporales[ruta] = temporal

        # Sustituir archivos con referencias actualizadas.
        for ruta, temporal in temporales.items():
            os.rename(temporal, ruta)

        # Renombrar los ocho módulos.
        for viejo, nuevo, _, _ in RENOMBRES:
            os.rename(
                os.path.join(BASE, viejo),
                os.path.join(BASE, nuevo)
            )
            print("RENOMBRADO:", viejo, "->", nuevo)

    except Exception:
        for temporal in temporales.values():
            if os.path.exists(temporal):
                os.remove(temporal)
        raise

    print("\\nOK: renombrado funcional aplicado.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("ERROR:", str(exc))
        sys.exit(1)
