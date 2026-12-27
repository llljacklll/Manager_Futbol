#!/usr/bin/env python3
# Python 3.6+
# v15: cabecera de documentación
# Histórico: desacopla la base de la interfaz creando es/interfaz/repintado.js (puente registrarPintado/solicitarPintado) para romper la circularidad base→panel.
import argparse
import sys
from pathlib import Path

BASE = Path("es")
PUENTE = '''// Puente de repintado: evita que la base de interfaz
// dependa directamente del panel principal.
let pintarTodoRegistrado = null;

function registrarPintado(fn) {
  if (typeof fn !== "function") {
    throw new TypeError("El repintado registrado debe ser una función.");
  }
  pintarTodoRegistrado = fn;
}

function solicitarPintado() {
  if (typeof pintarTodoRegistrado !== "function") {
    throw new Error("El panel principal todavía no ha registrado el repintado.");
  }
  return pintarTodoRegistrado();
}

export { registrarPintado, solicitarPintado };
'''

def reemplazar(texto, viejo, nuevo, cantidad, etiqueta):
    n = texto.count(viejo)
    if n == cantidad:
        return texto.replace(viejo, nuevo)
    if n == 0 and texto.count(nuevo) == cantidad:
        return texto
    raise ValueError(
        "{}: se esperaban {} coincidencias; encontradas {}.".format(
            etiqueta, cantidad, n
        )
    )

def eliminar(texto, fragmento, cantidad, etiqueta):
    n = texto.count(fragmento)
    if n == cantidad:
        return texto.replace(fragmento, "")
    if n == 0:
        return texto
    raise ValueError(
        "{}: se esperaban {} coincidencias; encontradas {}.".format(
            etiqueta, cantidad, n
        )
    )

def preparar():
    cambios = {}

    # 1. Base: sustituir la dependencia directa por el puente.
    ruta = BASE / "interfaz/baseInterfazYInicio.js"
    original = ruta.read_text(encoding="utf-8")
    nuevo = reemplazar(
        original,
        'import { pintarTodo } from "./panelPrincipalYResumen.js";',
        'import { solicitarPintado } from "./repintado.js";',
        1, str(ruta)
    )
    nuevo = reemplazar(
        nuevo, "pintarTodo();", "solicitarPintado();", 2, str(ruta)
    )
    cambios[ruta] = (original, nuevo)

    # 2. Panel: registrar la función que implementa el repintado.
    ruta = BASE / "interfaz/panelPrincipalYResumen.js"
    original = ruta.read_text(encoding="utf-8")
    nuevo = original

    import_base = (
        'import { $, UI, el, esc, estClub } '
        'from "./baseInterfazYInicio.js";'
    )
    import_puente = 'import { registrarPintado } from "./repintado.js";'

    if import_puente not in nuevo:
        if nuevo.count(import_base) != 1:
            raise ValueError("{}: import de base inesperado".format(ruta))
        nuevo = nuevo.replace(
            import_base, import_base + "\n" + import_puente
        )

    exportacion = "export { pintarTodo, vistaResumen };"
    registro = "registrarPintado(pintarTodo);\n\n"

    if registro.strip() not in nuevo:
        if nuevo.count(exportacion) != 1:
            raise ValueError("{}: exportación inesperada".format(ruta))
        nuevo = nuevo.replace(exportacion, registro + exportacion)

    cambios[ruta] = (original, nuevo)

    # 3. Temporada: eliminar la dependencia del índice de interfaz.
    ruta = BASE / "temporada/ofertasCesionesYOjeadores.js"
    original = ruta.read_text(encoding="utf-8")
    nuevo = eliminar(
        original,
        'import { UI } from "../interfaz/index.js";\n',
        1, str(ruta)
    )
    asignaciones = (
        '    if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;\n',
        '  if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;\n',
    )
    for asignacion in asignaciones:
        nuevo = eliminar(nuevo, asignacion, 1, str(ruta))
    cambios[ruta] = (original, nuevo)

    # 4. Cantera: JG es la fuente única del informe.
    ruta = BASE / "interfaz/gestionCanteraYFilial.js"
    original = ruta.read_text(encoding="utf-8")
    nuevo = reemplazar(
        original,
        "  // v2.1: el informe vive en JG (persiste); UI solo como respaldo\n"
        "  const inf = JG.informeOjeador || UI.informeOjeador;",
        "  // v2.1: JG es la fuente única y persistente del informe.\n"
        "  const inf = JG.informeOjeador;",
        1, str(ruta)
    )
    cambios[ruta] = (original, nuevo)

    # 5. Crear el puente. Si existe, solo aceptar contenido idéntico.
    ruta = BASE / "interfaz/repintado.js"
    if ruta.exists():
        existente = ruta.read_text(encoding="utf-8")
        if existente != PUENTE:
            raise ValueError(
                "{} ya existe y su contenido no coincide; no se toca.".format(ruta)
            )
        cambios[ruta] = (existente, existente)
    else:
        cambios[ruta] = (None, PUENTE)

    return cambios

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    try:
        cambios = preparar()
    except Exception as exc:
        print("ABORTADO: {}".format(exc))
        print("No se ha modificado ningún archivo.")
        return 1

    print("===== PLAN DE DESACOPLAMIENTO =====")
    for ruta, (anterior, nuevo) in cambios.items():
        estado = "sin cambios" if anterior == nuevo else "modificar"
        if anterior is None:
            estado = "crear"
        print("{}: {}".format(ruta, estado))

    print("Archivos comprobados: {}".format(len(cambios)))

    if args.dry_run:
        print("DRY-RUN: no se ha escrito ningún archivo.")
        return 0

    # Todas las validaciones se han completado antes de escribir.
    for ruta, (anterior, nuevo) in cambios.items():
        if anterior != nuevo:
            ruta.write_text(nuevo, encoding="utf-8")

    print("OK: desacoplamiento aplicado.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
