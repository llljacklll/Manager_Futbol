#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: renombrado funcional de es/temporada/engine2.XX.js (19 módulos, de calendario.js a confianzaDirectiva.js).
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = os.path.join(BASE, "es", "temporada")

MAPA = {
    "engine2.00.js": "calendario.js",
    "engine2.01.js": "alineaciones.js",
    "engine2.02.js": "simulacionPartidos.js",
    "engine2.03.js": "cicloDiario.js",
    "engine2.04.js": "economiaDiariaYEventos.js",
    "engine2.05.js": "instalacionesYMercado.js",
    "engine2.06.js": "traspasos.js",
    "engine2.07.js": "ofertasCesionesYOjeadores.js",
    "engine2.08.js": "copasYEventosCantera.js",
    "engine2.09.js": "playoffTorneo.js",
    "engine2.10.js": "finTemporada.js",
    "engine2.11.js": "objetivosPremiosYDirectiva.js",
    "engine2.12.js": "reequilibrioCompetitivo.js",
    "engine2.13.js": "inicioPartidaYTemporada.js",
    "engine2.14.js": "gestionCantera.js",
    "engine2.15.js": "validacionYAdaptacion.js",
    "engine2.16.js": "entrenamientoYCesiones.js",
    "engine2.17.js": "movimientosFiliales.js",
    "engine2.18.js": "confianzaDirectiva.js",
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

    # Actualizar todas las referencias dentro de es/.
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

    # Renombrar módulos.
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
        print("\nOK: temporada, 19 módulos renombrados.")
        print("Referencias actualizadas en", cambios, "archivos.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
