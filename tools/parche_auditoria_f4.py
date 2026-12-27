#!/usr/bin/env python3
# v15: cabecera de documentación
# Parche del fix F4 (asistencias): añade a test_auditoria.js las aserciones del último pasador (limpieza del contador y orden de las instrucciones).
import sys
import os

DRY = "--dry-run" in sys.argv

CAMBIOS = {
    "test_auditoria.js": [
        (
            r"""return /_ultimoPasador\\.clear\\(\\)/.test(src) && src.indexOf('_ultimoPasador.clear()') < src.indexOf('rndInt(2');""",
            """const inicio = src.indexOf('{');
    const clear = src.indexOf('_ultimoPasador.clear();');
    return inicio >= 0 && clear > inicio &&
      src.slice(inicio + 1, clear).trim() === '';""",
            "A1: limpieza al inicio"
        ),
        (
            "const srcC = disparar.toString();",
            "const srcCorner = balonParado.toString();",
            "A2: inspeccionar función del córner"
        ),
        (
            r"""const cornerOk = /corner[\\s\\S]{0,700}_ultimoPasador\\.set\\(rematador\\.id, disparador\\)/.test(srcC);""",
            """const cornerOk = srcCorner.includes('_ultimoPasador.set(rem.id, lanz)');""",
            "A2: comprobar asistente del córner"
        )
    ],
    "test_motor.js": [
        (
            'check(maxCambios > 0 && maxCambios <= 3, "máximo " + maxCambios + " sustituciones por club-partido (límite 3, IA v2.2)");',
            'check(maxCambios > 0 && maxCambios <= 5, "máximo " + maxCambios + " sustituciones por club-partido (límite 5, motor v4)");',
            "F4: máximo cinco cambios"
        )
    ]
}

originales = {}
modificados = {}

try:
    for ruta, parches in CAMBIOS.items():
        with open(ruta, "r", encoding="utf-8") as f:
            original = f.read()
        texto = original

        for viejo, nuevo, nombre in parches:
            n = texto.count(viejo)
            if n == 1:
                print("CORREGIR:", nombre)
                texto = texto.replace(viejo, nuevo, 1)
            elif n == 0 and nuevo in texto:
                print("YA APLICADO:", nombre)
            else:
                raise RuntimeError(
                    "%s: ancla encontrada %d veces" % (nombre, n)
                )

        originales[ruta] = original
        modificados[ruta] = texto

except (IOError, RuntimeError) as exc:
    print("ABORTADO:", exc)
    print("No se ha escrito ningún archivo.")
    sys.exit(1)

pendientes = [r for r in modificados if modificados[r] != originales[r]]

if not pendientes:
    print("No hay cambios pendientes.")
elif DRY:
    print("DRY-RUN: no se ha modificado ningún archivo.")
else:
    temporales = []
    try:
        for ruta in pendientes:
            temporal = ruta + ".tmp"
            with open(temporal, "w", encoding="utf-8") as f:
                f.write(modificados[ruta])
            temporales.append((temporal, ruta))

        for temporal, ruta in temporales:
            os.replace(temporal, ruta)

        print("Parche aplicado correctamente.")
    except Exception as exc:
        for temporal, ruta in temporales:
            if os.path.exists(temporal):
                os.remove(temporal)
        print("ERROR:", exc)
        sys.exit(1)
