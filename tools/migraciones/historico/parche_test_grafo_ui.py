#!/usr/bin/env python3
# Python 3.6
# Actualiza el test del grafo tras modularizar la interfaz.

# v15: cabecera de documentación
# Histórico: actualiza tools/test_grafo_completo.js con los nombres nuevos de los módulos de interfaz tras el renombrado.
import argparse
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def preparar(ruta, cambios):
    path = os.path.join(RAIZ, ruta)

    if not os.path.isfile(path):
        raise RuntimeError("No existe: " + ruta)

    with open(path, "r") as f:
        original = f.read()

    texto = original

    for viejo, nuevo, etiqueta in cambios:
        cantidad = texto.count(viejo)

        if cantidad == 0 and nuevo in texto:
            print("OK (ya aplicado):", etiqueta)
            continue

        if cantidad != 1:
            raise RuntimeError(
                "%s: ancla ausente o duplicada (%d)" %
                (etiqueta, cantidad)
            )

        texto = texto.replace(viejo, nuevo, 1)
        print("CAMBIAR:", etiqueta)

    return path, original, texto


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    cambios_grafo = [
        (
            '  check(typeof fams.interfaz.vistaTactica === "function", "vistaTactica en el grafo");',
            '  check(typeof fams.interfaz.vistaTactica === "function", "vistaTactica en el grafo");\n'
            '  check(typeof fams.interfaz.renderEditorDisposicionTactica === "function", "editor de disposición táctica en el grafo");\n'
            '  check(typeof fams.interfaz.renderAlineacionYBanquillo === "function", "alineación y banquillo en el grafo");',
            "comprobaciones de exportaciones tácticas"
        ),
        (
            '  check(malos <= 1, "P8-002: módulos >10.240 B en es/ ≤ excepción formal documentada (ui.07, FASE8_TAMANO_MODULOS.md)", `${malos}`);',
            '  check(malos === 0, "módulos >10.240 B en es/: ninguno", `${malos}`);',
            "límite estricto de tamaño"
        )
    ]

    cambios_reproduccion = [
        (
            "// P8-002 — sección extraída de ui.21.js (abrirReplay): función auxiliar",
            "// P8-002 — función auxiliar extraída de reproduccionPartido.js (abrirReplay)",
            "comentario actualizado de reproducción"
        )
    ]

    # Prevalidar TODOS los ficheros antes de escribir ninguno.
    preparados = []
    preparados.append(preparar(
        "tools/test_grafo_completo.js", cambios_grafo
    ))
    preparados.append(preparar(
        "es/interfaz/reproduccionCola.js", cambios_reproduccion
    ))

    if args.dry_run:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
        return

    for path, original, nuevo in preparados:
        if nuevo != original:
            with open(path, "w") as f:
                f.write(nuevo)

    print("\nOK: comprobaciones del grafo actualizadas.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("ERROR:", e)
        sys.exit(1)
