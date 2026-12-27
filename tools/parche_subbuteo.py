#!/usr/bin/env python3
# v15: cabecera de documentación
# Parche de test_subbuteo.js: actualiza aserciones y texto tras los cambios de táctica y motor v3.
import sys

PATH = "test_subbuteo.js"
DRY = "--dry-run" in sys.argv

with open(PATH, "r", encoding="utf-8") as f:
    original = f.read()

text = original


def patch(old, new, name):
    global text
    count = text.count(old)
    if count == 1:
        print("CORREGIR:", name)
        text = text.replace(old, new, 1)
    elif count == 0 and new in text:
        print("YA APLICADO:", name)
    else:
        raise RuntimeError(
            "%s: ancla encontrada %d veces" % (name, count)
        )


try:
    # S9: energía interna del motor.
    patch(
        "ene += todos.reduce((s2, p) => s2 + p.j.energia, 0) / todos.length;",
        "ene += todos.reduce((s2, p) => s2 + p.en, 0) / todos.length;",
        "S9"
    )

    # S10: snapshots IA-IA.
    patch(
        "      globalThis._SIN_SNAPSHOTS = false;\n"
        "      for (let i = 0; i < N; i++) {",
        "      const _sinPrevio = globalThis._SIN_SNAPSHOTS;\n"
        "      const _siemprePrevio = globalThis._SNAPSHOTS_SIEMPRE;\n"
        "      try {\n"
        "        globalThis._SIN_SNAPSHOTS = false;\n"
        "        globalThis._SNAPSHOTS_SIEMPRE = true;\n"
        "        for (let i = 0; i < N; i++) {",
        "S10 activar snapshots"
    )

    patch(
        "      }\n"
        "      globalThis._SIN_SNAPSHOTS = true;\n"
        "      return yDFC / N;",
        "        }\n"
        "      } finally {\n"
        "        globalThis._SIN_SNAPSHOTS = _sinPrevio;\n"
        "        globalThis._SNAPSHOTS_SIEMPRE = _siemprePrevio;\n"
        "      }\n"
        "      return yDFC / N;",
        "S10 restaurar snapshots"
    )

    # S13: relacionar los titulares con los objetos del motor.
    patch(
        "      simularPartidoAcciones(a, b, alinA, alinB);\n"
        "      const despues = alinA.once.map(id => JG.jugadores[id].energia);",
        "      const partido = simularPartidoAcciones(a, b, alinA, alinB);\n"
        "      const jugadoresMotor = partido.eqC.jug.concat(partido.eqC.retirados);\n"
        "      const despues = alinA.once.map(id => {\n"
        "        const pl = jugadoresMotor.find(p => p.id === id);\n"
        "        return pl ? pl.en : 100;\n"
        "      });",
        "S13 medir energía interna"
    )

    # S14: activar snapshots y restaurar ambos indicadores.
    patch(
        "    globalThis._SIN_SNAPSHOTS = false;\n"
        "    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');\n"
        "    const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));\n"
        "    globalThis._SIN_SNAPSHOTS = true;\n"
        "    const sn = r.snapshots;",
        "    const _sinPrevio = globalThis._SIN_SNAPSHOTS;\n"
        "    const _siemprePrevio = globalThis._SNAPSHOTS_SIEMPRE;\n"
        "    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');\n"
        "    let r;\n"
        "    try {\n"
        "      globalThis._SIN_SNAPSHOTS = false;\n"
        "      globalThis._SNAPSHOTS_SIEMPRE = true;\n"
        "      r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));\n"
        "    } finally {\n"
        "      globalThis._SIN_SNAPSHOTS = _sinPrevio;\n"
        "      globalThis._SNAPSHOTS_SIEMPRE = _siemprePrevio;\n"
        "    }\n"
        "    const sn = r.snapshots;",
        "S14"
    )

except RuntimeError as exc:
    print("ABORTADO:", exc)
    print("No se ha escrito ningún archivo.")
    sys.exit(1)

if text == original:
    print("No hay cambios pendientes.")
elif DRY:
    print("DRY-RUN: no se ha modificado test_subbuteo.js.")
else:
    temp = PATH + ".tmp"
    with open(temp, "w", encoding="utf-8") as f:
        f.write(text)
    import os
    os.replace(temp, PATH)
    print("Parche aplicado a test_subbuteo.js.")
